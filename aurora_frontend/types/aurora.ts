// ============================================================================
// AURORA TypeScript Type Definitions
// ============================================================================

export interface MultimodalSignal {
  eeg: number[][];      // [64, sequence_length]
  emg: number[][];      // [8, sequence_length]
  hrv: number[][];      // [1, sequence_length]
  gsr: number[][];      // [1, sequence_length]
  eye: number[][];      // [4, sequence_length]
  timestamp: number;
}

export interface Embedding {
  id: string;
  vector: number[];     // [128]
  cluster_id: string | null;
  confidence: number;
  is_outlier: boolean;
  timestamp: number;
  modality_metadata?: Record<string, any>;
}

export interface Cluster {
  id: string;
  parent_id: string | null;
  children_ids: string[];
  centroid: number[];   // [128]
  stability: number;
  birth_time: number;
  death_time: number | null;
  is_active: boolean;
  point_count: number;
  keywords: string[];
  description?: string;
  level: number;
}

export interface ClusterTree {
  clusters: Record<string, Cluster>;
  root_ids: string[];
  depth: number;
  total_points: number;
}

export interface StateCandidate {
  cluster_id: string;
  likelihood: number;
  prior: number;
  posterior: number;
  confidence: number;
  embedding: number[];
}

export interface Transition {
  id: string;
  from_cluster_id: string;
  to_cluster_id: string;
  probability: number;
  distance: number;
  timestamp: number;
  is_anomaly: boolean;
}

export interface ScientificPaper {
  title: string;
  authors: string[];
  abstract: string;
  journal?: string;
  year?: number;
  pmid?: string;
  arxiv_id?: string;
  doi?: string;
  relevance_score: number;
  citation: string;
}

export interface ClusterAnnotation {
  cluster_id: string;
  query: string;
  keywords: string[];
  papers: Array<{
    paper: ScientificPaper;
    score: number;
  }>;
  hypothesis: string;
  confidence: number;
}

export interface Experiment {
  id: string;
  name: string;
  description?: string;
  config: ExperimentConfig;
  status: 'created' | 'running' | 'paused' | 'completed' | 'failed';
  created_at: number | string;
  updated_at: number | string;
  metrics: ExperimentMetrics;
  dataset_info?: {
    id: string;
    name: string;
    source: string;
    channels: number;
    sampling_rate: number;
    total_samples: number;
    duration_hours: number;
    states: string[];
  };
}

export interface ExperimentConfig {
  eeg_channels: number;
  sampling_rate: number;
  window_size: number;
  manifold_levels: number;
  pruning_threshold: number;
  dataset_id?: string;
  dataset_source?: string;
  cognitive_states?: string[];
  // Legacy fields (optional for backward compatibility)
  encoder?: {
    embedding_dim: number;
    learning_rate: number;
    device: string;
  };
  manifold?: {
    min_cluster_size: number;
    min_samples: number;
    max_depth: number;
  };
  temporal?: {
    alpha: number;
    beta: number;
    kalman_noise: number;
  };
  pruning?: {
    beam_width: number;
    max_depth: number;
    adaptive_beam: boolean;
  };
  rag?: {
    top_k: number;
    similarity_threshold: number;
  };
}

export interface ExperimentMetrics {
  total_samples: number;
  dataset_total_samples?: number;
  progress_percent?: number;
  active_clusters: number;
  decoding_accuracy: number;
  avg_confidence: number;
  processing_speed: number;
  transition_count: number;
  cognitive_states_detected?: string[];
  // Legacy fields (optional for backward compatibility)
  total_signals?: number;
  total_embeddings?: number;
  total_clusters?: number;
  total_transitions?: number;
  anomaly_count?: number;
  processing_latency_ms?: number;
}

export interface AgentLog {
  id: string;
  agent_name: 'acquisition' | 'manifold' | 'decoder' | 'neuroscientist';
  action: string;
  input_data: any;
  output_data: any;
  reasoning_trace: string[];
  execution_time_ms: number;
  success: boolean;
  error?: string;
  timestamp: number;
}

export interface CognitiveState {
  timestamp: number;
  current_cluster_id: string;
  confidence: number;
  embedding: number[];
  top_candidates: StateCandidate[];
  recent_transitions: Transition[];
  cluster_info: Cluster;
  annotation?: ClusterAnnotation;
}

export interface RealtimeUpdate {
  type: 'signal' | 'embedding' | 'cluster' | 'transition' | 'state' | 'agent_log';
  data: any;
  timestamp: number;
}

export interface Report {
  id: string;
  experiment_id: string;
  title: string;
  summary: string;
  sections: ReportSection[];
  created_at: number;
  format: 'markdown' | 'pdf' | 'html';
}

export interface ReportSection {
  title: string;
  content: string;
  figures: ReportFigure[];
  citations: ScientificPaper[];
}

export interface ReportFigure {
  id: string;
  type: 'plot' | 'table' | 'diagram';
  title: string;
  data: any;
  caption: string;
}

// WebSocket message types
export interface WSMessage {
  type: 'subscribe' | 'unsubscribe' | 'data' | 'error';
  channel?: string;
  payload: any;
  timestamp: number;
}

// API Response types
export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

// Visualization types
export interface Point3D {
  x: number;
  y: number;
  z: number;
  cluster_id?: string;
  color?: string;
  size?: number;
}

export interface GraphNode {
  id: string;
  label: string;
  cluster: Cluster;
  position?: { x: number; y: number };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  weight: number;
  label?: string;
}

export interface HeatmapData {
  x: string[];
  y: string[];
  z: number[][];
  colorscale?: string;
}

// Filter and query types
export interface ExperimentFilter {
  status?: Experiment['status'][];
  created_after?: number;
  created_before?: number;
  search?: string;
}

export interface ClusterFilter {
  is_active?: boolean;
  min_stability?: number;
  min_points?: number;
  has_children?: boolean;
  level?: number;
}

export interface TimeRange {
  start: number;
  end: number;
}
