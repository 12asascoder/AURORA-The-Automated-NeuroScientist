import { comparison, nextStep, statement, TEMPLATES, VERDICTS } from '@/lib/aurora/report';
import type { Finding } from '@/lib/aurora/types';

export default function Findings({ findings, people }: { findings: Finding[]; people: number }) {
  return (
    <>
      {findings.map((f) => {
        const t = TEMPLATES[f.key];
        return (
          <article className="finding" key={f.key}>
            <div>
              <h3>{t.title}</h3>
              <p className="verdict">{VERDICTS[f.verdict]}</p>
            </div>
            <div>
              <p className="said">{statement(f)}</p>
              {f.p !== undefined && (
                <dl>
                  <div><dt>p-value</dt><dd>{f.p < 0.001 ? '< 0.001' : f.p.toFixed(3)}</dd></div>
                  <div><dt>Effect size (d)</dt><dd>{f.d!.toFixed(2)}</dd></div>
                  <div><dt>Windows compared</dt><dd>{f.n[0]} and {f.n[1]}</dd></div>
                </dl>
              )}
              <p>{comparison(f, people)}</p>
              <details>
                <summary>Hypothesis, next step and background</summary>
                <p>{t.hypothesis}</p>
                <p>{nextStep(f)}</p>
                <p className="muted">{t.reference} <a href={`https://doi.org/${t.doi}`}>Read the paper</a></p>
              </details>
            </div>
          </article>
        );
      })}
    </>
  );
}
