'use client';

import { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';
import cola from 'cytoscape-cola';
import { useExperimentStore } from '@/store/experimentStore';
import type { Cluster } from '@/types/aurora';

// Register layout
if (typeof window !== 'undefined') {
  cytoscape.use(cola);
}

export default function ClusterTreeView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const { manifold, selectedClusterId, setSelectedClusterId } = useExperimentStore();

  useEffect(() => {
    if (!containerRef.current || !manifold) return;

    const clusters = Object.values(manifold.clusters);

    // Build nodes and edges
    const elements = [
      ...clusters.map((cluster: Cluster) => ({
        data: {
          id: cluster.id,
          label: `C${cluster.id}\n${cluster.point_count}pts`,
          level: cluster.level,
          stability: cluster.stability,
          isActive: cluster.is_active,
        },
      })),
      ...clusters.flatMap((cluster: Cluster) =>
        cluster.children_ids.map((childId: string) => ({
          data: {
            id: `${cluster.id}-${childId}`,
            source: cluster.id,
            target: childId,
          },
        }))
      ),
    ];

    cyRef.current = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': (ele: cytoscape.NodeSingular) =>
              ele.data('isActive') ? '#14b8a6' : '#9ca3af',
            'label': 'data(label)',
            'color': '#1f2937',
            'text-valign': 'center',
            'text-halign': 'center',
            'font-size': '10px',
            'font-weight': 'bold',
            'width': (ele: cytoscape.NodeSingular) => Math.max(30, ele.data('stability') * 50),
            'height': (ele: cytoscape.NodeSingular) => Math.max(30, ele.data('stability') * 50),
          },
        },
        {
          selector: 'node:selected',
          style: {
            'background-color': '#f97316',
            'border-width': 3,
            'border-color': '#fb923c',
          },
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#cbd5e1',
            'target-arrow-color': '#cbd5e1',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
          },
        },
      ],
      layout: {
        name: 'cola',
        flow: { axis: 'y', minSeparation: 60 },
        nodeDimensionsIncludeLabels: true,
      } as unknown as cytoscape.LayoutOptions,
      minZoom: 0.5,
      maxZoom: 2,
    });

    // Handle selection
    cyRef.current.on('tap', 'node', (evt: cytoscape.EventObject) => {
      setSelectedClusterId(evt.target.data('id'));
    });

    return () => {
      cyRef.current?.destroy();
    };
  }, [manifold, setSelectedClusterId]);

  // Update selection
  useEffect(() => {
    if (!cyRef.current || !selectedClusterId) return;

    cyRef.current.nodes().removeClass('selected');
    cyRef.current.getElementById(selectedClusterId).addClass('selected');
  }, [selectedClusterId]);

  if (!manifold) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border-2 border-gray-200">
        <p className="text-gray-600 font-medium">No cluster tree available</p>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full bg-white rounded-2xl border-2 border-gray-200" />;
}
