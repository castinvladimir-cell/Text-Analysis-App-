from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator
from app.schemas.analysis_type import AnalysisType


class Language(str, Enum):
    RU = "ru"  # русские модели
    MULTI = "multi"  # мультиязычные модели


class TextAnalysisRequest(BaseModel):
    text: str = Field(..., description="Текст для анализа, любой длины", examples=["Мне нравится дистанционное обучение"])
    language: Language = Field(..., description="ru для русских текстов, multi для текстов на разных языках", examples=["ru"])
    types: List[AnalysisType] = Field(..., min_length=1, description="Выбранные типы анализа, хотя бы один", examples=[["sentiment", "emotion"]])

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Текст пустой или состоит только из пробелов")
        return value

    @field_validator("types")
    @classmethod
    def types_unique(cls, value: List[AnalysisType]) -> List[AnalysisType]:  # без дублей
        return list(dict.fromkeys(value))


class LabelScore(BaseModel):
    label: str = Field(..., examples=["positive"])
    score: float = Field(..., description="Вероятность от 0 до 1", examples=[0.93])


class Entity(BaseModel):  # для ner
    entity: str = Field(..., description="Тип сущности: PER человек, LOC место, ORG организация, MISC прочее", examples=["PER"])
    word: str = Field(..., description="Как сущность написана в тексте", examples=["Анна Петрова"])
    start: int = Field(..., description="Позиция начала в тексте")
    end: int = Field(..., description="Позиция конца в тексте")
    score: float = Field(..., description="Уверенность модели от 0 до 1")


class TypeResult(BaseModel):
    type: AnalysisType
    model: str = Field(..., description="Модель, которая посчитала результат", examples=["sentiment-rubert-tiny-ru"])
    scores: Optional[List[LabelScore]] = Field(None, description="Для тональности и эмоций, по убыванию вероятности")
    entities: Optional[List[Entity]] = Field(None, description="Для имён и названий")


class TextAnalysisResponse(BaseModel):
    language: Language
    text_length: int = Field(..., description="Длина текста в символах")
    chunks: int = Field(..., description="На сколько блоков был разбит текст, 1 если текст короткий")
    results: List[TypeResult]


class LabelShare(BaseModel):
    label: str = Field(..., examples=["positive"])
    share: float = Field(..., description="Доля от 0 до 1", examples=[0.6])
    count: int = Field(..., description="Сколько текстов")


class EntityCount(BaseModel):
    word: str = Field(..., examples=["Анна Петрова"])
    entity: str = Field(..., examples=["PER"])
    count: int


class TypeSummary(BaseModel):  # итог по файлу
    type: AnalysisType
    model: str
    labels: Optional[List[LabelShare]] = Field(None, description="Для тональности и эмоций: доли главной метки по текстам")
    top_entities: Optional[List[EntityCount]] = Field(None, description="Для NER: самые частые сущности, до 10")


class FileRow(BaseModel):
    index: int = Field(..., description="Номер текста в файле, с 1")
    text: str
    results: List[TypeResult]


class FileAnalysisResponse(BaseModel):
    file_name: str
    language: Language
    texts_count: int = Field(..., description="Сколько текстов нашлось в файле")
    total_length: int = Field(..., description="Сколько символов во всех текстах")
    extracted_text: str = Field(..., description="Весь текст из файла")
    summary: List[TypeSummary] = Field(..., description="Общий итог по файлу")
    rows: List[FileRow] = Field(..., description="Результат по каждому тексту")


class JobStatus(BaseModel):  # фоновая обработка файла
    id: str
    file_name: str
    status: str = Field(..., description="running, paused, done, error или cancelled")
    done: int = Field(..., description="Сколько текстов уже обработано")
    total: int = Field(..., description="Сколько текстов в файле")
    eta_seconds: Optional[int] = Field(None, description="Примерно сколько секунд осталось, пока нет оценки будет null")
    error: Optional[str] = None
    result: Optional[FileAnalysisResponse] = Field(None, description="Появляется, когда status = done")
