# DocEase — Architecture, API Reference & Deployment Guide

> **DocEase** is a **Patient-Owned Intelligent Health Vault & Consent-Based Clinical Exchange** powered by a 100% pretrained, zero-training 3-stage AI Document Intelligence pipeline (**OpenAI CLIP + EasyOCR + FLAN-T5**).

---

## 1. System Architecture

```mermaid
flowchart LR
    U["Users (Patient / Doctor / Hospital / Super Admin)"] --> FE["React + Vite Frontend (Vercel)"]
    FE -->|"Auth & Live Queries"| FB["Firebase Auth + Firestore"]
    FE -->|"Signed/Image Uploads"| CL["Cloudinary Storage"]
    FE -->|"REST API + Bearer ID Token"| BE["Node.js + Express Backend (Port 5000)"]
    BE -->|"Admin SDK (RBAC, Consent, Audit Logs)"| FB
    BE -->|"Transactional Emails"| RS["Resend Email API"]
    BE -->|"POST /analyze (X-AI-API-Key)"| AI["Python FastAPI AI Service (Port 8000)"]
    AI -->|"Stage 1"| M1["OpenAI CLIP (Zero-Shot Doc Type Classifier)"]
    AI -->|"Stage 2"| M2["EasyOCR + Lab Value Extractor"]
    AI -->|"Stage 3"| M3["FLAN-T5 (Plain-Language Summarizer)"]
```

### Privacy Separation Guarantee
- **Patients** own their medical records, grant time-limited access (`24h`, `7d`, `30d`, `until_revoked`), revoke access immediately, and read their immutable `auditLogs`.
- **Doctors** can access *only* records actively shared with them or linked to their consultations (checked on the backend via `documentPermissions`).
- **Hospital Admins** & **Super Admins** are blocked both by **Firestore rules** and by Express middleware (`forbidMedicalAdminAccess` → `403`) from reading, downloading, or analyzing private patient medical documents.

---

## 2. Running All 3 Services Locally

Open **3 separate terminals** from the `DocEase` root folder:

### Terminal 1 — Frontend (Port 3000)
```powershell
npm install
npm run dev
```

### Terminal 2 — Express Backend (Port 5000)
Make sure `backend/serviceAccountKey.json` is in place (gitignored) and `RESEND_API_KEY` is set in root `.env` or `backend/.env`.
```powershell
cd backend
npm install
npm run dev
```
Verify: `http://localhost:5000/api/health` → `"firebaseAdminConfigured": true`.

### Terminal 3 — Python AI Service (Port 8000)
Requires **Python 3.11** (already set up inside `ai-service/.venv` on the dev machine).
```powershell
cd ai-service
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```
Verify: `http://localhost:8000/health` → `"status": "ok"`.

*(All 3 models work out of the box using pretrained weights — zero custom training required! Optional comparison notebook `ai-service/evaluation/train_mobilenetv2_colab.ipynb` is kept if you ever want to benchmark a fine-tuned MobileNetV2 model.)*

---

## 3. REST API Reference

### Express Backend (`http://localhost:5000/api`)

