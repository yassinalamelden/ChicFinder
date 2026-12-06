"""
api/routes/catalog.py
=====================
Endpoints that back the ChicFinder mobile web app. They run entirely on the
local artifacts (fine-tuned FashionCLIP + FAISS index + metadata + images on
disk), so the full app works offline on a laptop.

  POST /api/v1/match                       photo -> ranked products + detected tags
  GET  /api/v1/catalog/feed                store-diverse picks for the home screen
  GET  /api/v1/catalog/stores              partner stores derived from the catalog
  GET  /api/v1/catalog/stores/{store_id}   one store
  GET  /api/v1/catalog/products            browse/filter/search products
  GET  /api/v1/catalog/products/{id}       product detail + visually similar items
  GET  /api/v1/catalog/images/{filename}   product image (optionally ?w= thumbnail)
"""

from __future__ import annotations

import datetime as _dt
import io
import logging
import time
from pathlib import Path
from typing import Optional

import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, ImageOps
from starlette.concurrency import run_in_threadpool

from api.dependencies.auth import get_current_user
from chic_finder.catalog import GROUPS, Catalog, get_catalog
from chic_finder.config import settings

logger = logging.getLogger(__name__)

router = APIRouter()

MAX_UPLOAD_BYTES = 15 * 1024 * 1024
THUMB_WIDTHS = {240, 480, 800}
SEARCH_DEPTH = 300  # FAISS rows to pull before de-duplicating into products


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------


def _vector_store():
    from ai_engine.embeddings.vector_store import FAISSVectorStore

    try:
        return FAISSVectorStore.get_instance()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _rank_rows(
    catalog: Catalog,
    scores: np.ndarray,
    rows: np.ndarray,
    exclude: Optional[str] = None,
) -> list[dict]:
    """Collapse FAISS image hits into unique products, best image per product."""
    seen: set[str] = set()
    out: list[dict] = []
    for score, row in zip(scores, rows):
        if row < 0:
            continue
        product, filename = catalog.product_for_row(int(row))
        if product is None or product.key in seen or product.key == exclude:
            continue
        seen.add(product.key)
        # Show the exact photo that matched unless it's an augmented copy.
        image = filename if filename in product.images else None
        item = product.to_summary(image=image)
        item["score"] = round(float(score), 4)
        item["match"] = max(0, min(99, round(float(score) * 100)))
        out.append(item)
    return out


def _prepare_image(raw: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img)  # phone photos arrive rotated
        img = img.convert("RGB")
    except Exception as exc:
        raise HTTPException(status_code=400, detail="That file isn't an image we can read.") from exc
    img.thumbnail((768, 768))
    return img


def _search_image(img: Image.Image) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    store = _vector_store()
    enc = store._encoder
    vec = enc._normalize(enc._encode(img)).astype(np.float32)
    scores, rows = store._index.search(vec[None, :], SEARCH_DEPTH)
    return vec, scores[0], rows[0]


def _tags_for(vec: np.ndarray) -> list[dict]:
    try:
        from ai_engine.embeddings.zero_shot import ZeroShotTagger

        return ZeroShotTagger.get_instance().tag(vec)
    except Exception as exc:  # tagging is a nice-to-have, never fail the search
        logger.warning("Zero-shot tagging failed: %s", exc)
        return []


# ---------------------------------------------------------------------------
# POST /match
# ---------------------------------------------------------------------------


@router.post("/match")
async def match_outfit(
    file: UploadFile = File(...),
    limit: int = Form(60),
    _user: dict = Depends(get_current_user),
):
    started = time.perf_counter()
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty upload.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image is larger than 15 MB.")

    img = _prepare_image(raw)
    catalog = get_catalog()
    vec, scores, rows = await run_in_threadpool(_search_image, img)
    results = _rank_rows(catalog, scores, rows)[: max(1, min(limit, 120))]
    tags = await run_in_threadpool(_tags_for, vec)

    counts: dict[str, int] = {}
    for r in results:
        counts[r["category"]] = counts.get(r["category"], 0) + 1

    return {
        "results": results,
        "tags": tags,
        "category_counts": {g: counts[g] for g in GROUPS if g in counts},
        "processing_time_ms": round((time.perf_counter() - started) * 1000),
        "engine": "fashionclip-faiss",
        "index_size": len(catalog.row_to_file),
    }


# ---------------------------------------------------------------------------
# Catalog browse
# ---------------------------------------------------------------------------


@router.get("/catalog/feed")
async def catalog_feed(limit: int = Query(12, ge=1, le=48), seed: Optional[str] = None):
    catalog = get_catalog()
    seed = seed or _dt.date.today().isoformat()  # stable for a day
    return {
        "items": [p.to_summary() for p in catalog.feed(limit=limit, seed=seed)],
        "product_count": len(catalog.products),
        "store_count": len(catalog.stores),
    }


@router.get("/catalog/stores")
async def catalog_stores():
    return get_catalog().store_list()


@router.get("/catalog/stores/{store_id}")
async def catalog_store(store_id: str):
    store = get_catalog().stores.get(store_id)
    if not store:
        raise HTTPException(status_code=404, detail="Store not found.")
    return store


@router.get("/catalog/products")
async def catalog_products(
    store: Optional[str] = None,
    category: Optional[str] = None,
    q: Optional[str] = None,
    offset: int = Query(0, ge=0),
    limit: int = Query(24, ge=1, le=100),
):
    items = get_catalog().filter_products(store=store, category=category, q=q)
    return {
        "items": [p.to_summary() for p in items[offset: offset + limit]],
        "total": len(items),
        "offset": offset,
        "limit": limit,
    }


@router.get("/catalog/products/{product_id}")
async def catalog_product(product_id: str, similar: int = Query(8, ge=0, le=24)):
    catalog = get_catalog()
    product = catalog.products.get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    detail = product.to_detail()
    detail["store"] = catalog.stores.get(product.source)
    detail["similar"] = []
    if similar and product.images:
        row = catalog.file_to_row.get(product.images[0])
        if row is not None:
            def _similar():
                index = _vector_store()._index
                vec = index.reconstruct(row)
                scores, rows = index.search(np.asarray(vec, dtype=np.float32)[None, :], 80)
                return _rank_rows(catalog, scores[0], rows[0], exclude=product.key)[:similar]

            detail["similar"] = await run_in_threadpool(_similar)
    return detail


# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------

_CACHE_HEADERS = {"Cache-Control": "public, max-age=604800, immutable"}


def _thumbnail(src: Path, width: int) -> Path:
    out = Path(settings.THUMBNAIL_CACHE_DIR) / f"w{width}" / (src.stem + ".webp")
    if out.exists():
        return out
    out.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        im = im.convert("RGB")
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        tmp = out.with_suffix(".tmp")
        im.save(tmp, "WEBP", quality=82, method=4)
        tmp.replace(out)
    return out


@router.get("/catalog/images/{filename}")
async def catalog_image(filename: str, w: Optional[int] = None):
    # Only files the catalog knows about are served: no path traversal possible.
    path = get_catalog().resolve_image(filename)
    if path is None:
        raise HTTPException(status_code=404, detail="Image not found.")
    if w:
        width = min(THUMB_WIDTHS, key=lambda t: abs(t - w))
        thumb = await run_in_threadpool(_thumbnail, path, width)
        return FileResponse(thumb, media_type="image/webp", headers=_CACHE_HEADERS)
    return FileResponse(path, headers=_CACHE_HEADERS)
