import { CREDITS } from '../content/credits';
import { useGame } from '../store/useGame';
import './credits.css';

/** The credit line the aircraft's licence asks for. See `content/credits.ts`. */
export function Credits() {
  const phase = useGame((s) => s.phase);
  if (phase === 'boot' || phase === 'page') return null;
  const away = { target: '_blank', rel: 'noreferrer' } as const;
  return (
    <p className="credits">
      {CREDITS.map((c) => (
        <span key={c.source}>
          {c.what}: <a href={c.source} {...away}>{c.title}</a> BY <a href={c.profile} {...away}>{c.author}</a>, <a href={c.terms} {...away}>{c.licence}</a>, MODIFIED
        </span>
      ))}
    </p>
  );
}
