import re
from typing import Any
import torch
from PIL import Image
from transformers import CLIPProcessor, CLIPModel

from app.config import (
    DOCUMENT_CATEGORIES,
    CATEGORY_LABELS,
    CLIP_MODEL_NAME,
    CLASSIFIER_CONFIDENCE_THRESHOLD,
)

# Multi-prompt ensembling for zero-shot visual classification (especially strong on radiology images vs text docs).
CATEGORY_PROMPTS: dict[str, list[str]] = {
    "prescription": [
        "a medical prescription sheet with doctor handwriting and medication list",
        "a clinic prescription pad with Rx symbol and dosage instructions",
        "a doctor prescription note listing tablets, capsules, and syrups",
    ],
    "lab_report": [
        "a printed laboratory blood test report table with numeric values and reference ranges",
        "a diagnostic pathology lab report sheet from a medical laboratory",
        "a biochemistry or hematology test result document",
    ],
    "xray": [
        "a black and white chest X-ray radiograph showing ribs and lungs",
        "a grayscale medical bone or chest X-ray film from radiology",
        "a diagnostic X-ray radiograph image",
    ],
    "medical_scan": [
        "a grayscale MRI or CT cross-sectional brain or body scan slice image",
        "a medical radiology CT scan, MRI scan, or ultrasound imaging scan",
        "an axial cross-section slice produced by a CT or MRI scanner",
    ],
    "other": [
        "a retail shopping receipt, grocery bill, or non-medical store invoice",
        "a plain business letter, blank page, ID card, or everyday non-medical document",
        "a regular photograph that is not a medical document or scan",
    ],
}

# Transparent keyword cues used to disambiguate visually similar white-page text documents using EasyOCR output.
PRESCRIPTION_KEYWORDS = [
    r"\brx\b", r"\bprescription\b", r"\btab\.?\b", r"\btablet(s)?\b", r"\bcap\.?\b",
    r"\bcapsule(s)?\b", r"\bsyrup\b", r"\binj\.?\b", r"\bdosage\b", r"\bafter food\b",
    r"\bbefore food\b", r"\bonce daily\b", r"\btwice daily\b", r"\bthrice daily\b",
    r"\b[01]-[01]-[01]\b", r"\bmbbs\b", r"\bmd\b", r"\bdr\.\s*[a-z]", r"\bclinic\b",
    r"\bsignature\b", r"\bfollow[- ]?up\b", r"\brefill\b", r"\bqty\b",
]

LAB_REPORT_KEYWORDS = [
    r"\blaboratory\b", r"\blab report\b", r"\bpathology\b", r"\bbiochemistry\b",
    r"\bhematology\b", r"\bhemogram\b", r"\bcbc\b", r"\bhemoglobin\b", r"\bhaemoglobin\b",
    r"\bglucose\b", r"\bcholesterol\b", r"\bwbc\b", r"\brbc\b", r"\bplatelet(s)?\b",
    r"\breference range\b", r"\bnormal range\b", r"\bbio\.?\s*ref\b", r"\bspecimen\b",
    r"\btest name\b", r"\bresult\b", r"\bmg/dl\b", r"\bg/dl\b", r"\bmmol/l\b", r"\biu/l\b",
    r"\btsh\b", r"\bhba1c\b", r"\bcreatinine\b", r"\burine\b", r"\bblood test\b",
]

NON_MEDICAL_KEYWORDS = [
    r"\btax invoice\b", r"\bsubtotal\b", r"\bthank you for shopping\b", r"\bgrocery\b",
    r"\bsupermart\b", r"\bsupermarket\b", r"\bgst\b", r"\breceipt\b", r"\bamount due\b",
    r"\bbill to\b", r"\bgrand total\b", r"\bcashier\b", r"\bboarding pass\b",
]


def _keyword_score(text: str, patterns: list[str]) -> tuple[int, list[str]]:
    lowered = (text or "").lower()
    matched: list[str] = []
    for pat in patterns:
        m = re.search(pat, lowered)
        if m:
            matched.append(m.group(0).strip())
    return len(matched), matched


