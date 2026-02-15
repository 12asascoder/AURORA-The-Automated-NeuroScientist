# 🎯 DO THIS NOW - Fix Your Installation

Your installation is failing on **pandas compilation**. Here's the **fastest fix**:

## ⚡ 30-Second Fix

```bash
cd "/Users/arnav/Code/AURORA-Map to impact/aurora_backend"
source .venv/bin/activate
./install_deps.sh
```

**That's it!** The script will:
1. Install system dependencies (OpenBLAS, pkg-config, GCC)
2. Use pre-built wheels instead of compiling
3. Install everything in the correct order
4. Handle all macOS-specific issues

---

## 📊 Current Status

✅ **Frontend:** Installed successfully (pnpm i worked)  
❌ **Backend:** Failing on pandas/scipy compilation  
✅ **Virtual environment:** Created but needs packages  

---

## 🔧 What Went Wrong

You're using **Python 3.14** on **ARM64 macOS**:
- Pandas 2.1.4 doesn't have pre-built wheels for this combination
- pip tries to compile from source
- Compilation fails because ninja/meson can't find system libraries

---

## ✅ The Fix (3 Options)

### Option 1: Automated Script (FASTEST - 5 minutes)

```bash
cd aurora_backend
source .venv/bin/activate
./install_deps.sh
```

**Why this works:**
- Installs system build tools
- Uses `--prefer-binary` flag
- Allows newer package versions (>=) that have wheels
- Installs in stages to avoid conflicts

### Option 2: Use Python 3.12 (MOST RELIABLE)

```bash
# Install Python 3.12
brew install python@3.12

# Recreate virtual environment
cd aurora_backend
rm -rf .venv
python3.12 -m venv .venv
source .venv/bin/activate

# Now install
./install_deps.sh
```

**Why this works:** Python 3.12 has better package support than 3.14

### Option 3: Manual Fix (If scripts don't work)

```bash
# 1. Install system dependencies
brew install pkg-config openblas gcc

# 2. Set environment
export OPENBLAS="$(brew --prefix openblas)"
export LDFLAGS="-L${OPENBLAS}/lib"
export CPPFLAGS="-I${OPENBLAS}/include"
export PKG_CONFIG_PATH="${OPENBLAS}/lib/pkgconfig"

# 3. Activate venv
cd aurora_backend
source .venv/bin/activate

# 4. Install
pip install --upgrade pip setuptools wheel
pip install --prefer-binary -r requirements.txt
```

---

## 🚀 After Installation Succeeds

**Terminal 1 - Backend:**
```bash
cd "/Users/arnav/Code/AURORA-Map to impact/aurora_backend"
source .venv/bin/activate
python main.py
```

**Terminal 2 - Frontend:**
```bash
cd "/Users/arnav/Code/AURORA-Map to impact/aurora_frontend"
pnpm dev
```

**Then visit:**
- 🎨 Frontend: http://localhost:3000
- 🔧 Backend: http://localhost:8000/docs

---

## 📝 Files You Should Know About

1. **PANDAS_FIX.md** - Complete explanation of pandas errors
2. **SETUP_FIXES.md** - General macOS setup issues  
3. **START_HERE.md** - Overview of what to do
4. **README.md** - Complete documentation
5. **aurora_backend/install_deps.sh** - Automated installer (USE THIS!)

---

## 🎓 Key Lessons

### Always Do This:
```bash
source .venv/bin/activate  # ALWAYS activate first!
```

### Prefer This:
```bash
./install_deps.sh  # Handles everything
```

### Not This:
```bash
pip install -r requirements.txt  # Can fail on compilation
```

---

## ⏱️ Timeline

- **Now:** Pandas compilation failing
- **5 min:** Run `./install_deps.sh`
- **10 min:** All packages installed
- **12 min:** Backend running on :8000
- **13 min:** Frontend running on :3000
- **15 min:** 🎉 Full stack working!

---

## 🆘 Still Stuck?

### Check if venv is activated:
```bash
echo $VIRTUAL_ENV
# Should show: /Users/arnav/Code/AURORA-Map to impact/aurora_backend/.venv
```

### Check Python version:
```bash
python --version
# 3.14 might have issues, try 3.12 instead
```

### Clear everything and start fresh:
```bash
cd aurora_backend
rm -rf .venv
python3.12 -m venv .venv  # Use 3.12 specifically
source .venv/bin/activate
./install_deps.sh
```

---

## 🎯 Recommended Action NOW

Copy and paste this into your terminal:

```bash
cd "/Users/arnav/Code/AURORA-Map to impact/aurora_backend"
source .venv/bin/activate
./install_deps.sh
```

Then wait 5-10 minutes. It will install everything correctly!

---

**The install_deps.sh script is your friend - it solves everything! 🚀**
