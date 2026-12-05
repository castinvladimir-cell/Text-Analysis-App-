import csv
import io
from collections import Counter
from pathlib import Path
from typing import List

from app.services.ml import AnalysisError, analyze_text

SUPPORTED = (".csv", ".xlsx", ".txt", ".docx")  # форматы из требований
HEADER_WORDS = {"text", "texts", "текст", "тексты"}  # заголовок колонки, который не надо анализировать


def _decode(data: bytes) -> str:  # csv и txt бывают и в UTF-8, и в виндовой кодировке
    for encoding in ("utf-8-sig", "cp1251"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise AnalysisError(422, "Не удалось прочитать файл: неизвестная кодировка")


def _drop_header(texts: List[str]) -> List[str]:  # первая строка таблицы может быть заголовком
    if texts and texts[0].strip().lower() in HEADER_WORDS:
        return texts[1:]
    return texts


def extract_texts(file_name: str, data: bytes) -> List[str]:
    """Достаёт из файла список текстов: строки таблицы или абзацы документа."""
    ext = Path(file_name).suffix.lower()
    if ext not in SUPPORTED:
        raise AnalysisError(415, f"Формат {ext or 'без расширения'} не поддерживается. Можно: {', '.join(SUPPORTED)}")
    try:
        if ext == ".csv":
            rows = csv.reader(io.StringIO(_decode(data)))
            texts = _drop_header([row[0] for row in rows if row])  # берём первую колонку
        elif ext == ".xlsx":
            from openpyxl import load_workbook
            sheet = load_workbook(io.BytesIO(data), read_only=True).active
            texts = _drop_header([str(row[0]) for row in sheet.iter_rows(values_only=True) if row and row[0] is not None])
        elif ext == ".txt":
            texts = _decode(data).splitlines()  # каждая строка это абзац
        else:
            from docx import Document
            texts = [p.text for p in Document(io.BytesIO(data)).paragraphs]
    except AnalysisError:
        raise
    except Exception as e:  # битый файл
        raise AnalysisError(422, f"Не удалось прочитать файл: {e}")
    texts = [t.strip() for t in texts if t and t.strip()]  # пустые строки пропускаем
    if not texts:
        raise AnalysisError(422, "В файле не нашлось ни одного текста")
    return texts


def _summary(rows: List[dict], types: List[str]) -> List[dict]:
    """Общий итог: доли главных меток и самые частые сущности."""
    summary = []
    for task in types:
        per_text = [next(r for r in row["results"] if r["type"] == task) for row in rows]
        item = {"type": task, "model": per_text[0]["model"]}
        if task == "ner":
            counter = Counter((e["word"], e["entity"]) for r in per_text for e in r["entities"])
            item["top_entities"] = [{"word": w, "entity": t, "count": c} for (w, t), c in counter.most_common(10)]
        else:
            counter = Counter(r["scores"][0]["label"] for r in per_text)  # главная метка каждого текста
            item["labels"] = [{"label": l, "count": c, "share": round(c / len(per_text), 4)} for l, c in counter.most_common()]
        summary.append(item)
    return summary


def analyze_file(file_name: str, data: bytes, language: str, types: List[str]) -> dict:
    """Анализ файла: каждый текст отдельно, плюс общий итог."""
    texts = extract_texts(file_name, data)
    rows = []
    for i, text in enumerate(texts, start=1):
        result = analyze_text(text, language, types)
        rows.append({"index": i, "text": text, "results": result["results"]})
    return {
        "file_name": file_name,
        "language": language,
        "texts_count": len(texts),
        "total_length": sum(len(t) for t in texts),
        "extracted_text": "\n".join(texts),
        "summary": _summary(rows, types),
        "rows": rows,
    }


def rows_to_csv(result: dict, types: List[str]) -> bytes:
    """Таблица для скачивания: текст и по колонке на каждый тип."""
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["text"] + types)
    for row in result["rows"]:
        cells = [row["text"]]
        for task in types:
            r = next(x for x in row["results"] if x["type"] == task)
            if task == "ner":
                cells.append("; ".join(f"{e['word']} ({e['entity']})" for e in r["entities"]))
            else:
                cells.append(r["scores"][0]["label"])  # главная метка
        writer.writerow(cells)
    return out.getvalue().encode("utf-8-sig")  # с BOM, чтобы Excel открыл кириллицу
