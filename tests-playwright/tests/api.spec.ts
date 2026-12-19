import { test, expect, APIRequestContext } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api/v1';
test.describe.configure({ timeout: 180_000 }); 

const LABELS = { // метки, которые могут вернуть модели (требования и models.py)
    sentiment: ['negative', 'neutral', 'positive'],
    emotion_ru: ['no_emotion', 'joy', 'sadness', 'surprise', 'fear', 'anger'],
    emotion_multi: ['anger', 'disgust', 'fear', 'joy', 'neutral', 'sadness', 'surprise'],
    ner: ['PER', 'LOC', 'ORG', 'MISC'],
};

const MODELS = { // какая модель на какой тип и язык, раздел 1 требований
    'sentiment-ru': 'sentiment-rubert-tiny-ru',
    'sentiment-multi': 'sentiment-xlmr-multi',
    'emotion-ru': 'emotion-rubert-tiny2-cedr-ru',
    'emotion-multi': 'emotion-mdeberta-multi',
    'ner-ru': 'ner-wikineural-multi',
    'ner-multi': 'ner-wikineural-multi',
};

const NORMAL = 'Сегодня я не взял с собой зонт перед выходом на улицу, я весь промок. Придя на работу, босс отправил меня домой. Я не получу оплату этого рабочего дня.';

function analyze(request: APIRequestContext, text: string, language: string, types: string[]) { // запрос на анализ текста
    return request.post(API + '/analyze/text', { data: { text: text, language: language, types: types } });
}

function analyzeFile(request: APIRequestContext, name: string, content: string, types: string, output = 'json') { // запрос на анализ файла
    return request.post(API + '/analyze/file?output=' + output, {
        multipart: {
            file: { name: name, mimeType: 'text/plain', buffer: Buffer.from(content, 'utf-8') },
            language: 'ru',
            types: types, // несколько типов через запятую
        },
    });
}

// Типы анализа

test('API - список типов анализа', async ({ request }) => {
    const response = await request.get(API + '/analysis-types');
    await expect(response).toBeOK();

    const body = await response.json();
    expect(body.items.map((i: any) => i.id)).toEqual(['sentiment', 'ner', 'emotion']); // три карточки как в дизайне
    for (const item of body.items) {
        for (const field of ['title', 'description', 'image', 'example_text', 'example_result_label', 'example_result']) {
            expect(item[field], item.id + ': ' + field).toBeTruthy(); // ни одно поле не пустое
        }
    }
});

// Ввод

test('TC - 001 пустой текст', async ({ request }) => {
    const response = await analyze(request, '', 'ru', ['emotion']);
    expect(response.status()).toBe(422);
});

test('TC - 002 только пробелы', async ({ request }) => {
    const response = await analyze(request, '        ', 'ru', ['emotion']);
    expect(response.status()).toBe(422);
});

test('TC - 003 произвольный текст', async ({ request }) => {
    const texts = ['1234567890', '!@#$%^&*()_+{}:"<>?[];\',./', 'Гора кот веревка стол арбуз. Нефрит бегемот окно быстрый', '今天我忘了带伞，全身都湿透了'];

    for (const text of texts) {
        const response = await analyze(request, text, 'ru', ['emotion']);
        await expect(response, text).toBeOK(); // ввод это ввод, ошибки быть не должно

        const body = await response.json();
        expect(LABELS.emotion_ru).toContain(body.results[0].scores[0].label);
    }
});

// Содержание текста

test('TC - 101 нормальный текст', async ({ request }) => {
    const response = await analyze(request, 'Я так рад', 'ru', ['emotion']);
    await expect(response).toBeOK();

    const body = await response.json();
    expect(body.results[0].scores[0].label).toBe('joy'); // самая вероятная эмоция
});

test('TC - 102 нецензурный текст', async ({ request }) => {
    const response = await analyze(request, 'Сука, я сегодня забыл зонт дома и промок как петух. Тупой босс отправил меня домой и сказал, что оплаты не будет сегодня. Урод ебанный.', 'ru', ['emotion']);
    await expect(response).toBeOK(); // мат как обычный текст

    const body = await response.json();
    expect(LABELS.emotion_ru).toContain(body.results[0].scores[0].label);
});

// Язык

test('TC - 201 английский текст', async ({ request }) => {
    const response = await analyze(request, 'I am so happy today, this is the best day of my life!', 'multi', ['emotion']);
    await expect(response).toBeOK();

    const body = await response.json();
    const scores = body.results[0].scores;
    expect(body.results[0].model).toBe(MODELS['emotion-multi']);
    expect(LABELS.emotion_multi).toContain(scores[0].label.toLowerCase());
    expect(scores[0].label.toLowerCase()).toBe('joy'); // на явно радостном тексте первой должна быть радость
    expect(scores[0].score).toBeGreaterThan(scores[scores.length - 1].score); // оценки не все одинаковые
});

test('API - неизвестный язык', async ({ request }) => {
    const response = await analyze(request, NORMAL, 'de', ['emotion']);
    expect(response.status()).toBe(422);
});

// Длина текста

test('TC - 304 текст длиннее лимита модели', async ({ request }) => {
    const longText = (NORMAL + ' ').repeat(80); // +- 12 000 символов b больше 512 токенов
    const response = await analyze(request, longText, 'ru', ['emotion', 'ner']);
    await expect(response).toBeOK(); // текст не отклоняется, а режется на блоки

    const body = await response.json();
    expect(body.text_length).toBe(longText.length);
    expect(body.chunks).toBeGreaterThan(1);
});

