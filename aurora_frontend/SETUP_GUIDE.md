# 🎨 AURORA Frontend - Complete TypeScript Implementation

## 📦 What You Got

### ✅ Production-Ready Next.js App
- **Framework:** Next.js 14 with App Router
- **Language:** 100% TypeScript
- **State Management:** Zustand + React Query
- **Real-time:** Socket.IO WebSocket client
- **Visualizations:**
  - 3D Manifold (React Three Fiber)
  - Cluster Tree Graph (Cytoscape)
  - Transition Heatmap (Plotly)
- **UI:** Tailwind CSS + Tremor + Lucide Icons

### 📁 File Structure (20+ files created)

```
aurora_frontend/
├── package.json              ← Dependencies
├── tsconfig.json             ← TypeScript config
├── next.config.js            ← Next.js config
├── tailwind.config.ts        ← Tailwind config
├── postcss.config.js         ← PostCSS config
├── .env.local.example        ← Environment template
├── .gitignore                ← Git ignore rules
├── setup.sh                  ← Quick setup script
├── README.md                 ← This file!
│
├── app/                      ← Next.js App Router
│   ├── page.tsx             ← Landing page
│   ├── layout.tsx           ← Root layout
│   ├── providers.tsx        ← React Query provider
│   ├── globals.css          ← Global styles
│   └── experiments/
│       ├── page.tsx         ← Experiments list
│       └── [id]/page.tsx    ← Experiment detail
│
├── components/
│   ├── experiment/
│   │   ├── Header.tsx       ← Top bar with metrics
│   │   ├── StatePanel.tsx   ← Cognitive state display
│   │   └── AgentActivity.tsx ← Agent logs
│   └── visualizations/
│       ├── ManifoldVisualization.tsx   ← 3D sphere viz
│       ├── ClusterTreeView.tsx         ← Hierarchy graph
│       └── TransitionMatrix.tsx        ← Heatmap
│
├── lib/
│   ├── api.ts               ← REST API client (axios)
│   └── websocket.ts         ← WebSocket client (Socket.IO)
│
├── store/
│   └── experimentStore.ts   ← Zustand global state
│
└── types/
    └── aurora.ts            ← 150+ TypeScript interfaces
```

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd aurora_frontend

# Option A: Use setup script
chmod +x setup.sh
./setup.sh

# Option B: Manual install
npm install
cp .env.local.example .env.local
```

### 2. Configure Environment

Edit `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
NEXT_PUBLIC_ENABLE_3D_VIZ=true
NEXT_PUBLIC_ENABLE_REALTIME=true
```

### 3. Start Development Server

```bash
npm run dev
```

Visit: **http://localhost:3000**

## 🎯 Features

### Landing Page (`/`)
- ✨ Gradient hero section
- 🎯 Feature cards (Multimodal Fusion, Manifold, Temporal, RAG)
- 📊 Performance stats
- 🔗 Quick navigation

### Experiments List (`/experiments`)
- 📋 Grid view of all experiments
- 🔍 Real-time search
- 📈 Status indicators (created, running, paused, completed, failed)
- ➕ Create new experiment button
- 📊 Metrics cards (signals, clusters, transitions, latency)

### Experiment Detail (`/experiments/[id]`)

**Real-time Dashboard:**
- 🎛️ Header with metrics and controls (Stream/Pause)
- 🧠 Current cognitive state panel
- 🤖 Agent activity feed (4 agents)
- 📊 Performance monitoring

**Visualizations:**
1. **3D Cognitive Manifold**
   - Interactive 3D sphere plot
   - Cluster size → sphere size
   - Color coding (active/inactive/selected)
   - OrbitControls for rotation/zoom
   - Click to select clusters

2. **Cluster Hierarchy Tree**
   - Graph visualization with Cytoscape
   - Parent-child relationships
   - Level-based layout (vertical flow)
   - Node size = stability
   - Click to select/highlight

3. **Transition Matrix Heatmap**
   - Plotly.js heatmap
   - Rows = from cluster, Cols = to cluster
   - Color intensity = transition frequency
   - Interactive hover tooltips

**Real-time Updates:**
- 🔄 WebSocket connection per experiment
- 🔴 Live state streaming
- 🔔 Toast notifications for transitions
- 📝 Agent log updates
- 📊 Automatic metric refreshes

## 📊 State Management

### Zustand Store (`store/experimentStore.ts`)

```typescript
const {
  // Current experiment
  currentExperiment,
  setCurrentExperiment,
  
  // Cognitive state
  currentState,
  stateHistory,
  setCurrentState,
  addStateToHistory,
  
  // Manifold
  manifold,
  setManifold,
  
  // Transitions
  transitions,
  addTransition,
  
  // Agent logs
  agentLogs,
  addAgentLog,
  
  // UI state
  isStreaming,
  selectedClusterId,
  timeRange,
} = useExperimentStore();
```

## 🌐 API Integration

### REST API Client (`lib/api.ts`)

```typescript
import { api } from '@/lib/api';

// Experiments
const experiments = await api.listExperiments();
const experiment = await api.createExperiment('My Experiment');
await api.deleteExperiment(id);

// Streaming
await api.streamSignal(id, signal);
await api.streamSignalBatch(id, [signal1, signal2]);

// State & Manifold
const state = await api.getCurrentState(id);
const history = await api.getStateHistory(id);
const manifold = await api.getManifold(id);

// Transitions & Logs
const transitions = await api.getTransitions(id);
const matrix = await api.getTransitionMatrix(id);
const logs = await api.getAgentLogs(id);

