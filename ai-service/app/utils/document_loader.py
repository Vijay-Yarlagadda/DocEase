import io
from urllib.parse import urlparse
import httpx
import pymupdf as fitz  # PyMuPDF
from PIL import Image
from app.config import MAX_DOWNLOAD_BYTES, DOWNLOAD_TIMEOUT_SECONDS, MAX_OCR_PAGES


class DocumentLoadError(Exception):
    """Raised when a remote medical document cannot be fetched or decoded."""


def validate_document_url(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise DocumentLoadError("Invalid document URL. Only http and https URLs are supported.")
    return url


def fetch_document_bytes(url: str) -> tuple[bytes, str]:
    validate_document_url(url)
    try:
        with httpx.Client(timeout=DOWNLOAD_TIMEOUT_SECONDS, follow_redirects=True) as client:
            with client.stream("GET", url) as response:
                if response.status_code >= 400:
                    raise DocumentLoadError(f"Failed to download document (HTTP {response.status_code}).")

                content_type = (response.headers.get("content-type") or "").split(";")[0].strip().lower()
                chunks: list[bytes] = []
                total = 0
                for chunk in response.iter_bytes(chunk_size=65536):
                    total += len(chunk)
                    if total > MAX_DOWNLOAD_BYTES:
                        raise DocumentLoadError("Document exceeds the maximum allowed size for AI processing.")
                    chunks.append(chunk)

                return b"".join(chunks), content_type
    except httpx.HTTPError as exc:
        raise DocumentLoadError(f"Network error while fetching document: {exc}") from exc


def is_pdf_document(data: bytes, content_type: str = "", file_name: str = "") -> bool:
    if data[:4] == b"%PDF":
        return True
    if "pdf" in (content_type or "").lower():
        return True
    if (file_name or "").lower().endswith(".pdf"):
        return True
    return False


def bytes_to_images(
    data: bytes,
    content_type: str = "",
    file_name: str = "",
    max_pages: int = MAX_OCR_PAGES,
) -> list[Image.Image]:
    """Convert PDF bytes or image bytes into RGB PIL images without external binaries."""
    if is_pdf_document(data, content_type, file_name):
        try:
            pdf = fitz.open(stream=data, filetype="pdf")
            images: list[Image.Image] = []
            pages_to_render = min(len(pdf), max_pages)
            matrix = fitz.Matrix(2.0, 2.0)  # 2x render for crisp OCR readability
            for page_index in range(pages_to_render):
                page = pdf.load_page(page_index)
                pix = page.get_pixmap(matrix=matrix, alpha=False)
                img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                images.append(img)
            pdf.close()
            if not images:
                raise DocumentLoadError("PDF contains no renderable pages.")
            return images
        except DocumentLoadError:
            raise
        except Exception as exc:
            raise DocumentLoadError(f"Failed to render PDF pages: {exc}") from exc

    try:
        img = Image.open(io.BytesIO(data)).convert("RGB")
        return [img]
    except Exception as exc:
        raise DocumentLoadError(f"Unsupported or corrupted image file: {exc}") from exc
