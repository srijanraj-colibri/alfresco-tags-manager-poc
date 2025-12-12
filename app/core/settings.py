# app/core/settings.py
from pydantic_settings import BaseSettings
from pydantic import AnyHttpUrl, Field


class Settings(BaseSettings):
    HOST: str = "localhost"
    PORT: int = 8000
    
    # Alfresco base URL, e.g. http://localhost:8080
    ALFRESCO_BASE_URL: AnyHttpUrl = Field("http://localhost:8080", env="ALFRESCO_BASE_URL")

    # Path suffix for tags endpoint (defaults to the Alfresco REST path)
    TAGS_ENDPOINT: str = Field("/alfresco/api/-default-/public/alfresco/versions/1/tags", env="TAGS_ENDPOINT")

    # Default admin credentials (for dev only)
    ALFRESCO_USERNAME: str = Field("admin", env="ALFRESCO_USERNAME")
    ALFRESCO_PASSWORD: str = Field("admin", env="ALFRESCO_PASSWORD")

    # Defaults for listing
    TAGS_LIST_SKIP: int = Field(0, env="TAGS_LIST_SKIP")
    TAGS_LIST_LIMIT: int = Field(200, env="TAGS_LIST_LIMIT")

    # Default worker threads for fallback parallel POSTs
    DEFAULT_WORKERS: int = Field(8, env="DEFAULT_WORKERS")

    # Celery broker / backend (optional)
    CELERY_BROKER_URL: str = Field("redis://localhost:6379/0", env="CELERY_BROKER_URL")
    CELERY_RESULT_BACKEND: str = Field("redis://localhost:6379/1", env="CELERY_RESULT_BACKEND")

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


def get_settings() -> Settings:
    # optionally cache instance if you prefer (for performance)
    return Settings()
