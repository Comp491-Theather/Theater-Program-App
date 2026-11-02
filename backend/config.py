import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

DATABASE_PATH = os.getenv(
    "DATABASE_PATH",
    str(BASE_DIR / "theater.db")
)

AI_API_KEY = os.getenv("AI_API_KEY", "")