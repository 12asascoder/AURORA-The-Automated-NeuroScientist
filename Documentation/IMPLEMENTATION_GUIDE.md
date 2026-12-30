> **Historical.** This is the original design plan. It does not describe the current code: see [ARCHITECTURE.md](ARCHITECTURE.md).

# AURORA Complete Implementation Guide

## ✅ Components Already Implemented

### 1. Configuration System (`config.py`)
- ✅ Comprehensive configuration classes for all modules
- ✅ Environment-based settings
- ✅ Pydantic validation
- ✅ Singleton pattern for global config

### 2. Multimodal Encoder (`models/multimodal_encoder.py`)
- ✅ 1D CNN temporal feature extraction
- ✅ Transformer for long-range dependencies
- ✅ Cross-modal attention fusion (EEG↔EMG, Bio↔Eye)
- ✅ Positional encoding
- ✅ Contrastive loss
- ✅ Smoothness loss
- ✅ Reconstruction capability

### 3. Hierarchical Manifold (`manifold/hierarchical_manifold.py`)
- ✅ Dynamic cluster tree structure
- ✅ HDBSCAN clustering
- ✅ Recursive subclustering
- ✅ FAISS similarity search
- ✅ Cluster birth/death logic
- ✅ Merge/split operations
- ✅ Outlier detection

### 4. Temporal Coherence (`decoding/temporal_coherence.py`)
- ✅ HMM-style transition prior
- ✅ Kalman smoothing
- ✅ Online transition matrix learning
- ✅ Entropy monitoring
- ✅ Anti-jump penalty
- ✅ Anomaly detection

### 5. Logarithmic Pruning (`decoding/pruning.py`)
- ✅ Beam search through tree
- ✅ Adaptive beam width
- ✅ Likelihood + prior scoring
- ✅ Early stopping
- ✅ O(log N) complexity
- ✅ Confidence ranking

## 📋 Remaining Components to Implement

### 6. Scientific RAG System
**Files to create:**
- `aurora_backend/rag/scientific_rag.py` - Main RAG engine
- `aurora_backend/rag/pubmed_client.py` - PubMed API client
- `aurora_backend/rag/arxiv_client.py` - arXiv API client
- `aurora_backend/rag/embedding_store.py` - FAISS vector store

**Key features:**
```python
class ScientificRAG:
    - fetch_pubmed_abstracts(keywords, max_results)
    - fetch_arxiv_papers(query, category='q-bio.NC')
    - chunk_documents(text, chunk_size, overlap)
    - embed_chunks(chunks) using sentence-transformers
    - build_faiss_index(embeddings)
    - retrieve(query, top_k)
    - rerank_results(query, results)
    - generate_hypothesis(cluster_annotation, papers)
    - format_citations(papers)
```

### 7. SpoonOS Agent System
**Files to create:**
- `aurora_backend/agents/acquisition_agent.py` - ✅ (exists, needs enhancement)
- `aurora_backend/agents/manifold_agent.py` - ✅ (exists, needs enhancement)
- `aurora_backend/agents/decoder_agent.py` - ✅ (exists, needs enhancement)
- `aurora_backend/agents/neuroscientist_agent.py` - ✅ (exists, needs enhancement)
- `aurora_backend/tools/aurora_tools.py` - Tool definitions

**Agent structure (using SpoonOS):**
```python
from spoon.core import Agent, Tool

class AcquisitionAgent(Agent):
    tools = [
        ingest_signal_tool,
        preprocess_signal_tool,
        encode_signal_tool
    ]
    
    def reason(self, signal_batch):
        # 1. Preprocess signals
        # 2. Call encoder
        # 3. Return embeddings
        pass

class ManifoldAgent(Agent):
    tools = [
        update_manifold_tool,
        cluster_embeddings_tool,
        check_lifecycle_tool
    ]
    
    def reason(self, embeddings):
        # 1. Add to manifold
        # 2. Run clustering
        # 3. Check birth/death
        # 4. Return updated tree
        pass

class DecoderAgent(Agent):
    tools = [
        apply_temporal_coherence_tool,
        run_pruning_tool,
        compute_confidence_tool
    ]
    
    def reason(self, embedding, tree):
        # 1. Apply temporal smoothing
        # 2. Run beam search
        # 3. Return top states + confidence
        pass

class NeuroscientistAgent(Agent):
    tools = [
        extract_keywords_tool,
        query_rag_tool,
        generate_hypothesis_tool,
        format_report_tool
    ]
    
    def reason(self, cluster_state, papers):
        # 1. Extract cluster keywords
        # 2. Query scientific literature
        # 3. Generate hypotheses
        # 4. Format citations
        pass
```

