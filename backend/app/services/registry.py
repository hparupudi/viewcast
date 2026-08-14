"""Loads the three models once and keeps them warm.

By default `main.py` warms all of them during startup so the first prediction
is not paying for a cold load. They stay lazily loadable so a model that fails
to warm can still be retried on the next request, and every failure is reported
as a readable message rather than a stack trace.
"""

import threading

from ..config import get_settings
from . import cnn_model, final_model, text_model


class ModelUnavailable(Exception):
    """A weight file is missing or failed to load."""


class ModelRegistry:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._cnn = None
        self._text = None
        self._tokenizer = None
        self._catboost = None
        self._errors: dict[str, str] = {}

    # --- individual loaders -------------------------------------------------

    def cnn(self):
        with self._lock:
            if self._cnn is None:
                self._cnn = self._load("thumbnail", cnn_model.load_model)
            return self._cnn

    def text(self):
        with self._lock:
            if self._text is None:
                self._text = self._load("text", text_model.load_model)
            return self._text

    def tokenizer(self):
        with self._lock:
            if self._tokenizer is None:
                self._tokenizer = self._load("tokenizer", text_model.load_tokenizer)
            return self._tokenizer

    def catboost(self):
        with self._lock:
            if self._catboost is None:
                self._catboost = self._load("catboost", final_model.load_model)
            return self._catboost

    def _load(self, name: str, loader):
        try:
            model = loader()
            self._errors.pop(name, None)
            return model
        except Exception as exc:
            message = str(exc)
            self._errors[name] = message
            raise ModelUnavailable(message) from exc

    # --- status -------------------------------------------------------------

    def status(self) -> dict:
        """Which artefacts are on disk, for /api/health."""
        settings = get_settings()
        return {
            "thumbnail_weights": {
                "path": str(settings.cnn_weights_path),
                "present": settings.cnn_weights_path.exists(),
                "loaded": self._cnn is not None,
            },
            "text_checkpoint": {
                "path": str(settings.text_checkpoint_path),
                "present": settings.text_checkpoint_path.exists(),
                "loaded": self._text is not None,
            },
            "catboost_model": {
                "path": str(settings.catboost_model_path),
                "present": settings.catboost_model_path.exists(),
                "loaded": self._catboost is not None,
            },
            "youtube_api_key_set": bool(settings.youtube_api_key),
            "errors": dict(self._errors),
        }

    def all_present(self) -> bool:
        settings = get_settings()
        return (
            settings.cnn_weights_path.exists()
            and settings.text_checkpoint_path.exists()
            and settings.catboost_model_path.exists()
        )

    def warm(self) -> list[str]:
        """Load everything up front. Returns the failures, if any."""
        failures: list[str] = []
        for name, loader in (
            ("thumbnail model", self.cnn),
            ("tokenizer", self.tokenizer),
            ("text model", self.text),
            ("CatBoost model", self.catboost),
        ):
            try:
                loader()
            except ModelUnavailable as exc:
                failures.append(f"{name}: {exc}")
        return failures


registry = ModelRegistry()
