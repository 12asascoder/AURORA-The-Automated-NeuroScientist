'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useExperimentStore } from '@/store/experimentStore';

const Plot = dynamic(() => import('react-plotly.js'), { ssr: false });

export default function TransitionMatrix() {
  const { transitions, manifold } = useExperimentStore();

  const matrixData = useMemo(() => {
    if (!manifold || transitions.length === 0) return null;

    const clusterIds = Object.keys(manifold.clusters);
    const size = clusterIds.length;
    const matrix = Array(size).fill(0).map(() => Array(size).fill(0));

    // Count transitions
    transitions.forEach((t) => {
      const fromIdx = clusterIds.indexOf(t.from_cluster_id);
      const toIdx = clusterIds.indexOf(t.to_cluster_id);
      if (fromIdx >= 0 && toIdx >= 0) {
        matrix[fromIdx][toIdx] += 1;
      }
    });

    return {
      z: matrix,
      x: clusterIds,
      y: clusterIds,
      type: 'heatmap',
      colorscale: 'Viridis',
      showscale: true,
    };
  }, [transitions, manifold]);

  if (!matrixData) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border-2 border-gray-200">
        <p className="text-gray-600 font-medium">No transition data available</p>
      </div>
    );
  }

  return (
    <Plot
      data={[matrixData as unknown as Plotly.Data]}
      layout={{
        title: '',
        paper_bgcolor: '#ffffff',
        plot_bgcolor: '#f9fafb',
        font: { color: '#1f2937', family: 'Inter, sans-serif' },
        xaxis: {
          title: 'To Cluster',
          gridcolor: '#e5e7eb',
          titlefont: { color: '#374151', size: 12 },
        },
        yaxis: {
          title: 'From Cluster',
          gridcolor: '#e5e7eb',
          titlefont: { color: '#374151', size: 12 },
        },
        margin: { l: 60, r: 40, t: 20, b: 60 },
        autosize: true,
      }}
      config={{
        responsive: true,
        displayModeBar: false,
      }}
      style={{ width: '100%', height: '100%' }}
    />
  );
}
