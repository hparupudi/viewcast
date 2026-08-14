# Model artefacts

Drop the three trained files here. Nothing in this folder is committed
(see .gitignore) — they are too large for git.

| File | What it is | Set by |
|---|---|---|
| `efficientnet_b7_views.pth` | EfficientNet-B7 state dict, 9 output classes | `CNN_WEIGHTS_PATH` |
| `xlmr_text_views/` | Saved XLM-RoBERTa checkpoint **directory** (`config.json` + weights) | `TEXT_CHECKPOINT_PATH` |
| `catboost_final.pkl` | Pickled CatBoostClassifier | `CATBOOST_MODEL_PATH` |

The text checkpoint is a folder, not a single file — whatever
`model.save_pretrained("...")` wrote. If you only have a `.pth` for it,
load it into the architecture and re-save with `save_pretrained` first.

Check what the server can see: `curl localhost:8000/api/health`
