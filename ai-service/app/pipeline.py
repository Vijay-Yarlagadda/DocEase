import time
from typing import Any

from app.utils.document_loader import fetch_document_bytes, bytes_to_images
from app.models.classifier import document_classifier
from app.models.ocr import ocr_extractor
from app.models.summarizer import report_summarizer
from app.config import SUMMARY_DISCLAIMER


def run_full_pipeline(file_url: str, file_name: str = "", mime_type: str = "") -> dict[str, Any]:
    """
    Runs the 3-stage DocEase AI Document Intelligence pipeline (100% pretrained, zero training):
      1. EasyOCR          -> text extraction + regex lab values/dates
      2. CLIP + OCR Fusion -> document type classification (never disease diagnosis)
      3. FLAN-T5          -> plain-language summary (with non-diagnostic disclaimer)
    """
    started = time.perf_counter()

    data, content_type = fetch_document_bytes(file_url)
    effective_mime = mime_type or content_type
    images = bytes_to_images(data, content_type=effective_mime, file_name=file_name)

    # Stage 1: OCR text & structured pattern extraction across rendered pages
    ocr_result = ocr_extractor.extract(images)

    # Stage 2: Hybrid multimodal classification (CLIP visual + OCR text cues)
    classification = document_classifier.classify(images[0], ocr_text=ocr_result["rawText"])

    # Stage 3: Plain-language summarization (gracefully skipped if text is too short, e.g. X-ray)
    if ocr_result["rawText"] and len(ocr_result["rawText"]) >= 20:
        summary_result = report_summarizer.summarize(ocr_result["rawText"])
    else:
        summary_result = {
            "model": report_summarizer.status()["model"],
            "summary": "",
            "disclaimer": SUMMARY_DISCLAIMER,
            "skipped": True,
            "message": "No sufficient readable text detected for summarization.",
        }

    elapsed_ms = round((time.perf_counter() - started) * 1000)

    return {
        "success": True,
        "processingTimeMs": elapsed_ms,
        "pageCount": len(images),
        "classification": classification,
        "ocr": ocr_result,
        "summary": summary_result,
    }
