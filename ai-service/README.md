# DocEase AI Document Intelligence Service

Python **FastAPI** microservice powering the 3-stage document pipeline:

1. **MobileNetV2** — Medical document type classifier (`prescription`, `lab_report`, `xray`, `medical_scan`, `other`). *Does NOT diagnose diseases or interpret X-ray abnormalities.*
2. **EasyOCR** — Text extraction from images and PDF page renders + structured regex extraction for dates and numeric lab values. *Always editable/verifiable by the user.*
3. **FLAN-T5** — Plain-language report summarization preserving values, units, and dates. *For informational purposes only, not medical advice.*

---

## Local Setup (Windows, Python 3.11 Recommended)

1. Install Python 3.11:
   ```powershell
   winget install -e --id Python.Python.3.11
   ```
   *(Close and reopen your terminal after installing.)*

2. Create a virtual environment and install dependencies:
   ```powershell
   cd ai-service
   py -3.11 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```

3. Copy `.env.example` to `.env` if you want to customize model names or thresholds.

4. *(Optional but recommended for MobileNetV2)* Run `evaluation/train_mobilenetv2_colab.ipynb` in **Google Colab** (free GPU) with your labelled medical document image dataset, then place the downloaded checkpoint at:
   ```
   ai-service/models_weights/mobilenetv2_docease.pth
   ```
   If the checkpoint is absent, `/classify` honestly reports `modelTrained: false` and marks the document for manual category review rather than simulating a prediction.

5. Start the AI service:
   ```powershell
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

6. Verify health:
   Open `http://localhost:8000/health`.

---

## Endpoints

- `GET /health` — Service readiness and model status.
- `POST /analyze` — Full sequential pipeline: **MobileNetV2 → EasyOCR → Field Extraction → FLAN-T5**.
- `POST /classify` — Document category classification only.
- `POST /ocr` — Text and lab-value extraction only.
- `POST /summarize` — Plain-language summarization from provided text.

If `AI_SERVICE_API_KEY` is set, include header `X-AI-API-Key: <value>` on POST requests.
