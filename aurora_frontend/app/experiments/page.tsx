'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Activity, CheckCircle, XCircle, Clock, Beaker } from 'lucide-react';
import { api } from '@/lib/api';
import type { Experiment } from '@/types/aurora';
import { formatDistanceToNow } from 'date-fns';

export default function ExperimentsPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: experimentsData, isLoading, error } = useQuery({
    queryKey: ['experiments'],
    queryFn: () => api.listExperiments(),
  });

  const experiments = experimentsData?.items || [];

  const filteredExperiments = experiments.filter((exp) =>
    exp.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      {/* Header */}
      <div className="border-b-2 border-gray-200 bg-white shadow-sm">
        <div className="container mx-auto px-6 py-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-xl flex items-center justify-center shadow-md">
                <Beaker className="w-7 h-7 text-white" />
              </div>
              <h1 className="text-4xl font-extrabold text-gradient">Experiments</h1>
            </div>
            <button
              onClick={() => router.push('/experiments/new')}
              className="btn-primary flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              New Experiment
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search experiments..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input w-full pl-12"
            />
          </div>
        </div>
      </div>

      {/* Experiments Grid */}
      <div className="container mx-auto px-6 py-10">
        {isLoading ? (
          <div className="text-center py-20">
            <div className="inline-block w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
            <p className="mt-6 text-gray-600 font-medium">Loading experiments...</p>
          </div>
        ) : error ? (
          <div className="card-flat border-2 border-red-300 bg-red-50">
            <p className="text-red-700 font-semibold">Error loading experiments</p>
          </div>
        ) : filteredExperiments.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
              <Activity className="w-12 h-12 text-gray-400" />
            </div>
            <p className="text-gray-600 font-semibold mb-6 text-lg">No experiments yet</p>
            <button
              onClick={() => router.push('/experiments/new')}
              className="btn-primary"
            >
              Create Your First Experiment
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredExperiments.map((experiment) => (
              <ExperimentCard
                key={experiment.id}
                experiment={experiment}
                onClick={() => router.push(`/experiments/${experiment.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ExperimentCard({
  experiment,
  onClick,
}: {
  experiment: Experiment;
  onClick: () => void;
}) {
  const statusConfig = {
    created: { icon: Clock, color: 'text-gray-700', bg: 'bg-gray-100 border-gray-300' },
    running: { icon: Activity, color: 'text-teal-700', bg: 'bg-teal-100 border-teal-300' },
    paused: { icon: Clock, color: 'text-amber-700', bg: 'bg-amber-100 border-amber-300' },
    completed: { icon: CheckCircle, color: 'text-green-700', bg: 'bg-green-100 border-green-300' },
    failed: { icon: XCircle, color: 'text-red-700', bg: 'bg-red-100 border-red-300' },
  };

  const config = statusConfig[experiment.status];
  const StatusIcon = config.icon;

  return (
    <div
      onClick={onClick}
      className="card hover:border-teal-400 hover:shadow-xl cursor-pointer transition-all hover-lift"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-xl font-bold text-gray-800">{experiment.name}</h3>
        <div className={`badge border-2 ${config.bg} flex items-center gap-2`}>
          <StatusIcon className={`w-4 h-4 ${config.color}`} />
          <span className={`text-xs font-bold ${config.color} capitalize`}>
            {experiment.status}
          </span>
        </div>
      </div>

      {/* Description */}
      {experiment.description && (
        <p className="text-sm text-gray-600 mb-5 line-clamp-2 leading-relaxed">
          {experiment.description}
        </p>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 mb-5">
        <MetricItem
          label="Samples"
          value={experiment.metrics.total_samples?.toLocaleString() || '0'}
        />
        <MetricItem
          label="Clusters"
          value={experiment.metrics.active_clusters?.toString() || '0'}
        />
        <MetricItem
          label="Transitions"
          value={experiment.metrics.transition_count?.toLocaleString() || '0'}
        />
        <MetricItem
          label="Accuracy"
          value={experiment.metrics.decoding_accuracy ? `${(experiment.metrics.decoding_accuracy * 100).toFixed(1)}%` : 'N/A'}
        />
      </div>

      {/* Footer */}
      <div className="text-xs font-semibold text-gray-500 border-t-2 border-gray-100 pt-4">
        Created {formatDistanceToNow(experiment.created_at)} ago
      </div>
    </div>
  );
}

function MetricItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg p-3 border border-gray-200">
      <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</div>
      <div className="text-lg font-bold text-gray-800">{value}</div>
    </div>
  );
}
