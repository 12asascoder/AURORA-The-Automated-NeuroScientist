'use client';

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Scalp coordinates (right, front, up) to three.js (right, up, towards the viewer). */
export const toScene = ([x, y, z]: number[]) => new THREE.Vector3(x, z, -y);

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Smooth value noise in [-1, 1]. */
function noise(x: number, y: number, z: number): number {
  const hash = (i: number, j: number, k: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const f = (v: number) => v * v * v * (v * (v * 6 - 15) + 10);
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const plane = (dk: number) =>
    mix(mix(hash(i, j, k + dk), hash(i + 1, j, k + dk), u), mix(hash(i, j + 1, k + dk), hash(i + 1, j + 1, k + dk), u), v);
  return mix(plane(0), plane(1), w);
}

/** A folded cortex: two hemispheres, a central fissure, temporal lobes, and winding gyri. */
function cortex() {
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 72).deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
  const pos = geo.attributes.position;
  const shade = new Float32Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const side = Math.abs(v.x);
    const warp = 0.5 * noise(v.x * 3 + 9, v.y * 3, v.z * 3);
    const fold = Math.abs(noise(side * 6.5 + warp * 2.2 + (v.x > 0 ? 0 : 20), v.y * 6.5 + warp * 2.6, v.z * 6.5 - warp * 2));
    const groove = 1 - smoothstep(0, 0.2, fold); // 1 at the bottom of a sulcus
    const fissure = Math.exp(-((v.x / 0.055) ** 2)) * smoothstep(-0.35, 0.1, v.y);
    const temporal = Math.exp(-((side - 0.78) ** 2) / 0.05 - (v.y + 0.38) ** 2 / 0.05 - (v.z + 0.15) ** 2 / 0.3);
    const lateral = Math.exp(-((v.y + 0.12 - v.z * 0.22) ** 2) / 0.0022) * smoothstep(0.55, 0.8, side) * smoothstep(0.45, -0.1, v.z);
    const r = 1 - 0.055 * groove - 0.2 * fissure + 0.1 * temporal - 0.07 * lateral;
    const under = v.y < -0.3 ? 1 - 0.38 * smoothstep(-0.3, -1, v.y) : 1;
    pos.setXYZ(i, v.x * 0.68 * r * (1 - 0.1 * smoothstep(0.2, -1, v.z)), v.y * 0.66 * r * under + 0.12, v.z * 0.86 * r + 0.02);
    shade[i] = 1 - 0.5 * groove - 0.55 * fissure - 0.35 * lateral;
  }
  geo.computeVertexNormals();
  return { geo, shade };
}

function cerebellum() {
  const geo = new THREE.SphereGeometry(1, 72, 72);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const r = 1 + 0.035 * Math.sin(y * 34 + Math.abs(x) * 4) - 0.16 * Math.exp(-((x / 0.12) ** 2));
    pos.setXYZ(i, x * 0.4 * r, y * 0.2 * r - 0.4, z * 0.27 * r + 0.52);
  }
  geo.computeVertexNormals();
  return geo;
}

let cached: { cortex: ReturnType<typeof cortex>; cerebellum: THREE.BufferGeometry } | undefined;
const shapes = () => (cached ??= { cortex: cortex(), cerebellum: cerebellum() });

const REST = new THREE.Color('#cdb9c9');
const HIGH = new THREE.Color('#ff9f00');
const PEAK = new THREE.Color('#fff0c2');
const LOW = new THREE.Color('#5a4fc4');

function heat(v: number, out: THREE.Color) {
  if (v < 0) return out.copy(REST).lerp(LOW, Math.min(1, -v));
  return v < 0.8 ? out.copy(REST).lerp(HIGH, v / 0.8) : out.copy(HIGH).lerp(PEAK, Math.min(1, (v - 0.8) / 0.6));
}

/** A brain coloured by one value per electrode: marigold is above average, indigo below. */
export default function Brain({ positions, values, gain = 1.6, bad = [] }: { positions: number[][]; values: number[]; gain?: number; bad?: number[] }) {
  const { cortex: shape, cerebellum: lower } = shapes();
  const geo = useMemo(() => {
    const g = shape.geo.clone();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    return g;
  }, [shape]);
  const caps = useRef<THREE.InstancedMesh>(null);
  const now = useRef<Float32Array>(new Float32Array(positions.length));
  const settled = useRef(false);

  // Each point on the cortex blends its 5 nearest electrodes.
  const near = useMemo(() => {
    const at = positions.map((p) => toScene(p).normalize());
    const pos = geo.attributes.position;
    const idx = new Uint8Array(pos.count * 5);
    const w = new Float32Array(pos.count * 5);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      const best = at.map((p, k) => [p.distanceToSquared(v), k]).sort((a, b) => a[0] - b[0]).slice(0, 5);
      const g = best.map(([d]) => Math.exp(-d / 0.035));
      const sum = g.reduce((a, b) => a + b, 1e-6);
      const reach = Math.min(1, g[0] * 3); // fade out below the cap
      best.forEach(([, k], j) => ((idx[i * 5 + j] = k), (w[i * 5 + j] = (g[j] / sum) * reach)));
    }
    return { idx, w };
  }, [geo, positions]);

  useLayoutEffect(() => {
    settled.current = false;
  }, [values, geo]);

  const tmp = useMemo(() => ({ c: new THREE.Color(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    if (settled.current) return;
    const cur = now.current;
    let gap = 0;
    const step = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < cur.length; i++) {
      const target = Math.tanh((values[i] ?? 0) * gain);
      cur[i] += (target - cur[i]) * step;
      gap = Math.max(gap, Math.abs(target - cur[i]));
    }
    settled.current = gap < 0.004;
    const col = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < col.count; i++) {
      let v = 0;
      for (let j = i * 5; j < i * 5 + 5; j++) v += near.w[j] * cur[near.idx[j]];
      heat(v * 1.25, tmp.c).multiplyScalar(shape.shade[i]);
      col.setXYZ(i, tmp.c.r, tmp.c.g, tmp.c.b);
    }
    col.needsUpdate = true;
    const mesh = caps.current;
    if (!mesh) return;
    positions.forEach((p, i) => {
      const off = bad.includes(i);
      tmp.m.compose(toScene(p).multiplyScalar(0.98), tmp.q, tmp.s.setScalar(off ? 0.7 : 1 + 0.6 * Math.abs(cur[i])));
      mesh.setMatrixAt(i, tmp.m);
      mesh.setColorAt(i, off ? tmp.c.set('#8b8794') : heat(cur[i] * 1.2, tmp.c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <mesh geometry={geo}>
        <meshStandardMaterial vertexColors roughness={0.42} metalness={0.02} />
      </mesh>
      <mesh geometry={lower}>
        <meshStandardMaterial color="#a893ad" roughness={0.55} />
      </mesh>
      <mesh position={[0, -0.52, 0.26]} rotation={[0.28, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.075, 0.42, 24]} />
        <meshStandardMaterial color="#a893ad" roughness={0.55} />
      </mesh>
      <instancedMesh ref={caps} args={[undefined, undefined, positions.length]} frustumCulled={false}>
        <sphereGeometry args={[0.022, 16, 12]} />
        <meshStandardMaterial roughness={0.3} />
      </instancedMesh>
    </group>
  );
}
