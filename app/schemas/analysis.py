from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator
from app.schemas.analysis_type import AnalysisType


class Language(str, Enum):  # языки, которые выбирает пользователь
    RU = "ru"
    EN = "en"


class TextAnalysisRequest(BaseModel):  # что фронт присылает на анализ текста
    text: str = Field(..., description="Текст для анализа, любой длины", examples=["Мне нравится дистанционное обучение"])
    language: Language = Field(..., description="Язык текста", examples=["ru"])
    types: List[AnalysisType] = Field(..., min_length=1, description="Выбранные типы анализа, хотя бы один", examples=[["sentiment", "emotion"]])

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:  # пустой текст или одни пробелы не пропускаем
        if not value.strip():
            raise ValueError("Текст пустой или состоит только из пробелов")
        return value

    @field_validator("types")
    @classmethod
    def types_unique(cls, value: List[AnalysisType]) -> List[AnalysisType]:  # повторы типов убираем, порядок сохраняем
        return list(dict.fromkeys(value))


class LabelScore(BaseModel):  # одна метка с вероятностью (тональность, эмоции)
    label: str = Field(..., examples=["positive"])
    score: float = Field(..., description="Вероятность от 0 до 1", examples=[0.93])


class Entity(BaseModel):  # одна найденная сущность (NER)
    entity: str = Field(..., description="Тип сущности: PER человек, LOC место, ORG организация, MISC прочее", examples=["PER"])
    word: str = Field(..., description="Как сущность написана в тексте", examples=["Анна Петрова"])
    start: int = Field(..., description="Позиция начала в тексте")
    end: int = Field(..., description="Позиция конца в тексте")
    score: float = Field(..., description="Уверенность модели от 0 до 1")


class TypeResult(BaseModel):  # результат по одному типу анализа
    type: AnalysisType
    model: str = Field(..., description="Модель, которая посчитала результат", examples=["sentiment-rubert-tiny-ru"])
    scores: Optional[List[LabelScore]] = Field(None, description="Для тональности и эмоций, по убыванию вероятности")
    entities: Optional[List[Entity]] = Field(None, description="Для имён и названий")


class TextAnalysisResponse(BaseModel):  # ответ на анализ текста
    language: Language
    text_length: int = Field(..., description="Длина текста в символах")
    chunks: int = Field(..., description="На сколько блоков был разбит текст, 1 если текст короткий")
    results: List[TypeResult]


class LabelShare(BaseModel):  # доля текстов с этой меткой в файле
    label: str = Field(..., examples=["positive"])
    share: float = Field(..., description="Доля от 0 до 1", examples=[0.6])
    count: int = Field(..., description="Сколько текстов")


class EntityCount(BaseModel):  # сколько раз сущность встретилась в файле
    word: str = Field(..., examples=["Анна Петрова"])
    entity: str = Field(..., examples=["PER"])
    count: int


class TypeSummary(BaseModel):  # общий итог по одному типу анализа
    type: AnalysisType
    model: str
    labels: Optional[List[LabelShare]] = Field(None, description="Для тональности и эмоций: доли главной метки по текстам")
    top_entities: Optional[List[EntityCount]] = Field(None, description="Для NER: самые частые сущности, до 10")


class FileRow(BaseModel):  # один текст из файла и его результат
    index: int = Field(..., description="Номер текста в файле, с 1")
    text: str
    results: List[TypeResult]


class FileAnalysisResponse(BaseModel):  # ответ на анализ файла
    file_name: str
    language: Language
    texts_count: int = Field(..., description="Сколько текстов нашлось в файле")
    total_length: int = Field(..., description="Сколько символов во всех текстах")
    extracted_text: str = Field(..., description="Текст из файла для блока «Текст из файла»")
    summary: List[TypeSummary] = Field(..., description="Общий итог по файлу")
    rows: List[FileRow] = Field(..., description="Результат по каждому тексту")
