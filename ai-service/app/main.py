from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.config import AI_SERVICE_API_KEY
from app.utils.document_loader import (
    DocumentLoadError,
    fetch_document_bytes,
    bytes_to_images,
)
from app.models.classifier import document_classifier
from app.models.ocr import ocr_extractor
from app.models.summarizer import report_summarizer
from app.pipeline import run_full_pipeline

app = FastAPI(
    title="DocEase AI Document Intelligence Service",
    version="1.0.0",
    description="Zero-shot CLIP classification, EasyOCR extraction, and FLAN-T5 summarization for DocEase.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def verify_api_key(x_ai_api_key: str | None = Header(default=None)):
    if AI_SERVICE_API_KEY and x_ai_api_key != AI_SERVICE_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing X-AI-API-Key header.")


class DocumentRequest(BaseModel):
    fileUrl: str = Field(..., description="Publicly reachable HTTPS URL (e.g., Cloudinary secure_url).")
    fileName: str = Field(default="", description="Original filename including extension.")
    mimeType: str = Field(default="", description="MIME type such as application/pdf or image/jpeg.")


class SummarizeRequest(BaseModel):
    text: str = Field(..., description="Cleaned text to summarize in plain language.")


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "docease-ai-service",
        "status": "ok",
        "models": {
            "classifier": document_classifier.status(),
            "ocr": ocr_extractor.status(),
            "summarizer": report_summarizer.status(),
        },
    }


@app.post("/analyze", dependencies=[Depends(verify_api_key)])
def analyze_document(payload: DocumentRequest):
    try:
        return run_full_pipeline(
            file_url=payload.fileUrl,
            file_name=payload.fileName,
            mime_type=payload.mimeType,
        )
    except DocumentLoadError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI pipeline failed: {exc}") from exc


@app.post("/classify", dependencies=[Depends(verify_api_key)])
def classify_document(payload: DocumentRequest):
    try:
        data, content_type = fetch_document_bytes(payload.fileUrl)
        images = bytes_to_images(
            data,
            content_type=payload.mimeType or content_type,
            file_name=payload.fileName,
            max_pages=1,
        )
        return {"success": True, "classification": document_classifier.classify(images[0])}
    except DocumentLoadError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Classification failed: {exc}") from exc


@app.post("/ocr", dependencies=[Depends(verify_api_key)])
def extract_text(payload: DocumentRequest):
    try:
        data, content_type = fetch_document_bytes(payload.fileUrl)
        images = bytes_to_images(
            data,
            content_type=payload.mimeType or content_type,
            file_name=payload.fileName,
        )
        return {"success": True, "ocr": ocr_extractor.extract(images)}
    except DocumentLoadError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"OCR extraction failed: {exc}") from exc


@app.post("/summarize", dependencies=[Depends(verify_api_key)])
def summarize_text(payload: SummarizeRequest):
    try:
        return {"success": True, "summary": report_summarizer.summarize(payload.text)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Summarization failed: {exc}") from exc
