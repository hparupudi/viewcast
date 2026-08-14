"""Thumbnail preprocessing for the EfficientNet branch.

Pipeline: resize to 592 x 333, pad out to a 600 x 600 canvas, convert to a
float tensor. The resize is deliberately not aspect-preserving — 592 x 333 is
close to 16:9, so a standard 1280 x 720 thumbnail is barely distorted, and
every input lands on the same grid the model was trained on.
"""

import io

import torch
from PIL import Image, ImageOps, UnidentifiedImageError
from torchvision import transforms

# Pillow's format names for the two types the UI accepts. Detection is by
# content, not by filename, so a .png that is really a JPEG still works and a
# renamed .exe still gets rejected.
ALLOWED_FORMATS = {"JPEG", "PNG"}

RESIZE_TO = (592, 333)   # (width, height)
PAD_TO = (600, 600)      # (width, height)
PAD_FILL = 0


class ThumbnailError(Exception):
    """Raised with a code the route turns into an HTTP response."""

    def __init__(self, message: str, code: str = "invalid_thumbnail") -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _padding_box() -> tuple[int, int, int, int]:
    """Centred padding as (left, top, right, bottom).

    600 - 592 = 8 horizontally (4 each side) and 600 - 333 = 267 vertically,
    which is odd, so the extra row goes to the bottom.
    """
    dx = PAD_TO[0] - RESIZE_TO[0]
    dy = PAD_TO[1] - RESIZE_TO[1]
    left = dx // 2
    top = dy // 2
    return (left, top, dx - left, dy - top)


_preprocess = transforms.Compose(
    [
        transforms.Resize((RESIZE_TO[1], RESIZE_TO[0])),  # torchvision takes (h, w)
        transforms.Pad(_padding_box(), fill=PAD_FILL),
        transforms.ToTensor(),
    ]
)


def load_image(raw: bytes) -> Image.Image:
    try:
        image = Image.open(io.BytesIO(raw))
        image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise ThumbnailError(
            "That file could not be read as an image. Upload a JPG or PNG.",
            code="invalid_thumbnail",
        ) from exc

    if image.format not in ALLOWED_FORMATS:
        raise ThumbnailError(
            f"{image.format or 'That file'} images are not supported. "
            "Upload a JPG or PNG.",
            code="unsupported_image_type",
        )

    # EXIF orientation first, otherwise phone screenshots arrive rotated.
    image = ImageOps.exif_transpose(image)

    # PNGs often carry an alpha channel and palette PNGs are mode "P";
    # both convert to RGB here so the tensor is always (3, H, W).
    return image.convert("RGB")


def to_tensor(image: Image.Image) -> torch.Tensor:
    """Returns a batched tensor of shape (1, 3, 600, 600)."""
    tensor = _preprocess(image)
    return tensor.unsqueeze(0)


def preprocess(raw: bytes) -> torch.Tensor:
    return to_tensor(load_image(raw))
