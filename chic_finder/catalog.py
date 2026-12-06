"""
chic_finder/catalog.py
======================
Local product catalog built from the artifacts that ship with the FAISS index:

    data/index_to_image_id.json   FAISS row  -> image filename
    data/metadata.json            image stem -> product metadata
    data/train/, data/validation/ the image files themselves

The catalog joins these into products (one product, many images), normalises
the messy per-store categories into a small set of groups the mobile app can
filter on, and resolves image filenames to files on disk so the API can serve
them (and cached thumbnails) without any network access.

Everything is loaded once, lazily, via ``get_catalog()``.
"""

from __future__ import annotations

import json
import logging
import random
import re
import threading
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Optional
from urllib.parse import urlparse

from chic_finder.config import settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Store display info (keyed by the `source` field in metadata)
# ---------------------------------------------------------------------------

STORE_INFO: dict[str, dict[str, str]] = {
    "tomato": {
        "name": "Tomato Store",
        "tagline": "Egypt's multi-brand fashion retailer: clothing, accessories and the latest trends.",
    },
    "ravin": {
        "name": "Ravin",
        "tagline": "On-trend streetwear and casual essentials from one of Egypt's most stylish local brands.",
    },
    "townteam": {
        "name": "Town Team",
        "tagline": "Egyptian sportswear and casual fashion for men, women and kids.",
    },
    # The rest get a description generated from their actual catalog mix
    # (see _describe_store) so it can never contradict what the store sells.
    "in": {"name": "In Your Shoe"},
    "or": {"name": "OR"},
    "solang": {"name": "Solang"},
    "carrot": {"name": "Carrot"},
    "concrete": {"name": "Concrete"},
    "mobaco": {"name": "Mobaco"},
    "boheme": {"name": "Bohème"},
    "psych": {"name": "Psych"},
    "asili": {"name": "Asili"},
    "y": {"name": "Y Studios"},
    "defacto": {"name": "DeFacto"},
}


def _describe_store(prods: list["Product"], groups: dict[str, int]) -> str:
    """e.g. "Women's & men's fashion: tops, bottoms and dresses." from real data."""
    n = len(prods) or 1
    share = {"women": 0, "men": 0, "kids": 0}
    for p in prods:
        g = (p.gender or "").lower()
        if p.is_kids:
            share["kids"] += 1
        elif g.startswith("wom") or g.startswith("fem"):
            share["women"] += 1
        elif g.startswith("men") or g.startswith("male"):
            share["men"] += 1
    present = [k for k in ("women", "men", "kids") if share[k] / n >= 0.15]
    if present == ["kids"]:
        audience = "Kidswear"
    elif not present:
        audience = "Fashion"
    else:
        names = {"women": "women's", "men": "men's", "kids": "kids'"}
        parts = [names[k] for k in present]
        label = parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " & " + parts[-1]
        audience = f"{label[0].upper()}{label[1:]} fashion"
    top = [g.lower() for g, _ in sorted(groups.items(), key=lambda kv: -kv[1]) if g != "Other"][:3]
    if not top:
        return f"{audience}."
    cats = top[0] if len(top) == 1 else ", ".join(top[:-1]) + " and " + top[-1]
    return f"{audience}: {cats}."

# Filter groups, in the order the app shows them.
GROUPS = ["Tops", "Bottoms", "Dresses", "Outerwear", "Sets", "Shoes", "Accessories", "Other"]

# Ordered keyword rules: first group whose pattern matches wins.
_GROUP_RULES: list[tuple[str, re.Pattern[str]]] = [
    ("Shoes", re.compile(r"\b(footwear|sneakers?|sandals?|heels?|mules?|slippers?|boots?|shoes?|loafers?|slides?|flats)\b")),
    ("Accessories", re.compile(r"\b(bags?|handbags?|totes?|belts?|wallets?|hats?|caps?|scarf|scarves|socks?|tights|accessor(y|ies)|sunglasses|jewel(le)?ry|backpacks?)\b")),
    ("Sets", re.compile(r"\b(sets?|pajamas?|pyjamas?|tracksuits?|co-?ords?|two-piece)\b")),
    ("Dresses", re.compile(r"\b(dress(es)?|jumpsuits?|abayas?|kaftans?)\b")),
    ("Outerwear", re.compile(r"\b(jackets?|coats?|blazers?|cardigans?|outerwear|vests?|gilets?|kimonos?|parkas?|puffers?)\b")),
    ("Bottoms", re.compile(r"\b(pants|jeans|trousers?|shorts|skirts?|skorts?|bottoms|jorts|sweatpants|joggers?|leggings?|culottes?)\b")),
    ("Tops", re.compile(r"\b(tops?|tees?|t-?shirts?|shirts?|blouses?|polos?|pullovers?|sweatshirts?|hoodies?|tanks?|crop|turtle ?neck|sweaters?|knit|bodysuits?|camis?|corset)\b")),
]

