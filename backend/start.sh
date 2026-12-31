#!/bin/sh
# Production start: seed demo data if the database is empty, then serve.
set -e
python -m app.database.seed
exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