test('TC - 305 длинный текст в пределах лимита', async ({ request }) => {
    const response = await analyze(request, NORMAL, 'ru', ['emotion']);
    await expect(response).toBeOK();

    const body = await response.json();
    expect(body.chunks).toBe(1); // короткий текст не режется
});

// Выбор типа анализа

test('TC - 401 не выбран тип анализа', async ({ request }) => {
    const response = await analyze(request, NORMAL, 'ru', []);
    expect(response.status()).toBe(422);
});

test('API - неизвестный тип анализа', async ({ request }) => {
    const response = await analyze(request, NORMAL, 'ru', ['toxicity']);
    expect(response.status()).toBe(422);
});

test('TC - 402 все типы на обоих языках', async ({ request }) => {
    const texts = { ru: NORMAL, multi: 'I forgot my umbrella today and got completely soaked.' };

    for (const language of ['ru', 'multi'] as const) {
        const response = await analyze(request, texts[language], language, ['sentiment', 'emotion', 'ner']);
        await expect(response, language).toBeOK();

        const body = await response.json();
        expect(body.results.map((r: any) => r.type)).toEqual(['sentiment', 'emotion', 'ner']); // результат по каждому выбранному типу
        for (const result of body.results) {
            expect(result.model).toBe(MODELS[(result.type + '-' + language) as keyof typeof MODELS]); // модель как в требованиях
        }
    }
});

test('TC - 403 повторный анализ того же текста', async ({ request }) => {
    const first = await (await analyze(request, NORMAL, 'ru', ['emotion'])).json();
    const second = await (await analyze(request, NORMAL, 'ru', ['emotion'])).json();

    expect(second.results[0].scores).toEqual(first.results[0].scores); // модель отвечает одинаково
});

// Отображение результата

test('TC - 501 метки с оценками', async ({ request }) => {
    const response = await analyze(request, NORMAL, 'ru', ['sentiment']);
    const body = await response.json();
    const scores = body.results[0].scores;

    expect(scores.map((s: any) => s.label).sort()).toEqual([...LABELS.sentiment].sort()); // три метки на месте
    for (const s of scores) {
        expect(s.score).toBeGreaterThanOrEqual(0);
        expect(s.score).toBeLessThanOrEqual(1);
    }
    for (let i = 1; i < scores.length; i++) {
        expect(scores[i - 1].score).toBeGreaterThanOrEqual(scores[i].score); // по убыванию
    }
});

test('TC - 502 найденные сущности', async ({ request }) => {
    const text = 'Вчера Иван Петров прилетел из Москвы в Томск на конференцию.';
    const response = await analyze(request, text, 'ru', ['ner']);
    const body = await response.json();
    const entities = body.results[0].entities;

    expect(entities.length).toBeGreaterThan(0);
    for (const e of entities) {
        expect(LABELS.ner).toContain(e.entity);
        expect(text.slice(e.start, e.end)).toBe(e.word); // позиция указывает ровно на это слово
    }
    expect(entities.map((e: any) => e.word)).toContain('Иван Петров');
});

test('TC - 503 в тексте нет сущностей', async ({ request }) => {
    const response = await analyze(request, 'Сегодня хорошая погода, и мне хочется гулять.', 'ru', ['ner']);
    await expect(response).toBeOK(); // пустой рез не ошибка

    const body = await response.json();
    expect(body.results[0].entities).toEqual([]);
});

// Анализ файла

test('API - файл txt', async ({ request }) => {
    const response = await analyzeFile(request, 'test.txt', 'Анна Петрова рада.\n\nИван грустит.\n', 'sentiment,ner');
    await expect(response).toBeOK();

    const body = await response.json();
    expect(body.texts_count).toBe(2); // пустая строка пропущена
    expect(body.rows.length).toBe(2);
    expect(body.summary.map((s: any) => s.type)).toEqual(['sentiment', 'ner']); // итог по каждому типу
    expect(body.extracted_text).toBe('Анна Петрова рада.\nИван грустит.');
});

test('API - файл csv с заголовком', async ({ request }) => {
    const response = await analyzeFile(request, 'test.csv', 'text\nПервый отзыв\nВторой отзыв\n', 'emotion');
    await expect(response).toBeOK();

    const body = await response.json();
    expect(body.texts_count).toBe(2); // строка заголовка не анализируется
});

test('API - выгрузка результата в csv', async ({ request }) => {
    const response = await analyzeFile(request, 'test.txt', 'Первый отзыв\nВторой отзыв', 'sentiment', 'csv');
    await expect(response).toBeOK();
    expect(response.headers()['content-type']).toContain('text/csv');

    const lines = (await response.text()).replace(/^﻿/, '').trim().split(/\r?\n/); // убираем BOM
    expect(lines[0]).toBe('text,sentiment');
    expect(lines.length).toBe(3); // заголовок и две строки
});

test('TC - 302 неподдерживаемый формат файла', async ({ request }) => {
    const response = await analyzeFile(request, 'picture.png', 'не текст', 'sentiment');
    expect(response.status()).toBe(415);
});

test('API - файл без текста', async ({ request }) => {
    const response = await analyzeFile(request, 'empty.txt', '\n   \n', 'sentiment');
    expect(response.status()).toBe(422);
});// в установщик (Было у глеба вроде как)
