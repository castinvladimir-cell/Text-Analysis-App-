from fastapi import APIRouter
from app.schemas.analysis_type import AnalysisTypeListResponse
from app.services.analysis_types import ANALYSIS_TYPES

router = APIRouter()


@router.get(
    "/analysis-types",
    response_model=AnalysisTypeListResponse,
    summary="Список типов анализа",
    description="Три карточки для экрана выбора: тональность, имена и названия, эмоции.",
)
def list_analysis_types() -> AnalysisTypeListResponse:
    return AnalysisTypeListResponse(items=ANALYSIS_TYPES)
