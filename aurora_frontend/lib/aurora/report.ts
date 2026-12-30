// Turns measurements into plain language. Mirrors aurora_backend/report.py; both read findings.json.
import templates from '@/public/model/findings.json';
import cases from '@/public/model/usecases.json';
import { STATE_NAMES, type Experiment, type Finding, type UseCase } from './types';

type Template = { title: string; question: string; hypothesis: string; next: string; reference: string; doi: string } & Partial<Record<Finding['verdict'], string>>;
export const TEMPLATES = templates as Record<Finding['key'], Template>;
export const USE_CASES = cases as UseCase[];
export const findUseCase = (id?: string) => USE_CASES.find((u) => u.id === id) ?? USE_CASES[0];
export const VERDICTS: Record<Finding['verdict'], string> = {
  supported: 'Supported', unclear: 'Unclear', opposite: 'Opposite to expected', insufficient: 'Not enough data', measured: 'Measured',
};

export function statement(f: Finding): string {
  const ratio = (10 ** (f.effect ?? 0)).toFixed(2);
  return (TEMPLATES[f.key][f.verdict] ?? '').replace('{ratio}', ratio).replace('{hz}', (f.effect ?? 0).toFixed(1));
}

/** How this person compares with the people AURORA learned from. */
export function comparison(f: Finding, people: number): string {
  if (f.z === undefined) return '';
  const side = Math.abs(f.z) < 1 ? 'typical of' : Math.abs(f.z) < 2 ? 'towards the edge of' : 'unusual among';
  return `This is ${side} the ${people} people AURORA learned from (z = ${f.z.toFixed(1)}).`;
}

export function nextStep(f: Finding): string {
  const t = TEMPLATES[f.key];
  if (f.verdict !== 'unclear' || !f.need) return t.next;
  const minutes = Math.ceil((f.need * 3) / 60);
  return `${t.next} ${
    f.need > 1000 ? 'The effect here is close to zero, so more data alone is unlikely to settle it.' : `At this effect size you would need about ${f.need} windows per condition (${minutes} min each).`
  }`;
}

export function markdown(e: Experiment, people: number): string {
  const a = e.analysis;
  const asked = findUseCase(e.useCase);
  const findings = a.findings.filter((f) => asked.findings.includes(f.key));
  const share = STATE_NAMES.map((n, i) => `- ${n}: ${Math.round((100 * a.state.filter((s) => s === i).length) / a.state.length)}%`);
  return [
    `# ${e.name}`, '',
    `Source: ${e.source}. Analysed ${new Date(e.created).toLocaleString()} by AURORA. Research use only, not a medical device.`, '',
    `Question: ${asked.name}`, '',
    '## Recording', '',
    `${Math.round(a.seconds)} seconds, ${a.present.filter(Boolean).length} channels at ${a.fs} Hz. Rejected channels: ${a.bad.join(', ') || 'none'}.`, '',
    '## Decoded states', '', ...share, '',
    a.agreement === null ? 'The file had no state labels to compare with.' : `Agreement with the recording's own labels: ${Math.round(a.agreement * 100)}% (chance is about 25%).`, '',
    ...(findings.length ? ['## Findings', ''] : []),
    ...findings.flatMap((f) => {
      const t = TEMPLATES[f.key];
      const stats = f.p !== undefined ? `Permutation p = ${f.p}, Cohen's d = ${f.d}, windows = ${f.n.join(' and ')}.` : '';
      return [`### ${t.title}: ${VERDICTS[f.verdict].toLowerCase()}`, '', [statement(f), stats, comparison(f, people)].filter(Boolean).join(' '), '',
        `Hypothesis: ${t.hypothesis}`, '', `Next step: ${nextStep(f)}`, '', `Background: ${t.reference} https://doi.org/${t.doi}`, ''];
    }),
    !findings.length ? '' : a.grouping === 'decoded' ? 'Windows were grouped by the states AURORA decoded, from the same signal being tested, so these p-values are optimistic.' : 'Windows were grouped by the labels in the recording.', '',
    '## What the agents did', '',
    ...a.log.map((l) => `- ${l.agent}, ${l.action.toLowerCase()} (${l.ms} ms): ${l.detail}`), '',
  ].join('\n');
}
