# DocEase AI Document Intelligence Service
# Ready for Hugging Face Spaces (Docker, 16 GB free CPU RAM) or any container host.
FROM python:3.11-slim

WORKDIR /app

# Minimal system libs required by OpenCV / PyMuPDF
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

COPY app ./app

# Hugging Face Spaces expects port 7860 by default; override via PORT env var on other hosts.
ENV PORT=7860
ENV HF_HOME=/tmp/huggingface
ENV EASYOCR_MODULE_PATH=/tmp/easyocr
ENV PYTHONUNBUFFERED=1

EXPOSE 7860

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
