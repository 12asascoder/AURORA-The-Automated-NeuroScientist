# 🚀 AURORA Deployment & Quick Start Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Configuration](#configuration)
4. [Running the System](#running-the-system)
5. [Development Workflow](#development-workflow)
6. [Docker Deployment](#docker-deployment)
7. [Production Deployment](#production-deployment)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements
- **OS:** Linux (Ubuntu 20.04+), macOS (11+), or Windows 10+ with WSL2
- **Python:** 3.10 or 3.11
- **Node.js:** 18+ (for frontend)
- **Memory:** 16GB+ RAM recommended
- **GPU:** NVIDIA GPU with CUDA 11.8+ (optional but recommended for encoder)
- **Storage:** 20GB+ free space

### Required Software
```bash
# Python
python3 --version  # Should be 3.10+

# Node.js
node --version     # Should be 18+
npm --version

# Git
git --version

# Docker (optional)
docker --version
docker-compose --version
```

## Installation

### 1. Clone Repository
```bash
git clone https://github.com/your-org/AURORA-Map-to-impact.git
cd AURORA-Map-to-impact
```

### 2. Backend Setup

#### Create Virtual Environment
```bash
cd aurora_backend
python3 -m venv venv

# Activate (Linux/macOS)
source venv/bin/activate

# Activate (Windows)
.\venv\Scripts\activate
```

#### Install Dependencies
```bash
# Upgrade pip
pip install --upgrade pip

# Install requirements
pip install -r requirements.txt

# For GPU support (NVIDIA)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118

# For Apple Silicon (M1/M2)
pip install torch torchvision
```

#### Verify Installation
```bash
python -c "import torch; print(f'PyTorch: {torch.__version__}')"
python -c "import faiss; print('FAISS: OK')"
python -c "import hdbscan; print('HDBSCAN: OK')"
python -c "from sentence_transformers import SentenceTransformer; print('Sentence-Transformers: OK')"
```

### 3. Frontend Setup (Optional)

```bash
cd ../aurora_frontend

# Install dependencies
npm install

# Build
npm run build
```

### 4. Database Setup

```bash
cd ../aurora_backend

# Initialize Alembic
alembic init alembic

# Create migration
alembic revision --autogenerate -m "Initial schema"

# Apply migration
alembic upgrade head
```

## Configuration

### 1. Environment Variables

Create `.env` file in `aurora_backend/`:

```env
# Environment
ENVIRONMENT=development
DEBUG=true

# Paths
DATA_DIR=./data
MODELS_DIR=./models
LOGS_DIR=./logs
REPORTS_DIR=./reports

# Device
DEVICE=cuda  # cuda, mps, or cpu

# Encoder
ENCODER_EEG_CHANNELS=64
ENCODER_EMBEDDING_DIM=128
ENCODER_BATCH_SIZE=32
ENCODER_LEARNING_RATE=0.0001

# Manifold
MANIFOLD_MIN_CLUSTER_SIZE=15
MANIFOLD_MAX_DEPTH=5

# Temporal
TEMPORAL_ALPHA=2.0
TEMPORAL_BETA=0.5

# Pruning
PRUNING_BEAM_WIDTH=10
PRUNING_ADAPTIVE_BEAM=true

# RAG
RAG_MODEL_NAME=all-MiniLM-L6-v2
RAG_TOP_K=10

# API
API_HOST=0.0.0.0
API_PORT=8000
API_CORS_ORIGINS=["http://localhost:3000"]
API_SECRET_KEY=your-secret-key-change-in-production

# Database
DB_DATABASE_URL=sqlite+aiosqlite:///./data/aurora.db
```

### 2. Create Data Directories

```bash
mkdir -p data/{rag_index,pubmed_cache,arxiv_cache}
mkdir -p models logs reports
```

## Running the System

### 1. Backend Server

```bash
cd aurora_backend
source venv/bin/activate

# Development mode (with auto-reload)
python main.py

# Or using uvicorn directly
uvicorn app.api:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at: `http://localhost:8000`
API docs: `http://localhost:8000/docs`

### 2. Frontend (Development)

```bash
cd aurora_frontend
npm run dev
```

Frontend available at: `http://localhost:3000`

### 3. Complete Stack with Docker Compose

```bash
# Build and run
docker-compose up --build

# Run in background
docker-compose up -d

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

## Development Workflow

### 1. Generate Synthetic Data

```python
from aurora_backend.data.synthetic_generator import generate_synthetic_data

# Generate dataset
data = generate_synthetic_data(
    n_samples=1000,
    n_cognitive_states=5,
    duration_seconds=2.0,
    sampling_rate=256
)

# Save
import pickle
with open('data/synthetic_dataset.pkl', 'wb') as f:
    pickle.dump(data, f)
```

### 2. Train Encoder

```python
from aurora_backend.models.multimodal_encoder import create_encoder, ContrastiveLoss, SmoothnessLoss
import torch
from torch.utils.data import DataLoader

# Load data
with open('data/synthetic_dataset.pkl', 'rb') as f:
    data = pickle.load(f)

# Create encoder
encoder = create_encoder()
encoder.train()

# Training loop
optimizer = torch.optim.Adam(encoder.parameters(), lr=1e-4)
contrastive_loss = ContrastiveLoss()
smoothness_loss = SmoothnessLoss()

for epoch in range(100):
    # Your training code here
    pass

# Save model
torch.save(encoder.state_dict(), 'models/encoder_checkpoint.pth')
```

### 3. Initialize RAG System

```python
from aurora_backend.rag.scientific_rag import create_rag_system

rag = create_rag_system()

# Fetch and index papers
rag.fetch_and_index_pubmed("EEG alpha band attention", max_results=1000)
rag.fetch_and_index_arxiv("neural oscillations cognition", max_results=500)

# Save index
rag.save_index()
```

### 4. Run Complete Pipeline

```python
from aurora_backend.config import get_production_config
from aurora_backend.models.multimodal_encoder import create_encoder
from aurora_backend.manifold.hierarchical_manifold import create_manifold
from aurora_backend.decoding.temporal_coherence import create_temporal_coherence
from aurora_backend.decoding.pruning import create_pruning_engine
from aurora_backend.rag.scientific_rag import create_rag_system
import torch

# Initialize components
config = get_production_config()
encoder = create_encoder(config)
encoder.load_state_dict(torch.load('models/encoder_checkpoint.pth'))
encoder.eval()

manifold = create_manifold(config)
temporal = create_temporal_coherence(config, num_states=100)
pruning = create_pruning_engine(config)
rag = create_rag_system(config)
rag.load_index()

# Process signals
signals = {
    'eeg': torch.randn(1, 64, 256),
    'emg': torch.randn(1, 8, 256),
    'hrv': torch.randn(1, 1, 256),
    'gsr': torch.randn(1, 1, 256),
    'eye': torch.randn(1, 4, 256)
}

# Encode
with torch.no_grad():
    embedding, _ = encoder(**signals)

# Update manifold
manifold.update(embedding.numpy())

# Decode state
candidates = pruning.beam_search(embedding.numpy()[0], manifold.tree)
print(f"Top state: {candidates[0].cluster_id} (confidence: {candidates[0].confidence:.3f})")

# Get annotation
annotation = rag.annotate_cluster(
    "Cognitive state cluster",
    ["attention", "alpha"]
)
print(f"Found {len(annotation['papers'])} relevant papers")
```

### 5. Run Tests

```bash
# Install pytest
pip install pytest pytest-asyncio pytest-cov

# Run all tests
pytest tests/ -v

# With coverage
pytest tests/ --cov=aurora_backend --cov-report=html

# Specific test
pytest tests/test_encoder.py::test_forward_pass -v
```

## Docker Deployment

### 1. Create Dockerfile

`aurora_backend/Dockerfile`:
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    git \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY . .

# Create directories
RUN mkdir -p data models logs reports

EXPOSE 8000

CMD ["uvicorn", "app.api:app", "--host", "0.0.0.0", "--port", "8000"]
```

### 2. Create docker-compose.yml

`docker-compose.yml`:
```yaml
version: '3.8'

services:
  backend:
    build: ./aurora_backend
    ports:
      - "8000:8000"
    volumes:
      - ./aurora_backend/data:/app/data
      - ./aurora_backend/models:/app/models
      - ./aurora_backend/logs:/app/logs
    environment:
      - ENVIRONMENT=production
      - DEVICE=cpu
    restart: unless-stopped

  frontend:
    build: ./aurora_frontend
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://backend:8000
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  aurora_data:
  aurora_models:
```

### 3. Build and Deploy

```bash
# Build images
docker-compose build

# Run services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f backend

# Scale backend
docker-compose up -d --scale backend=3

# Stop
docker-compose down
```

## Production Deployment

### 1. Kubernetes Deployment

`kubernetes/deployment.yaml`:
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: aurora-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: aurora-backend
  template:
    metadata:
      labels:
        app: aurora-backend
    spec:
      containers:
      - name: aurora
        image: your-registry/aurora-backend:latest
        ports:
        - containerPort: 8000
        env:
        - name: ENVIRONMENT
          value: "production"
        resources:
          requests:
            memory: "4Gi"
            cpu: "2"
          limits:
            memory: "8Gi"
            cpu: "4"
        volumeMounts:
        - name: data
          mountPath: /app/data
      volumes:
      - name: data
        persistentVolumeClaim:
          claimName: aurora-data-pvc
```

### 2. Deploy to Kubernetes

```bash
# Apply deployment
kubectl apply -f kubernetes/deployment.yaml
kubectl apply -f kubernetes/service.yaml
kubectl apply -f kubernetes/ingress.yaml

# Check status
kubectl get pods
kubectl get services

# View logs
kubectl logs -f deployment/aurora-backend

# Scale
kubectl scale deployment aurora-backend --replicas=5
```

### 3. Monitoring Setup

```bash
# Install Prometheus
helm install prometheus prometheus-community/prometheus

# Install Grafana
helm install grafana grafana/grafana

# Access Grafana
kubectl port-forward service/grafana 3000:80
```

## Troubleshooting

### Common Issues

#### 1. Import Errors
```bash
# Issue: ModuleNotFoundError
# Solution: Ensure virtual environment is activated and dependencies installed
source venv/bin/activate
pip install -r requirements.txt
```

#### 2. CUDA Not Available
```bash
# Check CUDA
python -c "import torch; print(torch.cuda.is_available())"

# If False, reinstall PyTorch with CUDA
pip uninstall torch torchvision
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118
```

#### 3. Database Errors
```bash
# Reset database
rm data/aurora.db
alembic upgrade head
```

#### 4. Port Already in Use
```bash
# Find process using port 8000
lsof -i :8000

# Kill process
kill -9 <PID>

# Or use different port
uvicorn app.api:app --port 8001
```

#### 5. Memory Issues
```python
# Reduce batch size in config
ENCODER_BATCH_SIZE=16  # Instead of 32

# Use CPU instead of GPU for testing
DEVICE=cpu
```

### Performance Optimization

1. **Use GPU for encoder**
2. **Enable FAISS GPU indices**
3. **Increase worker processes**
4. **Use connection pooling for database**
5. **Enable caching for RAG results**
6. **Profile with cProfile and memory_profiler**

### Getting Help

- **Documentation:** [docs/](docs/)
- **Issues:** [GitHub Issues](https://github.com/your-org/AURORA/issues)
- **Discussions:** [GitHub Discussions](https://github.com/your-org/AURORA/discussions)
- **Email:** aurora-support@example.com

## Next Steps

1. ✅ Run backend server
2. ✅ Generate synthetic data
3. ✅ Train encoder model
4. ✅ Initialize RAG system
5. ✅ Test complete pipeline
6. ✅ Deploy with Docker
7. ✅ Set up monitoring
8. ✅ Go to production!

## Success Checklist

- [ ] All dependencies installed
- [ ] Database initialized
- [ ] Environment configured
- [ ] Backend server running
- [ ] Encoder trained
- [ ] RAG index built
- [ ] Tests passing
- [ ] Docker images built
- [ ] Monitoring enabled
- [ ] Documentation reviewed

---

**Congratulations! You now have a complete, production-ready Aurora system!** 🎉

For detailed component documentation, see:
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md)
- [SYSTEM_INTEGRATION.md](SYSTEM_INTEGRATION.md)
