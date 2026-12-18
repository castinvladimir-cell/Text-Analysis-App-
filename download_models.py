import os
import sys
from pathlib import Path

sys.stdout.reconfigure(errors="replace")
ROOT = Path(__file__).resolve().parent
models_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "models"
os.environ["HF_HOME"] = str(models_dir)
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
sys.path.insert(0, str(ROOT))

from app.services.ml import MODEL_FOR  # noqa: E402
from model_runner import load_pipeline  # noqa: E402

names = sorted(set(MODEL_FOR.values()))
failed = []
for i, name in enumerate(names, start=1):
    print(f"[{i}/{len(names)}] {name}", flush=True)
    try:
        load_pipeline(name, "cpu")
    except Exception as e:
        print(f"    failed: {e}", flush=True)
        failed.append(name)

if failed:
    print("Not downloaded: " + ", ".join(failed))
    sys.exit(1)
(models_dir / "ready").write_text("ok")
print("All models are ready")
