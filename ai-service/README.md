# DocEase AI Document Intelligence Service

Python **FastAPI** microservice powering a **100% pretrained, zero-training** 3-stage document pipeline:

1. **OpenAI CLIP (`openai/clip-vit-base-patch32`)** — Zero-shot medical document type classifier (`prescription`, `lab_report`, `xray`, `medical_scan`, `other`) using multi-prompt ensembling. *Works out of the box with zero custom training. Does NOT diagnose diseases or interpret X-ray abnormalities.*
2. **EasyOCR** — Text extraction from images and PDF page renders + structured regex extraction for dates and numeric lab values. *Always editable/verifiable by the user.*
3. **FLAN-T5 (`google/flan-t5-small`)** — Plain-language report summarization preserving values, units, and dates. *For informational purposes only, not medical advice.*

---

## Local Setup (Windows, Python 3.11)

```powershell
cd ai-service
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Start the AI service:
```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify health: `http://localhost:8000/health`.

*(Optional future experiment: `evaluation/train_mobilenetv2_colab.ipynb` is kept if you ever want to compare a fine-tuned MobileNetV2 CNN against zero-shot CLIP on a custom dataset.)*

---

## Endpoints

- `GET /health` — Service readiness and model status.
- `POST /analyze` — Full sequential pipeline: **CLIP → EasyOCR → Field Extraction → FLAN-T5**.
- `POST /classify` — Zero-shot document category classification only.
- `POST /ocr` — Text and lab-value extraction only.
- `POST /summarize` — Plain-language summarization from provided text.

If `AI_SERVICE_API_KEY` is set, include header `X-AI-API-Key: <value>` on POST requests.
