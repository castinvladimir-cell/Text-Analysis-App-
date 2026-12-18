from typing import List

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.api.v1.endpoints.analyze import parse_types
from app.schemas.analysis import JobStatus, Language
from app.services.files import extract_texts
from app.services.jobs import Job, jobs
from app.services.ml import AnalysisError

router = APIRouter()


def get_job(job_id: str) -> Job:
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Обработка с таким id не найдена")
    return jobs[job_id]


@router.post(
    "/jobs",
    response_model=JobStatus,
    response_model_exclude_none=True,
    status_code=202,
    summary="Запустить обработку файла в фоне",
    description="Принимает то же, что /analyze/file, но сразу отвечает id. "
                "Дальше прогресс, оставшееся время и результат смотрим через GET /jobs/{id}.",
)
async def create_job(
    file: UploadFile = File(..., description="Файл csv, xlsx, txt или docx"),
    language: Language = Form(..., description="ru или multi"),
    types: List[str] = Form(..., description="Выбранные типы анализа: sentiment, ner, emotion"),
):
    type_list = parse_types(types)
    name = file.filename or "file"
    try:
        texts = extract_texts(name, await file.read())
    except AnalysisError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)
    return Job(name, texts, language.value, type_list).to_dict()


@router.get("/jobs/{job_id}", response_model=JobStatus, response_model_exclude_none=True, summary="Состояние обработки")
def job_status(job_id: str):
    return get_job(job_id).to_dict()


@router.post("/jobs/{job_id}/pause", response_model=JobStatus, response_model_exclude_none=True, summary="Пауза")
def pause_job(job_id: str):
    job = get_job(job_id)
    job.pause()
    return job.to_dict()


@router.post("/jobs/{job_id}/resume", response_model=JobStatus, response_model_exclude_none=True, summary="Продолжить")
def resume_job(job_id: str):
    job = get_job(job_id)
    job.resume()
    return job.to_dict()


@router.post("/jobs/{job_id}/cancel", response_model=JobStatus, response_model_exclude_none=True, summary="Отменить")
def cancel_job(job_id: str):
    job = get_job(job_id)
    job.cancel()
    return job.to_dict()
