#!/bin/bash

# AURORA Setup Script for macOS
# This script automates the installation process for macOS users

set -e  # Exit on error

echo "🚀 AURORA Setup Script for macOS"
echo "=================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Check if Homebrew is installed
if ! command -v brew &> /dev/null; then
    print_warning "Homebrew not found. Installing Homebrew..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    print_status "Homebrew installed"
else
    print_status "Homebrew already installed"
fi

# Install system dependencies
print_status "Installing system dependencies..."
brew install pkg-config openblas gcc

# Set up environment variables
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"

print_status "System dependencies installed"
echo ""

# Backend Setup
echo "📦 Setting up Backend..."
echo "------------------------"

cd aurora_backend

# Check if virtual environment exists
if [ -d ".venv" ]; then
    print_warning "Virtual environment already exists. Removing..."
    rm -rf .venv
fi

# Create virtual environment
print_status "Creating virtual environment..."
python3 -m venv .venv

# Activate virtual environment
source .venv/bin/activate

# Upgrade pip
print_status "Upgrading pip..."
pip install --upgrade pip

# Install dependencies
print_status "Installing Python dependencies (this may take a few minutes)..."
pip install -r requirements.txt

# Set up environment file
if [ ! -f ".env" ]; then
    print_status "Creating .env file..."
    cp .env.example .env
    print_warning "Please edit .env file and add your API keys"
else
    print_status ".env file already exists"
fi

print_status "Backend setup complete!"
echo ""

# Frontend Setup
echo "🎨 Setting up Frontend..."
echo "-------------------------"

cd ../aurora_frontend

# Check if node_modules exists
if [ -d "node_modules" ]; then
    print_warning "node_modules already exists. Skipping npm install..."
else
    print_status "Installing npm dependencies (this may take a few minutes)..."
    npm install
fi

# Set up environment file
if [ ! -f ".env.local" ]; then
    print_status "Creating .env.local file..."
    cp .env.local.example .env.local
else
    print_status ".env.local file already exists"
fi

print_status "Frontend setup complete!"
echo ""

# Final instructions
echo "=================================="
echo -e "${GREEN}✅ Setup Complete!${NC}"
echo "=================================="
echo ""
echo "To start the AURORA application:"
echo ""
echo "1. Backend (Terminal 1):"
echo "   cd aurora_backend"
echo "   source .venv/bin/activate"
echo "   python main.py"
echo ""
echo "2. Frontend (Terminal 2):"
echo "   cd aurora_frontend"
echo "   npm run dev"
echo ""
echo "Then visit:"
echo "  - Frontend: http://localhost:3000"
echo "  - Backend API: http://localhost:8000/docs"
echo ""
print_warning "Don't forget to edit .env files with your API keys!"
echo ""

# Add environment variables to .zshrc if not already there
if ! grep -q "OPENBLAS" ~/.zshrc 2>/dev/null; then
    print_status "Adding OpenBLAS environment variables to ~/.zshrc..."
    echo "" >> ~/.zshrc
    echo "# OpenBLAS for AURORA" >> ~/.zshrc
    echo 'export OPENBLAS="$(brew --prefix openblas)"' >> ~/.zshrc
    echo 'export LDFLAGS="-L${OPENBLAS}/lib"' >> ~/.zshrc
    echo 'export CPPFLAGS="-I${OPENBLAS}/include"' >> ~/.zshrc
    echo 'export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"' >> ~/.zshrc
    print_status "Environment variables added to ~/.zshrc"
fi

echo -e "${GREEN}Happy coding! 🎉${NC}"
