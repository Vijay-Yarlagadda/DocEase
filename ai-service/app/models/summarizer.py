from typing import Any
import torch
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

from app.config import (
    FLAN_T5_MODEL_NAME,
    SUMMARIZER_MAX_INPUT_TOKENS,
    SUMMARIZER_MAX_OUTPUT_TOKENS,
    SUMMARY_DISCLAIMER,
)
from app.models.ocr import extract_structured_fields


def chunk_text(text: str, max_chars: int = 1400) -> list[str]:
    """Split long OCR text into manageable chunks on line/sentence boundaries."""
    cleaned = (text or "").strip()
    if not cleaned:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]

    chunks: list[str] = []
    current = ""
    for line in cleaned.splitlines():
        line = line.strip()
        if not line:
            continue
        candidate = f"{current}\n{line}".strip() if current else line
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                chunks.append(current)
            if len(line) > max_chars:
                for start in range(0, len(line), max_chars):
                    chunks.append(line[start:start + max_chars])
                current = ""
            else:
                current = line

    if current:
        chunks.append(current)
    return chunks


def _build_grounded_fallback(text: str) -> str:
    """
    Deterministic, zero-hallucination summary assembled directly from extracted fields
    whenever FLAN-T5 returns an overly terse output (e.g., < 8 words).
    """
    fields = extract_structured_fields(text)
    parts: list[str] = []

    if fields["dates"]:
        parts.append(f"Recorded date(s): {', '.join(fields['dates'])}.")

    if fields["measurements"]:
        formatted = [f"{m['label']}: {m['value']} {m['unit']}" for m in fields["measurements"][:10]]
        parts.append(f"Extracted measurements include {'; '.join(formatted)}.")

    if not parts:
        # Clean concise excerpt of the first informative lines
        lines = [ln.strip() for ln in text.splitlines() if len(ln.strip()) > 3][:4]
        if lines:
            parts.append(" ".join(lines)[:320])

    return " ".join(parts).strip()


class FlanT5Summarizer:
    """Plain-language medical report summarizer backed by pretrained FLAN-T5 with value preservation guard."""

    def __init__(self) -> None:
        self._tokenizer = None
        self._model = None
        self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    def _load(self) -> None:
        if self._model is not None and self._tokenizer is not None:
            return
        self._tokenizer = AutoTokenizer.from_pretrained(FLAN_T5_MODEL_NAME)
        self._model = AutoModelForSeq2SeqLM.from_pretrained(FLAN_T5_MODEL_NAME)
        self._model.to(self._device)
        self._model.eval()

    def status(self) -> dict[str, Any]:
        return {
            "model": FLAN_T5_MODEL_NAME,
            "loaded": self._model is not None,
            "device": str(self._device),
        }

    def _summarize_chunk(self, text_chunk: str) -> str:
        # Short positive instruction works significantly better than long negative rules on FLAN-T5
        prompt = (
            "Write a clear, factual summary of the key findings, numbers, units, medicines, "
            "and dates in the following medical text:\n\n"
            f"{text_chunk}"
        )
        inputs = self._tokenizer(
            prompt,
            return_tensors="pt",
            truncation=True,
            max_length=SUMMARIZER_MAX_INPUT_TOKENS,
        ).to(self._device)

        with torch.no_grad():
            output_ids = self._model.generate(
                **inputs,
                max_new_tokens=SUMMARIZER_MAX_OUTPUT_TOKENS,
                min_new_tokens=16,
                num_beams=4,
                early_stopping=True,
                no_repeat_ngram_size=3,
            )

        return self._tokenizer.decode(output_ids[0], skip_special_tokens=True).strip()

    def summarize(self, text: str) -> dict[str, Any]:
        cleaned = (text or "").strip()
        if len(cleaned) < 20:
            return {
                "model": FLAN_T5_MODEL_NAME,
                "summary": "",
                "disclaimer": SUMMARY_DISCLAIMER,
                "skipped": True,
                "message": "Not enough readable text to generate a reliable summary.",
            }

        self._load()
        chunks = chunk_text(cleaned, max_chars=1400)[:6]
        partials = [self._summarize_chunk(c) for c in chunks if c]
        model_summary = " ".join(p for p in partials if p).strip()

        if len(partials) > 1 and len(model_summary) > 500:
            model_summary = self._summarize_chunk(model_summary)

        # Ensure numeric lab values and dates are never dropped by smaller T5 models
        grounded = _build_grounded_fallback(cleaned)
        missing_values = False
        fields = extract_structured_fields(cleaned)
        for m in fields["measurements"][:5]:
            if m["value"] not in model_summary:
                missing_values = True
                break

        if len(model_summary.split()) < 8:
            final_summary = grounded or model_summary
        elif missing_values and grounded:
            final_summary = f"{model_summary} {grounded}".strip()
        else:
            final_summary = model_summary

        return {
            "model": FLAN_T5_MODEL_NAME,
            "summary": final_summary,
            "disclaimer": SUMMARY_DISCLAIMER,
            "chunksProcessed": len(chunks),
            "skipped": False,
            "message": "Summary generated successfully.",
        }


report_summarizer = FlanT5Summarizer()
