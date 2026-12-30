import Link from 'next/link';
import ThemeToggle from './ThemeToggle';

const REPO = 'https://github.com/12asascoder/AURORA-The-Automated-NeuroScientist';
const COLUMNS = [
  { title: 'Product', links: [['How it works', '/#how'], ['Results', '/#results'], ['Limits', '/#limits']] },
  { title: 'Lab', links: [['New analysis', '/experiments/new/'], ['Your analyses', '/experiments/'], ['Functionality tests', '/experiments/tests/']] },
  { title: 'Project', links: [['Source code', REPO], ['Training data', 'https://physionet.org/content/eegmmidb/1.0.0/'], ['Report a problem', `${REPO}/issues`]] },
];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="blinds" aria-hidden />
      <div className="footer-top">
        <div>
          <p className="serif tagline">AI that reads<br />brain waves</p>
          <small>© 2026 AURORA. For research, not diagnosis.</small>
          <ThemeToggle />
        </div>
        <nav aria-label="Footer">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2>{c.title}</h2>
              {c.links.map(([name, href]) => (href.startsWith('/') ? <Link key={name} href={href}>{name}</Link> : <a key={name} href={href}>{name}</a>))}
            </div>
          ))}
        </nav>
      </div>
      <svg className="wordmark" viewBox="0 0 1000 190" aria-hidden>
        <text x="500" y="243" textAnchor="middle" fill="currentColor" style={{ font: '400 330px var(--fat), serif' }} textLength="740" lengthAdjust="spacingAndGlyphs">aurora</text>
      </svg>
    </footer>
  );
}
