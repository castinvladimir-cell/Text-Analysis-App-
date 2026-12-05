from fastapi import APIRouter
from app.api.v1.endpoints import health, analysis_types, analyze

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(analysis_types.router, tags=["Типы анализа"])
api_router.include_router(analyze.router, tags=["Анализ"])
