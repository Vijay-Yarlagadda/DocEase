import re
from typing import Any
import cv2
import numpy as np
from PIL import Image

from app.config import EASYOCR_LANGS, EASYOCR_USE_GPU

DATE_PATTERN = re.compile(
    r"\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2}|"
    r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b",
    re.IGNORECASE,
)

# Matches common lab report lines such as "Hemoglobin: 13.5 g/dL" or "Blood Glucose 95 mg/dL"
LAB_VALUE_PATTERN = re.compile(
    r"([A-Za-z][A-Za-z0-9\s/()\-]{2,38}?)\s*[:\-–]?\s*"
    r"(\d+(?:\.\d+)?)\s*"
    r"(g/dL|mg/dL|mmol/L|IU/L|U/L|ng/mL|pg/mL|mcg/dL|%|cells/mcL|x10\^?\d*/?[A-Za-z]*|mmHg|bpm|fL|pg|g/L)\b",
    re.IGNORECASE,
)


def preprocess_for_ocr(image: Image.Image) -> np.ndarray:
    """Convert PIL image to a slightly denoised, contrast-enhanced numpy array for EasyOCR."""
    rgb = np.array(image.convert("RGB"))
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)

    # Upscale small scans slightly so fine medical table text stays legible
    height, width = gray.shape
    if max(height, width) < 1000:
        scale = 1.5
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)

    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    return enhanced


def clean_ocr_text(text: str) -> str:
    text = re.sub(r"[ \t]+", " ", text or "")
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_structured_fields(raw_text: str) -> dict[str, Any]:
    """Extract dates and numeric measurement patterns from OCR output without diagnosing."""
    dates = list(dict.fromkeys(m.group(0).strip() for m in DATE_PATTERN.finditer(raw_text)))[:10]

    lab_values: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for match in LAB_VALUE_PATTERN.finditer(raw_text):
        label = re.sub(r"\s+", " ", match.group(1)).strip(" :-–•|")
        value = match.group(2).strip()
        unit = match.group(3).strip()
        if len(label) < 3:
            continue
        key = (label.lower(), f"{value} {unit.lower()}")
        if key in seen:
            continue
        seen.add(key)
        lab_values.append({"label": label, "value": value, "unit": unit})
        if len(lab_values) >= 25:
            break

    return {
        "dates": dates,
        "measurements": lab_values,
    }


class EasyOCRExtractor:
    """EasyOCR text extraction wrapper with lazy model initialization."""

    def __init__(self) -> None:
        self._reader = None

    def _get_reader(self):
        if self._reader is None:
            import easyocr  # Imported lazily so /health starts quickly
            self._reader = easyocr.Reader(EASYOCR_LANGS, gpu=EASYOCR_USE_GPU, verbose=False)
        return self._reader

    def status(self) -> dict[str, Any]:
        return {
            "model": "EasyOCR",
            "languages": EASYOCR_LANGS,
            "gpu": EASYOCR_USE_GPU,
            "loaded": self._reader is not None,
        }

    def extract(self, images: list[Image.Image]) -> dict[str, Any]:
        reader = self._get_reader()
        all_lines: list[dict[str, Any]] = []
        page_texts: list[str] = []
        confidences: list[float] = []

        for page_idx, image in enumerate(images, start=1):
            processed = preprocess_for_ocr(image)
            results = reader.readtext(processed, detail=1, paragraph=False)
            lines_on_page: list[str] = []
            for entry in results:
                if len(entry) < 3:
                    continue
                _bbox, text, conf = entry[0], str(entry[1]).strip(), float(entry[2])
                if not text:
                    continue
                lines_on_page.append(text)
                confidences.append(conf)
                all_lines.append({
                    "page": page_idx,
                    "text": text,
                    "confidence": round(conf, 4),
                })

            if lines_on_page:
                page_texts.append("\n".join(lines_on_page))

        raw_text = clean_ocr_text("\n\n".join(page_texts))
        extracted_fields = extract_structured_fields(raw_text)
        avg_confidence = round(sum(confidences) / len(confidences), 4) if confidences else 0.0

        return {
            "model": "EasyOCR",
            "pageCount": len(images),
            "rawText": raw_text,
            "lineCount": len(all_lines),
            "avgConfidence": avg_confidence,
            "extractedFields": extracted_fields,
            "message": (
                "No readable text was detected in this document."
                if not raw_text
                else "Text extracted successfully. Always verify values against the original document."
            ),
        }


ocr_extractor = EasyOCRExtractor()
