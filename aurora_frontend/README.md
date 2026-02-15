# AURORA Frontend - TypeScript/Next.js

Modern, production-ready frontend for the AURORA neuroscience platform.

## 🚀 Tech Stack

- **Framework:** Next.js 14 with App Router
- **Language:** TypeScript
- **State:** Zustand + React Query
- **Styling:** Tailwind CSS
- **Charts:** Plotly.js + Recharts
- **3D Viz:** React Three Fiber
- **Graphs:** Cytoscape
- **Real-time:** Socket.IO
- **UI:** Tremor + Lucide Icons

## 📦 Installation

```bash
cd aurora_frontend

# Install dependencies
npm install

# Copy environment file
cp .env.local.example .env.local

# Start development server
npm run dev
```

Visit: http://localhost:3000

## 🏗️ Project Structure

```
aurora_frontend/
├── app/                          # Next.js App Router
│   ├── page.tsx                 # Landing page
│   ├── layout.tsx               # Root layout
│   ├── providers.tsx            # React Query provider
│   ├── globals.css              # Global styles
│   └── experiments/
│       ├── page.tsx             # Experiments list
│       ├── new/
│       │   └── page.tsx         # Create experiment
│       └── [id]/
│           └── page.tsx         # Experiment detail
├── components/
│   ├── experiment/
│   │   ├── Header.tsx           # Experiment header
│   │   ├── StatePanel.tsx       # Cognitive state display
│   │   └── AgentActivity.tsx    # Agent logs
│   └── visualizations/
│       ├── ManifoldVisualization.tsx  # 3D cluster view
│       ├── ClusterTreeView.tsx        # Hierarchy graph
│       └── TransitionMatrix.tsx       # Heatmap
├── lib/
│   ├── api.ts                   # REST API client
│   └── websocket.ts             # WebSocket client
├── store/
│   └── experimentStore.ts       # Zustand store
├── types/
│   └── aurora.ts                # TypeScript types
├── hooks/                        # Custom React hooks
├── next.config.js               # Next.js config
├── tailwind.config.ts           # Tailwind config
├── tsconfig.json                # TypeScript config
└── package.json
```

## 🔧 Configuration

### Environment Variables (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
NEXT_PUBLIC_ENABLE_3D_VIZ=true
NEXT_PUBLIC_ENABLE_REALTIME=true
```

## 🎨 Features

### 1. Landing Page (`/`)
- Hero section with gradient background
- Feature cards
- Quick stats
- Navigation to dashboard

### 2. Experiments List (`/experiments`)
- Grid view of all experiments
- Real-time status updates
- Search and filter
- Create new experiment

### 3. Experiment Detail (`/experiments/[id]`)
- Real-time cognitive state monitoring
- 3D manifold visualization (React Three Fiber)
- Cluster hierarchy graph (Cytoscape)
- Transition matrix heatmap (Plotly)
- Agent activity logs
- WebSocket live updates

### 4. Visualizations

**3D Manifold:**
- Interactive sphere visualization
- Cluster size based on point count
- Color coding (active/inactive/selected)
- OrbitControls for rotation

**Cluster Tree:**
- Hierarchical graph layout
- Parent-child relationships
- Click to select clusters
- Level-based positioning

**Transition Matrix:**
- Heatmap of state transitions
- Color intensity = frequency
- Interactive tooltips

### 5. Real-time Updates
- WebSocket connection per experiment
- Live state streaming
- Transition notifications (toast)
- Agent log updates

## 📊 Data Flow

```
Backend API (FastAPI)
    ↓
API Client (axios)
    ↓
React Query Cache
    ↓
Zustand Store
    ↓
React Components

WebSocket (Socket.IO)
    ↓
Event Handlers
    ↓
Zustand Store Updates
    ↓
React Re-renders
```

## 🎯 Key Components

### API Client (`lib/api.ts`)
```typescript
// Example usage
import { api } from '@/lib/api';

const experiment = await api.getExperiment(id);
const state = await api.getCurrentState(id);
await api.streamSignal(id, signal);
```

### WebSocket Client (`lib/websocket.ts`)
```typescript
// Example usage
import { websocket } from '@/lib/websocket';

websocket.connect(experimentId);
websocket.on('state', (state) => console.log(state));
websocket.disconnect();
```

### Zustand Store (`store/experimentStore.ts`)
```typescript
// Example usage
import { useExperimentStore } from '@/store/experimentStore';

const { currentState, setCurrentState } = useExperimentStore();
```

## 🧪 Development

```bash
# Run dev server with hot reload
npm run dev

# Type checking
npm run type-check

# Build for production
npm run build

# Start production server
npm start

# Lint
npm run lint
```

## 🚢 Deployment

### Vercel (Recommended)
```bash
npm install -g vercel
vercel
```

### Docker
```bash
docker build -t aurora-frontend .
docker run -p 3000:3000 aurora-frontend
```

### Static Export
```bash
# next.config.js
output: 'export'

# Build
npm run build
# Output in ./out
```

## 🔐 API Integration

The frontend expects these endpoints:

- `GET /experiments` - List experiments
- `POST /experiments` - Create experiment
- `GET /experiments/{id}` - Get experiment
- `POST /experiments/{id}/stream` - Stream signals
- `GET /experiments/{id}/state` - Get current state
- `GET /experiments/{id}/manifold` - Get cluster tree
- `GET /experiments/{id}/transitions` - Get transitions
- `WS /ws/{id}` - WebSocket connection

## 🎨 Customization

### Theming (tailwind.config.ts)
```typescript
colors: {
  aurora: {
    primary: '#6366f1',    // Indigo
    secondary: '#8b5cf6',  // Purple
    accent: '#ec4899',     // Pink
  }
}
```

### Component Library
- Cards: `.card` class
- Buttons: `.btn-primary`, `.btn-secondary`
- Inputs: `.input` class
- Gradients: `.text-gradient`

## 📈 Performance

- **Code Splitting:** Automatic by Next.js
- **Lazy Loading:** Dynamic imports for heavy components
- **Caching:** React Query with 60s stale time
- **WebSocket:** Efficient binary protocol
- **3D Rendering:** 60 FPS with requestAnimationFrame

## 🐛 Troubleshooting

### WebSocket Connection Failed
```bash
# Check backend is running
curl http://localhost:8000/health

# Check WebSocket endpoint
wscat -c ws://localhost:8000/ws/test-id
```

### Type Errors
```bash
# Clear Next.js cache
rm -rf .next

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### Build Errors
```bash
# Check TypeScript
npm run type-check

# Check for missing dependencies
npm audit
```

## 📚 Learn More

- [Next.js Docs](https://nextjs.org/docs)
- [React Three Fiber](https://docs.pmnd.rs/react-three-fiber)
- [Zustand](https://zustand-demo.pmnd.rs/)
- [Tailwind CSS](https://tailwindcss.com/)

## 🎉 You're Ready!

```bash
npm install
npm run dev
# → http://localhost:3000
```

**Production-ready TypeScript frontend with real-time 3D visualizations!** 🚀
