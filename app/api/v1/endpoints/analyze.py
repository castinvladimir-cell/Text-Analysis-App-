from fastapi import APIRouter, HTTPException
from app.schemas.analysis import TextAnalysisRequest, TextAnalysisResponse
from app.services.ml import AnalysisError, analyze_text

router = APIRouter()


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
