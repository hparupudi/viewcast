"""Runtime configuration, read from environment variables or a .env file."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BACKEND_DIR / "models"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        protected_namespaces=(),
    )

    # --- YouTube Data API v3 -------------------------------------------------
    youtube_api_key: str = ""
    youtube_api_base: str = "https://www.googleapis.com/youtube/v3"
    youtube_timeout_seconds: float = 8.0

    # --- Model artefacts -----------------------------------------------------
    # Drop the files in backend/models/ or point these at absolute paths.
    cnn_weights_path: Path = MODELS_DIR / "efficientnet_b7_views.pth"
    text_checkpoint_path: Path = MODELS_DIR / "xlmr_text_views"
    catboost_model_path: Path = MODELS_DIR / "catboost_final.pkl"

    text_base_model: str = "FacebookAI/xlm-roberta-base"
    text_max_length: int = 512

    num_classes: int = 9
    cnn_frozen_layers: int = 6
    classifier_dropout: float = 0.7

    # Ensemble weight applied to the CNN probabilities.
    ensemble_weight: float = 0.871

    # --- Behaviour -----------------------------------------------------------
    # Load all three models during startup rather than on the first request.
    # Constructing EfficientNet-B7 and XLM-RoBERTa takes long enough that a
    # cold first prediction looks like a hang.
    preload_models: bool = True

    device: str = "cpu"

    # In production the frontend is on a different origin than the API, so the
    # dev proxy no longer hides CORS. Set CORS_ORIGINS to your deployed
    # frontend URL as a comma-separated list, e.g.
    #   CORS_ORIGINS=https://viewcast.vercel.app
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def allowed_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