_KIDS_PATTERN = re.compile(r"\b(kids?|girls?|boys?|baby|toddler|infant)\b", re.I)


def group_for(category: str, subcategory: str, title: str) -> str:
    """Map a raw store category/subcategory/title onto one of GROUPS."""
    # Subcategory and category are more reliable than titles, so test them first.
    for text in (subcategory, category, title):
        t = (text or "").lower()
        if not t or t in {"all", "unknown"}:
            continue
        for group, pattern in _GROUP_RULES:
            if pattern.search(t):
                return group
    return "Other"


_SKU_PREFIX = re.compile(r"^[A-Z]{0,4}\d{4,}[A-Z0-9]*\s*[-–:|]\s*")
_SKU_ONLY = re.compile(r"^[A-Z0-9][A-Z0-9\-_/]{5,}$")


def clean_title(title: str, subcategory: str, category: str, store_name: str) -> str:
    """Strip SKU codes some stores use as product names; fall back to the type."""
    t = _SKU_PREFIX.sub("", (title or "").strip())
    if not t or _SKU_ONLY.match(t):
        kind = subcategory or (category if category.lower() not in {"all", "unknown"} else "") or "piece"
        return f"{store_name} {kind}".strip()
    return t


def _image_index(filename: str, product_id: str) -> tuple[int, bool]:
    """(image position within the product, is_augmented) parsed from a filename."""
    stem = filename.rsplit(".", 1)[0]
    tail = stem.split(str(product_id), 1)[-1]
    m = re.match(r"_(\d+)", tail)
    return (int(m.group(1)) if m else 0), ("aug" in tail)


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------


@dataclass
class Product:
    key: str
    product_id: str
    source: str
    title: str
    brand: str
    store_name: str
    category: str
    subcategory: str
    group: str
    gender: str
    price: Optional[float]
    product_url: Optional[str]
    images: list[str] = field(default_factory=list)  # filenames, primary first
    _aug_images: list[str] = field(default_factory=list, repr=False)

    @property
    def is_kids(self) -> bool:
        return bool(
            _KIDS_PATTERN.search(self.gender or "")
            or _KIDS_PATTERN.search(self.category or "")
            or self.source == "carrot"
        )

    def to_summary(self, image: Optional[str] = None) -> dict:
        primary = image or (self.images[0] if self.images else None)
        return {
            "id": self.key,
            "title": self.title,
            "brand": self.store_name,
            "store_id": self.source,
            "category": self.group,
            "subcategory": self.subcategory or self.category,
            "gender": self.gender or None,
            "price_egp": self.price,
            "product_url": self.product_url,
            "image_url": image_path(primary) if primary else None,
        }

    def to_detail(self) -> dict:
        return {
            **self.to_summary(),
            "raw_category": self.category,
            "images": [image_path(f) for f in self.images],
        }


def image_path(filename: str) -> str:
    """Relative API path for an image (clients prefix their API origin)."""
    return f"{settings.API_V1_STR}/catalog/images/{filename}"


# ---------------------------------------------------------------------------
# Catalog
# ---------------------------------------------------------------------------


