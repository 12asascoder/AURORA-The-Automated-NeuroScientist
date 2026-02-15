'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, Activity, Pause, Play, Download, Settings } from 'lucide-react';
import type { Experiment } from '@/types/aurora';
import { useExperimentStore } from '@/store/experimentStore';


export default function Header({ experiment }: { experiment: Experiment }) {
  const router = useRouter();
  const { isStreaming, setIsStreaming } = useExperimentStore();

  const statusColors = {
    created: 'badge bg-gray-100 text-gray-700 border-gray-300',
    running: 'badge bg-teal-100 text-teal-700 border-teal-300',
    paused: 'badge bg-amber-100 text-amber-700 border-amber-300',
    completed: 'badge bg-green-100 text-green-700 border-green-300',
    failed: 'badge bg-red-100 text-red-700 border-red-300',
  };

  return (
    <div className="border-b-2 border-gray-200 bg-white shadow-sm sticky top-0 z-10">
      <div className="container mx-auto px-6 py-5">
        {/* Top Row */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/experiments')}
              className="btn-ghost p-2"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-3xl font-extrabold text-gray-900">{experiment.name}</h1>
              {experiment.description && (
                <p className="text-sm text-gray-600 mt-1 font-medium">{experiment.description}</p>
              )}
            </div>
            <span className={`${statusColors[experiment.status]} border-2`}>
              {experiment.status}
            </span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsStreaming(!isStreaming)}
              className={isStreaming ? 'btn-secondary' : 'btn-primary'}
            >
              {isStreaming ? (
                <>
                  <Pause className="w-4 h-4 mr-2" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Stream
                </>
              )}
            </button>
            <button className="btn-secondary">
              <Download className="w-4 h-4 mr-2" />
              Export
            </button>
            <button className="btn-ghost p-2.5">
              <Settings className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-6 gap-4">
          <MetricCard
            label="Signals"
            value={(experiment.metrics.total_signals || 0).toLocaleString()}
            icon={<Activity className="w-4 h-4 text-teal-600" />}
          />
          <MetricCard
            label="Embeddings"
            value={(experiment.metrics.total_embeddings || 0).toLocaleString()}
          />
          <MetricCard
            label="Clusters"
            value={`${experiment.metrics.active_clusters || 0} / ${experiment.metrics.total_clusters || 0}`}
          />
          <MetricCard
            label="Transitions"
            value={(experiment.metrics.total_transitions || 0).toLocaleString()}
          />
          <MetricCard
            label="Anomalies"
            value={(experiment.metrics.anomaly_count || 0).toString()}
            warning={(experiment.metrics.anomaly_count || 0) > 10}
          />
          <MetricCard
            label="Latency"
            value={`${experiment.metrics.processing_latency_ms || 0}ms`}
            warning={(experiment.metrics.processing_latency_ms || 0) > 200}
          />
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  warning,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  warning?: boolean;
}) {
  return (
    <div className={`metric-card ${warning ? 'border-2 border-amber-300 bg-amber-50' : 'bg-gradient-to-br from-white to-gray-50'}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{label}</span>
        {icon && <span>{icon}</span>}
      </div>
      <div className={`text-xl font-bold ${warning ? 'text-amber-700' : 'text-gray-900'}`}>
        {value}
      </div>
    </div>
  );
}
