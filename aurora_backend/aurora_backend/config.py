"""
Aurora Configuration System
Centralized configuration for all system components
"""

from dataclasses import dataclass
from pydantic_settings import BaseSettings
from pydantic import Field
from typing import Optional
import os


@dataclass
class AuroraConfig:
    """Configuration for the Aurora Synaptic Engine backend."""

    # Signal settings
    sample_rate_hz: int = 128
    window_seconds: float = 2.0
    eeg_channels: int = 8
    bio_channels: int = 2  # HR + EDA

    # Latent model
    latent_dim: int = 64
    d_model: int = 64
    transformer_layers: int = 2
    transformer_heads: int = 4

    # Manifold / hierarchy
    hierarchy_depth: int = 3
    k_per_level: int = 5
    posterior_alpha: float = 0.95  # EMA for posterior mass
    temperature: float = 1.0
    pruning_threshold: float = 0.01

    # Temporal smoothing
    smoothing_window: int = 5

    # Dataset construction
    init_dataset_samples_per_task: int = 50


DEFAULT_CONFIG = AuroraConfig()


# ===== Extended Production Configuration =====

class EncoderConfig(BaseSettings):
    """Multimodal Encoder Configuration"""
    
    # Input dimensions
    eeg_channels: int = 64
    emg_channels: int = 8
    hrv_dim: int = 1
    gsr_dim: int = 1
    eye_tracking_dim: int = 4  # x, y, pupil_diameter, blink
    
    # Temporal parameters
    sequence_length: int = 256  # samples per window
    sampling_rate: int = 256  # Hz
    
    # Architecture
    embedding_dim: int = 128
    cnn_channels: list[int] = Field(default=[64, 128, 256])
    cnn_kernel_sizes: list[int] = Field(default=[7, 5, 3])
    transformer_layers: int = 4
    transformer_heads: int = 8
    transformer_dim_feedforward: int = 512
    dropout: float = 0.1
    
    # Training
    batch_size: int = 32
    learning_rate: float = 1e-4
    weight_decay: float = 1e-5
    max_epochs: int = 100
    
    # Loss weights
    contrastive_weight: float = 1.0
    smoothness_weight: float = 0.1
    reconstruction_weight: float = 0.5
    
    class Config:
        env_prefix = "ENCODER_"


class ManifoldConfig(BaseSettings):
    """Hierarchical Manifold Configuration"""
    
    # HDBSCAN parameters
    min_cluster_size: int = 15
    min_samples: int = 5
    cluster_selection_epsilon: float = 0.1
    metric: str = "euclidean"
    
    # Hierarchy
    max_depth: int = 5
    min_cluster_stability: float = 0.5
    merge_threshold: float = 0.3
    split_threshold: float = 0.7
    
    # Dynamics
    birth_min_points: int = 20
    death_max_points: int = 5
    outlier_percentile: float = 95.0
    
    # FAISS index
    faiss_index_type: str = "IVF"
    faiss_nlist: int = 100
    faiss_nprobe: int = 10
    
    # Performance
    update_batch_size: int = 100
    max_points_per_cluster: int = 10000
    
    class Config:
        env_prefix = "MANIFOLD_"


class TemporalConfig(BaseSettings):
    """Temporal Coherence Configuration"""
    
    # Transition model
    alpha: float = 2.0  # distance penalty
    beta: float = 0.5   # entropy penalty
    transition_window: int = 10
    
    # Kalman smoothing
    process_noise: float = 0.01
    measurement_noise: float = 0.1
    
    # Learning
    transition_learning_rate: float = 0.01
    transition_decay: float = 0.99
    
    # Monitoring
    max_jump_distance: float = 3.0
    entropy_threshold: float = 2.0
    
    class Config:
        env_prefix = "TEMPORAL_"


class PruningConfig(BaseSettings):
    """Logarithmic Pruning Configuration"""
    
    # Beam search
    beam_width: int = 10
    max_candidates: int = 100
    
    # Scoring
    likelihood_weight: float = 0.7
    prior_weight: float = 0.3
    
    # Adaptive thresholds
    confidence_threshold: float = 0.5
    adaptive_beam: bool = True
    min_beam_width: int = 3
    max_beam_width: int = 20
    
    # Performance
    max_search_depth: int = 10
    early_stopping_threshold: float = 0.95
    
    class Config:
        env_prefix = "PRUNING_"


