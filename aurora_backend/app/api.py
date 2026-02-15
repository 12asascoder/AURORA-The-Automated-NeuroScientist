from __future__ import annotations

from typing import Any, Dict, List, Optional
from datetime import datetime, timedelta
from uuid import uuid4
import random

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import socketio

from aurora_backend.runtime import get_runtime
from aurora_backend.graph.pipeline import run_pipeline_step, AuroraState

app = FastAPI(
    title="Aurora Synaptic Engine v2 Backend",
    description=(
        "Backend API for the Aurora Synaptic Engine v2. "
        "Provides endpoints for synthetic data streaming, latent encoding, "
        "hierarchical manifold exploration, and cognitive decoding. "
        "Integrates with SpoonOS via spoon_ai.graph.StateGraph and custom agents/tools."
    ),
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Socket.IO for WebSocket support
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins=['http://localhost:3000', 'http://127.0.0.1:3000']
)
# Mount Socket.IO on a sub-path
sio_app = socketio.ASGIApp(sio)

# We'll mount sio_app to the main app later, after routes are defined


# ----------------------------------------------------------------------
# In-memory storage (replace with database in production)
# ----------------------------------------------------------------------
experiments_db: Dict[str, Any] = {}
states_db: Dict[str, List[Any]] = {}
agent_logs_db: Dict[str, List[Any]] = {}
transitions_db: Dict[str, List[Any]] = {}


# ----------------------------------------------------------------------
# Pydantic models
# ----------------------------------------------------------------------
class HealthResponse(BaseModel):
    status: str
    message: str


# Experiment models
class ExperimentCreate(BaseModel):
    name: str
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = None


class Experiment(BaseModel):
    id: str
    name: str
    description: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime
    config: Dict[str, Any]
    metrics: Dict[str, Any]


class CognitiveState(BaseModel):
    id: str
    experiment_id: str
    timestamp: datetime
    cluster_id: str
    confidence: float
    embedding: List[float]
    cluster_info: Optional[Dict[str, Any]] = None
    annotation: Optional[Dict[str, Any]] = None
    top_candidates: List[Dict[str, Any]] = []


class AgentLog(BaseModel):
    id: str
    experiment_id: str
    agent_name: str
    timestamp: datetime
    action: str
    success: bool
    execution_time_ms: int
    reasoning_trace: List[str]


class Transition(BaseModel):
    id: str
    experiment_id: str
    from_cluster_id: str
    to_cluster_id: str
    timestamp: datetime
    confidence: float


class EncodeRequest(BaseModel):
    eeg: List[List[float]]
    bio: List[List[float]]


class EncodeResponse(BaseModel):
    embedding: List[float]


class ManifoldUpdateRequest(BaseModel):
    embedding: List[float]


class ManifoldUpdateResponse(BaseModel):
    cluster_path: List[str]
    posterior: Dict[str, float]
    pruned_nodes: List[str]


class DecodeRequest(BaseModel):
    cluster_path: List[str]
    posterior: Dict[str, float]


class DecodeResponse(BaseModel):
    state: str
    cluster_id: Optional[str]
    confidence: float
    explanation: str
    smoothed_leaf_id: str
    temporal_consistency: float


class ManifoldStatsResponse(BaseModel):
    levels: Dict[int, int]
    total_nodes: int


class PipelineStepResponse(BaseModel):
    state: AuroraState  # type: ignore[valid-type]


# ----------------------------------------------------------------------
# Routes
# ----------------------------------------------------------------------
@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok", message="Aurora backend is running.")


@app.post("/encode", response_model=EncodeResponse)
async def encode(req: EncodeRequest) -> EncodeResponse:
    import numpy as np

    runtime = get_runtime()
    eeg = np.asarray(req.eeg, dtype="float32")
    bio = np.asarray(req.bio, dtype="float32")
    z = runtime.encode_window(eeg, bio)
    return EncodeResponse(embedding=z.tolist())


