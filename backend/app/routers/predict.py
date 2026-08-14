"""POST /api/predict — thumbnail + text + tabular, stacked into one decade."""

import json
import logging

import pandas as pd
import torch
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..config import get_settings
from ..schemas import ChannelOverrides, PredictionResponse, StageResult, TimelinePoint
from ..services import cnn_model, ensemble, final_model, text_model, thumbnail
from ..services.registry import ModelUnavailable, registry
from ..store import channel_store

router = APIRouter(prefix="/api", tags=["predict"])
logger = logging.getLogger(__name__)

MAX_THUMBNAIL_BYTES = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/pjpeg", "image/png"}

# Horizons offered by the slider, as (label, days). `Video Age (Years)` is a
# CatBoost feature, so each one is a genuine re-scoring rather than a curve
# drawn through a single prediction. The two branches above CatBoost do not
# depend on age, so their logits are computed once and reused across all of
# these — only the cheap stacker runs per horizon.
TIMELINE_HORIZONS = [
    ("24 hours", 1),
    ("3 days", 3),
    ("1 week", 7),
    ("1 month", 30),
    ("3 months", 91),
    ("6 months", 182),
    ("1 year", 365),
    ("2 years", 730),
    ("5 years", 1825),
]

DEFAULT_HORIZON_DAYS = 365
DAYS_PER_YEAR = 365.25


@router.post("/predict", response_model=PredictionResponse)
async def predict(
    channel_id: str = Form(...),
    title: str = Form(""),
    description: str = Form(""),
    hashtags: str = Form(""),
    duration_minutes: float = Form(0.0),
    video_age_years: float = Form(0.0),
    channel_overrides: str = Form("{}"),
    thumbnail_file: UploadFile = File(..., alias="thumbnail"),
) -> PredictionResponse:
    # The frontend blocks this too, but a direct API caller should get the
    # same answer rather than a confusing prediction from empty text.
    missing = [
        name
        for name, value in (("title", title), ("description", description))
        if not value.strip()
    ]
    if missing:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "missing_fields",
                "message": f"Missing required field(s): {', '.join(missing)}.",
                "fields": missing,
            },
        )

    channel = _resolve_channel(channel_id, channel_overrides)
    image_bytes = await _read_thumbnail(thumbnail_file)

    try:
        batch = thumbnail.preprocess(image_bytes)
    except thumbnail.ThumbnailError as exc:
        raise HTTPException(
            status_code=400,
            detail={"code": exc.code, "message": exc.message},
        ) from exc

    # One row, so the whole pipeline stays batch-shaped and the same code would
    # work unchanged on a CSV of many videos.
    video_data = pd.DataFrame(
        {
            "Title": [title],
            "Description": [description],
            "Tags": [hashtags],
        }
    )
    texts = text_model.build_texts(video_data).tolist()

    cnn_logits = _run_cnn(batch)
    text_logits = _run_text(texts)

    cnn_prob, text_prob, avg_prob, avg_pred = ensemble.weighted_average(
        cnn_logits, text_logits
    )

    features = ensemble.build_feature_frame(
        channel_age=channel.channel_age_years,
        category=channel.category,
        location=channel.location,
        channel_views=channel.total_view_count,
        channel_subscribers=channel.subscriber_count,
        channel_video_count=channel.video_count,
        video_age_years=video_age_years,
        duration_minutes=duration_minutes,
        cnn_logits=cnn_logits,
        text_logits=text_logits,
        cnn_prob=cnn_prob,
        text_prob=text_prob,
        avg_pred=avg_pred,
    )

    # One CatBoost call per horizon, all reusing the branch logits above.
    timeline = _build_timeline(features)
    default_index = next(
        (i for i, point in enumerate(timeline) if point.days == DEFAULT_HORIZON_DAYS),
        len(timeline) - 1,
    )

    final_class = timeline[default_index].prediction
    lower, upper, display = _decade_range(final_class)

    return PredictionResponse(
        channel_id=channel.channel_id,
        title=title,
        thumbnail_model=_stage(cnn_logits, cnn_prob),
        text_model=_stage(text_logits, text_prob),
        ensemble=_stage(
            torch.log(avg_prob.clamp_min(1e-12)), avg_prob, prediction=int(avg_pred[0])
        ),
        final_prediction=final_class,
        views_lower=lower,
        views_upper=upper,
        display_text=display,
        timeline=timeline,
        default_timeline_index=default_index,
        features=_feature_summary(features),
    )


@router.get("/health")
def health() -> dict:
    status = registry.status()
    status["ready"] = registry.all_present() and bool(get_settings().youtube_api_key)
    return status


