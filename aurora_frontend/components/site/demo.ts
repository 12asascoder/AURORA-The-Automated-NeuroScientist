'use client';

import { useEffect, useState } from 'react';
import { BASE } from '@/lib/aurora/client';
import type { MapData } from '../three/StateMap';
import type { TreeNode } from '@/lib/aurora/types';

/** One volunteer's real session, analysed ahead of time by the same agents the lab runs. */
export interface Demo {
  subject: string;
  positions: number[][];
  t: number[];
  state: number[];
  truth: number[];
  p: number[][];
  xyz: number[][];
  scalp: number[][];
  raw: number[][]; // 64 channels, 4 s at 80 Hz
  contrast: number[]; // eyes closed minus eyes open, alpha
  tree: TreeNode[];
}

function useJson<T>(file: string): T | undefined {
  const [data, set] = useState<T>();
  useEffect(() => {
    let live = true;
    fetch(`${BASE}/model/${file}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${file}: ${r.status}`))))
      .then((d) => live && set(d))
      .catch(console.error);
    return () => {
      live = false;
    };
  }, [file]);
  return data;
}

export const useDemo = () => useJson<Demo>('demo.json');
export const useMap = () => useJson<MapData>('map.json');

/** Index that advances through a recording and loops. */
export function usePlayhead(length: number, playing: boolean, ms: number) {
  const [i, set] = useState(0);
  useEffect(() => {
    if (!playing || !length) return;
    const id = setInterval(() => document.hidden || set((v) => (v + 1) % length), ms);
    return () => clearInterval(id);
  }, [length, playing, ms]);
  return Math.min(i, Math.max(0, length - 1));
}