// Reports
const report = await api.generateReport(id, 'pdf');
const blob = await api.downloadReport(reportId, 'pdf');
```

### WebSocket Client (`lib/websocket.ts`)

```typescript
import { websocket } from '@/lib/websocket';

// Connect
websocket.connect(experimentId);

// Subscribe to events
const unsubscribe = websocket.on('state', (state) => {
  console.log('New state:', state);
});

// Unsubscribe
unsubscribe();

// Disconnect
websocket.disconnect();
```

## 🎨 Styling

### Tailwind Classes

```css
/* Custom classes in globals.css */
.card                /* Slate card with border */
.btn-primary         /* Indigo button */
.btn-secondary       /* Slate button */
.input               /* Styled input */
.text-gradient       /* Gradient text */
.gradient-aurora     /* Gradient background */
```

### Color Palette

```typescript
aurora: {
  primary: '#6366f1',    // Indigo-500
  secondary: '#8b5cf6',  // Purple-500
  accent: '#ec4899',     // Pink-500
  dark: '#0f172a',       // Slate-950
  light: '#f1f5f9',      // Slate-100
}
```

## 📱 Responsive Design

- ✅ Mobile-first approach
- ✅ Grid layouts with breakpoints
- ✅ Responsive navigation
- ✅ Touch-friendly controls

## 🔧 Development

```bash
# Development server
npm run dev

# Type checking
npm run type-check

# Build production
npm run build

# Start production server
npm start

# Linting
npm run lint
```

## 🚢 Deployment

### Vercel (Recommended)

```bash
npm install -g vercel
vercel login
vercel
```

### Docker

```dockerfile
# Dockerfile (create this)
FROM node:18-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]
```

```bash
docker build -t aurora-frontend .
docker run -p 3000:3000 -e NEXT_PUBLIC_API_URL=http://api:8000 aurora-frontend
```

### Static Export

```javascript
// next.config.js
module.exports = {
  output: 'export',
};
```

```bash
npm run build
# Output in ./out/
```

## 🔌 Backend Requirements

Frontend expects these API endpoints:

```
GET    /health
GET    /experiments
POST   /experiments
GET    /experiments/{id}
PATCH  /experiments/{id}
DELETE /experiments/{id}
POST   /experiments/{id}/stream
POST   /experiments/{id}/stream/batch
GET    /experiments/{id}/state
GET    /experiments/{id}/state/history
GET    /experiments/{id}/manifold
GET    /experiments/{id}/clusters
GET    /experiments/{id}/transitions
GET    /experiments/{id}/transitions/matrix
GET    /experiments/{id}/logs
POST   /experiments/{id}/report
GET    /reports/{id}
GET    /reports/{id}/download

WS     /ws/{id}  (events: state, embedding, cluster, transition, agent_log)
```

## 📈 Performance

- ⚡ Code splitting (automatic by Next.js)
- 🔄 React Query caching (60s stale time)
- 🎨 Dynamic imports for heavy components
- 📦 Tree shaking for unused code
- 🚀 Production build optimizations

## 🐛 Troubleshooting

### Build Errors

```bash
# Clear cache
rm -rf .next node_modules package-lock.json
npm install
npm run build
```

### Type Errors

```bash
# Check TypeScript
npm run type-check

# Common fix: install @types packages
npm install --save-dev @types/node @types/react @types/react-dom
```

### WebSocket Not Connecting

```bash
# Check backend
curl http://localhost:8000/health

# Test WebSocket
npm install -g wscat
wscat -c ws://localhost:8000/ws/test-id
```

## 📚 Dependencies

### Core (Production)
- next@14.1.0
- react@18.2.0
- typescript@5.3.3

### State Management
- zustand@4.4.7
- @tanstack/react-query@5.17.0

### UI & Styling
- tailwindcss@3.4.1
- @tremor/react@3.14.0
- lucide-react@0.312.0
- framer-motion@10.18.0

### Visualizations
- @react-three/fiber@8.15.12 (3D)
- @react-three/drei@9.92.7 (3D helpers)
- three@0.160.0 (WebGL)
- cytoscape@3.28.1 (Graphs)
- plotly.js@2.28.0 (Charts)
- react-plotly.js@2.6.0
- recharts@2.10.3

### Data & API
- axios@1.6.5
- socket.io-client@4.6.1
- date-fns@3.2.0

### Utilities
- react-hot-toast@2.4.1
- clsx@2.1.0

## 🎯 Next Steps

1. **Install dependencies** (`npm install`)
2. **Configure `.env.local`** with API URLs
3. **Start dev server** (`npm run dev`)
4. **Ensure backend is running** on port 8000
5. **Open browser** to http://localhost:3000
6. **Create an experiment** and see real-time viz!

## 🎓 Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [React Three Fiber](https://docs.pmnd.rs/react-three-fiber)
- [Zustand](https://zustand-demo.pmnd.rs/)

## ✨ Features Summary

✅ **20+ TypeScript files** created  
✅ **150+ type definitions** in `types/aurora.ts`  
✅ **3 visualization components** (3D, Graph, Heatmap)  
✅ **REST API client** with full backend integration  
✅ **WebSocket client** for real-time updates  
✅ **Zustand store** for global state  
✅ **React Query** for server state caching  
✅ **Responsive design** with Tailwind  
✅ **Production-ready** with error handling  
✅ **Type-safe** end-to-end  

## 🎉 You're Ready!

```bash
cd aurora_frontend
npm install
npm run dev
# → http://localhost:3000
```

**Production-quality TypeScript frontend with real-time 3D neuroscience visualizations!** 🧠✨

---

**Built with ❤️ for AURORA**
