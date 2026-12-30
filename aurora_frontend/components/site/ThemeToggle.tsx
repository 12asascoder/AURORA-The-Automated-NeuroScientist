'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [theme, setTheme] = useState('light');
  useEffect(() => setTheme(document.documentElement.dataset.theme ?? 'light'), []);
  const choose = (t: string) => {
    document.documentElement.dataset.theme = t;
    setTheme(t);
    try {
      localStorage.setItem('aurora-theme', t);
    } catch {
      // Storage is blocked: the choice still applies to this page.
    }
  };
  return (
    <div className="theme" role="group" aria-label="Colour theme">
      <button aria-label="Light" aria-pressed={theme === 'light'} onClick={() => choose('light')}><Sun size={21} /></button>
      <button aria-label="Dark" aria-pressed={theme === 'dark'} onClick={() => choose('dark')}><Moon size={21} /></button>
    </div>
  );
}
