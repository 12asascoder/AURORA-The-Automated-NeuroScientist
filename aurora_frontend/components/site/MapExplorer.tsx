'use client';

import { OrbitControls } from '@react-three/drei';
import { useState, type CSSProperties } from 'react';
import Stage, { useReducedMotion } from '../three/Stage';
import StateMap, { STATE_COLORS } from '../three/StateMap';
import { STATE_NAMES } from '@/lib/aurora/types';
import { useDemo, useMap } from './demo';

export default function MapExplorer() {
  const demo = useDemo();
  const map = useMap();
  const still = useReducedMotion();
  const [shown, setShown] = useState([true, true, true, true]);
  return (
    <>
      <div className="toggles" role="group" aria-label="States shown on the map">
        {STATE_NAMES.map((name, i) => (
          <button key={name} className="key" style={{ '--c': STATE_COLORS[i] } as CSSProperties} aria-pressed={shown[i]}
            onClick={() => setShown((v) => v.map((x, k) => (k === i ? !x : x)))}>
            {name}
          </button>
        ))}
      </div>
      <div className="map-stage">
        <Stage label="3D map where each dot is three seconds of a volunteer's brain activity" camera={[0, 0.5, 2.9]} fov={40}>
          {map && demo && <StateMap map={map} tree={demo.tree} shown={shown} />}
          <OrbitControls enableZoom={false} enablePan={false} autoRotate={!still} autoRotateSpeed={0.6} />
        </Stage>
      </div>
    </>
  );
}