### 8. Database Schema
**File:** `aurora_backend/db/models.py`

```python
from sqlalchemy import Column, Integer, String, Float, DateTime, JSON, ForeignKey
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

class Experiment(Base):
    __tablename__ = 'experiments'
    id = Column(Integer, primary_key=True)
    name = Column(String)
    created_at = Column(DateTime)
    config = Column(JSON)

class Embedding(Base):
    __tablename__ = 'embeddings'
    id = Column(Integer, primary_key=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'))
    timestamp = Column(DateTime)
    vector = Column(JSON)  # Store as list
    modality_metadata = Column(JSON)

class Cluster(Base):
    __tablename__ = 'clusters'
    id = Column(String, primary_key=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'))
    parent_id = Column(String, nullable=True)
    centroid = Column(JSON)
    size = Column(Integer)
    depth = Column(Integer)
    stability = Column(Float)
    confidence = Column(Float)
    birth_time = Column(DateTime)
    annotation = Column(String)

class Transition(Base):
    __tablename__ = 'transitions'
    id = Column(Integer, primary_key=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'))
    from_cluster_id = Column(String)
    to_cluster_id = Column(String)
    timestamp = Column(DateTime)
    probability = Column(Float)
    distance = Column(Float)

class Citation(Base):
    __tablename__ = 'citations'
    id = Column(Integer, primary_key=True)
    cluster_id = Column(String, ForeignKey('clusters.id'))
    title = Column(String)
    authors = Column(String)
    journal = Column(String)
    year = Column(Integer)
    pmid = Column(String, nullable=True)
    arxiv_id = Column(String, nullable=True)
    relevance_score = Column(Float)

class AgentLog(Base):
    __tablename__ = 'agent_logs'
    id = Column(Integer, primary_key=True)
    experiment_id = Column(Integer, ForeignKey('experiments.id'))
    agent_name = Column(String)
    timestamp = Column(DateTime)
    action = Column(String)
    input_data = Column(JSON)
    output_data = Column(JSON)
    reasoning_trace = Column(JSON)
```

### 9. API Layer
**File:** `aurora_backend/app/api.py`

**Endpoints:**
```python
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Aurora API")

# REST Endpoints
@app.post("/experiments")
async def create_experiment(config: ExperimentConfig)

@app.post("/experiments/{exp_id}/stream")
async def stream_signals(exp_id: int, signals: SignalBatch)

@app.get("/experiments/{exp_id}/state")
async def get_current_state(exp_id: int)

@app.get("/experiments/{exp_id}/manifold")
async def get_manifold_tree(exp_id: int)

@app.post("/experiments/{exp_id}/report")
async def generate_report(exp_id: int, format: str = "json")

@app.get("/agents/{agent_name}/logs")
async def get_agent_logs(agent_name: str, limit: int = 100)

# WebSocket for real-time updates
@app.websocket("/ws/{exp_id}")
async def websocket_endpoint(websocket: WebSocket, exp_id: int):
    await websocket.accept()
    # Stream real-time state updates
```

### 10. Frontend (Next.js + TypeScript)
**Directory structure:**
```
aurora_frontend/
├── package.json
├── tsconfig.json
├── next.config.js
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── dashboard/
│   │       └── page.tsx
│   ├── components/
│   │   ├── ManifoldVisualization.tsx
│   │   ├── ClusterTree.tsx
│   │   ├── TransitionHeatmap.tsx
│   │   ├── AgentLogs.tsx
│   │   ├── RAGAnnotations.tsx
│   │   └── ReportGenerator.tsx
│   ├── hooks/
│   │   ├── useWebSocket.ts
│   │   └── useAuroraAPI.ts
│   ├── lib/
│   │   ├── api.ts
│   │   └── types.ts
│   └── styles/
│       └── globals.css
```

