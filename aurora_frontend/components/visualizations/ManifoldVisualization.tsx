'use client';

import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Text } from '@react-three/drei';
import { useExperimentStore } from '@/store/experimentStore';

export default function ManifoldVisualization() {
  const { manifold, selectedClusterId, setSelectedClusterId } = useExperimentStore();

  if (!manifold || manifold.total_points === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border-2 border-gray-200">
        <p className="text-gray-600 font-medium">No manifold data available</p>
      </div>
    );
  }

  return (
    <Canvas>
      <PerspectiveCamera makeDefault position={[5, 5, 5]} />
      <OrbitControls enableDamping dampingFactor={0.05} />

      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      <pointLight position={[-10, -10, -10]} intensity={0.5} />

      <gridHelper args={[20, 20, '#cbd5e1', '#e2e8f0']} />

      <ClusterPoints
        manifold={manifold}
        selectedId={selectedClusterId}
        onSelect={setSelectedClusterId}
      />
    </Canvas>
  );
}

import type { ClusterTree, Cluster } from '@/types/aurora';

function ClusterPoints({ manifold, selectedId, onSelect }: { manifold: ClusterTree; selectedId: string | null; onSelect: (id: string) => void }) {
  const clusters = Object.values(manifold.clusters);

  return (
    <>
      {clusters.map((cluster: Cluster) => {
        const isSelected = cluster.id === selectedId;
        const isActive = cluster.is_active;

        // Use PCA to reduce centroid to 3D (simplified - just take first 3 dims)
        const x = cluster.centroid[0] || 0;
        const y = cluster.centroid[1] || 0;
        const z = cluster.centroid[2] || 0;

        const color = isSelected
          ? '#f97316'
          : isActive
            ? '#14b8a6'
            : '#9ca3af';

        const size = Math.log(cluster.point_count + 1) * 0.1;

        return (
          <group key={cluster.id}>
            <mesh
              position={[x, y, z]}
              onClick={() => onSelect(cluster.id)}
            >
              <sphereGeometry args={[size, 16, 16]} />
              <meshStandardMaterial
                color={color}
                opacity={0.8}
                transparent
                emissive={color}
                emissiveIntensity={isSelected ? 0.5 : 0.2}
              />
            </mesh>

            {isSelected && (
              <Text
                position={[x, y + size + 0.3, z]}
                fontSize={0.2}
                color="#1f2937"
                anchorX="center"
                anchorY="middle"
              >
                {cluster.id}
              </Text>
            )}
          </group>
        );
      })}
    </>
  );
}
