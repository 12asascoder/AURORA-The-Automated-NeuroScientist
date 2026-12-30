'use client';

import { Canvas } from '@react-three/fiber';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';

class Guard extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function useReducedMotion() {
  const [reduced, set] = useState(false);
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => set(q.matches);
    on();
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** A lit canvas that only renders while it is on screen. */
export default function Stage({ label, camera = [0, 0.3, 3], fov = 38, className = '', children }: {
  label: string;
  camera?: [number, number, number];
  fov?: number;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      if (e.isIntersecting) setSeen(true);
    }, { rootMargin: '200px' });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  const fallback = <p className="stage-fallback">This 3D view needs WebGL, which your browser has turned off.</p>;
  return (
    <div ref={box} className={`stage ${className}`} role="img" aria-label={label}>
      {seen && (
        <Guard fallback={fallback}>
          <Canvas camera={{ position: camera, fov }} dpr={[1, 2]} frameloop={visible ? 'always' : 'never'} gl={{ alpha: true, antialias: true }}>
            <hemisphereLight args={['#fff4e6', '#4a3d78', 1.5]} />
            <directionalLight position={[3, 4, 3]} intensity={2.6} color="#fff1da" />
            <directionalLight position={[-4, 1, -3]} intensity={2.2} color="#8f8bff" />
            {children}
          </Canvas>
        </Guard>
      )}
    </div>
  );
}
