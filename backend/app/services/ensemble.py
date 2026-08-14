"""Combine the two branches and assemble the CatBoost feature frame."""

import pandas as pd
import torch

from ..config import get_settings

NUM_CLASSES = 9

# Exact column order the CatBoost model expects. CatBoost matches features by
# position when handed a bare DataFrame, so this list is load-bearing: reorder
# it and the final prediction silently becomes nonsense.
COLUMN_ORDER = [
    "Channel Age",
    "Category",
    "Location",
    "Channel Views",
    "Channel Subscribers",
    "Channel Video Count",
    "Video Age (Years)",
    "Duration (Minutes)",
    "View Predictions",
    *[f"View Pred Logit {i}" for i in range(NUM_CLASSES)],
    "Text Prediction",
    *[f"Text Pred Logit {i}" for i in range(NUM_CLASSES)],
    "Average Pred",
    # The probability columns interleave CNN and text, pair by pair.
    *[
        col
        for i in range(NUM_CLASSES)
        for col in (f"View Pred Prob {i}", f"Text Pred Prob {i}")
    ],
]

CATEGORICAL_COLUMNS = ["Category", "Location"]


def weighted_average(
    cnn_logits: torch.Tensor, text_logits: torch.Tensor
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    """Blend the branches in probability space.

    Softmaxing before the weighted sum (rather than averaging raw logits) keeps
    both branches on a comparable 0–1 scale, so the weight means what it looks
    like it means. Returns (cnn_prob, text_prob, avg_prob, avg_pred).
    """
    weight = get_settings().ensemble_weight

    cnn_prob = torch.softmax(cnn_logits, dim=1)
    text_prob = torch.softmax(text_logits, dim=1)
    avg_prob = weight * cnn_prob + (1 - weight) * text_prob
    avg_pred = torch.argmax(avg_prob, dim=1)

    return cnn_prob, text_prob, avg_prob, avg_pred


def build_feature_frame(
    *,
    channel_age: float,
    category: str,
    location: str,
    channel_views: int,
    channel_subscribers: int,
    channel_video_count: int,
    video_age_years: float,
    duration_minutes: float,
    cnn_logits: torch.Tensor,
    text_logits: torch.Tensor,
    cnn_prob: torch.Tensor,
    text_prob: torch.Tensor,
    avg_pred: torch.Tensor,
) -> pd.DataFrame:
    """One row per video, columns in COLUMN_ORDER."""
    cnn_pred = torch.argmax(cnn_logits, dim=1)
    text_pred = torch.argmax(text_logits, dim=1)
    rows = cnn_logits.shape[0]

    data: dict[str, list] = {
        "Channel Age": [float(channel_age)] * rows,
        "Category": [str(category)] * rows,
        "Location": [str(location)] * rows,
        "Channel Views": [int(channel_views)] * rows,
        "Channel Subscribers": [int(channel_subscribers)] * rows,
        "Channel Video Count": [int(channel_video_count)] * rows,
        "Video Age (Years)": [float(video_age_years)] * rows,
        "Duration (Minutes)": [float(duration_minutes)] * rows,
        "View Predictions": cnn_pred.tolist(),
        "Text Prediction": text_pred.tolist(),
        "Average Pred": avg_pred.tolist(),
    }

    for i in range(NUM_CLASSES):
        data[f"View Pred Logit {i}"] = cnn_logits[:, i].tolist()
        data[f"Text Pred Logit {i}"] = text_logits[:, i].tolist()
        data[f"View Pred Prob {i}"] = cnn_prob[:, i].tolist()
        data[f"Text Pred Prob {i}"] = text_prob[:, i].tolist()

    frame = pd.DataFrame(data)
    return frame[COLUMN_ORDER]
