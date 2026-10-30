import sys
from pathlib import Path
import uvicorn

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

if __name__ == "__main__":
    uvicorn.run("main:app", app_dir=str(ROOT_DIR / "fastapi"), host="0.0.0.0", port=8000, reload=True)

