'use client';

import { OrbitControls } from '@react-three/drei';
import { Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import Brain from '../three/Brain';
import Stage from '../three/Stage';
import StateMap, { STATE_COLORS } from '../three/StateMap';
import { useMap } from '../site/demo';
import { STATE_NAMES, type Analysis, type ModelSpec } from '@/lib/aurora/types';
import StateBar from './StateBar';

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const key = (s: number) => ({ '--c': STATE_COLORS[s] }) as CSSProperties;

export default function Player({ a, spec }: { a: Analysis; spec: ModelSpec }) {
  const map = useMap();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = a.t.length - 1;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setI((v) => Math.min(v + 1, last)), 125); // 4 times speed
    return () => clearInterval(id);
  }, [playing, last]);
  useEffect(() => {
    if (i === last) setPlaying(false);
  }, [i, last]);

  const scalp = a.scalp[Math.min(a.scalp.length - 1, Math.floor(i / 6))];
  const path = useMemo(() => a.xyz.slice(Math.max(0, i - 8), i + 1), [a, i]);
  const faded = useMemo(() => [true, true, true, true], []);
  const bad = useMemo(() => a.quality.flatMap((_, k) => (!a.present[k] || a.bad.includes(spec.channels[k]) ? [k] : [])), [a, spec]);

  return (
    <div>
      <div className="player">
        <div className="pane">
          <p>Alpha rhythm: orange is above this recording&rsquo;s average, indigo below</p>
          <Stage label="Alpha power on a 3D brain at the current moment" camera={[0, 1.5, 2.6]} fov={42}>
            <Brain positions={spec.positions} values={scalp} bad={bad} />
            <OrbitControls enableZoom={false} enablePan={false} />
          </Stage>
        </div>
        <div className="pane">
          <p>Where this moment falls on the map of known states</p>
          <Stage label="Path of this recording through the 3D state map" camera={[0, 0.5, 2.9]} fov={40}>
            {map && <StateMap map={map} shown={faded} path={path} dim />}
            <OrbitControls enableZoom={false} enablePan={false} />
          </Stage>
        </div>
      </div>

      <div className="now">
        <button className="play" aria-label={playing ? 'Pause' : 'Play at 4 times speed'} onClick={() => (i === last && setI(0), setPlaying(!playing))}>
          {playing ? <Pause size={22} /> : <Play size={22} />}
        </button>
        <span className="key" style={key(a.state[i])}>{STATE_NAMES[a.state[i]]}</span>
        <span className="muted num">{Math.round(Math.max(...a.p[i]) * 100)}% confident</span>
        <span className="muted num">{clock(a.t[i])} of {clock(a.seconds)}</span>
        {a.novel[i] && <span>Unlike the training data, so treat this moment with caution</span>}
      </div>

      <div className="lanes">
        <span>Decoded</span>
        <StateBar states={a.state} label="Decoded states over time" />
        {a.agreement !== null && (
          <>
            <span>Labels</span>
            <StateBar states={a.truth} label="States labelled in the recording" />
          </>
        )}
        <label htmlFor="at">Time</label>
        <input id="at" type="range" min={0} max={last} value={i} onChange={(e) => setI(Number(e.target.value))} aria-valuetext={`${clock(a.t[i])}, ${STATE_NAMES[a.state[i]]}`} />
      </div>
      <p className="row" style={{ marginTop: 18, gap: 22 }}>
        {STATE_NAMES.map((n, s) => <span key={n} className="key" style={key(s)}>{n}</span>)}
      </p>
    </div>
  );
}
