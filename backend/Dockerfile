FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg espeak-ng libsndfile1 fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ /app/backend/
COPY index.html legacy.html manifest.webmanifest service-worker.js /app/
COPY icons/ /app/icons/
COPY preview/ /app/preview/
RUN useradd --system --create-home studio
USER studio
EXPOSE 8000
CMD ["uvicorn","studio:app","--app-dir","backend","--host","0.0.0.0","--port","8000"]
