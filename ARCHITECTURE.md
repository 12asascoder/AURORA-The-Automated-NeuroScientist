# Aurora Architecture Documentation

## System Overview

Aurora is an automated neuroscientist platform that learns hierarchical cognitive manifolds from multimodal neural data using a multi-agent SpoonOS architecture with scientific RAG capabilities.

## Core Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend Layer (Next.js)                 │
│  3D Viz | Tree View | Heatmaps | RAG Overlay | Agent Logs   │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ WebSocket + REST
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      API Layer (FastAPI)                     │
│  /stream | /state | /report | /agents | /manifold          │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   SpoonOS Agent Orchestrator                 │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│  │ Acquisition  │→│  Manifold    │→│   Decoder    │        │
│  │    Agent     │ │    Agent     │ │    Agent     │        │
│  └──────────────┘ └──────────────┘ └──────────────┘        │
│                          ▲                                   │
│                          │                                   │
│                  ┌──────────────┐                           │
│                  │Neuroscientist│                           │
│                  │    Agent     │                           │
│                  └──────────────┘                           │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  Multimodal  │    │ Hierarchical │    │ Scientific   │
│   Encoder    │    │   Manifold   │    │     RAG      │
│   (PyTorch)  │    │    Engine    │    │   (FAISS)    │
└──────────────┘    └──────────────┘    └──────────────┘
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              ▼
                    ┌──────────────┐
                    │  Temporal    │
                    │  Coherence   │
                    └──────────────┘
                              │
                              ▼
                    ┌──────────────┐
                    │ Logarithmic  │
                    │   Pruning    │
                    └──────────────┘
                              │
                              ▼
                    ┌──────────────┐
                    │   SQLite     │
                    │   Database   │
                    └──────────────┘
```

## Data Flow

1. **Signal Acquisition** → AcquisitionAgent ingests multimodal streams
2. **Embedding** → Encoder generates z_t ∈ R^D
3. **Manifold Update** → ManifoldAgent updates cluster tree
4. **Temporal Filtering** → Coherence module smooths transitions
5. **Pruning** → Logarithmic search identifies most likely state
6. **Decoding** → DecoderAgent outputs cognitive state + confidence
7. **Scientific Grounding** → NeuroscientistAgent queries RAG for annotations
8. **Visualization** → Frontend renders 3D manifold + reasoning traces

## Key Components

### 1. Multimodal Encoder
- **Input**: EEG (64ch), EMG, HRV, GSR, Eye tracking
- **Architecture**: 1D CNN → Transformer → Cross-attention fusion
- **Output**: 128D embedding with positional encoding
- **Training**: Contrastive loss + temporal smoothness regularization

### 2. Hierarchical Manifold
- **Structure**: Dynamic cluster tree with HDBSCAN
- **Operations**: Birth/death, merge/split, recursive subclustering
- **Storage**: FAISS index for similarity search
- **Complexity**: O(log N) average lookup

### 3. Temporal Coherence
- **Model**: HMM-style transition prior with Kalman smoothing
- **Function**: p(s_t | s_{t-1}) ∝ exp(-α · dist(s_t, s_{t-1}))
- **Learning**: Online transition matrix updates
- **Anti-jump**: Entropy penalty for rapid state changes

### 4. Logarithmic Pruning
- **Method**: Beam search with likelihood scoring
- **Complexity**: O(log N) vs O(N) exhaustive
- **Adaptive**: Dynamic threshold based on confidence
- **Output**: Top-K candidate states ranked

### 5. Scientific RAG
- **Sources**: PubMed (5M abstracts), arXiv (100K papers)
- **Pipeline**: Chunk → Embed (sentence-transformers) → FAISS
- **Retrieval**: Cluster keywords → semantic search → rerank
- **Output**: Citations, hypotheses, contradictions

### 6. SpoonOS Agents
- **Framework**: Tool-based deterministic reasoning
- **Memory**: Persistent state across calls
- **Communication**: Shared blackboard + message passing
- **Logging**: Full trace for reproducibility

## Performance Targets

- **Latency**: <100ms end-to-end (signal → state)
- **Throughput**: 100Hz sampling rate
- **Scalability**: Handle 1M+ embedded points
- **Accuracy**: >90% cluster stability over 1hr session

## Security & Privacy

- **Data**: Encrypted at rest (AES-256)
- **API**: JWT authentication + rate limiting
- **Compliance**: HIPAA-ready architecture
- **Anonymization**: PII removal in embeddings

## Deployment

- **Backend**: Docker + Kubernetes
- **Frontend**: Vercel/Netlify
- **Database**: Persistent volume
- **Monitoring**: Prometheus + Grafana
- **CI/CD**: GitHub Actions

## References

- [HDBSCAN Clustering](https://hdbscan.readthedocs.io/)
- [FAISS Similarity Search](https://github.com/facebookresearch/faiss)
- [SpoonOS Framework](https://github.com/spoonos)
- [PubMed API](https://www.ncbi.nlm.nih.gov/books/NBK25501/)