class RAGConfig(BaseSettings):
    """Scientific RAG Configuration"""
    
    # Embedding
    model_name: str = "all-MiniLM-L6-v2"
    embedding_dim: int = 384
    chunk_size: int = 512
    chunk_overlap: int = 50
    
    # FAISS
    index_path: str = "./data/rag_index"
    top_k: int = 10
    rerank_top_k: int = 5
    
    # Sources
    pubmed_cache: str = "./data/pubmed_cache"
    arxiv_cache: str = "./data/arxiv_cache"
    max_abstracts: int = 100000
    
    # OpenAI (optional for hypothesis generation)
    openai_api_key: Optional[str] = None
    openai_model: str = "gpt-4-turbo-preview"
    
    # Retrieval
    similarity_threshold: float = 0.6
    max_citations: int = 10
    
    class Config:
        env_prefix = "RAG_"
        protected_namespaces = ('settings_', )


class AgentConfig(BaseSettings):
    """SpoonOS Agent Configuration"""
    
    # Agent behavior
    max_iterations: int = 10
    reasoning_timeout: int = 30  # seconds
    
    # Memory
    memory_size: int = 1000
    persistent_memory: bool = True
    
    # Communication
    message_queue_size: int = 100
    agent_timeout: int = 60
    
    # Logging
    log_level: str = "INFO"
    trace_reasoning: bool = True
    
    class Config:
        env_prefix = "AGENT_"


class DatabaseConfig(BaseSettings):
    """Database Configuration"""
    
    # SQLite
    database_url: str = "sqlite+aiosqlite:///./data/aurora.db"
    echo: bool = False
    
    # Connection
    pool_size: int = 10
    max_overflow: int = 20
    pool_timeout: int = 30
    
    # Migrations
    alembic_ini: str = "./alembic.ini"
    
    class Config:
        env_prefix = "DB_"


class APIConfig(BaseSettings):
    """API Configuration"""
    
    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    reload: bool = False
    workers: int = 4
    
    # CORS
    cors_origins: list[str] = Field(default=["http://localhost:3000"])
    
    # Authentication
    secret_key: str = "your-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    
    # Rate limiting
    rate_limit_per_minute: int = 100
    
    # WebSocket
    ws_heartbeat_interval: int = 30
    ws_max_connections: int = 100
    
    class Config:
        env_prefix = "API_"


class ProductionConfig(BaseSettings):
    """Master Production Configuration"""
    
    # Environment
    environment: str = "development"
    debug: bool = True
    
    # Paths
    data_dir: str = "./data"
    models_dir: str = "./models"
    logs_dir: str = "./logs"
    reports_dir: str = "./reports"
    
    # Performance
    device: str = "cuda"  # cuda, mps, or cpu
    num_workers: int = 4
    prefetch_factor: int = 2
    
    # Components
    encoder: EncoderConfig = Field(default_factory=EncoderConfig)
    manifold: ManifoldConfig = Field(default_factory=ManifoldConfig)
    temporal: TemporalConfig = Field(default_factory=TemporalConfig)
    pruning: PruningConfig = Field(default_factory=PruningConfig)
    rag: RAGConfig = Field(default_factory=RAGConfig)
    agent: AgentConfig = Field(default_factory=AgentConfig)
    database: DatabaseConfig = Field(default_factory=DatabaseConfig)
    api: APIConfig = Field(default_factory=APIConfig)
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


# Singleton instance
_prod_config: Optional[ProductionConfig] = None


def get_production_config() -> ProductionConfig:
    """Get global production configuration singleton"""
    global _prod_config
    if _prod_config is None:
        _prod_config = ProductionConfig()
        
        # Ensure directories exist
        for path in [_prod_config.data_dir, _prod_config.models_dir, 
                     _prod_config.logs_dir, _prod_config.reports_dir]:
            os.makedirs(path, exist_ok=True)
    
    return _prod_config


def reset_config():
    """Reset configuration (for testing)"""
    global _prod_config
    _prod_config = None

