from pathlib import Path
from typing import List
from urllib.parse import quote

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.schemas.analysis import FileAnalysisResponse, Language, TextAnalysisRequest, TextAnalysisResponse
from app.schemas.analysis_type import AnalysisType
from app.services.files import analyze_file, rows_to_csv
from app.services.ml import AnalysisError, analyze_text

router = APIRouter()
ALLOWED_TYPES = [t.value for t in AnalysisType]


def parse_types(raw: List[str]) -> List[str]:
    """Типы из формы: Swagger присылает их одной строкой через запятую, фронт может по одному."""
    result = []
    for item in raw:
        for part in item.split(","):
            part = part.strip()
            if not part:
                continue
            if part not in ALLOWED_TYPES:
                raise HTTPException(status_code=422, detail=f"Неизвестный тип анализа '{part}'. Можно: {', '.join(ALLOWED_TYPES)}")
            if part not in result:  # повторы убираем
                result.append(part)
    if not result:
        raise HTTPException(status_code=422, detail="Не выбран ни один тип анализа")
    return result


@router.post(
    "/analyze/text",  # адрес эндпоинта
    response_model=TextAnalysisResponse,
    response_model_exclude_none=True,  # пустые поля scores или entities в ответ не попадают
    summary="Анализ текста",
    description="Принимает текст, язык и типы анализа. Длинный текст режется на блоки, результаты сводятся в один.",
)
def analyze_text_endpoint(request: TextAnalysisRequest) -> TextAnalysisResponse:
    try:
        result = analyze_text(request.text, request.language.value, [t.value for t in request.types])
    except AnalysisError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)  # ошибка модели уходит фронту текстом
    return TextAnalysisResponse(**result)


@router.post(
    "/analyze/file",
    response_model=FileAnalysisResponse,
    response_model_exclude_none=True,
    summary="Анализ файла",
    description="Принимает csv, xlsx, txt или docx. Таблицы делятся на строки, документы на абзацы. "
                "С output=csv вместо JSON отдаёт таблицу для скачивания.",
)
async def analyze_file_endpoint(
    file: UploadFile = File(..., description="Файл csv, xlsx, txt или docx"),
    language: Language = Form(..., description="Язык текстов"),
    types: List[str] = Form(..., description="Выбранные типы анализа: sentiment, ner, emotion"),
    output: str = Query("json", pattern="^(json|csv)$", description="json или csv"),
):
    type_list = parse_types(types)  # понимаем и отдельные значения, и строку через запятую
    data = await file.read()
    try:
        result = await run_in_threadpool(analyze_file, file.filename or "file", data, language.value, type_list)  # модели работают долго, не блокируем сервер
    except AnalysisError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)
    if output == "csv":
        name = Path(file.filename or "result").stem + "_result.csv"
        return Response(rows_to_csv(result, type_list), media_type="text/csv",
                        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(name)}"})
    return FileAnalysisResponse(**result)
