import sys
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Tuple

ML_DIR = Path(__file__).resolve().parents[2] / "ml"  # папка с кодом Никиты
sys.path.insert(0, str(ML_DIR))  # чтобы его файлы импортировались как обычные модули

from model_runner import MAX_LENGTH, MODELS, NLPPrototype, load_tokenizer  # noqa: E402

MODEL_FOR = {  # какая модель на какой тип и язык, как в требованиях
    ("sentiment", "ru"): "sentiment-rubert-tiny-ru",
    ("sentiment", "en"): "sentiment-twitter-roberta-en",
    ("emotion", "ru"): "emotion-rubert-tiny2-cedr-ru",
    ("emotion", "en"): "emotion-distilroberta-en",
    ("ner", "ru"): "ner-wikineural-multi",
    ("ner", "en"): "ner-wikineural-multi",
}

CHUNK_TOKENS = MAX_LENGTH - 2  # длина блока в токенах, 2 токена уходят на служебные
OVERLAP_TOKENS = CHUNK_TOKENS // 4  # каждый блок захватывает четверть предыдущего

runner = NLPPrototype()  # один на всё приложение, модели грузятся при первом запросе


class AnalysisError(Exception):  # ошибка анализа, превращается в HTTP-ответ в эндпоинте
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@lru_cache(maxsize=None)
def get_tokenizer(model_name: str):  # токенизатор нужен, чтобы резать текст по токенам
    return load_tokenizer(MODELS[model_name]["hf"])


def split_into_chunks(text: str, model_name: str) -> List[Tuple[int, str]]:
    """Режет текст на блоки по лимиту модели с перекрытием. Возвращает (начало блока в тексте, текст блока)."""
    offsets = get_tokenizer(model_name)(text, add_special_tokens=False, return_offsets_mapping=True)["offset_mapping"]
    if len(offsets) <= CHUNK_TOKENS:
        return [(0, text)]  # короткий текст идёт целиком
    chunks = []
    step = CHUNK_TOKENS - OVERLAP_TOKENS
    for first in range(0, len(offsets), step):
        last = min(first + CHUNK_TOKENS, len(offsets)) - 1
        start, end = offsets[first][0], offsets[last][1]
        chunks.append((start, text[start:end]))
        if last == len(offsets) - 1:
            break
    return chunks


def run_model(task: str, language: str, model_name: str, text: str) -> list:  # один прогон кода Никиты
    answer = runner.process({"task": task, "language": language, "text": text, "model": model_name})
    if "error" in answer:
        code, message = answer["error"]["code"], answer["error"]["message"]
        raise AnalysisError(422 if code == "INVALID_INPUT" else 500, message)
    return answer["results"]


def average_scores(per_chunk: List[Tuple[list, int]]) -> List[dict]:
    """Среднее вероятностей по блокам, блок весит столько, сколько в нём символов."""
    total_weight = sum(weight for _, weight in per_chunk)
    sums: Dict[str, float] = {}
    for scores, weight in per_chunk:
        for item in scores:
            sums[item["label"]] = sums.get(item["label"], 0.0) + item["score"] * weight
    averaged = [{"label": label, "score": round(value / total_weight, 4)} for label, value in sums.items()]
    return sorted(averaged, key=lambda item: item["score"], reverse=True)


def merge_entities(per_chunk: List[Tuple[list, int]], text: str) -> List[dict]:
    """Сводит сущности из всех блоков: сдвигает позиции к началу текста, убирает повторы из перекрытий."""
    best: Dict[Tuple[int, int], dict] = {}
    for entities, chunk_start in per_chunk:
        for ent in entities:
            start, end = ent["start"] + chunk_start, ent["end"] + chunk_start
            moved = {**ent, "start": start, "end": end, "word": text[start:end]}
            key = (start, end)
            if key not in best or moved["score"] > best[key]["score"]:  # из двух одинаковых берём более уверенную
                best[key] = moved
    return sorted(best.values(), key=lambda ent: ent["start"])


def analyze_text(text: str, language: str, types: List[str]) -> dict:
    """Анализ одного текста по всем выбранным типам."""
    results = []
    max_chunks = 1
    for task in types:
        model_name = MODEL_FOR[(task, language)]
        chunks = split_into_chunks(text, model_name)
        max_chunks = max(max_chunks, len(chunks))
        if task == "ner":
            per_chunk = [(run_model(task, language, model_name, part), start) for start, part in chunks]
            results.append({"type": task, "model": model_name, "entities": merge_entities(per_chunk, text)})
        else:
            per_chunk = [(run_model(task, language, model_name, part), len(part)) for _, part in chunks]
            results.append({"type": task, "model": model_name, "scores": average_scores(per_chunk)})
    return {"language": language, "text_length": len(text), "chunks": max_chunks, "results": results}
