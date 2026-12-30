export const STATES = ['eyes_open', 'eyes_closed', 'left_hand', 'right_hand'] as const;
export const STATE_NAMES = ['Eyes open', 'Eyes closed', 'Left hand', 'Right hand'];
export const BANDS = { theta: [4, 8], alpha: [8, 13], beta: [13, 30] } as const;

export type AgentName = 'acquisition' | 'manifold' | 'decoder' | 'neuroscientist';

export interface Recording {
  channels: string[];
  fs: number;
  data: Float32Array[]; // microvolts, one array per channel
  events: { onset: number; duration: number; label: string }[];
}

export interface TreeNode {
  id: string;
  level: number;
  parent: string | null;
  children: string[];
  centroid: number[];
  xyz: number[];
  count: number;
  mix: number[];
}

export interface Metrics {
  people: { train: number; val: number; test: number };
  test_people: number[];
  windows: number;
  chance: number;
  balanced_accuracy: number;
  streaming_accuracy: number;
  recall: Record<(typeof STATES)[number], number>;
  left_vs_right: number;
  eyes: number;
  accuracy_19_channels: number;
  calibration_error: number;
  quality_auc: number;
  confusion: number[][];
  per_person: Record<string, number>;
  parameters: number;
}

export interface Norm {
  mean: number;
  sd: number;
}

export interface ModelSpec {
  states: string[];
  channels: string[];
  positions: number[][];
  sos: number[][];
  tensors: Record<string, { shape: number[]; offset: number }>;
  temperature: number;
  transitions: number[][];
  smoothing: number;
  quality: { w: number[]; b: number };
  tree: TreeNode[];
  novelty: number;
  view: { origin: number[]; axes: number[][] };
  norms: Record<'reactivity' | 'peak' | 'lateral' | 'desync', Norm>;
  metrics: Metrics;
}

export interface Finding {
  key: 'reactivity' | 'lateral' | 'desync' | 'peak';
  verdict: 'supported' | 'unclear' | 'opposite' | 'insufficient' | 'measured';
  n: [number, number];
  norm: Norm;
  effect?: number;
  d?: number;
  p?: number;
  z?: number;
  need?: number;
}

export interface Segment {
  state: number;
  start: number;
  end: number;
  confidence: number;
}

export interface LogEntry {
  agent: AgentName;
  action: string;
  detail: string;
  ms: number;
}

export interface Analysis {
  present: boolean[];
  seconds: number;
  fs: number;
  bad: string[];
  quality: number[];
  leaf: number[];
  novel: boolean[];
  xyz: number[][];
  t: number[];
  state: number[];
  p: number[][];
  segments: Segment[];
  transitions: number[][];
  truth: number[];
  agreement: number | null;
  topography: { alpha: (number[] | null)[]; beta: (number[] | null)[] };
  scalp: number[][]; // alpha power per channel, one row every 3 seconds
  grouping: 'labels' | 'decoded';
  findings: Finding[];
  log: LogEntry[];
}

export interface Experiment {
  id: string;
  name: string;
  source: string;
  created: number;
  useCase?: string; // which question the person asked; absent means everything
  analysis: Analysis;
}

export interface UseCase {
  id: string;
  name: string;
  about: string;
  findings: Finding['key'][];
}
