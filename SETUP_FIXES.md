# AURORA Quick Setup Guide for macOS

## 🚨 You're experiencing these errors:

1. ❌ **SciPy installation fails** - Missing OpenBLAS system dependency
2. ❌ **spoon-core package error** - Package name mismatch 
3. ❌ **python command not found** - Need to use `python3` on macOS
4. ❌ **Virtual environment not activated** - Commands running in global Python

## ✅ Solution: Use the Automated Setup Script

We've created an automated setup script that fixes all these issues!

### Option 1: Automated Setup (Recommended)

```bash
# From the project root directory
./setup-macos.sh
```

This script will:
- ✅ Install Homebrew (if not installed)
- ✅ Install system dependencies (pkg-config, OpenBLAS, GCC)
- ✅ Set up environment variables
- ✅ Create and activate virtual environment
- ✅ Install all Python dependencies correctly
- ✅ Set up frontend dependencies
- ✅ Create .env files

### Option 2: Manual Setup (Step by Step)

If you prefer to do it manually:

#### Step 1: Install System Dependencies

```bash
# Install Homebrew (if not installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install required packages
brew install pkg-config openblas gcc

# Set environment variables (copy all 4 lines together)
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"
```

#### Step 2: Setup Backend

```bash
cd aurora_backend

# Remove old virtual environment if exists
rm -rf .venv

# Create new virtual environment
python3 -m venv .venv

# IMPORTANT: Activate it!
source .venv/bin/activate

# You should see (.venv) in your prompt now

# Upgrade pip
pip install --upgrade pip

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env
```

#### Step 3: Setup Frontend

```bash
cd ../aurora_frontend

# Install dependencies
npm install

# Create environment file
cp .env.local.example .env.local
```

#### Step 4: Run the Application

**Terminal 1 - Backend:**
```bash
cd aurora_backend
source .venv/bin/activate  # IMPORTANT!
python main.py
```

**Terminal 2 - Frontend:**
```bash
cd aurora_frontend
npm run dev
```

## 🔧 What We Fixed

### 1. requirements.txt Changes:
- Changed `scipy==1.11.4` to `scipy>=1.11.4` (allows newer versions)
- Changed `spoon-core` to `spoon-ai-sdk` (correct package name)

### 2. README.md Updates:
- Added macOS-specific system dependencies installation
- Added instructions to use `python3` instead of `python`
- Added virtual environment activation reminders
- Added comprehensive troubleshooting section

## ⚠️ Important Notes

1. **Always activate the virtual environment** before running Python commands:
   ```bash
   source .venv/bin/activate
   ```

2. **Use `python3`** on macOS, not just `python`:
   ```bash
   python3 main.py  # ✅ Correct
   python main.py   # ❌ Won't work
   ```

3. **After activating venv**, you can use just `python`:
   ```bash
   source .venv/bin/activate
   python main.py  # ✅ Now this works!
   ```

## 🎯 Next Steps

1. Run the automated setup script:
   ```bash
   ./setup-macos.sh
   ```

2. Or follow the manual steps above

3. Start the backend and frontend in separate terminals

4. Visit http://localhost:3000 to see the app!

## 📝 Making Environment Variables Permanent

Add these to your `~/.zshrc` file to avoid setting them every time:

```bash
echo 'export OPENBLAS="$(brew --prefix openblas)"' >> ~/.zshrc
echo 'export LDFLAGS="-L${OPENBLAS}/lib"' >> ~/.zshrc
echo 'export CPPFLAGS="-I${OPENBLAS}/include"' >> ~/.zshrc
echo 'export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"' >> ~/.zshrc
source ~/.zshrc
```

The automated setup script does this for you automatically!
