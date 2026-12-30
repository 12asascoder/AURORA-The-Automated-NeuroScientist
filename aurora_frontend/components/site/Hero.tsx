'use client';

import { OrbitControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import type { Group } from 'three';
import Brain from '../three/Brain';
import Stage, { useReducedMotion } from '../three/Stage';
import { STATE_COLORS } from '../three/StateMap';
import { STATE_NAMES } from '@/lib/aurora/types';
import { useDemo, usePlayhead, type Demo } from './demo';

function Sway({ children, still }: { children: ReactNode; still: boolean }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!still) g.current!.rotation.y = -2.45 + Math.sin(clock.elapsedTime * 0.16) * 0.75;
  });
  return <group ref={g} rotation={[0.12, -2.45, 0]}>{children}</group>;
}

function Live({ demo, i }: { demo: Demo; i: number }) {
  const row = (label: string, s: number) => (
    <>
      <dt>{label}</dt>
      <dd><span className="key" style={{ '--c': STATE_COLORS[s] } as CSSProperties}>{STATE_NAMES[s] ?? 'Unlabelled'}</span></dd>
    </>
  );
  return (
    <dl className="hero-live">
      {row('AURORA decodes', demo.state[i])}
      {row('Recording says', demo.truth[i])}
      <p>Alpha rhythm of volunteer {demo.subject}, played at 4 times speed. Orange is stronger than this person&rsquo;s average.</p>
    </dl>
  );
}

export default function Hero() {
  const demo = useDemo();
  const still = useReducedMotion();
  const i = usePlayhead(demo?.t.length ?? 0, !still, 125);
  return (
    <div className="hero">
      <div className="hero-stage">
        <Stage label="A 3D brain coloured by a volunteer's real brain rhythm" camera={[0, 0.35, 3.3]} fov={40}>
          {demo && (
            <Sway still={still}>
              <Brain positions={demo.positions} values={demo.scalp[i]} />
            </Sway>
          )}
          <OrbitControls enableZoom={false} enablePan={false} />
        </Stage>
      </div>
      <div className="hero-copy wrap">
        <h1>Read a brain recording in seconds, and see why</h1>
        <p className="lede">AURORA works out what a person was doing from their EEG, tests the finding, and writes up the evidence. It all happens in your browser, so the recording never leaves your computer.</p>
        <div className="row">
          <Link className="btn" href="/experiments/new/">Analyse a recording <ArrowRight size={18} aria-hidden /></Link>
          <a className="btn quiet" href="#how">See how it works</a>
        </div>
      </div>
      {demo && <Live demo={demo} i={i} />}
    </div>
  );
}
