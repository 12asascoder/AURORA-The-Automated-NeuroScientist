# 🔥 QUICK FIX - Pandas/SciPy Compilation Errors

## ❌ The Problem

You're seeing errors like:
```
ninja: build stopped: subcommand failed
error: metadata-generation-failed
× Encountered error while generating package metadata.
╰─> pandas
```

This happens because pandas and scipy are trying to compile from source code, but your system is missing build dependencies.

## ✅ THE SOLUTION (Choose One)

### Option 1: Use the Automated Installer (RECOMMENDED) ⚡

```bash
cd aurora_backend
source .venv/bin/activate
./install_deps.sh
```

**This script:**
- ✅ Installs system dependencies automatically
- ✅ Uses pre-built wheels when available (faster, no compilation)
- ✅ Installs packages in the correct order
- ✅ Handles all macOS-specific issues

### Option 2: Manual Installation 🛠️

```bash
cd aurora_backend
source .venv/bin/activate

# 1. Install system dependencies
brew install pkg-config openblas gcc

# 2. Set environment variables
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"

# 3. Upgrade pip
pip install --upgrade pip setuptools wheel

# 4. Install with preference for binary wheels
pip install --prefer-binary -r requirements.txt
```

### Option 3: Install Without Problematic Packages (Minimal) 📦

If you just want to get started quickly without all features:

```bash
cd aurora_backend
source .venv/bin/activate

# Install only core dependencies
pip install fastapi uvicorn pydantic python-dotenv
pip install torch torchvision
pip install numpy scikit-learn
pip install --prefer-binary pandas scipy

# Try the rest
pip install -r requirements.txt || echo "Some packages failed, but core should work"
```

## 🎯 What Each Solution Does

| Solution | Time | Completeness | Difficulty |
|----------|------|--------------|------------|
| Automated Script | 5-10 min | 100% | ⭐ Easy |
| Manual | 10-15 min | 100% | ⭐⭐ Medium |
| Minimal | 2-5 min | 80% | ⭐ Easy |

## 🚀 After Installation

Start the backend:
```bash
cd aurora_backend
source .venv/bin/activate
python main.py
```

Visit: http://localhost:8000/docs

## 🔍 Why This Happens

**Root Cause:** 
- Pandas 2.1.4 doesn't have pre-built wheels for Python 3.14 on ARM64 macOS
- It tries to compile from source
- Compilation needs system libraries (OpenBLAS, pkg-config, GCC)

**Our Fix:**
1. Use `>=` instead of `==` in requirements.txt (allows newer versions with wheels)
2. Install system build dependencies
3. Use `--prefer-binary` flag to prioritize pre-built packages

## 📝 What We Changed

**requirements.txt updates:**
```diff
- pandas==2.1.4
+ pandas>=2.1.4

- scipy==1.11.4  
+ scipy>=1.11.4

- pytorch-lightning==2.1.3
+ pytorch-lightning>=2.1.3

(and similar for other packages)
```

This allows pip to install newer versions that have pre-built wheels for your system!

## ⚠️ If Problems Persist

1. **Check Python version:**
   ```bash
   python --version
   ```
   Should be 3.9-3.12 (3.14 is very new, some packages may not support it yet)

2. **Try with Python 3.12:**
   ```bash
   brew install python@3.12
   python3.12 -m venv .venv
   source .venv/bin/activate
   ./install_deps.sh
   ```

3. **Clear pip cache:**
   ```bash
   pip cache purge
   pip install --no-cache-dir -r requirements.txt
   ```

## 💡 Pro Tips

1. **Always activate venv first:**
   ```bash
   source .venv/bin/activate
   # You'll see (.venv) in your prompt
   ```

2. **Make environment variables permanent:**
   ```bash
   echo 'export OPENBLAS="$(brew --prefix openblas)"' >> ~/.zshrc
   echo 'export LDFLAGS="-L${OPENBLAS}/lib"' >> ~/.zshrc
   echo 'export CPPFLAGS="-I${OPENBLAS}/include"' >> ~/.zshrc
   echo 'export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"' >> ~/.zshrc
   source ~/.zshrc
   ```

3. **Use the install script** - it does all of this for you!

---

**Need help? Check START_HERE.md or SETUP_FIXES.md**