class CLIPDocumentClassifier:
    """
    Hybrid multimodal medical document TYPE classifier:
      - Pretrained OpenAI CLIP handles visual classification (especially X-ray / CT / MRI vs text docs).
      - EasyOCR text signals disambiguate visually similar text pages (prescription vs lab report vs non-medical doc).
    Works out of the box with ZERO custom training required.
    Does NOT diagnose diseases or interpret X-ray / MRI abnormalities.
    """

    def __init__(self) -> None:
        self._model: CLIPModel | None = None
        self._processor: CLIPProcessor | None = None
        self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self._text_features: dict[str, torch.Tensor] | None = None

    def _load(self) -> None:
        if self._model is not None and self._processor is not None and self._text_features is not None:
            return

        self._processor = CLIPProcessor.from_pretrained(CLIP_MODEL_NAME)
        self._model = CLIPModel.from_pretrained(CLIP_MODEL_NAME)
        self._model.to(self._device)
        self._model.eval()

        text_features: dict[str, torch.Tensor] = {}
        with torch.no_grad():
            for category in DOCUMENT_CATEGORIES:
                prompts = CATEGORY_PROMPTS[category]
                inputs = self._processor(text=prompts, return_tensors="pt", padding=True, truncation=True).to(self._device)
                feats = self._model.get_text_features(**inputs)
                if not isinstance(feats, torch.Tensor):
                    feats = feats.pooler_output
                feats = feats / feats.norm(dim=-1, keepdim=True)
                mean_feat = feats.mean(dim=0, keepdim=True)
                mean_feat = mean_feat / mean_feat.norm(dim=-1, keepdim=True)
                text_features[category] = mean_feat

        self._text_features = text_features

    def status(self) -> dict[str, Any]:
        return {
            "model": CLIP_MODEL_NAME,
            "mode": "hybrid-clip-plus-ocr",
            "modelTrained": True,
            "loaded": self._model is not None,
            "device": str(self._device),
            "categories": list(DOCUMENT_CATEGORIES),
        }

    def _visual_scores(self, image: Image.Image) -> dict[str, float]:
        self._load()
        assert self._model is not None and self._processor is not None and self._text_features is not None

        rgb_image = image.convert("RGB")
        inputs = self._processor(images=rgb_image, return_tensors="pt").to(self._device)

        with torch.no_grad():
            image_feat = self._model.get_image_features(**inputs)
            if not isinstance(image_feat, torch.Tensor):
                image_feat = image_feat.pooler_output
            image_feat = image_feat / image_feat.norm(dim=-1, keepdim=True)

            logit_scale = self._model.logit_scale.exp().clamp(max=100.0)
            cat_matrix = torch.cat([self._text_features[cat] for cat in DOCUMENT_CATEGORIES], dim=0)
            logits = logit_scale * (image_feat @ cat_matrix.T)
            probs = torch.softmax(logits, dim=-1)[0].cpu().tolist()

        return {cat: float(prob) for cat, prob in zip(DOCUMENT_CATEGORIES, probs)}

    def classify(self, image: Image.Image, ocr_text: str = "") -> dict[str, Any]:
        visual_scores = self._visual_scores(image)
        visual_best = max(visual_scores, key=visual_scores.get)

        # If OCR text is available, fuse visual CLIP scores with medical keyword evidence
        # so white-page text documents (prescriptions vs lab reports vs receipts) are accurately separated.
        rx_hits, rx_terms = _keyword_score(ocr_text, PRESCRIPTION_KEYWORDS)
        lab_hits, lab_terms = _keyword_score(ocr_text, LAB_REPORT_KEYWORDS)
        other_hits, other_terms = _keyword_score(ocr_text, NON_MEDICAL_KEYWORDS)

        evidence: list[str] = []
        fused = dict(visual_scores)
        decision_source = "clip_vision"

        is_imaging = visual_best in ("xray", "medical_scan") and (rx_hits + lab_hits) < 2
        if not is_imaging and (rx_hits > 0 or lab_hits > 0 or other_hits > 0):
            decision_source = "hybrid_clip_ocr"
            # Blend visual prior lightly while letting explicit text cues resolve white-page ambiguity
            logits = {
                "prescription": visual_scores["prescription"] * 0.4 + rx_hits * 0.55,
                "lab_report": visual_scores["lab_report"] * 0.4 + lab_hits * 0.55,
                "xray": visual_scores["xray"] * 0.6,
                "medical_scan": visual_scores["medical_scan"] * 0.6,
                "other": visual_scores["other"] * 0.4 + other_hits * 0.65,
            }
            if rx_terms:
                evidence.append(f"Prescription cues: {', '.join(rx_terms[:5])}")
            if lab_terms:
                evidence.append(f"Lab report cues: {', '.join(lab_terms[:5])}")
            if other_terms:
                evidence.append(f"Non-medical cues: {', '.join(other_terms[:5])}")

            t = torch.tensor([logits[c] for c in DOCUMENT_CATEGORIES], dtype=torch.float32)
            probs = torch.softmax(t * 2.2, dim=0).tolist()
            fused = {c: float(p) for c, p in zip(DOCUMENT_CATEGORIES, probs)}
        elif is_imaging:
            evidence.append(f"Visual match from CLIP: {visual_best} ({round(visual_scores[visual_best] * 100)}%)")

        rounded_scores = {c: round(fused[c], 4) for c in DOCUMENT_CATEGORIES}
        best_category = max(rounded_scores, key=rounded_scores.get)
        best_confidence = rounded_scores[best_category]
        needs_review = best_confidence < CLASSIFIER_CONFIDENCE_THRESHOLD

        return {
            "model": CLIP_MODEL_NAME,
            "mode": decision_source,
            "modelTrained": True,
            "category": best_category,
            "categoryLabel": CATEGORY_LABELS.get(best_category, best_category),
            "confidence": best_confidence,
            "scores": rounded_scores,
            "visualScores": {c: round(visual_scores[c], 4) for c in DOCUMENT_CATEGORIES},
            "evidence": evidence,
            "needsManualReview": needs_review,
            "message": (
                "Low confidence classification — please verify the category manually."
                if needs_review
                else "Classified using pretrained CLIP vision + OCR text verification."
                if decision_source == "hybrid_clip_ocr"
                else "Classified using pretrained CLIP visual analysis."
            ),
        }


document_classifier = CLIPDocumentClassifier()
