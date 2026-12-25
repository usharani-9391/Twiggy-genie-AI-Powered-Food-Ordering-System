import os
from pathlib import Path

from dotenv import load_dotenv


BACKEND_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_ROOT / ".env", override=False)


def _required_setting(name: str) -> str:
    value = os.getenv(name)
    if value is None or not value.strip():
        raise RuntimeError(f"Required setting {name} is missing")
    return value


SECRET_KEY = _required_setting("SECRET_KEY")
if len(SECRET_KEY) < 32:
    raise RuntimeError("SECRET_KEY must contain at least 32 characters")

DB_HOST = _required_setting("DB_HOST")
DB_USER = _required_setting("DB_USER")
DB_PASSWORD = _required_setting("DB_PASSWORD")
DB_NAME = _required_setting("DB_NAME")

try:
    DB_PORT = int(_required_setting("DB_PORT"))
except ValueError as error:
    raise RuntimeError("DB_PORT must be an integer") from error

if not 1 <= DB_PORT <= 65535:
    raise RuntimeError("DB_PORT must be between 1 and 65535")
