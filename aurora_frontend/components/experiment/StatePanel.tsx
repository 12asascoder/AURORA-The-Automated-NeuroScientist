'use client';

import { Brain, TrendingUp, Activity } from 'lucide-react';
import { useExperimentStore } from '@/store/experimentStore';
import { formatDistanceToNow } from 'date-fns';

export default function StatePanel() {
  const { currentState } = useExperimentStore();

  if (!currentState) {
    return (
      <div className="panel h-full flex items-center justify-center">
        <div className="text-center p-12">
          <div className="w-20 h-20 bg-gradient-to-br from-teal-100 to-cyan-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Brain className="w-10 h-10 text-teal-600" />
          </div>
          <p className="text-gray-600 font-medium">Waiting for cognitive state data...</p>
        </div>
      </div>
    );
  }

  const { cluster_info, confidence, top_candidates, annotation } = currentState;

  return (
    <div className="panel">
      <div className="section-header flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Activity className="w-6 h-6" />
          <h2 className="text-xl font-bold">Current Cognitive State</h2>
        </div>
        <div className="text-right bg-white/20 px-4 py-1 rounded-lg">
          <div className="text-xs font-semibold opacity-90 mb-0.5">Confidence</div>
          <div className="text-2xl font-extrabold">
            {(confidence * 100).toFixed(1)}%
          </div>
        </div>
      </div>

      <div className="p-6">
        <p className="text-sm text-gray-600 font-medium mb-6">
          Updated {formatDistanceToNow(currentState.timestamp)} ago
        </p>

        {/* Cluster Info */}
        <div className="panel-teal mb-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-white rounded-xl flex items-center justify-center shadow-sm">
              <Brain className="w-8 h-8 text-teal-600" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-3">
                <h3 className="text-xl font-bold text-gray-900">Cluster {cluster_info.id}</h3>
                <span className="badge-teal text-xs">
                  Level {cluster_info.level}
                </span>
                {cluster_info.is_active && (
                  <span className="badge-success text-xs">
                    Active
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm mb-4">
                <div className="bg-white rounded-lg p-3 border border-teal-200">
                  <span className="text-gray-600 font-medium block mb-1">Stability</span>
                  <span className="text-gray-900 font-bold text-lg">
                    {cluster_info.stability.toFixed(3)}
                  </span>
                </div>
                <div className="bg-white rounded-lg p-3 border border-teal-200">
                  <span className="text-gray-600 font-medium block mb-1">Points</span>
                  <span className="text-gray-900 font-bold text-lg">
                    {cluster_info.point_count}
                  </span>
                </div>
                <div className="bg-white rounded-lg p-3 border border-teal-200">
                  <span className="text-gray-600 font-medium block mb-1">Children</span>
                  <span className="text-gray-900 font-bold text-lg">
                    {cluster_info.children_ids.length}
                  </span>
                </div>
              </div>
              {cluster_info.keywords.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {cluster_info.keywords.map((keyword, i) => (
                    <span
                      key={i}
                      className="badge bg-purple-100 text-purple-700 border-purple-200 text-xs"
                    >
                      {keyword}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scientific Annotation */}
        {annotation && (
          <div className="panel-blue">
            <div className="flex items-start gap-3">
              <TrendingUp className="w-6 h-6 text-blue-600 mt-1" />
              <div className="flex-1">
                <h4 className="font-bold text-blue-900 mb-3 text-lg">Scientific Hypothesis</h4>
                <p className="text-sm text-gray-700 mb-4 leading-relaxed">{annotation.hypothesis}</p>
                <div className="text-xs text-gray-600 font-medium">
                  Based on {annotation.papers.length} papers
                  {annotation.papers.length > 0 && (
                    <span className="ml-2">
                      (Top: {annotation.papers[0].paper.title.slice(0, 60)}...)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Top Candidates */}
        <div className="mt-6">
          <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-4">Alternative States</h4>
          <div className="space-y-3">
            {top_candidates.slice(0, 5).map((candidate, i) => (
              <div
                key={candidate.cluster_id}
                className="flex items-center justify-between bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl px-4 py-3 border border-gray-200"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 bg-teal-500 text-white font-bold text-xs rounded-lg flex items-center justify-center">
                    #{i + 1}
                  </span>
                  <span className="text-sm font-mono font-semibold text-gray-800">
                    {candidate.cluster_id}
                  </span>
                </div>
                <div className="flex items-center gap-5 text-xs">
                  <div>
                    <span className="text-gray-600 font-medium">Likelihood:</span>{' '}
                    <span className="text-gray-900 font-bold">{candidate.likelihood.toFixed(3)}</span>
                  </div>
                  <div>
                    <span className="text-gray-600 font-medium">Prior:</span>{' '}
                    <span className="text-gray-900 font-bold">{candidate.prior.toFixed(3)}</span>
                  </div>
                  <div>
                    <span className="text-gray-600 font-medium">Confidence:</span>{' '}
                    <span className="font-extrabold text-teal-600">
                      {(candidate.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
