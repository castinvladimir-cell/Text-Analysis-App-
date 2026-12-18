import threading
import time
import uuid
from typing import Dict, List

from app.services.files import build_result
from app.services.ml import AnalysisError, analyze_text

jobs: Dict[str, "Job"] = {}


class Job:
    def __init__(self, file_name: str, texts: List[str], language: str, types: List[str]):
        self.id = uuid.uuid4().hex[:12]
        self.file_name = file_name
        self.texts = texts
        self.language = language
        self.types = types
        self.status = "running"
        self.rows: List[dict] = []
        self.times: List[float] = []  # сколько секунд ушло на каждый текст
        self.error = None
        self.result = None
        self._go = threading.Event()  # снят = пауза
        self._go.set()
        self._cancel = False
        jobs[self.id] = self
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        try:
            for i, text in enumerate(self.texts, start=1):
                self._go.wait()  # стоим, пока пауза
                if self._cancel:
                    self.status = "cancelled"
                    return
                started = time.perf_counter()
                result = analyze_text(text, self.language, self.types)
                self.times.append(time.perf_counter() - started)
                self.rows.append({"index": i, "text": text, "results": result["results"]})
            if self._cancel:
                return
            self.result = build_result(self.file_name, self.language, self.texts, self.rows, self.types)
            self.status = "done"
        except AnalysisError as e:
            self.status, self.error = "error", e.message
        except Exception as e:
            self.status, self.error = "error", f"Ошибка при обработке: {e}"

    def pause(self):
        if self.status == "running":
            self._go.clear()  # остановится после текущего текста
            self.status = "paused"

    def resume(self):
        if self.status == "paused":
            self.status = "running"
            self._go.set()

    def cancel(self):
        if self.status in ("running", "paused"):
            self._cancel = True
            self.status = "cancelled"
            self._go.set()

    def eta_seconds(self):
        if self.status not in ("running", "paused") or not self.times:
            return None
        # первый текст долгий из-за загрузки моделей, его не считаем, если есть другие
        sample = self.times[1:] if len(self.times) > 1 else self.times
        left = len(self.texts) - len(self.rows)
        return round(sum(sample) / len(sample) * left)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "file_name": self.file_name,
            "status": self.status,
            "done": len(self.rows),
            "total": len(self.texts),
            "eta_seconds": self.eta_seconds(),
            "error": self.error,
            "result": self.result,
        }
