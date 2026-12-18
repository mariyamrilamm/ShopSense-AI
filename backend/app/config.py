import os
from pydantic_settings import BaseSettings
from pydantic import Field, field_validator
from typing import List, Literal

class Settings(BaseSettings):
    APP_NAME: str = "ShopSense AI"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    
    # Database: Supports PostgreSQL or falls back seamlessly to SQLite for local development
    _BASE_DIR: str = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(_BASE_DIR, 'shopsense.db')}")
    
    # Security
    ADMIN_PASSWORD: str = os.getenv("ADMIN_PASSWORD", "admin123")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "shopsense-ai-super-secret-production-key-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Cloudinary Integration
    CLOUDINARY_CLOUD_NAME: str = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY: str = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: str = os.getenv("CLOUDINARY_API_SECRET", "")
    
    # External AI & Try-on APIs
    TRY_ON_ENABLED: Literal[False] = False
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
    GEMINI_FALLBACK_MODEL: str = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-flash-lite-latest")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    FASHN_API_KEY: str = os.getenv("FASHN_API_KEY", "")
    FAL_KEY: str = os.getenv("FAL_KEY", "")
    REPLICATE_API_TOKEN: str = os.getenv("REPLICATE_API_TOKEN", "")
    HF_TOKEN: str = os.getenv("HF_TOKEN", "")
    VTON_API_KEY: str = os.getenv("VTON_API_KEY", "")
    VTON_API_URL: str = os.getenv("VTON_API_URL", "")
    
    # File Uploads Local Storage Fallback
    UPLOAD_DIR: str = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
    STOCKOUT_CHECK_INTERVAL_SECONDS: int = int(os.getenv("STOCKOUT_CHECK_INTERVAL_SECONDS", "300"))
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ]

    @field_validator("TRY_ON_ENABLED", mode="before")
    @classmethod
    def enforce_try_on_disabled(cls, value):
        if value is False or (isinstance(value, str) and value.strip().lower() in {"false", "0", "no", "off"}):
            return False
        raise ValueError("TRY_ON_ENABLED must remain false")

    class Config:
        env_file = (
            os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"),
            ".env"
        )
        extra = "allow"

settings = Settings()