# ---------------------------------------------------------------------------
# Pipeline stages
# ---------------------------------------------------------------------------


def _run_cnn(batch: torch.Tensor) -> torch.Tensor:
    try:
        model = registry.cnn()
    except ModelUnavailable as exc:
        raise _model_unavailable("thumbnail", exc) from exc
    return cnn_model.predict_logits(model, batch)


def _run_text(texts: list[str]) -> torch.Tensor:
    try:
        model = registry.text()
        tokenizer = registry.tokenizer()
    except ModelUnavailable as exc:
        raise _model_unavailable("text", exc) from exc
    return text_model.predict_logits(model, tokenizer, texts)


def _run_catboost(features: pd.DataFrame) -> int:
    try:
        model = registry.catboost()
    except ModelUnavailable as exc:
        raise _model_unavailable("CatBoost", exc) from exc

    try:
        return final_model.predict(model, features)
    except Exception as exc:
        logger.exception("CatBoost prediction failed")
        raise HTTPException(
            status_code=500,
            detail={
                "code": "prediction_failed",
                "message": (
                    "The final model rejected the feature frame. This usually "
                    "means the column order or categorical encoding differs "
                    f"from training. ({exc})"
                ),
            },
        ) from exc


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _resolve_channel(channel_id: str, overrides_json: str):
    try:
        overrides = ChannelOverrides(**json.loads(overrides_json or "{}"))
    except (json.JSONDecodeError, TypeError, ValueError):
        overrides = ChannelOverrides()

    channel = channel_store.apply_overrides(channel_id, overrides)
    if channel is None:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "channel_not_in_store",
                "message": (
                    "That channel is no longer held on the server. "
                    "Look the channel up again, then re-run the prediction."
                ),
            },
        )
    return channel


async def _read_thumbnail(upload: UploadFile) -> bytes:
    content_type = (upload.content_type or "").lower().split(";")[0].strip()
    if content_type and content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail={
                "code": "unsupported_image_type",
                "message": (
                    f"{content_type} is not a supported thumbnail format. "
                    "Upload a JPG or PNG."
                ),
            },
        )

    raw = await upload.read()
    if not raw:
        raise HTTPException(
            status_code=400,
            detail={"code": "invalid_thumbnail", "message": "The thumbnail file was empty."},
        )
    if len(raw) > MAX_THUMBNAIL_BYTES:
        raise HTTPException(
            status_code=413,
            detail={
                "code": "invalid_thumbnail",
                "message": "That thumbnail is over 10 MB. Export a smaller version.",
            },
        )
    return raw


def _stage(
    logits: torch.Tensor, probabilities: torch.Tensor, prediction: int | None = None
) -> StageResult:
    return StageResult(
        prediction=int(torch.argmax(logits, dim=1)[0]) if prediction is None else prediction,
        logits=[round(v, 6) for v in logits[0].tolist()],
        probabilities=[round(v, 6) for v in probabilities[0].tolist()],
    )


def _build_timeline(base_features: pd.DataFrame) -> list[TimelinePoint]:
    points: list[TimelinePoint] = []

    for label, days in TIMELINE_HORIZONS:
        age_years = round(days / DAYS_PER_YEAR, 6)

        features = base_features.copy()
        features["Video Age (Years)"] = age_years

        predicted = _run_catboost(features)
        lower, upper, display = _decade_range(predicted)
        points.append(
            TimelinePoint(
                label=label,
                days=days,
                video_age_years=age_years,
                prediction=predicted,
                views_lower=lower,
                views_upper=upper,
                display_text=display,
            )
        )

    return points



def _decade_range(prediction: int) -> tuple[int, int, str]:
    """Class k means the video lands somewhere in 10^k … 10^(k+1) - 1.

    Nine classes cover 10^0 through 10^8. If you meant the literal arithmetic
    2 * 10^k - 1 instead of a decade bracket, change `upper` below.
    """
    lower = 10**prediction
    upper = 10 ** (prediction + 1) - 1
    return lower, upper, f"{lower:,} – {upper:,}"


def _feature_summary(features: pd.DataFrame) -> dict:
    """The non-logit columns, echoed back so the UI can show what was fed in."""
    keep = ensemble.COLUMN_ORDER[:8] + ["View Predictions", "Text Prediction", "Average Pred"]
    row = features.iloc[0]
    return {
        column: (row[column] if isinstance(row[column], str) else float(row[column]))
        for column in keep
    }


def _model_unavailable(stage: str, exc: Exception) -> HTTPException:
    return HTTPException(
        status_code=503,
        detail={
            "code": "model_unavailable",
            "message": f"The {stage} model is not loaded. {exc}",
        },
    )