@app.post("/manifold/update", response_model=ManifoldUpdateResponse)
async def manifold_update(req: ManifoldUpdateRequest) -> ManifoldUpdateResponse:
    import numpy as np

    runtime = get_runtime()
    z = np.asarray(req.embedding, dtype="float32")
    path, posterior, pruned = runtime.update_manifold(z)
    return ManifoldUpdateResponse(
        cluster_path=path,
        posterior=posterior,
        pruned_nodes=pruned,
    )


@app.post("/decode", response_model=DecodeResponse)
async def decode(req: DecodeRequest) -> DecodeResponse:
    runtime = get_runtime()
    decoded = runtime.decode_state(req.cluster_path, req.posterior)
    return DecodeResponse(**decoded)  # type: ignore[arg-type]


@app.get("/manifold/stats", response_model=ManifoldStatsResponse)
async def manifold_stats() -> ManifoldStatsResponse:
    runtime = get_runtime()
    stats = runtime.manifold_stats()
    return ManifoldStatsResponse(**stats)  # type: ignore[arg-type]


@app.post("/pipeline/step", response_model=PipelineStepResponse)
async def pipeline_step(state: Optional[AuroraState] = None) -> PipelineStepResponse:
    """Run one full acquisition→encoding→manifold→decoding step.

    This endpoint is ideal for driving a live UI demo: each call advances the
    simulated experiment by one time step and returns the full state.
    """
    new_state = await run_pipeline_step(state)
    return PipelineStepResponse(state=new_state)


# ----------------------------------------------------------------------
# Experiment CRUD Endpoints
# ----------------------------------------------------------------------
@app.post("/experiments", response_model=Experiment)
async def create_experiment(data: ExperimentCreate) -> Experiment:
    """Create a new experiment."""
    experiment_id = str(uuid4())
    now = datetime.utcnow()
    
    experiment = {
        "id": experiment_id,
        "name": data.name,
        "description": data.description,
        "status": "created",
        "created_at": now,
        "updated_at": now,
        "config": data.config or {
            "eeg_channels": 64,
            "sampling_rate": 250,
            "window_size": 500,
            "manifold_levels": 5,
            "pruning_threshold": 0.1,
        },
        "metrics": {
            "total_samples": 0,
            "active_clusters": 0,
            "decoding_accuracy": 0.0,
            "avg_confidence": 0.0,
        }
    }
    
    experiments_db[experiment_id] = experiment
    states_db[experiment_id] = []
    agent_logs_db[experiment_id] = []
    transitions_db[experiment_id] = []
    
    return Experiment(**experiment)


@app.get("/experiments")
async def list_experiments() -> Dict[str, Any]:
    """List all experiments with pagination."""
    experiments_list = list(experiments_db.values())
    experiments_list.sort(key=lambda x: x["created_at"], reverse=True)
    
    return {
        "items": experiments_list,  # Frontend expects 'items' not 'data'
        "total": len(experiments_list),
        "page": 1,
        "page_size": 50,
        "has_more": False,
    }


@app.get("/experiments/{experiment_id}", response_model=Experiment)
async def get_experiment(experiment_id: str) -> Experiment:
    """Get a specific experiment by ID."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return Experiment(**experiments_db[experiment_id])


@app.patch("/experiments/{experiment_id}", response_model=Experiment)
async def update_experiment(experiment_id: str, updates: Dict[str, Any]) -> Experiment:
    """Update an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    experiment = experiments_db[experiment_id]
    if "name" in updates:
        experiment["name"] = updates["name"]
    if "description" in updates:
        experiment["description"] = updates["description"]
    if "status" in updates:
        experiment["status"] = updates["status"]
    
    experiment["updated_at"] = datetime.utcnow()
    experiments_db[experiment_id] = experiment
    
    return Experiment(**experiment)


