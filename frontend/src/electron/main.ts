import { app, BrowserWindow, dialog } from "electron";
import { execFile, spawn, type ChildProcess } from "child_process";
import fs from "fs";
import path from "path";

const isDev = process.env.NODE_ENV === "development";
// Должен совпадать с server.port в vite.config.ts
const DEV_SERVER_URL = "http://localhost:5123";
// порт из app/core/config.py
const HEALTH_URL = "http://127.0.0.1:8000/api/v1/health";

let backend: ChildProcess | null = null;

async function backendIsUp() {
  try {
    const response = await fetch(HEALTH_URL);
    return response.ok;
  } catch {
    return false;
  }
}

function backendDir() {
  return app.isPackaged ? path.join(process.resourcesPath, "backend") : path.resolve(app.getAppPath(), "..");
}

// в установщике свой python (scripts/prepare-python.mjs), при разработке python из .venv
function findPython() {
  const candidates: string[] = [];
  if (process.env.TA_PYTHON) candidates.push(process.env.TA_PYTHON);
  if (app.isPackaged) {
    const bundled = path.join(process.resourcesPath, "python");
    candidates.push(process.platform === "win32" ? path.join(bundled, "python.exe") : path.join(bundled, "bin", "python3"));
  }
  try {
    const config = JSON.parse(fs.readFileSync(path.join(app.getAppPath(), "dist-electron", "backend.json"), "utf-8"));
    if (config.python) candidates.push(config.python);
  } catch {
    // в dev режиме файла нет
  }
  const venv = path.resolve(app.getAppPath(), "..", ".venv");
  candidates.push(process.platform === "win32" ? path.join(venv, "Scripts", "python.exe") : path.join(venv, "bin", "python"));
  return candidates.find((p) => fs.existsSync(p)) ?? "python";
}

// чужие PYTHONHOME и PYTHONPATH на компьютере пользователя могут сломать встроенный python
function cleanEnv() {
  const env = { ...process.env };
  delete env.PYTHONHOME;
  delete env.PYTHONPATH;
  return env;
}

// модели скачивает установщик в resources/models (installer.nsh, download_models.py)
function modelsEnv(): Record<string, string> {
  if (!app.isPackaged) return {};
  const dir = path.join(process.resourcesPath, "models");
  const env: Record<string, string> = { HF_HOME: dir };
  if (fs.existsSync(path.join(dir, "ready"))) {
    env.HF_HUB_OFFLINE = "1"; // всё скачано, в интернет не ходим
  }
  return env;
}

async function startBackend() {
  if (await backendIsUp()) return; // уже запущен руками

  const dir = backendDir();
  const python = findPython();
  const log = fs.createWriteStream(path.join(app.getPath("userData"), "backend.log"), { flags: "w" });
  log.write(`python: ${python}\nbackend: ${dir}\nmodels: ${modelsEnv().HF_HOME ?? "кэш пользователя"}\n\n`);

  backend = spawn(python, ["run.py"], {
    cwd: dir,
    env: { ...cleanEnv(), ...modelsEnv(), PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8", PYTHONNOUSERSITE: "1" },
    windowsHide: true,
  });
  backend.stdout?.pipe(log);
  backend.stderr?.pipe(log);

  backend.on("error", (error) => {
    dialog.showErrorBox(
      "Не удалось запустить сервер анализа",
      `${error.message}\n\nPython: ${python}\nПапка бэкенда: ${dir}\n\nМожно указать путь к python.exe в переменной окружения TA_PYTHON.`,
    );
  });
  backend.on("exit", (code) => {
    log.write(`\nбэкенд завершился с кодом ${code}\n`);
    backend = null;
  });
}

function stopBackend() {
  if (!backend?.pid) return;
  if (process.platform === "win32") {
    execFile("taskkill", ["/pid", String(backend.pid), "/T", "/F"]); // /T убивает и дочерние
  } else {
    backend.kill();
  }
  backend = null;
}

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    title: "Text Analysis",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    // Vite может стартовать позже Electron — пробуем снова, пока сервер не поднимется
    mainWindow.webContents.on("did-fail-load", () => {
      setTimeout(() => mainWindow.loadURL(DEV_SERVER_URL), 500);
    });
    mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    mainWindow.removeMenu();
    mainWindow.loadFile(path.join(app.getAppPath(), "dist-react", "index.html"));
  }
}

app.whenReady().then(() => {
  startBackend();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", stopBackend);
