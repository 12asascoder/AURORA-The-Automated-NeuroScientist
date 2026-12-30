'use client';

import { Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { TreeNode } from '@/lib/aurora/types';

export const STATE_COLORS = ['#4aa3e8', '#8450d6', '#e8590c', '#0e8f7a'];
export interface MapData {
  xyz: number[][];
  state: number[];
}

/** The learned space: one dot per 3-second window, joined by the cluster tree. */
export default function StateMap({ map, tree, shown = [true, true, true, true], path, dim = false }: {
  map: MapData;
  tree?: TreeNode[];
  shown?: boolean[];
  path?: number[][]; // this recording's recent windows, latest last
  dim?: boolean;
}) {
  const dots = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    const [m, c] = [new THREE.Matrix4(), new THREE.Color()];
    map.xyz.forEach(([x, y, z], i) => {
      const s = shown[map.state[i]] ? 1 : 0.0001;
      dots.current!.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z));
      dots.current!.setColorAt(i, c.set(STATE_COLORS[map.state[i]]));
    });
    dots.current!.instanceMatrix.needsUpdate = true;
    dots.current!.instanceColor!.needsUpdate = true;
  }, [map, shown]);

  const branches = useMemo(() => {
    const at = new Map(tree?.map((n) => [n.id, n.xyz]));
    return (tree ?? []).flatMap((n) => (n.parent ? [at.get(n.parent)!, n.xyz] : [])) as [number, number, number][];
  }, [tree]);

  const last = path?.[path.length - 1];
  useFrame((_, dt) => {
    if (last) head.current?.position.lerp(new THREE.Vector3(last[0], last[1], last[2]), 1 - Math.exp(-dt * 8));
  });

  return (
    <group scale={0.68}>
      <instancedMesh ref={dots} args={[undefined, undefined, map.xyz.length]} frustumCulled={false}>
        <sphereGeometry args={[0.017, 10, 8]} />
        <meshStandardMaterial roughness={0.5} transparent={dim} opacity={dim ? 0.35 : 1} depthWrite={!dim} />
      </instancedMesh>
      {branches.length > 0 && <Line points={branches} segments color="#8d86a3" lineWidth={1} transparent opacity={0.55} />}
      {tree?.map((n) => (
        <mesh key={n.id} position={n.xyz as [number, number, number]}>
          <sphereGeometry args={[[0.045, 0.034, 0.026, 0.018][n.level], 16, 12]} />
          <meshStandardMaterial color={n.level === 0 ? '#ff9f00' : STATE_COLORS[n.mix.indexOf(Math.max(...n.mix))]} roughness={0.3} />
        </mesh>
      ))}
      {path && path.length > 1 && <Line points={path as [number, number, number][]} color="#ff9f00" lineWidth={3} />}
      {last && (
        <mesh ref={head}>
          <sphereGeometry args={[0.05, 24, 16]} />
          <meshStandardMaterial color="#ff9f00" emissive="#ff9f00" emissiveIntensity={0.6} />
        </mesh>
      )}
    </group>
  );
}
