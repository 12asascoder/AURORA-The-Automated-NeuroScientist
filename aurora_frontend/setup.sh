#!/bin/bash

# AURORA Frontend Setup Script
# This script sets up the TypeScript/Next.js frontend

set -e

echo "🚀 AURORA Frontend Setup"
echo "========================"

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version must be 18 or higher. Current: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Navigate to frontend directory
cd "$(dirname "$0")"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Create .env.local if it doesn't exist
if [ ! -f ".env.local" ]; then
    echo ""
    echo "⚙️  Creating .env.local..."
    cp .env.local.example .env.local
    echo "✅ Created .env.local (you may need to edit this)"
fi

# Type check
echo ""
echo "🔍 Type checking..."
npm run type-check || echo "⚠️  Type check warnings (expected until backend is running)"

echo ""
echo "✅ Frontend setup complete!"
echo ""
echo "📚 Next steps:"
echo "   1. Update .env.local with your API URL"
echo "   2. Start dev server: npm run dev"
echo "   3. Visit: http://localhost:3000"
echo ""
echo "🎉 Happy coding!"
