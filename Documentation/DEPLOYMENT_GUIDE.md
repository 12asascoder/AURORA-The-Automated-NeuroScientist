# Deployment

## GitHub Pages

`.github/workflows/site.yml` tests and builds every pull request. When a change reaches `main`, it also publishes the site.

One setting is needed once: in the repository, open Settings, then Pages, and set Source to "GitHub Actions".

The site is static files, so any other static host works too. Run `pnpm build` in `aurora_frontend` and upload `out/`. If the site will live under a path, set it first:

```bash
NEXT_PUBLIC_BASE_PATH=/my-path pnpm build
```

## Local server

Settings, all optional:

| Variable | Default | Meaning |
|---|---|---|
| `AURORA_HOST` | `127.0.0.1` | Address to listen on |
| `AURORA_PORT` | `8000` | Port |
| `AURORA_DB` | `aurora.db` | SQLite file for saved experiments |
| `AURORA_MODEL_DIR` | the site's `public/model` | Exported models |

The server has no sign-in. Keep it on your own computer or put it behind something that has one.

For live updates, connect with Socket.IO and send `replay` with `{"experiment_id": "...", "speed": 4}`. The server answers with `state` events, then `finished`.

## Retraining

This downloads 1.9 GB to `~/.cache/aurora` and takes a few minutes on a recent laptop with a GPU.

```bash
cd aurora_backend
python -m training.data
python -m training.train
python -m training.export
UPDATE_FIXTURE=1 python -m pytest
```

Then run `pnpm test` in `aurora_frontend`. Choose settings on the validation people only: the test people are for a final check, and tuning on them would make the published accuracy meaningless.
