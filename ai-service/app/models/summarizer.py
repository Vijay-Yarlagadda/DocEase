from typing import Any
import torch
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

from app.config import (
    FLAN_T5_MODEL_NAME,
    SUMMARIZER_MAX_INPUT_TOKENS,
    SUMMARIZER_MAX_OUTPUT_TOKENS,
    SUMMARY_DISCLAIMER,
)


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


class FlanT5Summarizer:
    """Plain-language medical report summarizer backed by pretrained FLAN-T5."""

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
        prompt = (
            "Summarize this medical document text in simple, clear language for a patient. "
            "Keep exact numbers, units, medication names, and dates unchanged. "
            "Do NOT diagnose diseases, do NOT state whether values are normal or abnormal, "
            "and do NOT invent facts not present in the text.\n\n"
            f"Document text:\n{text_chunk}\n\nSummary:"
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
                num_beams=3,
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
        chunks = chunk_text(cleaned, max_chars=1400)[:6]  # Guard CPU latency on huge PDFs
        partials = [self._summarize_chunk(c) for c in chunks if c]
        combined = " ".join(p for p in partials if p).strip()

        if len(partials) > 1 and len(combined) > 500:
            # Second pass keeps multi-page reports crisp and non-repetitive
            final_summary = self._summarize_chunk(combined)
        else:
            final_summary = combined

        return {
            "model": FLAN_T5_MODEL_NAME,
            "summary": final_summary,
            "disclaimer": SUMMARY_DISCLAIMER,
            "chunksProcessed": len(chunks),
            "skipped": False,
            "message": "Summary generated successfully.",
        }


report_summarizer = FlanT5Summarizer()
