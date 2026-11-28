from enum import Enum
from typing import List
from pydantic import BaseModel, Field


class AnalysisType(str, Enum):  # допустимые типы анализа
    SENTIMENT = "sentiment"  # тональность
    NER = "ner"  # имена и названия
    EMOTION = "emotion"  # эмоции


class AnalysisTypeInfo(BaseModel):  # одна карточка на экране выбора
    id: AnalysisType = Field(..., description="Тип анализа", examples=["sentiment"])
    title: str = Field(..., description="Название карточки", examples=["Анализ тональности"])
    description: str = Field(..., description="Короткое описание под названием")
    image: str = Field(..., description="Путь к картинке карточки во фронте", examples=["/models/sentiment.png"])
    example_text: str = Field(..., description="Исходный текст из блока «Пример анализа»")
    example_result_label: str = Field(..., description="Подпись к результату примера", examples=["Тональность текста"])
    example_result: str = Field(..., description="Результат примера", examples=["Положительная"])


class AnalysisTypeListResponse(BaseModel):  # ответ со всеми карточками
    items: List[AnalysisTypeInfo] = Field(..., description="Список типов анализа")
