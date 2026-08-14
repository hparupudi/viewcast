# CPU-only image. The default torch wheel bundles CUDA and lands around 4GB;
# the cpu index below brings the whole image in near 1.2GB, which is the single
# biggest deployment win available here.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    TRANSFORMERS_NO_ADVISORY_WARNINGS=1 \
    HF_HOME=/app/.cache/huggingface

WORKDIR /app

# libgomp is needed by both torch and catboost at runtime.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 curl \
    && rm -rf /var/lib/apt/lists/*

# Torch first, from the CPU-only index, so the CUDA wheels are never pulled.
RUN pip install --no-cache-dir \
    --index-url https://download.pytorch.org/whl/cpu \
    torch torchvision

# Requirements second. Torch is already satisfied, so this only adds the rest.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

# Model weights are baked in rather than fetched at boot: a container that
# downloads 1.4GB on startup fails health checks and restarts forever.
COPY models ./models

# Threads are capped because torch otherwise spawns one per core and thrashes
# on a small instance. Raise to match the vCPU count you actually provision.
ENV OMP_NUM_THREADS=2 \
    MKL_NUM_THREADS=2 \
    PRELOAD_MODELS=true

EXPOSE 8000

# The startup probe has to tolerate a slow first load — the lifespan hook
# builds EfficientNet-B7 and XLM-RoBERTa before the app accepts traffic.
HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=3 \
    CMD curl -fsS http://localhost:8000/api/health || exit 1

# One worker. Two would double the memory to ~3GB and each would hold its own
# copy of the in-process channel store, breaking the lookup-then-predict flow.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
