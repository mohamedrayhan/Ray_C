#!/bin/bash
# Run database migrations
echo "Running database migrations..."
alembic upgrade head

# Start uvicorn server on port 7860
echo "Starting application server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 7860