| Method | Endpoint | Auth / Role | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Backend, Firebase Admin, Resend & AI URL status |
| `GET` | `/api/auth/me` | Bearer token | Verify token & return authoritative user profile |
| `POST` | `/api/auth/verify` | Bearer token | Token verification compatibility endpoint |
| `POST` | `/api/contact` | Public | Send Contact form inquiry via Resend |
| `POST` | `/api/emails/send` | Bearer token | Dispatch lifecycle notifications via Resend |
| `GET` | `/api/documents/authorized-doctors` | `patient` | Doctors the patient has appointments with |
| `GET` | `/api/documents/audit-logs` | `patient` | Immutable audit trail (`?documentId=` optional) |
| `GET` | `/api/documents/shared-with-me` | `doctor` | Server-filtered authorized records (auto-expires) |
| `GET` | `/api/documents/:docId/permissions` | `patient` | List active, expired & revoked permissions |
| `POST` | `/api/documents/:docId/share` | `patient` | Grant time-limited access (`24h`/`7d`/`30d`/`until_revoked`) |
| `POST` | `/api/documents/:docId/revoke` | `patient` | Immediately revoke doctor access |
| `GET` | `/api/documents/:docId/access?mode=view\|download` | `patient`, `doctor` | Backend-enforced access check + audit log |
| `DELETE` | `/api/documents/:docId` | `patient` | Delete document & permissions (keeps audit log) |
| `GET` | `/api/ai/status` | `patient`, `doctor` | Proxy health status of Python AI service |
| `POST` | `/api/ai/analyze/:docId` | `patient`, `doctor` | Trigger CLIP → EasyOCR → FLAN-T5 pipeline |
| `PATCH` | `/api/ai/category/:docId` | `patient` | Human-in-the-loop manual category override |
| `PATCH` | `/api/ai/ocr-text/:docId` | `patient` | Save patient-verified OCR text separately |

### Python FastAPI AI Service (`http://localhost:8000`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Readiness & loaded status for all 3 models |
| `POST` | `/analyze` | Full sequential pipeline (`{ fileUrl, fileName, mimeType }`) |
| `POST` | `/classify` | Zero-shot CLIP document type classification only |
| `POST` | `/ocr` | EasyOCR text + regex lab-value/date extraction only |
| `POST` | `/summarize` | FLAN-T5 plain-language summarization (`{ text }`) |

---

## 4. Production Deployment Checklist

### A. Firestore Security Rules
Deploy the hardened `firestore.rules` (blocks self-assigned `superadmin`, fixes document delete rule, protects `documentPermissions` & `auditLogs`, blocks Admins/Super Admins from private medical records):
```powershell
firebase deploy --only firestore:rules
```

### B. Frontend (Vercel)
Set environment variables in Vercel Project Settings:
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`
- `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET` (+ optional `VITE_CLOUDINARY_UPLOAD_PRESET_RAW`)
- `VITE_API_URL` → your deployed Express backend URL ending with `/api`

### C. Express Backend (Render / Railway)
- Root directory: `backend`
- Build command: `npm install`
- Start command: `npm start`
- Env vars: `PORT`, `FRONTEND_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON` *(paste single-line JSON — never commit the file)*, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`

### D. Python AI Microservice (Hugging Face Spaces / Render)
- Root directory: `ai-service`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Env vars: `AI_SERVICE_API_KEY`, `CLIP_MODEL_NAME=openai/clip-vit-base-patch32`, `FLAN_T5_MODEL_NAME=google/flan-t5-small`, `EASYOCR_USE_GPU=false`

---

## 5. Final-Year Project Viva / Demo Highlights

1. **Why not a "Hospital Management System"?** DocEase focuses on **patient-owned lifelong medical records**, zero-trust revocable sharing, and AI document understanding — hospitals act only as verification & provider registries.
2. **Defense-in-Depth Privacy:** Show a Hospital Admin or Super Admin account hitting `/api/documents/*` or `/api/ai/*` → strictly denied (`403`), matching Firestore rules.
3. **Consent Firewall Live Demo:** Share a lab report with a doctor for `24h`, open it in Doctor Studio (logged as `VIEWED`), then click **Revoke** as the patient and show the doctor immediately loses access while the patient's **Access Activity** tab preserves the full audit trail.
4. **Honest AI Scope & Ethics:** Emphasize that all three models are **pretrained** (zero unnecessary training from scratch), CLIP classifies *document types* (not X-ray disease diagnosis), EasyOCR extracts *editable text*, and FLAN-T5 summarizes *with values/units preserved and a non-diagnostic disclaimer*.
5. **Engineering Justification:** Explain why choosing zero-shot **CLIP** over untrained MobileNetV2 avoided needing a massive manually labelled medical report dataset while delivering reliable real-world classification out of the box.
