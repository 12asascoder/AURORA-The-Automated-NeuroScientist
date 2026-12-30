import type { LogEntry } from '@/lib/aurora/types';

export default function Trace({ log }: { log: LogEntry[] }) {
  return (
    <ol className="trace">
      {log.map((l) => (
        <li key={l.action}>
          <b>{l.agent}</b>
          <span>{l.action}</span>
          <em>{l.detail}</em>
          <span className="muted num">{l.ms < 1000 ? `${Math.round(l.ms)} ms` : `${(l.ms / 1000).toFixed(1)} s`}</span>
        </li>
      ))}
    </ol>
  );
}
