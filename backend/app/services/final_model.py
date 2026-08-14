"""The CatBoost model that makes the final call from the stacked features."""

import pickle
from pathlib import Path

import pandas as pd

from ..config import get_settings
from .ensemble import CATEGORICAL_COLUMNS


def load_model(model_path: Path | None = None):
    settings = get_settings()
    path = Path(model_path or settings.catboost_model_path)

    if not path.exists():
        raise FileNotFoundError(
            f"CatBoost model not found at {path}. "
            "Drop the .pkl file there or set CATBOOST_MODEL_PATH in backend/.env."
        )

    try:
        import joblib

        return joblib.load(path)
    except Exception:
        # joblib handles most pickles, but fall back to plain pickle for files
        # written with pickle.dump directly.
        with open(path, "rb") as handle:
            return pickle.load(handle)


def predict(model, features: pd.DataFrame) -> int:
    """Returns the predicted decade class as a plain int."""
    frame = features.copy()

    # CatBoost wants categorical columns as strings, never NaN.
    for column in CATEGORICAL_COLUMNS:
        if column in frame.columns:
            frame[column] = frame[column].fillna("Unknown").astype(str)

    prediction = model.predict(frame)

    # CatBoostClassifier.predict returns shape (n,) or (n, 1) depending on how
    # the labels were passed at fit time.
    flat = pd.Series(prediction.ravel() if hasattr(prediction, "ravel") else prediction)
    return int(flat.iloc[0])