@app.delete("/experiments/{experiment_id}")
async def delete_experiment(experiment_id: str) -> Dict[str, str]:
    """Delete an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    del experiments_db[experiment_id]
    if experiment_id in states_db:
        del states_db[experiment_id]
    if experiment_id in agent_logs_db:
        del agent_logs_db[experiment_id]
    if experiment_id in transitions_db:
        del transitions_db[experiment_id]
    
    return {"message": "Experiment deleted successfully"}


@app.post("/experiments/{experiment_id}/start")
async def start_experiment(experiment_id: str) -> Experiment:
    """Start an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    experiment = experiments_db[experiment_id]
    experiment["status"] = "running"
    experiment["updated_at"] = datetime.utcnow()
    
    return Experiment(**experiment)


@app.post("/experiments/{experiment_id}/stop")
async def stop_experiment(experiment_id: str) -> Experiment:
    """Stop an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    experiment = experiments_db[experiment_id]
    experiment["status"] = "completed"
    experiment["updated_at"] = datetime.utcnow()
    
    return Experiment(**experiment)


@app.get("/experiments/{experiment_id}/states")
async def get_experiment_states(experiment_id: str) -> Dict[str, Any]:
    """Get all cognitive states for an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    return {
        "data": states_db.get(experiment_id, []),
        "total": len(states_db.get(experiment_id, [])),
    }


@app.get("/experiments/{experiment_id}/logs")
async def get_experiment_logs(experiment_id: str) -> Dict[str, Any]:
    """Get agent activity logs for an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    return {
        "data": agent_logs_db.get(experiment_id, []),
        "total": len(agent_logs_db.get(experiment_id, [])),
    }


@app.get("/experiments/{experiment_id}/transitions")
async def get_experiment_transitions(experiment_id: str) -> Dict[str, Any]:
    """Get state transitions for an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    return {
        "data": transitions_db.get(experiment_id, []),
        "total": len(transitions_db.get(experiment_id, [])),
    }


@app.get("/experiments/{experiment_id}/manifold")
async def get_experiment_manifold(experiment_id: str) -> Dict[str, Any]:
    """Get hierarchical manifold structure for an experiment."""
    if experiment_id not in experiments_db:
        raise HTTPException(status_code=404, detail="Experiment not found")
    
    # Generate sample manifold structure
    clusters = {}
    for level in range(5):
        num_clusters = random.randint(3, 8)
        for i in range(num_clusters):
            cluster_id = f"L{level}_C{i}"
            clusters[cluster_id] = {
                "id": cluster_id,
                "level": level,
                "centroid": [random.uniform(-1, 1) for _ in range(128)],
                "point_count": random.randint(50, 500),
                "stability": random.uniform(0.6, 0.95),
                "is_active": random.random() > 0.7,
                "children_ids": [f"L{level+1}_C{j}" for j in range(random.randint(0, 3))] if level < 4 else [],
                "parent_id": f"L{level-1}_C{random.randint(0, 5)}" if level > 0 else None,
            }
    
    return {
        "total_points": sum(c["point_count"] for c in clusters.values()),
        "clusters": clusters,
        "levels": {i: sum(1 for c in clusters.values() if c["level"] == i) for i in range(5)},
    }


