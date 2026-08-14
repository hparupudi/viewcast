"""FastAPI entrypoint for the ViewCast prediction backend."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .routers import channel, predict
from .services.registry import registry

logging.basicConfig(level=logging.INFO)

settings = get_settings()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the models before the first request rather than during it.

    EfficientNet-B7 plus XLM-RoBERTa take long enough to construct that a cold
    first prediction reads as a hung request. Failures are logged and the server
    still starts, so /api/health can explain what is wrong instead of the
    process dying on boot.
    """
    if not settings.youtube_api_key:
        logger.warning(
            "YOUTUBE_API_KEY is not set - /api/channel will return 503 until it is."
        )

    if settings.preload_models:
        logger.info("Loading models...")
        failures = registry.warm()
        if failures:
            for failure in failures:
                logger.error("Model failed to load - %s", failure)
            logger.error("Predictions will return 503 until these are resolved.")
        else:
            logger.info("All three models loaded. Ready.")
    else:
        logger.info("PRELOAD_MODELS is off; models will load on first request.")

    yield


app = FastAPI(
    lifespan=lifespan,
    title="ViewCast prediction API",
    version="1.0.0",
    description=(
        "Two routes: channel metadata from the YouTube Data API v3, and a "
        "three-stage view-count model (EfficientNet-B7 thumbnail branch, "
        "XLM-RoBERTa text branch, CatBoost stacker)."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(channel.router)
app.include_router(predict.router)



@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    """Match the {code, message} error shape the frontend parses everywhere."""
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "code": "prediction_failed",
                "message": "The request was missing a required field.",
                "fields": exc.errors(),
            }
        },
    )


@app.get("/")
def root() -> dict:
    return {
        "service": "viewcast-api",
        "routes": ["/api/channel", "/api/predict", "/api/health", "/docs"],
    }
