from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class AnalysisType(str, Enum):
    SENTIMENT = "sentiment"
    NER = "ner"
    EMOTION = "emotion"


class AnalysisTypeInfo(BaseModel):  # карточка
    id: AnalysisType = Field(..., description="Тип анализа", examples=["sentiment"])
    title: str = Field(..., description="Название карточки", examples=["Тональность"])
    description: str = Field(..., description="Короткое описание под названием")
    image: str = Field(..., description="Путь к картинке карточки во фронте", examples=["/models/sentiment.png"])
    example_text: str = Field(..., description="Текст примера")
    example_result_label: str = Field(..., description="Подпись к результату примера", examples=["Тональность текста"])
    example_result: str = Field(..., description="Результат примера одной строкой", examples=["Положительная"])
    example_scores: Optional[List[dict]] = Field(None, description="Пример в том же виде, что scores в ответе анализа")
    example_entities: Optional[List[dict]] = Field(None, description="Пример в том же виде, что entities в ответе анализа")


class AnalysisTypeListResponse(BaseModel):
    items: List[AnalysisTypeInfo] = Field(..., description="Список типов анализа")
