'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useExperimentStore } from '@/store/experimentStore';
import { api } from '@/lib/api';
import { websocket } from '@/lib/websocket';
import type { CognitiveState, Transition, AgentLog } from '@/types/aurora';
import toast from 'react-hot-toast';

import Header from '@/components/experiment/Header';
import StatePanel from '@/components/experiment/StatePanel';
import ManifoldVisualization from '@/components/visualizations/ManifoldVisualization';
import ClusterTreeView from '@/components/visualizations/ClusterTreeView';
import TransitionMatrix from '@/components/visualizations/TransitionMatrix';
import AgentActivity from '@/components/experiment/AgentActivity';

export default function ExperimentDetailPage() {
  const params = useParams();
  const experimentId = params.id as string;

  const {
    setCurrentExperiment,
    setCurrentState,
    addStateToHistory,
    setManifold,
    addTransition,
    addAgentLog,
    reset,
  } = useExperimentStore();

  // Fetch experiment
  const { data: experiment, isLoading } = useQuery({
    queryKey: ['experiment', experimentId],
    queryFn: () => api.getExperiment(experimentId),
    refetchInterval: 5000,
  });

  // Fetch manifold
  const { data: manifoldData } = useQuery({
    queryKey: ['manifold', experimentId],
    queryFn: () => api.getManifold(experimentId),
    enabled: !!experiment,
    refetchInterval: 10000,
  });

  // Update manifold when data changes
  useEffect(() => {
    if (manifoldData) {
      setManifold(manifoldData);
    }
  }, [manifoldData, setManifold]);

  // Setup WebSocket
  useEffect(() => {
    if (!experimentId) return;

    websocket.connect(experimentId);

    // Subscribe to realtime updates
    const unsubscribeState = websocket.on('state', (state: unknown) => {
      setCurrentState(state as CognitiveState);
      addStateToHistory(state as CognitiveState);
    });

    const unsubscribeTransition = websocket.on('transition', (transition: unknown) => {
      const t = transition as Transition;
      addTransition(t);
      toast.success(`Transition: ${t.from_cluster_id} → ${t.to_cluster_id}`);
    });

    const unsubscribeAgent = websocket.on('agent_log', (log: unknown) => {
      addAgentLog(log as AgentLog);
    });

    const unsubscribeError = websocket.on('error', (error: unknown) => {
      const e = error as { message: string };
      toast.error(`WebSocket Error: ${e.message}`);
    });

    return () => {
      unsubscribeState();
      unsubscribeTransition();
      unsubscribeAgent();
      unsubscribeError();
      websocket.disconnect();
      reset();
    };
  }, [experimentId, setCurrentState, addStateToHistory, addTransition, addAgentLog, reset]);

  // Update store
  useEffect(() => {
    if (experiment) {
      setCurrentExperiment(experiment);
    }
  }, [experiment, setCurrentExperiment]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-20 h-20 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
          <p className="mt-6 text-gray-700 font-semibold text-lg">Loading experiment...</p>
        </div>
      </div>
    );
  }

  if (!experiment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 flex items-center justify-center">
        <div className="card-flat border-2 border-red-300 bg-red-50">
          <p className="text-red-700 font-semibold">Experiment not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-gray-50">
      <Header experiment={experiment} />

      <div className="container mx-auto px-6 py-8">
        {/* Top Row: State + Metrics */}
        <div className="grid lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2">
            <StatePanel />
          </div>
          <div>
            <AgentActivity />
          </div>
        </div>

        {/* Middle Row: 3D Manifold */}
        <div className="mb-6">
          <div className="panel">
            <div className="section-header">
              <h2 className="text-xl font-bold">Cognitive Manifold (3D)</h2>
            </div>
            <div className="p-6">
              <div className="h-[500px] bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200">
                <ManifoldVisualization />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Cluster Tree + Transition Matrix */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="panel">
            <div className="section-header-gradient">
              <h2 className="text-xl font-bold">Cluster Hierarchy</h2>
            </div>
            <div className="p-6">
              <div className="h-[400px] bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200">
                <ClusterTreeView />
              </div>
            </div>
          </div>
          <div className="panel">
            <div className="section-header">
              <h2 className="text-xl font-bold">Transition Matrix</h2>
            </div>
            <div className="p-6">
              <div className="h-[400px] bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200">
                <TransitionMatrix />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
