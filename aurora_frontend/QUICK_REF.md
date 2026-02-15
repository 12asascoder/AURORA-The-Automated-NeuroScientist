# 🎨 AURORA Frontend - Quick Reference

## 📁 Directory Structure
```
aurora_frontend/
├── app/                    # Next.js pages
│   ├── page.tsx           # Landing
│   ├── experiments/
│   │   ├── page.tsx       # List
│   │   └── [id]/page.tsx  # Detail
│
├── components/            # React components
│   ├── experiment/        # Dashboard components
│   └── visualizations/    # 3D/Charts
│
├── lib/                   # Clients
│   ├── api.ts            # REST API
│   └── websocket.ts      # WebSocket
│
├── store/                 # State
│   └── experimentStore.ts # Zustand
│
└── types/                 # Types
    └── aurora.ts         # 150+ interfaces
```

## 🚀 Quick Commands

```bash
# Setup
npm install
cp .env.local.example .env.local

# Development
npm run dev              # Start dev server (port 3000)
npm run type-check       # Check types
npm run lint             # Lint code

# Production
npm run build            # Build for production
npm start                # Start production server

# Deployment
vercel                   # Deploy to Vercel
docker build -t aurora . # Build Docker image
```

## 🔧 Environment Variables

```env
# .env.local
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
NEXT_PUBLIC_ENABLE_3D_VIZ=true
NEXT_PUBLIC_ENABLE_REALTIME=true
```

## 📊 Key Components

### API Client
```typescript
import { api } from '@/lib/api';

// Create experiment
const exp = await api.createExperiment('My Exp', 'Description');

// Get current state
const state = await api.getCurrentState(experimentId);

// Stream signal
await api.streamSignal(experimentId, multimodalSignal);
```

### WebSocket
```typescript
import { websocket } from '@/lib/websocket';

// Connect & subscribe
websocket.connect(experimentId);
websocket.on('state', (data) => console.log(data));

// Disconnect
websocket.disconnect();
```

### State Store
```typescript
import { useExperimentStore } from '@/store/experimentStore';

const {
  currentState,
  setCurrentState,
  manifold,
  transitions,
} = useExperimentStore();
```

## 🎨 Styling

### Custom Classes (globals.css)
```css
.card              /* Slate card */
.btn-primary       /* Indigo button */
.btn-secondary     /* Gray button */
.input             /* Styled input */
.text-gradient     /* Gradient text */
```

### Tailwind Utilities
```typescript
// Colors
bg-slate-950       // Background
text-slate-100     // Text
border-slate-800   // Border

// Aurora Theme
bg-aurora-primary  // Indigo
text-indigo-400    // Highlights
border-purple-500  // Accents
```

## 📦 Main Dependencies

```json
{
  "next": "^14.1.0",
  "react": "^18.2.0",
  "typescript": "^5.3.3",
  "zustand": "^4.4.7",
  "@tanstack/react-query": "^5.17.0",
  "@react-three/fiber": "^8.15.12",
  "cytoscape": "^3.28.1",
  "plotly.js": "^2.28.0",
  "socket.io-client": "^4.6.1",
  "tailwindcss": "^3.4.1",
  "lucide-react": "^0.312.0"
}
```

## 🔗 Routes

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | `app/page.tsx` | Landing page |
| `/experiments` | `app/experiments/page.tsx` | List experiments |
| `/experiments/[id]` | `app/experiments/[id]/page.tsx` | Experiment detail |

## 📊 Visualizations

### 3D Manifold
```typescript
<ManifoldVisualization />
// - React Three Fiber
// - Interactive spheres
// - Click to select
```

### Cluster Tree
```typescript
<ClusterTreeView />
// - Cytoscape graph
// - Hierarchy layout
// - Parent-child edges
```

### Transition Matrix
```typescript
<TransitionMatrix />
// - Plotly heatmap
// - Frequency colors
// - Interactive tooltips
```

## 🔄 WebSocket Events

```typescript
// Subscribe to events
websocket.on('state', handleState);
websocket.on('transition', handleTransition);
websocket.on('cluster', handleCluster);
websocket.on('agent_log', handleLog);
websocket.on('error', handleError);
```

## 🎯 Type Definitions

```typescript
// Import all types
import type {
  Experiment,
  CognitiveState,
  ClusterTree,
  Transition,
  AgentLog,
  MultimodalSignal,
} from '@/types/aurora';
```

## 🚨 Troubleshooting

### Port Already in Use
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Module Not Found
```bash
# Clear cache & reinstall
rm -rf .next node_modules package-lock.json
npm install
```

### Type Errors
```bash
# Run type check
npm run type-check

# Fix common issues
npm install --save-dev @types/node @types/react
```

### WebSocket Not Connecting
```bash
# Check backend health
curl http://localhost:8000/health

# Check environment
echo $NEXT_PUBLIC_WS_URL
```

## 📝 File Sizes

| Component | Lines |
|-----------|-------|
| types/aurora.ts | 200+ |
| lib/api.ts | 350+ |
| lib/websocket.ts | 150+ |
| store/experimentStore.ts | 140+ |
| app/experiments/[id]/page.tsx | 150+ |
| components/experiment/StatePanel.tsx | 140+ |
| components/visualizations/*.tsx | 250+ |

## 🎨 Color Palette

```typescript
aurora: {
  primary: '#6366f1',    // Indigo-500
  secondary: '#8b5cf6',  // Purple-500
  accent: '#ec4899',     // Pink-500
  dark: '#0f172a',       // Slate-950
  light: '#f1f5f9',      // Slate-100
}
```

## ⚡ Performance Tips

- Use `useMemo` for expensive calculations
- Lazy load heavy components with `dynamic()`
- Enable React Query caching
- Throttle WebSocket updates
- Use production build for deployment

## 🎉 Ready to Go!

```bash
cd aurora_frontend
npm install
npm run dev
# → http://localhost:3000
```

**Complete TypeScript frontend in 25+ files! 🚀**
