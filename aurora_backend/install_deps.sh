#!/bin/bash

# AURORA Backend Dependencies Installer for macOS
# Handles compilation issues with pandas, scipy, and other packages

set -e

echo "🔧 Installing AURORA Backend Dependencies"
echo "=========================================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if virtual environment is activated
if [[ -z "${VIRTUAL_ENV}" ]]; then
    echo -e "${RED}Error: Virtual environment not activated!${NC}"
    echo "Please run: source .venv/bin/activate"
    exit 1
fi

echo -e "${GREEN}✓${NC} Virtual environment detected: ${VIRTUAL_ENV}"
echo ""

# Install system dependencies if needed
echo "Checking system dependencies..."
if ! command -v brew &> /dev/null; then
    echo -e "${YELLOW}⚠${NC} Homebrew not found. Installing..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi

# Install build dependencies
echo "Installing build dependencies..."
brew list pkg-config &>/dev/null || brew install pkg-config
brew list openblas &>/dev/null || brew install openblas
brew list gcc &>/dev/null || brew install gcc

# Set environment variables
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"

echo -e "${GREEN}✓${NC} Build environment configured"
echo ""

# Upgrade pip, setuptools, and wheel
echo "Upgrading pip, setuptools, and wheel..."
pip install --upgrade pip setuptools wheel
echo -e "${GREEN}✓${NC} Build tools updated"
echo ""

# Install packages in stages to avoid compilation issues
echo "Installing dependencies in stages..."
echo ""

# Stage 1: Core dependencies (usually have wheels)
echo "Stage 1: Core dependencies..."
pip install --only-binary=:all: \
    fastapi>=0.110.0 \
    uvicorn[standard]>=0.29.0 \
    pydantic>=2.0.0 \
    pydantic-settings==2.1.0 \
    python-dotenv>=1.0.1 || true

# Stage 2: PyTorch (has wheels)
echo "Stage 2: PyTorch ecosystem..."
pip install --only-binary=:all: \
    torch>=2.1.0 \
    torchvision>=0.16.0 || true

pip install pytorch-lightning>=2.1.3 transformers>=4.36.2

# Stage 3: Scientific computing (prefer wheels, allow source as fallback)
echo "Stage 3: Scientific computing..."
pip install --prefer-binary \
    numpy>=1.26.0 \
    scipy>=1.11.4 \
    scikit-learn>=1.3.0 \
    pandas>=2.1.4

# Stage 4: Other packages
echo "Stage 4: Remaining packages..."
pip install \
    hdbscan>=0.8.33 \
    faiss-cpu>=1.7.4 \
    umap-learn>=0.5.5 \
    mne>=1.6.0 \
    antropy>=0.1.6 \
    sqlalchemy>=2.0.25 \
    alembic>=1.13.1 \
    aiosqlite>=0.19.0 \
    websockets>=12.0 \
    python-multipart>=0.0.6 \
    python-jose[cryptography]>=3.3.0 \
    passlib[bcrypt]>=1.7.4 \
    sentence-transformers>=2.3.1 \
    langchain>=0.1.4 \
    openai>=1.10.0 \
    tiktoken>=0.5.2 \
    rank-bm25>=0.2.2 \
    biopython>=1.83 \
    arxiv>=2.1.0 \
    requests>=2.31.0 \
    pytest>=7.4.3 \
    pytest-asyncio>=0.23.3 \
    httpx>=0.26.0 \
    prometheus-client>=0.19.0

# Stage 5: SpoonOS (may fail, that's ok)
echo "Stage 5: SpoonOS integration..."
pip install "spoon-ai-sdk @ git+https://github.com/XSpoonAi/spoon-core.git@main" || {
    echo -e "${YELLOW}⚠${NC} SpoonOS installation failed (optional - backend will still work)"
}

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✅ Installation Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "To start the backend:"
echo "  python main.py"
echo ""
