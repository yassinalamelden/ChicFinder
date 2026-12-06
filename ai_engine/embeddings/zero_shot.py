"""
ai_engine/embeddings/zero_shot.py
=================================
Zero-shot outfit tagging with the same FashionCLIP model that powers search.

Given the query image embedding we already computed for FAISS, score it
against short text prompts (garment type, colour, style) and return the
confident ones. No extra model, no API key, ~5 ms after the one-time text
embedding warm-up.
"""

from __future__ import annotations

import logging
import threading
from typing import Optional

import numpy as np

from ai_engine.embeddings.encoder import get_encoder

logger = logging.getLogger(__name__)

# garment -> slot shown in the UI ("top: shirt", "bottom: jeans" …)
GARMENTS: dict[str, str] = {
    "t-shirt": "top", "shirt": "top", "blouse": "top", "polo shirt": "top",
    "tank top": "top", "sweater": "top", "hoodie": "top", "sweatshirt": "top",
    "crop top": "top",
    "jacket": "outer", "blazer": "outer", "coat": "outer", "cardigan": "outer",
    "denim jacket": "outer",
    "dress": "dress", "jumpsuit": "dress",
    "jeans": "bottom", "trousers": "bottom", "wide-leg pants": "bottom",
    "shorts": "bottom", "skirt": "bottom", "sweatpants": "bottom",
    "sneakers": "shoes", "sandals": "shoes", "heels": "shoes", "boots": "shoes",
    "loafers": "shoes",
    "handbag": "bag", "tote bag": "bag",
    "two-piece set": "set", "tracksuit": "set",
}

COLOURS = [
    "black", "white", "ivory", "beige", "brown", "grey", "navy", "blue",
    "light blue", "green", "olive", "red", "burgundy", "pink", "purple",
    "yellow", "orange",
]

STYLES = [
    "casual", "streetwear", "formal", "minimal", "sporty", "bohemian",
    "elegant", "vintage", "smart casual", "modest", "loungewear",
]


class ZeroShotTagger:
    _instance: Optional["ZeroShotTagger"] = None
    _lock = threading.Lock()

    def __init__(self) -> None:
        enc = get_encoder()
        self._garments = list(GARMENTS)
        self._g = self._embed(enc, [f"a photo of a person wearing a {g}" for g in self._garments])
        self._c = self._embed(enc, [f"a photo of {c} clothing" for c in COLOURS])
        self._s = self._embed(enc, [f"a {s} outfit" for s in STYLES])
        try:
            self._scale = float(enc._model.logit_scale.exp().item())
        except Exception:
            self._scale = 100.0
        logger.info("ZeroShotTagger ready (logit scale %.1f)", self._scale)

    @staticmethod
    def _embed(enc, prompts: list[str]) -> np.ndarray:
        import torch

        tok = enc._processor.tokenizer(prompts, padding=True, return_tensors="pt")
        tok = {k: v.to(enc._device) for k, v in tok.items()}
        with torch.no_grad():
            out = enc._model.text_model(**tok)
            feats = enc._model.text_projection(out.pooler_output)
        feats = feats.cpu().numpy().astype(np.float32)
        return feats / np.linalg.norm(feats, axis=1, keepdims=True)

    @classmethod
    def get_instance(cls) -> "ZeroShotTagger":
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = cls()
        return cls._instance

    def _probs(self, vec: np.ndarray, bank: np.ndarray) -> np.ndarray:
        logits = self._scale * (bank @ vec)
        logits -= logits.max()
        e = np.exp(logits)
        return e / e.sum()

    def tag(self, image_vec: np.ndarray) -> list[dict]:
        """Return tags like {"slot": "top", "label": "shirt", "score": 0.41}."""
        v = image_vec.astype(np.float32)
        v = v / (np.linalg.norm(v) + 1e-10)
        tags: list[dict] = []

        gp = self._probs(v, self._g)
        seen_slots: set[str] = set()
        for i in np.argsort(-gp)[:6]:
            garment = self._garments[i]
            slot = GARMENTS[garment]
            if gp[i] < 0.08 or slot in seen_slots:
                continue
            seen_slots.add(slot)
            tags.append({"slot": slot, "label": garment, "score": round(float(gp[i]), 3)})
            if len(tags) >= 3:
                break

        cp = self._probs(v, self._c)
        order = np.argsort(-cp)
        tags.append({"slot": "colour", "label": COLOURS[order[0]], "score": round(float(cp[order[0]]), 3)})
        if cp[order[1]] >= 0.2:
            tags.append({"slot": "colour", "label": COLOURS[order[1]], "score": round(float(cp[order[1]]), 3)})

        sp = self._probs(v, self._s)
        si = int(np.argmax(sp))
        tags.append({"slot": "style", "label": STYLES[si], "score": round(float(sp[si]), 3)})
        return tags
