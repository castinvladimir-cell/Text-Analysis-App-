from app.schemas.analysis_type import AnalysisType, AnalysisTypeInfo

ANALYSIS_TYPES = [  # тексты карточек взяты из фронта и дизайна
    AnalysisTypeInfo(
        id=AnalysisType.SENTIMENT,
        title="Анализ тональности",
        description="Определяет эмоциональную окраску текста: положительную, отрицательную или нейтральную",
        image="/models/sentiment.png",
        example_text="«Мне нравится дистанционное обучение. Теперь проще совмещать учебу с работой»",
        example_result_label="Тональность текста",
        example_result="Положительная",
    ),
    AnalysisTypeInfo(
        id=AnalysisType.NER,
        title="Имена и названия в тексте",
        description="Находит упоминания людей, организаций и географических объектов",
        image="/models/ner.png",
        example_text="«Анна Петрова представила результаты исследования в МГУ в Москве»",
        example_result_label="Найденные имена и названия",
        example_result="Анна Петрова, МГУ, Москва",
    ),
    AnalysisTypeInfo(
        id=AnalysisType.EMOTION,
        title="Анализ эмоций",
        description="Определяет выраженные в тексте эмоции, например радость, грусть, страх или гнев",
        image="/models/emotion.png",
        example_text="«Мне тревожно перед экзаменом, но я рад, что скоро всё закончится»",
        example_result_label="Найденные эмоции",
        example_result="Тревога, Радость",
    ),
]
