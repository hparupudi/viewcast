"""EfficientNet-B7 thumbnail classifier over 9 view-count decades."""

from pathlib import Path

import torch
from torch import nn
from torchvision.models import efficientnet_b7

from ..config import get_settings


def build_model(
    num_classes: int, dropout: float, frozen_layers: int
) -> nn.Module:
    """EfficientNet-B7 with the first `frozen_layers` feature blocks frozen
    and the classifier head rebuilt for `num_classes` outputs.

    `.features` is a Sequential of 9 blocks, so freezing 6 leaves blocks 6, 7
    and 8 trainable along with the head.
    """
    model = efficientnet_b7(weights=None)

    for block in model.features[:frozen_layers]:
        for param in block.parameters():
            param.requires_grad = False

    in_features = model.classifier[1].in_features
    model.classifier = nn.Sequential(
        nn.Dropout(p=dropout, inplace=True),
        nn.Linear(in_features, num_classes),
    )
    return model


def load_model(weights_path: Path | None = None) -> nn.Module:
    """Build the architecture and load the fine-tuned state dict onto it."""
    settings = get_settings()
    path = Path(weights_path or settings.cnn_weights_path)

    if not path.exists():
        raise FileNotFoundError(
            f"EfficientNet weights not found at {path}. "
            "Drop the .pth file there or set CNN_WEIGHTS_PATH in backend/.env."
        )

    model = build_model(
        num_classes=settings.num_classes,
        dropout=settings.classifier_dropout,
        frozen_layers=settings.cnn_frozen_layers,
    )

    state_dict = torch.load(path, map_location=settings.device, weights_only=False)

    # Accept a bare state dict or a training checkpoint that wraps one.
    for key in ("state_dict", "model_state_dict", "model"):
        if isinstance(state_dict, dict) and key in state_dict:
            state_dict = state_dict[key]
            break

    if hasattr(state_dict, "state_dict"):  # a pickled nn.Module
        state_dict = state_dict.state_dict()

    # Strip the prefix DataParallel / DDP adds, if it is there.
    if any(k.startswith("module.") for k in state_dict):
        state_dict = {k.removeprefix("module."): v for k, v in state_dict.items()}

    model.load_state_dict(state_dict)
    model.to(settings.device)
    model.eval()
    return model


@torch.inference_mode()
def predict_logits(model: nn.Module, batch: torch.Tensor) -> torch.Tensor:
    """Returns logits of shape (batch, num_classes)."""
    settings = get_settings()
    return model(batch.to(settings.device)).float().cpu()
