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

# Which Gemini model writes the recommendation reasons. Google renames models
# now and then; if reasons stop showing as AI, check the model list at
# https://ai.google.dev/gemini-api/docs/models and update this in .env.
AI_MODEL = os.getenv("AI_MODEL", "gemini-3.5-flash-lite")
