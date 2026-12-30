'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import Brain from '../three/Brain';
import Stage, { useReducedMotion } from '../three/Stage';
import StateMap, { STATE_COLORS } from '../three/StateMap';
import { useDemo, useMap, usePlayhead, type Demo } from './demo';

export interface Step {
  agent: string;
  title: string;
  body: string;
  trained: string;
}

/** Grows a scene in when its step is read, and away when it is not. */
function Scene({ on, spin = 0, tilt = 0, still, children }: { on: boolean; spin?: number; tilt?: number; still: boolean; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const k = still ? 1 : 1 - Math.exp(-dt * 7);
    const s = g.current!.scale.x + ((on ? 1 : 0.001) - g.current!.scale.x) * k;
    g.current!.scale.setScalar(s);
    g.current!.visible = s > 0.02;
    if (!still) g.current!.rotation.y = spin + Math.sin(clock.elapsedTime * 0.22) * 0.35;
  });
  return <group ref={g} scale={on ? 1 : 0.001} rotation={[tilt, spin, 0]}>{children}</group>;
}

/** 64 real channels as strings in space, with a scan passing through them. */
function Strings({ raw, still }: { raw: number[][]; still: boolean }) {
  const scan = useRef<THREE.Mesh>(null);
  const lines = useMemo(() => {
    const [low, high] = [new THREE.Color('#5a4fc4'), new THREE.Color('#ff9f00')];
    return raw.flatMap((ch, c) => {
      if (c % 3) return []; // every third channel, so single waves stay visible
      const pts = ch.map((v, i) => new THREE.Vector3((i / (ch.length - 1) - 0.5) * 2.8, v * 0.06 + (c / 63 - 0.5) * 0.5, (c / 63 - 0.5) * -2.5));
      const color = low.clone().lerp(high, c / 63);
      return [new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color }))];
    });
  }, [raw]);
  useFrame(({ clock }) => {
    if (!still) scan.current!.position.x = ((clock.elapsedTime * 0.3) % 1 - 0.5) * 2.8;
  });
  return (
    <group rotation={[0.35, 0, 0]}>
      {lines.map((l, i) => <primitive key={i} object={l} />)}
      <mesh ref={scan} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.7, 1.1]} />
        <meshBasicMaterial color="#ffb53d" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Probability of each state over the session, as four rows of columns. */
function Skyline({ demo, i }: { demo: Demo; i: number }) {
  const bars = useRef<THREE.InstancedMesh>(null);
  const marker = useRef<THREE.Mesh>(null);
  const n = Math.floor(demo.p.length / 2);
  const x = (k: number) => (k / (n - 1) - 0.5) * 3;
  useLayoutEffect(() => {
    const [m, c] = [new THREE.Matrix4(), new THREE.Color()];
    for (let k = 0; k < n; k++)
      for (let s = 0; s < 4; s++) {
        const h = 0.015 + demo.p[k * 2][s] * 0.72;
        bars.current!.setMatrixAt(k * 4 + s, m.makeScale(1, h, 1).setPosition(x(k), h / 2 - 0.35, (s - 1.5) * 0.36));
        bars.current!.setColorAt(k * 4 + s, c.set(STATE_COLORS[s]));
      }
    bars.current!.instanceMatrix.needsUpdate = true;
    bars.current!.instanceColor!.needsUpdate = true;
  });
  useFrame((_, dt) => {
    marker.current!.position.x += (x(i / 2) - marker.current!.position.x) * (1 - Math.exp(-dt * 6));
  });
  return (
    <group>
      <instancedMesh ref={bars} args={[undefined, undefined, n * 4]} frustumCulled={false}>
        <boxGeometry args={[(3 / n) * 0.78, 1, 0.24]} />
        <meshStandardMaterial roughness={0.45} />
      </instancedMesh>
      <mesh ref={marker} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.7, 1]} />
        <meshBasicMaterial color="#ffb53d" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

export default function Story({ steps }: { steps: Step[] }) {
  const demo = useDemo();
  const map = useMap();
  const still = useReducedMotion();
  const list = useRef<HTMLOListElement>(null);
  const [at, setAt] = useState(0);
  const i = usePlayhead(demo?.t.length ?? 0, !still, 250);

  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setAt(Number((e.target as HTMLElement).dataset.i))),
      { rootMargin: '-48% 0px -48% 0px' },
    );
    list.current!.querySelectorAll('li').forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, []);

  return (
    <div className="story">
      <div className="story-stage">
        <Stage label={`3D scene: ${steps[at].title}`} camera={[0, 0.8, 4.4]} fov={42}>
          {demo && (
            <>
              <Scene on={at === 0} spin={-0.5} still={still}><Strings raw={demo.raw} still={still} /></Scene>
              <Scene on={at === 1} spin={0.5} still={still}>
                {map && <StateMap map={map} tree={demo.tree} path={demo.xyz.slice(Math.max(0, i - 6), i + 1)} dim />}
              </Scene>
              <Scene on={at === 2} spin={-0.45} tilt={0.2} still={still}><Skyline demo={demo} i={i} /></Scene>
              <Scene on={at === 3} spin={0.3} tilt={0.15} still={still}><Brain positions={demo.positions} values={demo.contrast} gain={2.4} /></Scene>
            </>
          )}
        </Stage>
      </div>
      <ol ref={list}>
        {steps.map((s, k) => (
          <li key={s.agent} data-i={k} className={k === at ? 'on' : ''}>
            <h3><span>{k + 1}. {s.agent}</span>{s.title}</h3>
            <p>{s.body}</p>
            <p className="trained">{s.trained}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
