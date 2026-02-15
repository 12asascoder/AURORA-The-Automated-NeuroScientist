"""
Database Models for Aurora
SQLAlchemy ORM models for persistent storage
"""

from sqlalchemy import Column, Integer, String, Float, DateTime, JSON, ForeignKey, Text, Boolean
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime

Base = declarative_base()


class Experiment(Base):
    """Experiment session"""
    __tablename__ = 'experiments'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    config = Column(JSON, nullable=False)
    status = Column(String(50), default='active')  # active, paused, completed
    
    # Relationships
    embeddings = relationship("Embedding", back_populates="experiment", cascade="all, delete-orphan")
    clusters = relationship("Cluster", back_populates="experiment", cascade="all, delete-orphan")
    transitions = relationship("Transition", back_populates="experiment", cascade="all, delete-orphan")
    agent_logs = relationship("AgentLog", back_populates="experiment", cascade="all, delete-orphan")


class Embedding(Base):
    """Embedded signal representation"""
    __tablename__ = 'embeddings'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'), nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    
    # Embedding vector (stored as JSON array)
    vector = Column(JSON, nullable=False)
    
    # Metadata
    modality_metadata = Column(JSON, nullable=True)  # EEG, EMG, etc. contributions
    cluster_id = Column(String(50), nullable=True, index=True)
    confidence = Column(Float, nullable=True)
    is_outlier = Column(Boolean, default=False)
    
    # Relationships
    experiment = relationship("Experiment", back_populates="embeddings")


class Cluster(Base):
    """Hierarchical cluster node"""
    __tablename__ = 'clusters'
    
    id = Column(String(50), primary_key=True)  # e.g., "C0001"
    experiment_id = Column(Integer, ForeignKey('experiments.id'), nullable=False, index=True)
    
    # Tree structure
    parent_id = Column(String(50), nullable=True, index=True)
    depth = Column(Integer, default=0)
    
    # Cluster properties
    centroid = Column(JSON, nullable=False)  # Mean embedding
    size = Column(Integer, default=0)
    stability = Column(Float, default=0.0)
    confidence = Column(Float, default=0.0)
    
    # Lifecycle
    birth_time = Column(DateTime, default=datetime.utcnow)
    death_time = Column(DateTime, nullable=True)
    last_update = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_active = Column(Boolean, default=True)
    is_outlier = Column(Boolean, default=False)
    
    # Annotation
    annotation = Column(Text, nullable=True)
    keywords = Column(JSON, nullable=True)  # List of extracted keywords
    
    # Relationships
    experiment = relationship("Experiment", back_populates="clusters")
    citations = relationship("Citation", back_populates="cluster", cascade="all, delete-orphan")
    transitions_from = relationship("Transition", foreign_keys="[Transition.from_cluster_id]", back_populates="from_cluster")
    transitions_to = relationship("Transition", foreign_keys="[Transition.to_cluster_id]", back_populates="to_cluster")


class Transition(Base):
    """State transition event"""
    __tablename__ = 'transitions'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'), nullable=False, index=True)
    
    from_cluster_id = Column(String(50), ForeignKey('clusters.id'), nullable=False, index=True)
    to_cluster_id = Column(String(50), ForeignKey('clusters.id'), nullable=False, index=True)
    
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    probability = Column(Float, nullable=True)
    distance = Column(Float, nullable=True)  # Embedding distance
    
    # Temporal coherence metrics
    smoothness_score = Column(Float, nullable=True)
    is_anomaly = Column(Boolean, default=False)
    
    # Relationships
    experiment = relationship("Experiment", back_populates="transitions")
    from_cluster = relationship("Cluster", foreign_keys=[from_cluster_id], back_populates="transitions_from")
    to_cluster = relationship("Cluster", foreign_keys=[to_cluster_id], back_populates="transitions_to")


class Citation(Base):
    """Scientific paper citation linked to cluster"""
    __tablename__ = 'citations'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    cluster_id = Column(String(50), ForeignKey('clusters.id'), nullable=False, index=True)
    
    # Paper metadata
    title = Column(Text, nullable=False)
    authors = Column(Text, nullable=False)  # Comma-separated
    abstract = Column(Text, nullable=True)
    journal = Column(String(255), nullable=True)
    year = Column(Integer, nullable=True)
    doi = Column(String(255), nullable=True)
    pmid = Column(String(50), nullable=True, index=True)
    arxiv_id = Column(String(50), nullable=True, index=True)
    
    # RAG metrics
    relevance_score = Column(Float, default=0.0)
    retrieval_query = Column(Text, nullable=True)
    retrieved_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    cluster = relationship("Cluster", back_populates="citations")


class AgentLog(Base):
    """Agent reasoning and action logs"""
    __tablename__ = 'agent_logs'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'), nullable=False, index=True)
    
    agent_name = Column(String(100), nullable=False, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    action = Column(String(255), nullable=False)
    
    # Data
    input_data = Column(JSON, nullable=True)
    output_data = Column(JSON, nullable=True)
    reasoning_trace = Column(JSON, nullable=True)  # Step-by-step reasoning
    
    # Performance
    execution_time_ms = Column(Float, nullable=True)
    success = Column(Boolean, default=True)
    error_message = Column(Text, nullable=True)
    
    # Relationships
    experiment = relationship("Experiment", back_populates="agent_logs")


class Report(Base):
    """Generated scientific reports"""
    __tablename__ = 'reports'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'), nullable=False, index=True)
    
    generated_at = Column(DateTime, default=datetime.utcnow)
    report_type = Column(String(50), nullable=False)  # full, summary, cluster_annotation
    format = Column(String(20), default='json')  # json, markdown, pdf
    
    # Content
    content = Column(JSON, nullable=False)
    markdown_content = Column(Text, nullable=True)
    pdf_path = Column(String(500), nullable=True)
    
    # Metadata
    num_clusters = Column(Integer, default=0)
    num_transitions = Column(Integer, default=0)
    num_citations = Column(Integer, default=0)


# Database utilities

def create_tables(engine):
    """Create all tables"""
    Base.metadata.create_all(engine)


def drop_tables(engine):
    """Drop all tables (use with caution!)"""
    Base.metadata.drop_all(engine)


def get_experiment_summary(session, experiment_id: int) -> dict:
    """Get summary statistics for an experiment"""
    exp = session.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not exp:
        return None
    
    num_embeddings = session.query(Embedding).filter(Embedding.experiment_id == experiment_id).count()
    num_clusters = session.query(Cluster).filter(
        Cluster.experiment_id == experiment_id,
        Cluster.is_active == True
    ).count()
    num_transitions = session.query(Transition).filter(Transition.experiment_id == experiment_id).count()
    num_citations = session.query(Citation).join(Cluster).filter(
        Cluster.experiment_id == experiment_id
    ).count()
    
    return {
        'id': exp.id,
        'name': exp.name,
        'created_at': exp.created_at.isoformat(),
        'status': exp.status,
        'num_embeddings': num_embeddings,
        'num_clusters': num_clusters,
        'num_transitions': num_transitions,
        'num_citations': num_citations
    }
