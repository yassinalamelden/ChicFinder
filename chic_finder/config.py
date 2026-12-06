import os
from dataclasses import dataclass, field
from typing import List
from dotenv import load_dotenv

load_dotenv()

@dataclass
class Config:
    """
    Configuration dataclass for ChicFinder.
    Reads from .env file and provides default values.
    """
    # API Settings
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "ChicFinder"
    APP_ENV: str = field(default_factory=lambda: os.getenv("APP_ENV", "development"))
    
    # AI Model Settings (Gemini via OpenRouter's OpenAI-compatible API)
    OPENROUTER_API_KEY: str = field(default_factory=lambda: os.getenv("OPENROUTER_API_KEY", ""))
    OPENROUTER_MODEL: str = field(default_factory=lambda: os.getenv("OPENROUTER_MODEL", "google/gemini-2.5-flash"))
    
    # AI Engine Settings
    MARQO_URL: str = field(default_factory=lambda: os.getenv("MARQO_URL", "http://localhost:8882"))
    MARQO_INDEX_NAME: str = field(default_factory=lambda: os.getenv("MARQO_INDEX_NAME", "chic-finder-index"))
    VECTOR_DB_PATH: str = field(default_factory=lambda: os.getenv("VECTOR_DB_PATH", "data/faiss_index"))
    IMAGE_DB_PATH: str = field(default_factory=lambda: os.getenv("IMAGE_DB_PATH", "data/images"))
    EMBEDDING_DIM: int = 256

    # FAISS index artifact paths (overridable so ECS can point them at the EFS mount)
    FAISS_INDEX_PATH: str = field(default_factory=lambda: os.getenv("FAISS_INDEX_PATH", "data/embeddings.index"))
    FAISS_MAPPING_PATH: str = field(default_factory=lambda: os.getenv("FAISS_MAPPING_PATH", "data/index_to_image_id.json"))

    # Local catalog (metadata.json + data/train|validation images) used by the mobile app API
    CATALOG_DATA_DIR: str = field(default_factory=lambda: os.getenv("CATALOG_DATA_DIR", "data"))
    THUMBNAIL_CACHE_DIR: str = field(default_factory=lambda: os.getenv("THUMBNAIL_CACHE_DIR", "data/.thumbs"))
    
    # Model Paths
    SEGMENTER_MODEL_PATH: str = field(default_factory=lambda: os.getenv("SEGMENTER_MODEL_PATH", "models/segmenter_vit_b.pth"))
    ENCODER_MODEL_PATH: str = field(default_factory=lambda: os.getenv("ENCODER_MODEL_PATH", "models/fashion_encoder_vgg16.pth"))

    # Firebase Admin SDK
    FIREBASE_CREDENTIALS_PATH: str = field(default_factory=lambda: os.getenv("FIREBASE_CREDENTIALS_PATH", ""))

settings = Config()