# ----------------------------------------------------------------------
# Seed Data Function (using real Kaggle neuroscience datasets)
# ----------------------------------------------------------------------
def seed_experiments(count: int = 20):
    """Seed the database with experiments based on real Kaggle neuroscience datasets."""
    from aurora_backend.data.kaggle_datasets import (
        seed_experiments_from_kaggle,
        KaggleNeuroscienceDatasets
    )
    
    # Generate experiments from real Kaggle dataset metadata
    kaggle_experiments = seed_experiments_from_kaggle(count)
    
    for experiment_id, experiment_data in kaggle_experiments.items():
        # Store experiment
        experiments_db[experiment_id] = experiment_data
        states_db[experiment_id] = []
        agent_logs_db[experiment_id] = []
        transitions_db[experiment_id] = []
        
        # Generate realistic states for running/completed experiments
        status = experiment_data.get("status", "created")
        dataset_id = experiment_data.get("config", {}).get("dataset_id")
        
        if status in ["running", "completed"] and dataset_id:
            # Generate realistic cognitive states based on the dataset
            num_states = random.randint(8, 20)
            realistic_states = KaggleNeuroscienceDatasets.generate_realistic_states(
                experiment_id=experiment_id,
                dataset_id=dataset_id,
                num_states=num_states
            )
            
            for state_data in realistic_states:
                state_data["id"] = str(uuid4())
                states_db[experiment_id].append(state_data)
            
            # Add agent logs
            agent_names = ["acquisition", "manifold", "decoder", "neuroscientist"]
            actions = [
                "Acquired EEG window from dataset",
                "Updated manifold structure",
                "Decoded cognitive state",
                "Generated scientific hypothesis",
                "Pruned inactive clusters",
                "Computed state transition",
                "Analyzed frequency bands",
                "Cross-referenced with neuroscience papers",
            ]
            
            num_logs = random.randint(15, 35)
            created_at = experiment_data["created_at"]
            
            for j in range(num_logs):
                log = {
                    "id": str(uuid4()),
                    "experiment_id": experiment_id,
                    "agent_name": random.choice(agent_names),
                    "timestamp": created_at + timedelta(minutes=j * 2),
                    "action": random.choice(actions),
                    "success": random.random() > 0.03,
                    "execution_time_ms": random.randint(50, 450),
                    "reasoning_trace": [
                        f"Step {k+1}: {random.choice(['Processing', 'Analyzing', 'Computing', 'Evaluating'])} EEG data from {dataset_id}"
                        for k in range(random.randint(2, 4))
                    ],
                }
                agent_logs_db[experiment_id].append(log)
            
            # Add state transitions
            if len(states_db[experiment_id]) >= 2:
                num_transitions = random.randint(8, 25)
                for j in range(num_transitions):
                    from_state = random.choice(states_db[experiment_id])
                    to_state = random.choice(states_db[experiment_id])
                    
                    transition = {
                        "id": str(uuid4()),
                        "experiment_id": experiment_id,
                        "from_cluster_id": from_state["cluster_id"],
                        "to_cluster_id": to_state["cluster_id"],
                        "timestamp": created_at + timedelta(minutes=j * 4),
                        "confidence": round(random.uniform(0.68, 0.92), 3),
                    }
                    transitions_db[experiment_id].append(transition)


# Seed data on startup
@app.on_event("startup")
async def startup_event():
    """Initialize the application with seed data from Kaggle neuroscience datasets."""
    print("=" * 80)
    print("🧠 AURORA SYNAPTIC ENGINE v2 - Backend Starting...")
    print("=" * 80)
    print("📊 Seeding database with 20 experiments from real Kaggle neuroscience datasets:")
    print("   • EEG Brain Wave Dataset - Feeling Emotions")
    print("   • EEG Mental State Classification Dataset")
    print("   • EEG Motor Movement/Imagery Dataset (PhysioNet)")
    print("   • Meditation EEG Dataset")
    print("   • Sleep Stage Classification Dataset")
    print("   • Visual Attention, Working Memory, Auditory Processing, and more...")
    print("-" * 80)
    
    seed_experiments(20)
    
    print(f"✅ Database seeded with {len(experiments_db)} experiments based on Kaggle datasets")
    print(f"📈 Total cognitive states: {sum(len(states) for states in states_db.values())}")
    print(f"🤖 Total agent logs: {sum(len(logs) for logs in agent_logs_db.values())}")
    print(f"🔄 Total transitions: {sum(len(transitions) for transitions in transitions_db.values())}")
    print("=" * 80)
    print("🚀 Backend ready at http://localhost:8000")
    print("📡 WebSocket ready at ws://localhost:8000/socket.io/")
    print("=" * 80)


# WebSocket event handlers
@sio.event
async def connect(sid, environ):
    print(f"Client connected: {sid}")


@sio.event
async def disconnect(sid):
    print(f"Client disconnected: {sid}")


@sio.event
async def subscribe_experiment(sid, data):
    experiment_id = data.get("experiment_id")
    print(f"Client {sid} subscribed to experiment {experiment_id}")
    await sio.emit("subscribed", {"experiment_id": experiment_id}, room=sid)


# Mount Socket.IO to the FastAPI app
app.mount("/ws", sio_app)

