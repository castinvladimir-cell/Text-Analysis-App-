from app.schemas.analysis_type import AnalysisType, AnalysisTypeInfo

ANALYSIS_TYPES = [  # тексты и примеры из макета
    AnalysisTypeInfo(
        id=AnalysisType.SENTIMENT,
        title="Тональность",
        description="Определяет эмоциональную окраску текста: положительную, отрицательную или нейтральную",
        image="/models/sentiment.png",
        example_text="«Мне нравится дистанционное обучение. Теперь проще совмещать учёбу с работой»",
        example_result_label="Тональность текста",
        example_result="Положительная",
        example_scores=[
            {"label": "positive", "score": 0.67},
            {"label": "neutral", "score": 0.13},
            {"label": "negative", "score": 0.20},
        ],
    ),
    AnalysisTypeInfo(
        id=AnalysisType.NER,
        title="Имена и названия",
        description="Находит упоминания людей, организаций и географических объектов",
        image="/models/ner.png",
        example_text="«Анна Петрова представила результаты исследования в МГУ в Москве»",
        example_result_label="Найденные имена и названия",
        example_result="МГУ",
        example_entities=[
            {"entity": "ORG", "word": "МГУ", "start": 46, "end": 49, "score": 0.97},
        ],
    ),
    AnalysisTypeInfo(
        id=AnalysisType.EMOTION,
        title="Эмоции",
        description="Определяет выраженные в тексте эмоции, например радость, грусть, страх или гнев",
        image="/models/emotion.png",
        example_text="«Мне тревожно перед экзаменом, но я рад, что скоро всё закончится»",
        example_result_label="Найденные эмоции",
        example_result="Тревога",
        example_scores=[
            {"label": "Тревога", "score": 0.35},
        ],
    ),
]
