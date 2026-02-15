# 🚀 AURORA QUICK START

## Start Backend (Terminal 1)
```bash
cd aurora_backend
source .venv/bin/activate
python3 main.py
```
✅ Wait for: "✅ Database seeded with 20 experiments"

## Start Frontend (Terminal 2)
```bash
cd aurora_frontend
pnpm dev
```
✅ Wait for: "Ready in Xms"

## Open Browser
```
http://localhost:3000
```

## Expected Result
✅ 20 experiments displayed  
✅ No 404 errors  
✅ No WebSocket errors  
✅ Professional light theme  
✅ All visualizations working

## Quick Test
```bash
# Health check
curl http://localhost:8000/health

# List experiments
curl http://localhost:8000/experiments
```

## Files Changed
- ✅ `aurora_backend/app/api.py` - Added 15 REST endpoints
- ✅ `aurora_backend/.env` - Added 4 API keys
- ✅ `aurora_backend/requirements.txt` - Added socketio
- ✅ 11 frontend files - Light scientific theme

## Seeded Data
- 20 diverse neuroscience experiments
- 10 completed, 6 running, 3 created, 1 failed
- Each with states, logs, transitions, manifolds

## Troubleshooting
```bash
# Kill backend
lsof -ti:8000 | xargs kill -9

# Reinstall deps
cd aurora_backend
source .venv/bin/activate
pip install python-socketio aiohttp
```

---
**Status: ✅ ALL SYSTEMS GO!**