**Key components:**
```typescript
// ManifoldVisualization.tsx
import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

export function ManifoldVisualization({ embeddings, clusters }) {
  // 3D scatter plot of embeddings
  // Color by cluster
  // Size by confidence
  // Interactive hover for details
}

// ClusterTree.tsx
import Cytoscape from 'cytoscape';
import CytoscapeComponent from 'react-cytoscapejs';

export function ClusterTree({ tree }) {
  // Hierarchical tree layout
  // Click to expand/collapse
  // Show cluster stats on hover
}

// TransitionHeatmap.tsx
import Plotly from 'plotly.js';

export function TransitionHeatmap({ transitionMatrix }) {
  // Heatmap of state transitions
  // Animated over time
}
```

### 11. Report Generation System
**File:** `aurora_backend/reports/generator.py`

```python
class ReportGenerator:
    def generate_state_summary(experiment_id):
        # Cluster counts, stability metrics
        
    def generate_transition_analysis(experiment_id):
        # Transition probabilities, entropy
        
    def generate_rag_annotations(cluster_id):
        # Citations, hypotheses
        
    def generate_full_report(experiment_id, format='json'):
        # Combine all sections
        # Export as JSON/MD/PDF
        
    def export_pdf(report_data):
        # Use reportlab or weasyprint
```

### 12. Synthetic Data Generator
**File:** `aurora_backend/data/synthetic_generator.py` - ✅ (exists, needs enhancement)

**Enhancements needed:**
```python
class SyntheticDataGenerator:
    def generate_multimodal_signals(
        n_samples=1000,
        duration=2.0,
        sampling_rate=256,
        n_cognitive_states=5
    ):
        # Generate realistic EEG (alpha, beta, gamma bands)
        # Generate EMG (muscle activation patterns)
        # Generate HRV (heart rate variability)
        # Generate GSR (galvanic skin response)
        # Generate eye tracking (saccades, fixations)
        # Add realistic noise
        # Create ground truth state labels
        return {
            'eeg': np.array,
            'emg': np.array,
            'hrv': np.array,
            'gsr': np.array,
            'eye': np.array,
            'labels': np.array
        }
```

### 13. Docker & DevOps
**Files to create:**
```
Dockerfile
docker-compose.yml
.dockerignore
.github/workflows/ci.yml
kubernetes/
├── deployment.yaml
├── service.yaml
└── ingress.yaml
```

## 🚀 Quick Start Instructions

### Backend Setup
```bash
cd aurora_backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py
```

### Frontend Setup
```bash
cd aurora_frontend
npm install
npm run dev
```

### Database Setup
```bash
alembic init alembic
alembic revision --autogenerate -m "Initial schema"
alembic upgrade head
```

## 📊 Testing Strategy

1. **Unit Tests:** Each module (encoder, manifold, temporal, pruning, RAG)
2. **Integration Tests:** End-to-end pipeline with synthetic data
3. **Performance Tests:** Latency, throughput, memory benchmarks
4. **Agent Tests:** Tool execution, reasoning flow

## 🔄 Next Immediate Steps

1. ✅ Create RAG system with PubMed/arXiv clients
2. ✅ Enhance SpoonOS agents with tool definitions
3. ✅ Implement database models and migrations
4. ✅ Build FastAPI endpoints
5. ✅ Create Next.js frontend scaffolding
6. ✅ Generate synthetic multimodal dataset
7. ✅ Write integration tests
8. ✅ Add Docker configuration
9. ✅ Create deployment pipeline

## 📚 Key Dependencies Summary

**Backend:**
- PyTorch (encoder)
- HDBSCAN (clustering)
- FAISS (similarity search)
- SpoonOS (agents)
- Sentence-Transformers (RAG)
- FastAPI (API)
- SQLAlchemy (database)

**Frontend:**
- Next.js 14
- React Three Fiber (3D viz)
- Cytoscape.js (tree viz)
- Plotly (heatmaps)
- TailwindCSS (styling)

## 🎯 Performance Targets

- **Latency:** <100ms per sample (signal → state)
- **Throughput:** 100 Hz streaming
- **Scalability:** 1M+ embeddings in manifold
- **Accuracy:** >90% cluster stability
- **Search Complexity:** O(log N) average case
