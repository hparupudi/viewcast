"""Request and response shapes shared with the frontend."""

from typing import Literal

from pydantic import BaseModel, Field

# The frontend switches its error copy on this code, so the strings are part of
# the contract — do not rename one without updating src/api/client.js.
ErrorCode = Literal[
    "channel_not_found",
    "youtube_timeout",
    "youtube_unavailable",
    "youtube_not_configured",
    "channel_not_in_store",
    "model_unavailable",
    "invalid_thumbnail",
    "unsupported_image_type",
    "missing_fields",
    "prediction_failed",
]


class ErrorResponse(BaseModel):
    code: ErrorCode
    message: str


class ChannelInfo(BaseModel):
    """What /api/channel returns, and what the store holds."""

    channel_id: str
    name: str
    avatar_url: str | None = None
    avatar_initial: str = "?"
    description: str = ""
    subscriber_count: int = 0
    total_view_count: int = 0
    video_count: int = 0
    location: str = "Unknown"
    category: str = "Unknown"
    published_at: str | None = None
    channel_age_years: float = 0.0
    subscriber_count_hidden: bool = False


class ChannelOverrides(BaseModel):
    """Fields the user may edit in the UI before running the model."""

    name: str | None = None
    description: str | None = None
    subscriber_count: int | None = Field(default=None, ge=0)
    total_view_count: int | None = Field(default=None, ge=0)
    video_count: int | None = Field(default=None, ge=0)
    location: str | None = None
    category: str | None = None
    channel_age_years: float | None = Field(default=None, ge=0)


class StageResult(BaseModel):
    """One model's output: raw logits, softmax probabilities, argmax class."""

    prediction: int
    logits: list[float]
    probabilities: list[float]


class TimelinePoint(BaseModel):
    """The model re-scored at one video age.

    `Video Age (Years)` is a real CatBoost feature, so asking "how many views
    after six months" is answered by re-running the stacker with that age —
    not by fitting a growth curve to a single number.
    """

    label: str
    days: int
    video_age_years: float
    prediction: int
    views_lower: int
    views_upper: int
    display_text: str


class PredictionResponse(BaseModel):
    channel_id: str
    title: str

    thumbnail_model: StageResult
    text_model: StageResult
    ensemble: StageResult

    final_prediction: int
    views_lower: int
    views_upper: int
    display_text: str

    timeline: list[TimelinePoint] = []
    default_timeline_index: int = 0

    features: dict[str, float | str | int]
