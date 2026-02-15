# AURORA - Automated Unified Research & Observation for Robust Analysis

**Aurora Synaptic Engine v2** is a SpoonOS-native AI4Science system for exploring hierarchical cognitive manifolds through EEG and biometric data analysis.

> **🍎 macOS Users:** 
> - **Pandas/SciPy errors?** See [PANDAS_FIX.md](PANDAS_FIX.md) for instant solution
> - **General setup issues?** See [SETUP_FIXES.md](SETUP_FIXES.md) 
> - **Quick install:** Run `./setup-macos.sh` or `cd aurora_backend && ./install_deps.sh`

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Backend Setup](#backend-setup)
- [Frontend Setup](#frontend-setup)
- [Running the Full Stack](#running-the-full-stack)
- [API Documentation](#api-documentation)
- [Architecture](#architecture)

## 🎯 Overview

AURORA combines advanced neuroscience data processing with AI-driven analysis to map cognitive states through hierarchical manifolds. The system includes:

- **Backend**: FastAPI-based server with SpoonOS integration for data acquisition, encoding, manifold construction, and decoding
- **Frontend**: Next.js 14 TypeScript application with real-time visualizations and interactive experiment management

## ✨ Features

### Backend
- Synthetic EEG + biometric data generator (EEG-like, HR, EDA-style channels)
- Multi-modal encoder (1D conv + Transformer) producing latent vectors \(z_t \in \mathbb{R}^D\)
- Hierarchical manifold engine:
  - Offline construction from a synthetic latent dataset
  - Multi-level KMeans clustering with per-node centroids
  - Posterior mass tracking and dynamic pruning
- Temporal smoothing and stability tracking over cluster assignments
- Cognitive decoder that maps cluster paths to human-readable states
- SpoonOS (spoon-core) integration with custom agents and tools
- RESTful API with WebSocket support for real-time updates

### Frontend
- Modern Next.js 14 with App Router and TypeScript
- Real-time experiment monitoring and visualization
- Interactive 3D manifold visualizations (React Three Fiber)
- Cluster tree visualization (Cytoscape)
- Transition matrix heatmaps (Plotly.js & Recharts)
- WebSocket integration for live updates
- State management with Zustand and React Query

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Python 3.9+** (for backend)
- **Node.js 18+** and **npm** (for frontend)
- **Git** (for version control)
- **Virtual environment tool** (venv, recommended)

### System Requirements
- **OS**: macOS, Linux, or Windows
- **RAM**: 8GB minimum (16GB recommended for large datasets)
- **Storage**: 2GB free space

## 🚀 Quick Start

Follow these steps to get AURORA running on your local machine:

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd "AURORA-Map to impact"
```

### 2. Install System Dependencies (macOS)

```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install required system packages
brew install pkg-config openblas gcc
```

### 3. Start Backend

```bash
cd aurora_backend

# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Upgrade pip
pip install --upgrade pip

# Install dependencies (use automated script on macOS)
./install_deps.sh  # macOS/Linux
# OR
pip install -r requirements.txt  # All platforms

# Set up environment variables
cp .env.example .env
# Edit .env and add your API keys if needed

# Run the backend server
python main.py
```

Backend will be available at `http://localhost:8000`

> **⚠️ Installation Issues?** If you get pandas/scipy compilation errors, run `./install_deps.sh` instead of `pip install -r requirements.txt`. See [PANDAS_FIX.md](PANDAS_FIX.md) for details.

### 4. Start Frontend (in a new terminal)

```bash
cd aurora_frontend

# Install dependencies
npm install

# Set up environment variables
cp .env.local.example .env.local

# Start development server
npm run dev
```

Frontend will be available at `http://localhost:3000`

## 🔧 Backend Setup

### System Dependencies (macOS Only)

Before installing Python packages, install required system libraries:

```bash
# Install Homebrew (if not installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install system dependencies for scipy and scientific computing
brew install pkg-config openblas gcc

# Set environment variables for OpenBLAS (add to ~/.zshrc for persistence)
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"
```

### Detailed Installation

```bash
cd aurora_backend

# Create virtual environment (use python3 on macOS)
python3 -m venv .venv

# Activate virtual environment
# macOS/Linux:
source .venv/bin/activate
# Windows:
.venv\Scripts\activate

# Upgrade pip
pip install --upgrade pip

# Install all dependencies
# Option 1: Automated installer (handles compilation issues)
./install_deps.sh

# Option 2: Standard pip install
pip install -r requirements.txt

# Option 3: If compilation errors occur
pip install --prefer-binary -r requirements.txt
```

> **💡 Tip:** The `install_deps.sh` script is recommended for macOS users as it handles all compilation issues automatically.

### Environment Configuration

Create a `.env` file in the `aurora_backend` directory:

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```bash
# FastAPI / uvicorn
AURORA_HOST=0.0.0.0
AURORA_PORT=8000

# SpoonOS / spoon-core LLM providers (optional)
OPENAI_API_KEY=sk-your-openai-key
ANTHROPIC_API_KEY=sk-your-claude-key
DEEPSEEK_API_KEY=your-deepseek-key
GEMINI_API_KEY=your-gemini-key
```

### Running the Backend

```bash
# Make sure you're in aurora_backend directory with activated venv
python main.py
```

The API will be available at `http://localhost:8000`

### Verify Backend Installation

```bash
# Test the API
curl http://localhost:8000/manifold/stats

# Or open in browser
open http://localhost:8000/docs  # API documentation
```

## 🎨 Frontend Setup

### Detailed Installation

```bash
cd aurora_frontend

# Install all npm dependencies
npm install

# Or use yarn
yarn install
```

### Environment Configuration

Create a `.env.local` file in the `aurora_frontend` directory:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```bash
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000

# Feature Flags
NEXT_PUBLIC_ENABLE_3D_VIZ=true
NEXT_PUBLIC_ENABLE_REALTIME=true
NEXT_PUBLIC_DEBUG_MODE=false
```

### Running the Frontend

```bash
# Development mode with hot reload
npm run dev

# Production build
npm run build
npm start

# Type checking
npm run type-check

# Linting
npm run lint
```

The frontend will be available at `http://localhost:3000`

## 🎯 Running the Full Stack

### Option 1: Manual (Recommended for Development)

**Terminal 1 - Backend:**
```bash
cd aurora_backend
source .venv/bin/activate
python main.py
```

**Terminal 2 - Frontend:**
```bash
cd aurora_frontend
npm run dev
```

### Option 2: Using tmux (Advanced)

```bash
# Create new tmux session
tmux new -s aurora

# Split pane horizontally
Ctrl+b "

# In first pane (top)
cd aurora_backend
source .venv/bin/activate
python main.py

# Switch to second pane (bottom): Ctrl+b ↓
cd aurora_frontend
npm run dev

# Detach from session: Ctrl+b d
# Reattach: tmux attach -t aurora
```

### Verify Full Stack

1. **Backend Health Check**: Visit http://localhost:8000/docs
2. **Frontend**: Visit http://localhost:3000
3. **Test Full Pipeline**:
   ```bash
   curl -X POST http://localhost:8000/pipeline/step
   ```

## 📡 API Documentation

## 📡 API Documentation

### Key Endpoints

#### POST `/encode`
Encode raw EEG/biometric data into latent vectors.

#### POST `/manifold/update`
Update the hierarchical manifold with new latent vectors.

#### POST `/decode`
Decode cluster paths into cognitive state labels.

#### GET `/manifold/stats`
Retrieve manifold statistics and hierarchy information.

#### POST `/pipeline/step`
Execute a full pipeline step: acquisition → encoding → manifold → decoding.

### Example: Full Pipeline Step

```bash
curl -X POST http://localhost:8000/pipeline/step
```

Response:

```json
{
  "state": {
    "step_index": 1,
    "task_label": "motor_imagery",
    "raw_eeg": [[...]],
    "raw_bio": [[...]],
    "embedding": [...],
    "cluster_path": ["L1_0", "L2_L1_0_3", "..."],
    "posterior": {"L1_0": 0.9, "...": 0.1},
    "pruned_nodes": [],
    "decoded_state": {
      "state": "motor_imagery",
      "cluster_id": "L3_L2_L1_0_3_1",
      "confidence": 0.82,
      "explanation": "...",
      "smoothed_leaf_id": "L3_L2_L1_0_3_1",
      "temporal_consistency": 0.41
    }
  }
}
```

### Interactive API Documentation

Visit `http://localhost:8000/docs` for Swagger UI with interactive API testing.

## 🏗️ Architecture

### Project Structure

```
AURORA-Map to impact/
├── aurora_backend/              # Python FastAPI Backend
│   ├── main.py                 # Entry point
│   ├── requirements.txt        # Python dependencies
│   ├── .env.example           # Environment template
│   ├── app/
│   │   ├── __init__.py
│   │   └── api.py             # FastAPI routes
│   └── aurora_backend/
│       ├── config.py          # Configuration
│       ├── runtime.py         # Runtime management
│       ├── agents/            # SpoonOS agents
│       ├── data/              # Synthetic data generation
│       ├── decoding/          # Cognitive decoders
│       ├── graph/             # SpoonOS graph pipeline
│       ├── manifold/          # Hierarchical manifold
│       ├── models/            # Neural network models
│       ├── rag/               # Scientific RAG
│       └── tools/             # Custom tools
│
├── aurora_frontend/            # Next.js 14 Frontend
│   ├── package.json           # Node dependencies
│   ├── next.config.js         # Next.js configuration
│   ├── tsconfig.json          # TypeScript config
│   ├── tailwind.config.ts     # Tailwind CSS config
│   ├── .env.local.example     # Environment template
│   ├── app/                   # Next.js App Router
│   │   ├── page.tsx          # Landing page
│   │   ├── layout.tsx        # Root layout
│   │   ├── providers.tsx     # React Query provider
│   │   └── experiments/      # Experiment pages
│   ├── components/
│   │   ├── experiment/       # Experiment components
│   │   └── visualizations/   # Viz components
│   ├── lib/
│   │   ├── api.ts           # API client
│   │   └── websocket.ts     # WebSocket client
│   ├── store/
│   │   └── experimentStore.ts # Zustand store
│   └── types/
│       └── aurora.ts         # TypeScript types
│
└── Documentation/
    ├── README.md              # This file
    ├── ARCHITECTURE.md        # System architecture
    ├── DEPLOYMENT_GUIDE.md    # Deployment instructions
    ├── IMPLEMENTATION_GUIDE.md
    └── VISUAL_SYSTEM_MAP.md
```

### Technology Stack

**Backend:**
- **Framework**: FastAPI + Uvicorn
- **ML/DL**: PyTorch, PyTorch Lightning, Transformers
- **Scientific**: NumPy, SciPy, Scikit-learn, MNE
- **Clustering**: HDBSCAN, FAISS, UMAP
- **Database**: SQLAlchemy, Alembic, SQLite
- **AI Integration**: SpoonOS (spoon-core), LangChain, OpenAI

**Frontend:**
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **State Management**: Zustand + React Query
- **Styling**: Tailwind CSS
- **Visualizations**: Plotly.js, Recharts, React Three Fiber
- **Graph Viz**: Cytoscape
- **Real-time**: Socket.IO
- **UI Components**: Tremor, Lucide Icons

## 🔬 SpoonOS Integration

This backend is designed to be **SpoonOS-native** using the `spoon-core` framework:

- **Graph System** – Uses `spoon_ai.graph.StateGraph` to build an acquisition → encoding → manifold → decoding workflow in `aurora_backend/graph/pipeline.py`

- **Tools & Agents** – Defines custom tools in `aurora_backend/tools/aurora_tools.py` and wires them into `ToolCallAgent`-style agents in `aurora_backend/agents/`

- **Agents**:
  - `AcquisitionAgent` - Data acquisition and preprocessing
  - `ManifoldAgent` - Hierarchical manifold construction
  - `DecoderAgent` - Cognitive state decoding
  - `NeuroscientistAgent` - Scientific analysis and insights

If `spoon_ai` is *not* installed, the code falls back to lightweight compatibility stubs so that the backend can still be imported and run, but full agent/graph behavior will only be available when `spoon-core` is installed.

## 🔄 Scientific Workflow

End-to-end, the system supports the following AI4Science loop:

1. **Acquisition** – Generate synthetic EEG+biometric windows with known task labels
2. **Encoding** – Map each window to a latent vector via the multi-modal encoder
3. **Manifold Construction** – Build a hierarchical KMeans tree over the latent space
4. **Streaming Inference** – For each new latent vector, infer a path through the tree and update per-node posterior mass
5. **Temporal Coherence** – Smooth cluster assignments over time and compute stability
6. **Decoding & Analysis** – Map cluster paths to cognitive labels, prune low-mass branches, and expose manifold statistics

This backend is meant to plug directly into a SpoonOS-driven front-end/UI that renders manifold visualizations, pruning curves, and temporal trajectories in real time.

## 🐛 Troubleshooting

### macOS-Specific Issues

**Pandas/SciPy compilation errors ("ninja: build stopped", "metadata-generation-failed"):**

This is the most common issue on macOS. **Quick fix:**

```bash
cd aurora_backend
source .venv/bin/activate
./install_deps.sh  # Uses pre-built wheels, avoids compilation
```

**Detailed solution:** See [PANDAS_FIX.md](PANDAS_FIX.md)

**Manual fix:**
```bash
# Install build dependencies
brew install pkg-config openblas gcc

# Set environment variables
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"

# Install with preference for binary wheels
pip install --prefer-binary -r requirements.txt
```

**SciPy installation fails with "OpenBLAS not found":**
```bash
# Install OpenBLAS and pkg-config
brew install pkg-config openblas gcc

# Set environment variables
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"

# Retry installation
pip install -r requirements.txt
```

**Add to ~/.zshrc for permanent fix:**
```bash
echo 'export OPENBLAS="$(brew --prefix openblas)"' >> ~/.zshrc
echo 'export LDFLAGS="-L${OPENBLAS}/lib"' >> ~/.zshrc
echo 'export CPPFLAGS="-I${OPENBLAS}/include"' >> ~/.zshrc
echo 'export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"' >> ~/.zshrc
source ~/.zshrc
```

**"python: command not found" error:**
```bash
# Use python3 instead of python on macOS
python3 -m venv .venv
python3 main.py

# Or create an alias in ~/.zshrc
echo 'alias python=python3' >> ~/.zshrc
source ~/.zshrc
```

**Virtual environment not activated:**
```bash
# Always activate before installing or running
source .venv/bin/activate

# You should see (.venv) in your terminal prompt
# (.venv) arnav@Arnavs-MacBook-Air-3 aurora_backend %
```

**spoon-core package name mismatch:**
The package is named `spoon-ai-sdk` but imported as `spoon_ai`. This is already fixed in the updated requirements.txt.

### Backend Issues

**Port already in use:**
```bash
# Find process using port 8000
lsof -ti:8000 | xargs kill -9

# Or change port in .env
AURORA_PORT=8001
```

**Missing dependencies:**
```bash
# Make sure virtual environment is activated
source .venv/bin/activate

# Upgrade pip first
pip install --upgrade pip

# Force reinstall
pip install -r requirements.txt --force-reinstall
```

**Python version issues:**
```bash
# Check Python version (needs 3.9+)
python3 --version

# Use specific Python version
python3.9 -m venv .venv
# or
python3.10 -m venv .venv
```

**ImportError for torch/scipy after installation:**
```bash
# Deactivate and reactivate virtual environment
deactivate
source .venv/bin/activate

# Or reinstall in fresh environment
rm -rf .venv
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

### Frontend Issues

**Node modules issues:**
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

**Port 3000 already in use:**
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9

# Or run on different port
npm run dev -- -p 3001
```

**TypeScript errors:**
```bash
# Run type check
npm run type-check

# Clear Next.js cache
rm -rf .next
npm run dev
```

### Connection Issues

**Frontend can't connect to backend:**
1. Verify backend is running: `curl http://localhost:8000/manifold/stats`
2. Check `.env.local` has correct API URL
3. Check CORS settings in backend
4. Verify no firewall blocking ports

## 📚 Additional Resources

- **Architecture Details**: See `ARCHITECTURE.md`
- **Deployment Guide**: See `DEPLOYMENT_GUIDE.md`
- **Implementation Guide**: See `IMPLEMENTATION_GUIDE.md`
- **API Reference**: Visit `http://localhost:8000/docs` when backend is running
- **Frontend Components**: See `aurora_frontend/README.md`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is part of the AURORA neuroscience research platform.

## 🆘 Support

For issues, questions, or contributions:
- Open an issue on GitHub
- Check existing documentation in the repository
- Review API docs at `http://localhost:8000/docs`

---

**Built with ❤️ for neuroscience research and AI4Science**