class Catalog:
    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir
        mapping_path = Path(settings.FAISS_MAPPING_PATH)
        metadata_path = data_dir / "metadata.json"

        with open(mapping_path, encoding="utf-8") as f:
            raw_mapping: dict[str, str] = json.load(f)
        with open(metadata_path, encoding="utf-8") as f:
            metadata: dict[str, dict] = json.load(f)

        # FAISS row -> filename, filename -> FAISS row
        self.row_to_file: dict[int, str] = {int(k): v for k, v in raw_mapping.items()}
        self.file_to_row: dict[str, int] = {v: k for k, v in self.row_to_file.items()}

        # filename -> absolute path on disk
        self.file_paths: dict[str, Path] = {}
        for sub in ("train", "validation", "raw_images", "images"):
            d = data_dir / sub
            if d.is_dir():
                for p in d.iterdir():
                    if p.is_file():
                        self.file_paths.setdefault(p.name, p)

        # Build products
        self.products: dict[str, Product] = {}
        self.file_to_product: dict[str, str] = {}
        positions: dict[str, list[tuple[int, str]]] = {}

        for filename in self.row_to_file.values():
            meta = metadata.get(filename.rsplit(".", 1)[0])
            if not meta:
                continue
            source = str(meta.get("source") or "unknown")
            pid = str(meta.get("product_id") or filename)
            key = f"{source}_{pid}"
            prod = self.products.get(key)
            if prod is None:
                info = STORE_INFO.get(source, {})
                category = str(meta.get("category") or "")
                subcategory = str(meta.get("subcategory") or "")
                store_name = info.get("name") or str(meta.get("brand") or source)
                title = clean_title(str(meta.get("title") or ""), subcategory, category, store_name)
                price = meta.get("price")
                try:
                    price = float(price) if price not in (None, "") else None
                except (TypeError, ValueError):
                    price = None
                prod = Product(
                    key=key,
                    product_id=pid,
                    source=source,
                    title=title,
                    brand=str(meta.get("brand") or info.get("name") or source),
                    store_name=store_name,
                    category=category,
                    subcategory=subcategory if subcategory.lower() not in {"all", "unknown"} else "",
                    group=group_for(category, subcategory, title),
                    gender=str(meta.get("gender") or ""),
                    price=price,
                    product_url=meta.get("product_url") or None,
                )
                self.products[key] = prod
            idx, is_aug = _image_index(filename, pid)
            if is_aug:
                prod._aug_images.append(filename)
            else:
                positions.setdefault(key, []).append((idx, filename))
            self.file_to_product[filename] = key

        for key, prod in self.products.items():
            ordered = [f for _, f in sorted(positions.get(key, []))]
            prod.images = ordered or prod._aug_images[:1]

        # Stores
        self.stores: dict[str, dict] = {}
        by_store: dict[str, list[Product]] = {}
        for prod in self.products.values():
            by_store.setdefault(prod.source, []).append(prod)
        for source, prods in by_store.items():
            info = STORE_INFO.get(source, {})
            groups: dict[str, int] = {}
            for p in prods:
                groups[p.group] = groups.get(p.group, 0) + 1
            website = None
            for p in prods:
                if p.product_url:
                    u = urlparse(p.product_url)
                    website = f"{u.scheme}://{u.netloc}"
                    break
            rng = random.Random(source)
            with_images = [p for p in prods if p.images]
            covers = [p.images[0] for p in rng.sample(with_images, min(3, len(with_images)))]
            self.stores[source] = {
                "id": source,
                "name": info.get("name") or prods[0].store_name,
                "description": info.get("tagline") or _describe_store(prods, groups),
                "website_url": website,
                "product_count": len(prods),
                "categories": [g for g in GROUPS if g in groups],
                "category_counts": {g: groups[g] for g in GROUPS if g in groups},
                "cover_images": [image_path(f) for f in covers],
            }

        logger.info(
            "Catalog ready | images=%d products=%d stores=%d files_on_disk=%d",
            len(self.row_to_file), len(self.products), len(self.stores), len(self.file_paths),
        )

    # ------------------------------------------------------------------ queries

    def product_for_row(self, row: int) -> tuple[Optional[Product], Optional[str]]:
        filename = self.row_to_file.get(row)
        if filename is None:
            return None, None
        key = self.file_to_product.get(filename)
        return (self.products.get(key) if key else None), filename

    def store_list(self) -> list[dict]:
        return sorted(self.stores.values(), key=lambda s: -s["product_count"])

    def filter_products(
        self,
        store: Optional[str] = None,
        category: Optional[str] = None,
        q: Optional[str] = None,
        include_kids: bool = True,
    ) -> list[Product]:
        items: Iterable[Product] = self.products.values()
        if store:
            items = (p for p in items if p.source == store)
        if category and category.lower() != "all":
            items = (p for p in items if p.group.lower() == category.lower())
        if not include_kids:
            items = (p for p in items if not p.is_kids)
        if q:
            terms = q.lower().split()
            items = (
                p for p in items
                if all(t in f"{p.title} {p.subcategory} {p.category} {p.store_name}".lower() for t in terms)
            )
        return [p for p in items if p.images]

    def feed(self, limit: int = 12, seed: Optional[str] = None) -> list[Product]:
        """A store-diverse sample of adult products that have a price and a photo."""
        rng = random.Random(seed)
        pool: dict[str, list[Product]] = {}
        for p in self.products.values():
            if p.images and p.price and not p.is_kids and p.group != "Other":
                pool.setdefault(p.source, []).append(p)
        for prods in pool.values():
            rng.shuffle(prods)
        sources = list(pool)
        rng.shuffle(sources)
        out: list[Product] = []
        while len(out) < limit and any(pool.values()):
            for s in sources:
                if pool[s] and len(out) < limit:
                    out.append(pool[s].pop())
        return out

    def resolve_image(self, filename: str) -> Optional[Path]:
        return self.file_paths.get(filename)


_catalog: Optional[Catalog] = None
_lock = threading.Lock()


def get_catalog() -> Catalog:
    global _catalog
    if _catalog is None:
        with _lock:
            if _catalog is None:
                _catalog = Catalog(Path(settings.CATALOG_DATA_DIR))
    return _catalog
