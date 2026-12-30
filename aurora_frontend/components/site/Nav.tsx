import Link from 'next/link';

export default function Nav({ lab = false }: { lab?: boolean }) {
  return (
    <header className={`nav wrap ${lab ? 'lab-nav' : ''}`}>
      <Link className="logo" href="/">aurora</Link>
      <nav aria-label="Main">
        <ul>
          {lab ? (
            <>
              <li><Link href="/experiments/">Your analyses</Link></li>
              <li><Link href="/experiments/tests/">Tests</Link></li>
            </>
          ) : (
            <>
              <li><a href="#dilemma">The dilemma</a></li>
              <li><a href="#how">How it works</a></li>
              <li><a href="#results">Results</a></li>
            </>
          )}
          <li><Link className="btn" href="/experiments/new/">{lab ? 'New analysis' : 'Open the lab'}</Link></li>
        </ul>
      </nav>
    </header>
  );
}
