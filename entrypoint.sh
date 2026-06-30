#!/bin/bash
# Run database migrations
echo "Running database migrations..."
alembic upgrade head

# Seed initial roles and administrative accounts
echo "Seeding default database records..."
python -m app.seed

# Start uvicorn server on port 7860
echo "Starting application server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 7860
