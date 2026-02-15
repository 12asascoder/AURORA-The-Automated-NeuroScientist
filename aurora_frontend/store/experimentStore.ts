// ============================================================================
// AURORA Experiment State Store (Zustand)
// ============================================================================

import { create } from 'zustand';
import type {
  Experiment,
  CognitiveState,
  ClusterTree,
  Transition,
  AgentLog,
} from '@/types/aurora';

interface ExperimentState {
  // Current experiment
  currentExperiment: Experiment | null;
  setCurrentExperiment: (experiment: Experiment | null) => void;

  // Cognitive state
  currentState: CognitiveState | null;
  stateHistory: CognitiveState[];
  setCurrentState: (state: CognitiveState) => void;
  addStateToHistory: (state: CognitiveState) => void;
  clearStateHistory: () => void;

  // Manifold
  manifold: ClusterTree | null;
  setManifold: (manifold: ClusterTree) => void;

  // Transitions
  transitions: Transition[];
  addTransition: (transition: Transition) => void;
  setTransitions: (transitions: Transition[]) => void;
  clearTransitions: () => void;

  // Agent logs
  agentLogs: AgentLog[];
  addAgentLog: (log: AgentLog) => void;
  setAgentLogs: (logs: AgentLog[]) => void;
  clearAgentLogs: () => void;

  // UI state
  isStreaming: boolean;
  setIsStreaming: (streaming: boolean) => void;
  selectedClusterId: string | null;
  setSelectedClusterId: (id: string | null) => void;
  timeRange: { start: number; end: number } | null;
  setTimeRange: (range: { start: number; end: number } | null) => void;

  // Actions
  reset: () => void;
}

const MAX_STATE_HISTORY = 1000;
const MAX_TRANSITIONS = 1000;
const MAX_AGENT_LOGS = 500;

export const useExperimentStore = create<ExperimentState>((set) => ({
  // Initial state
  currentExperiment: null,
  currentState: null,
  stateHistory: [],
  manifold: null,
  transitions: [],
  agentLogs: [],
  isStreaming: false,
  selectedClusterId: null,
  timeRange: null,

  // Experiment setters
  setCurrentExperiment: (experiment) =>
    set({ currentExperiment: experiment }),

  // State setters
  setCurrentState: (state) =>
    set({ currentState: state }),

  addStateToHistory: (state) =>
    set((prev) => ({
      stateHistory: [
        ...prev.stateHistory.slice(-MAX_STATE_HISTORY + 1),
        state,
      ],
    })),

  clearStateHistory: () =>
    set({ stateHistory: [] }),

  // Manifold setters
  setManifold: (manifold) =>
    set({ manifold }),

  // Transition setters
  addTransition: (transition) =>
    set((prev) => ({
      transitions: [
        ...prev.transitions.slice(-MAX_TRANSITIONS + 1),
        transition,
      ],
    })),

  setTransitions: (transitions) =>
    set({ transitions }),

  clearTransitions: () =>
    set({ transitions: [] }),

  // Agent log setters
  addAgentLog: (log) =>
    set((prev) => ({
      agentLogs: [
        ...prev.agentLogs.slice(-MAX_AGENT_LOGS + 1),
        log,
      ],
    })),

  setAgentLogs: (logs) =>
    set({ agentLogs: logs }),

  clearAgentLogs: () =>
    set({ agentLogs: [] }),

  // UI setters
  setIsStreaming: (streaming) =>
    set({ isStreaming: streaming }),

  setSelectedClusterId: (id) =>
    set({ selectedClusterId: id }),

  setTimeRange: (range) =>
    set({ timeRange: range }),

  // Reset all state
  reset: () =>
    set({
      currentExperiment: null,
      currentState: null,
      stateHistory: [],
      manifold: null,
      transitions: [],
      agentLogs: [],
      isStreaming: false,
      selectedClusterId: null,
      timeRange: null,
    }),
}));
