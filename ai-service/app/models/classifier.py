from typing import Any
import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image

from app.config import (
    DOCUMENT_CATEGORIES,
    CATEGORY_LABELS,
    CLASSIFIER_WEIGHTS_PATH,
    CLASSIFIER_CONFIDENCE_THRESHOLD,
)


class MobileNetV2DocumentClassifier:
    """
    Medical document type classifier based on MobileNetV2.
    Identifies document category ONLY (prescription, lab_report, xray, medical_scan, other).
    Does NOT diagnose diseases or interpret X-ray abnormalities.
    """

    def __init__(self) -> None:
        self._model: nn.Module | None = None
        self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self._weights_loaded = False
        self._categories = list(DOCUMENT_CATEGORIES)
        self._transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(
                mean=[0.485, 0.456, 0.406],
                std=[0.229, 0.224, 0.225],
            ),
        ])

    def _build_architecture(self, num_classes: int) -> nn.Module:
        model = models.mobilenet_v2(weights=None)
        in_features = model.classifier[1].in_features
        model.classifier[1] = nn.Linear(in_features, num_classes)
        return model

    def is_trained(self) -> bool:
        return CLASSIFIER_WEIGHTS_PATH.exists()

    def load(self) -> bool:
        if self._model is not None and self._weights_loaded:
            return True

        if not CLASSIFIER_WEIGHTS_PATH.exists():
            self._weights_loaded = False
            return False

        checkpoint = torch.load(CLASSIFIER_WEIGHTS_PATH, map_location=self._device)
        if isinstance(checkpoint, dict) and "categories" in checkpoint:
            self._categories = list(checkpoint["categories"])
            state_dict = checkpoint.get("model_state_dict", checkpoint)
        elif isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
            state_dict = checkpoint["model_state_dict"]
        else:
            state_dict = checkpoint

        model = self._build_architecture(len(self._categories))
        model.load_state_dict(state_dict)
        model.to(self._device)
        model.eval()
        self._model = model
        self._weights_loaded = True
        return True

    def status(self) -> dict[str, Any]:
        return {
            "model": "MobileNetV2",
            "weightsPath": str(CLASSIFIER_WEIGHTS_PATH),
            "modelTrained": self.is_trained(),
            "loaded": self._weights_loaded,
            "device": str(self._device),
            "categories": self._categories,
        }

    def classify(self, image: Image.Image) -> dict[str, Any]:
        if not self.load() or self._model is None:
            # Honest fallback: never fabricate predictions when fine-tuned weights are missing
            return {
                "model": "MobileNetV2",
                "modelTrained": False,
                "category": "other",
                "categoryLabel": CATEGORY_LABELS["other"],
                "confidence": 0.0,
                "scores": {},
                "needsManualReview": True,
                "message": (
                    "Fine-tuned MobileNetV2 weights not found at "
                    f"{CLASSIFIER_WEIGHTS_PATH.name}. Run evaluation/train_mobilenetv2_colab.ipynb "
                    "to train and place the checkpoint, or select the category manually."
                ),
            }

        rgb_image = image.convert("RGB")
        tensor = self._transform(rgb_image).unsqueeze(0).to(self._device)

        with torch.no_grad():
            logits = self._model(tensor)
            probabilities = torch.softmax(logits, dim=1)[0].cpu().tolist()

        scores = {
            cat: round(float(prob), 4)
            for cat, prob in zip(self._categories, probabilities)
        }
        best_category = max(scores, key=scores.get)
        best_confidence = scores[best_category]

        return {
            "model": "MobileNetV2",
            "modelTrained": True,
            "category": best_category,
            "categoryLabel": CATEGORY_LABELS.get(best_category, best_category),
            "confidence": best_confidence,
            "scores": scores,
            "needsManualReview": best_confidence < CLASSIFIER_CONFIDENCE_THRESHOLD,
            "message": (
                "Low confidence prediction — please verify the category manually."
                if best_confidence < CLASSIFIER_CONFIDENCE_THRESHOLD
                else "Document classified successfully."
            ),
        }


document_classifier = MobileNetV2DocumentClassifier()
