import os
from pathlib import Path
from dotenv import load_dotenv

SERVICE_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(SERVICE_ROOT / ".env")

DOCUMENT_CATEGORIES = [
    "prescription",
    "lab_report",
    "xray",
    "medical_scan",
    "other",
]

CATEGORY_LABELS = {
    "prescription": "Prescription",
    "lab_report": "Laboratory Report",
    "xray": "X-Ray",
    "medical_scan": "Medical Scan",
    "other": "Other Medical Document",
}

AI_SERVICE_API_KEY = os.getenv("AI_SERVICE_API_KEY", "").strip()

RAW_WEIGHTS_PATH = os.getenv("CLASSIFIER_WEIGHTS_PATH", "./models_weights/mobilenetv2_docease.pth")
CLASSIFIER_WEIGHTS_PATH = (
    Path(RAW_WEIGHTS_PATH)
    if Path(RAW_WEIGHTS_PATH).is_absolute()
    else (SERVICE_ROOT / RAW_WEIGHTS_PATH).resolve()
)
CLASSIFIER_CONFIDENCE_THRESHOLD = float(os.getenv("CLASSIFIER_CONFIDENCE_THRESHOLD", "0.55"))

EASYOCR_LANGS = [lang.strip() for lang in os.getenv("EASYOCR_LANGS", "en").split(",") if lang.strip()]
EASYOCR_USE_GPU = os.getenv("EASYOCR_USE_GPU", "false").lower() == "true"
MAX_OCR_PAGES = int(os.getenv("MAX_OCR_PAGES", "5"))

FLAN_T5_MODEL_NAME = os.getenv("FLAN_T5_MODEL_NAME", "google/flan-t5-small")
SUMMARIZER_MAX_INPUT_TOKENS = int(os.getenv("SUMMARIZER_MAX_INPUT_TOKENS", "480"))
SUMMARIZER_MAX_OUTPUT_TOKENS = int(os.getenv("SUMMARIZER_MAX_OUTPUT_TOKENS", "160"))

MAX_DOWNLOAD_BYTES = int(os.getenv("MAX_DOWNLOAD_BYTES", str(20 * 1024 * 1024)))
DOWNLOAD_TIMEOUT_SECONDS = int(os.getenv("DOWNLOAD_TIMEOUT_SECONDS", "30"))

SUMMARY_DISCLAIMER = (
    "This AI-generated summary is for informational purposes only and is not a medical diagnosis. "
    "Always verify values and treatment decisions with a qualified doctor and the original document."
)
