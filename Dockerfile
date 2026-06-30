# Stage 1: Build the React frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
# Relative URL makes the frontend query the same host/port serving it
ENV VITE_API_URL=/api/v1
RUN npm run build

# Stage 2: Serve the app with FastAPI
FROM python:3.10-slim
WORKDIR /app

# Install build dependencies for C libraries (e.g. pg_config for psycopg2)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy backend requirements and install
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source files
COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini ./

# Copy built frontend assets from Stage 1 into the backend's static directory
COPY --from=frontend-builder /frontend/dist ./frontend_dist

# Copy entrypoint.sh startup script
COPY entrypoint.sh ./
RUN chmod +x entrypoint.sh

# Expose port 7860 (Hugging Face Spaces default port)
EXPOSE 7860

ENTRYPOINT ["/app/entrypoint.sh"]
