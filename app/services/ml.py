import sys
import threading
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Tuple

ML_DIR = Path(__file__).resolve().parents[2] / "ml"
sys.path.insert(0, str(ML_DIR))  # иначе не импортится

from model_runner import MAX_LENGTH, MODELS, NLPPrototype, load_tokenizer  # noqa: E402

MODEL_FOR = {
    ("sentiment", "ru"): "sentiment-rubert-tiny-ru",
    ("sentiment", "multi"): "sentiment-xlmr-multi",
    ("emotion", "ru"): "emotion-rubert-tiny2-cedr-ru",
    ("emotion", "multi"): "emotion-mdeberta-multi",
    ("ner", "ru"): "ner-wikineural-multi",
    ("ner", "multi"): "ner-wikineural-multi",
}
RUNNER_LANGUAGE = {"ru": "ru", "multi": "en"}  # у Никиты только ru/en, мульти-модели принимают оба

CHUNK_TOKENS = MAX_LENGTH - 2  # -2 на служебные токены
OVERLAP_TOKENS = CHUNK_TOKENS // 4  # перекрытие 1/4

runner = NLPPrototype()  # модели грузятся при первом запросе
model_lock = threading.Lock()  # файл в фоне и текст не должны лезть в модель одновременно


class AnalysisError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@lru_cache(maxsize=None)
def get_tokenizer(model_name: str):
    return load_tokenizer(MODELS[model_name]["hf"])


def split_into_chunks(text: str, model_name: str) -> List[Tuple[int, str]]:
    offsets = get_tokenizer(model_name)(text, add_special_tokens=False, return_offsets_mapping=True)["offset_mapping"]
    if len(offsets) <= CHUNK_TOKENS:
        return [(0, text)]
    chunks = []
    step = CHUNK_TOKENS - OVERLAP_TOKENS
    for first in range(0, len(offsets), step):
        last = min(first + CHUNK_TOKENS, len(offsets)) - 1
        start, end = offsets[first][0], offsets[last][1]
        chunks.append((start, text[start:end]))
        if last == len(offsets) - 1:
            break
    return chunks


def run_model(task: str, language: str, model_name: str, text: str) -> list:
    request = {"task": task, "language": RUNNER_LANGUAGE[language], "text": text, "model": model_name}
    with model_lock:
        answer = runner.process(request)
    if "error" in answer:
        code, message = answer["error"]["code"], answer["error"]["message"]
        raise AnalysisError(422 if code == "INVALID_INPUT" else 500, message)
    return answer["results"]


def average_scores(per_chunk: List[Tuple[list, int]]) -> List[dict]:
    total_weight = sum(weight for _, weight in per_chunk)
    sums: Dict[str, float] = {}
    for scores, weight in per_chunk:
        for item in scores:
            sums[item["label"]] = sums.get(item["label"], 0.0) + item["score"] * weight
    averaged = [{"label": label, "score": round(value / total_weight, 4)} for label, value in sums.items()]
    return sorted(averaged, key=lambda item: item["score"], reverse=True)


ENTITY_TYPES = {"PER", "ORG", "LOC"}  # люди, организации и места, как обещано в карточке; MISC у модели почти всегда мусор


def is_whole_word(text: str, start: int, end: int) -> bool:
    # модель иногда размечает кусок слова: «обус» из «автобус»
    before = text[start - 1] if start > 0 else " "
    after = text[end] if end < len(text) else " "
    return end - start > 1 and not before.isalnum() and not after.isalnum()


def merge_entities(per_chunk: List[Tuple[list, int]], text: str) -> List[dict]:
    found = []
    for entities, chunk_start in per_chunk:
        for ent in entities:
            start, end = ent["start"] + chunk_start, ent["end"] + chunk_start
            if ent["entity"] in ENTITY_TYPES and is_whole_word(text, start, end):
                found.append({**ent, "start": start, "end": end, "word": text[start:end]})

    # на перекрытии блоков одно название приходит дважды, иногда обрезанным, оставляем самое длинное
    found.sort(key=lambda ent: (ent["start"], ent["start"] - ent["end"]))
    merged: List[dict] = []
    for ent in found:
        if merged and ent["start"] < merged[-1]["end"]:
            continue
        merged.append(ent)
    return merged


def analyze_text(text: str, language: str, types: List[str]) -> dict:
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
