import { test, expect, _electron as electron, ElectronApplication, Page } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';

const EXE = process.env.TA_EXE ?? path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Text Analysis', 'Text Analysis.exe');
const TEXT = 'Вчера Иван Петров прилетел из Москвы в Томск на конференцию в ТПУ.';
const TYPES = ['Тональность', 'Имена и названия', 'Эмоции'];

type DownloadItem = { getFilename(): string; setSavePath(path: string): void };

let app: ElectronApplication;
let window: Page;

test.describe.configure({ mode: 'serial', timeout: 300_000 });

test.beforeAll(async () => {
    app = await electron.launch({ executablePath: EXE });
    window = await app.firstWindow();
});

test.afterAll(async () => {
    await app?.close();
});

test('Критический путь - анализ текста тремя типами и скачивание результата', async ({}, testInfo) => {
    const screenshot = async (name: string) => {
        await testInfo.attach(name, { body: await window.screenshot(), contentType: 'image/png' });
    };

    await test.step('1. Открыть приложение и дождаться карточек', async () => {
        for (const title of TYPES) {
            await expect(window.getByRole('heading', { name: title })).toBeVisible({ timeout: 120_000 });
        }
        await screenshot('1 карточки');
    });

    await test.step('2. Выбрать все три типа анализа', async () => {
        for (const title of TYPES) {
            const card = window.locator('.type-card', { hasText: title });
            await card.click();
            await expect(card).toHaveClass(/selected/);
        }
        await screenshot('2 выбраны типы');
    });

    await test.step('3. Ввести текст и запустить анализ', async () => {
        await window.getByRole('textbox').fill(TEXT);
        await window.getByRole('button', { name: 'Запустить анализ' }).click();
        await expect(window.getByRole('heading', { name: 'Результат анализа' })).toBeVisible();
    });

    await test.step('4. Дождаться результата', async () => {
        await expect(window.getByRole('button', { name: 'Скачать результат' })).toBeVisible({ timeout: 180_000 });

        const card = (title: string) => window.locator('.result-card', { hasText: title });
        await expect(card('Тональность')).toContainText('%');
        await expect(card('Имена и названия')).toContainText('Иван Петров');
        await expect(card('Имена и названия')).toContainText('Томск');
        await expect(card('Эмоции')).toContainText('%');
        await expect(window.locator('.result-text')).toContainText(TEXT);
        await screenshot('4 результат');
    });

    await test.step('5. Скачать результат в CSV', async () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ta-'));
        await app.evaluate(({ session }, dir) => {
            session.defaultSession.once('will-download', (_event: unknown, item: DownloadItem) => item.setSavePath(dir + '/' + item.getFilename()));
        }, folder);

        await window.getByRole('button', { name: 'Скачать результат' }).click();

        const file = path.join(folder, 'text_result.csv');
        await expect.poll(() => fs.existsSync(file) && fs.statSync(file).size > 0).toBe(true);

        const csv = fs.readFileSync(file, 'utf-8');
        expect(csv).toContain('Тип анализа,Метка,Значение');
        expect(csv).toContain('Иван Петров');
        await testInfo.attach('5 скачанный файл', { body: csv, contentType: 'text/plain' });
    });
});
