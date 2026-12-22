# ViewCast

YouTube view-count prediction on a log scale. React frontend, FastAPI backend,
three stacked models.

```
viewcast-yt-predictor/
├── yt-view-predictor/   Vite + React UI
└── backend/             FastAPI + PyTorch + CatBoost
```

## Engineering overview

[Try Viewcast](https://viewcast-weld.vercel.app) · [Inference services](backend/app/services/) · [API routes](backend/app/routers/)

A video with 12,000 views and one with 75,000 views belong to the same class. Viewcast predicts one of nine orders of magnitude, so both fall in the 10,000–99,999 range. Accuracy measures how often the model selects the correct range. A single number in the interface is an estimate, not an exact prediction.

### Building the dataset

The training pipeline collected metadata for over one million videos from roughly 4,000 channels through the YouTube Data API. It grouped thumbnails and labels into 105 training shards so PyTorch could stream batches with WebDataset instead of opening a separate remote file for every image. The training notebooks and raw dataset are separate from this application repository.

### Why three models?

| Stage | Input | Design decision |
| --- | --- | --- |
| [EfficientNet-B7](backend/app/services/cnn_model.py) | Thumbnail | Performed best among the CNNs and vision transformers tested while fitting the available Colab A100 training budget. |
| [XLM-RoBERTa](backend/app/services/text_model.py) | Title, description, and tags | A multilingual encoder lets the same model process text across languages. |
| [CatBoost](backend/app/services/final_model.py) | Image and text scores plus channel and video metadata | Late fusion lets the final classifier train on saved outputs without backpropagating through both neural networks. |

At inference time, the [feature builder](backend/app/services/ensemble.py) assembles the same ordered columns used for training. Keeping each branch’s probabilities makes it possible to inspect cases where the thumbnail and text suggest different audiences.

### Evaluation and limits

The saved CatBoost run reported **72.6% accuracy**, **0.651 macro F1**, and **0.965 macro one-vs-rest ROC-AUC**. Macro F1 gives each view range equal weight, including rarely observed ranges.

These are internal results. The final classifier used a separate split, so some evaluation videos may have appeared in the training data for the image or text model. A stricter benchmark would reserve the same unseen videos across all stages and train CatBoost on out-of-fold predictions. Holding out entire channels would test generalization to new creators.

## Running it

Two terminals.

**Backend**

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # then add your YouTube API key
./run.sh                    # or: uvicorn app.main:app --reload --port 8000
```

Needs Python 3.11 or newer. `requirements.txt` uses version floors rather than
exact pins, so pip resolves whatever torch build fits your interpreter — pinning
`torch==2.5.1` fails outright on Python 3.13+, where no such wheel exists.

The install is roughly 2-3GB and takes several minutes, almost all of it torch.
It is not stuck.

**Frontend**

```bash
cd yt-view-predictor
npm install
npm run dev
```

The Vite dev server proxies `/api/*` to `localhost:8000`, so there is no CORS
setup to do. Interactive API docs are at `localhost:8000/docs`.

Check what the server has loaded at any time:

```bash
curl localhost:8000/api/health
```

## The two routes

### `GET /api/channel?name=<string>`

Searches the YouTube Data API v3 for the channel, then pulls the full record
(`search.list` returns only an id, so a second `channels.list` call is needed
for statistics and topic details). Returns name, logo, view count, subscriber
count, video count, description, location and category, and **caches the
result in `app/store.py`** so the model route can read it back by id without
spending more quota.

Failures come back as `{"detail": {"code": ..., "message": ...}}`, and the
frontend switches its copy on the code:

| Code | Status | What the user sees |
|---|---|---|
| `channel_not_found` | 404 | "No channel found with that name…" |
| `youtube_timeout` | 504 | "YouTube took too long to respond…" + a Retry link |
| `youtube_unavailable` | 502 | "Could not reach YouTube right now — the API may be over quota." |
| `youtube_not_configured` | 503 | "The server has no YouTube API key set." |
| `network_error` | — | Raised client-side when the backend itself is unreachable |

Timeout length is `YOUTUBE_TIMEOUT_SECONDS` (default 8s).

### `POST /api/predict`

`multipart/form-data`: `channel_id`, `title`, `description`, `hashtags`,
`duration_minutes`, `video_age_years`, `channel_overrides` (JSON), `thumbnail`
(file). Runs three stages.

**1 · Thumbnail — EfficientNet-B7**
Resized to 592 × 333, padded to 600 × 600 (4px each side horizontally,
133/134px vertically), converted to a tensor. The model has its first six
feature blocks frozen, classifier dropout at 0.7 and 9 output classes; the
state dict loads from `.pth`, and inference runs under `torch.inference_mode()`
in eval mode.

**2 · Text — XLM-RoBERTa**
Title, description and tags are concatenated with the exact section headers
and blank lines from training, tokenized with `AutoTokenizer` on
`FacebookAI/xlm-roberta-base`, and scored by the fine-tuned checkpoint.

**3 · Stack — CatBoost**
Both branches are softmaxed and blended at `w = 0.871` to give `Average Pred`,
then everything — channel features, both sets of logits, both sets of
probabilities and all three predictions — is assembled into a 47-column
DataFrame in the exact order CatBoost expects, and the final class comes back
from the `.pkl`.

Response includes each stage's logits, probabilities and argmax, so the UI can
show where the branches disagreed.

## Model files

The three artefacts are not in the repo. Drop them in `backend/models/`:

| File | What |
|---|---|
| `efficientnet_b7_views.pth` | EfficientNet-B7 state dict |
| `xlmr_text_views/` | Saved XLM-RoBERTa checkpoint **directory** |
| `catboost_final.pkl` | Pickled CatBoostClassifier |

Override the paths with `CNN_WEIGHTS_PATH`, `TEXT_CHECKPOINT_PATH` and
`CATBOOST_MODEL_PATH` in `backend/.env`.

All three load at startup (`PRELOAD_MODELS=true`), so the server logs
`All three models loaded. Ready.` before it accepts traffic and the first
prediction is not paying for a cold load. If one is missing or fails to load,
the server still starts, logs the reason, reports it on `/api/health`, and the
predict route returns `503 model_unavailable` — the UI turns that into a
banner naming the file it could not find.

There is no fake or stand-in prediction mode: every number in the UI comes from
these three models.

## Notes

- Models load during the FastAPI lifespan startup, not at import. A failure
  there is logged and surfaced on `/api/health` rather than killing the
  process, so a bad path is diagnosable instead of a boot crash.
- The channel store is an in-process dict with a 6-hour TTL. Restarting empties
  it, and `--workers 2` would give each worker its own copy. Move it to Redis
  before running more than one process.
- Edits made in the channel card are sent as `channel_overrides` and applied to
  the stored record server-side, so the model always sees what the user sees.
- `Video Age (Years)` is sent as 0 — an unpublished video is zero years old.
  `Channel Age` is derived from the channel's `publishedAt`.

## Deploying

The two halves want different hosts: the frontend is static files, the backend
is a long-lived process holding ~1.4GB of model weights in memory.

### Frontend — any static host

```bash
cd yt-view-predictor
VITE_API_BASE_URL=https://your-api-host npm run build
```

Upload `dist/`. Vercel, Netlify and Cloudflare Pages all serve this free.
`VITE_API_BASE_URL` must be set at **build** time — Vite inlines it into the
bundle, so setting it in the host's runtime environment does nothing.

### Backend — one warm container

```bash
docker compose up -d --build
```

Set `CORS_ORIGINS` to your deployed frontend URL first, or the browser blocks
every request. The dev proxy hides this locally and it is the most common
first-deploy failure.

**Do not use scale-to-zero serverless.** Lambda, Vercel Functions and Cloud Run
at `min-instances=0` all pay a 60–90 second cold start while EfficientNet-B7
and XLM-RoBERTa load, on every idle period. Provision one instance that stays
warm instead.

Requirements per instance: **4GB RAM minimum** (3GB is where OOM kills start
during XLM-RoBERTa load) and 2 vCPU. Expect 1–3s per prediction on CPU, almost
all of it the B7 forward pass at 600×600.

### One thing to change before scaling past a single instance

`app/store.py` keeps looked-up channels in a process-local dict. With two
instances behind a load balancer, a lookup handled by instance A followed by a
prediction routed to instance B returns `404 channel_not_in_store`. Either pin
to one instance, move the store to Redis, or make `/api/predict` stateless by
having the frontend post the whole channel object instead of an id.
