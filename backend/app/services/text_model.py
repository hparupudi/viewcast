"""XLM-RoBERTa branch: title + description + tags, in, 9 decade logits out."""

from pathlib import Path

import pandas as pd
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

from ..config import get_settings


def build_texts(video_data: pd.DataFrame) -> pd.Series:
    """Concatenate the three text fields into one string per row.

    The section headers and blank lines are part of the format the model was
    trained on — changing the spacing changes the tokenisation, so leave it be.
    """
    return (
        "Title:\n" + video_data["Title"].fillna("") + "\n\n"
        "Description:\n" + video_data["Description"].fillna("") + "\n\n"
        "Tags:\n" + video_data["Tags"].fillna("")
    )


def load_tokenizer():
    settings = get_settings()
    return AutoTokenizer.from_pretrained(settings.text_base_model)


def load_model(checkpoint_path: Path | None = None):
    """Load the fine-tuned classifier from a saved checkpoint directory."""
    settings = get_settings()
    path = Path(checkpoint_path or settings.text_checkpoint_path)

    if not path.exists():
        raise FileNotFoundError(
            f"Text checkpoint not found at {path}. "
            "Point TEXT_CHECKPOINT_PATH in backend/.env at the saved "
            "checkpoint directory (the one holding config.json and the weights)."
        )

    model = AutoModelForSequenceClassification.from_pretrained(
        path, num_labels=settings.num_classes
    )
    model.to(settings.device)
    model.eval()
    return model


@torch.inference_mode()
def predict_logits(model, tokenizer, texts: list[str]) -> torch.Tensor:
    settings = get_settings()

    encoded = tokenizer(
        texts,
        padding=True,
        truncation=True,
        max_length=settings.text_max_length,
        return_tensors="pt",
    ).to(settings.device)

    return model(**encoded).logits.float().cpu()
