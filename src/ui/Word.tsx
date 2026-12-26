import type { CSSProperties } from 'react';
import { drawn, setLine } from '../letters';

/**
 * A title in the letters of the start screen. Whatever holds it says it to a screen reader. A
 * letter nobody has drawn yet, and the whole of it is typed.
 */
export function Word({ text }: { text: string }) {
  const line = text.toUpperCase();
  if (![...line].every(drawn)) return <span className="word word--typed" aria-hidden="true">{line}</span>;
  const { letters, w } = setLine(line);
  return (
    <svg key={line} className="word" viewBox={`0 -102 ${w} 104`} style={{ '--w': w / 100 } as CSSProperties} aria-hidden="true">
      {letters.map(({ d, x }, i) => (
        <g key={i} transform={`translate(${x} 0) scale(1 -1)`}>
          <path d={d} style={{ animationDelay: `${60 + i * 34}ms` }} />
        </g>
      ))}
    </svg>
  );
}

/** What is at the end of everything that goes somewhere. */
export const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={back ? { rotate: '180deg' } : undefined}>
    <path d="M4 12H20M13.5 5.5L20 12L13.5 18.5" />
  </svg>
);
