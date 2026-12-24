import { useEffect, useRef, type KeyboardEvent } from 'react';
import { CHAPTERS } from '../content/chapters';
import { PAD_CONDITIONS, WEATHERS } from '../sim/conditions';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import './panel.css';

/**
 * The departure board: where next, and in what weather.
 *
 * Opens with the next unread pad already focused, so the single key that got the
 * visitor here also takes them onward. Arrows move, Enter or Space departs, Escape
 * goes back to the seat.
 */
const MS_TO_KT = 1.94384;

export function Board() {
  const open = useGame((s) => s.phase === 'board');
  return open ? <Departures /> : null;
}

function Departures() {
  const pad = useGame((s) => s.pad);
  const weather = useGame((s) => s.weather);
  const { best, stamps } = useLogbook();
  const list = useRef<HTMLOListElement>(null);

  // First unread pad after this one, or simply the next one round.
  const count = PAD_CONDITIONS.length;
  let suggested = (pad + 1) % count;
  for (let i = 1; i < count; i++) {
    if (!stamps[(pad + i) % count]) {
      suggested = (pad + i) % count;
      break;
    }
  }

  useEffect(() => {
    list.current?.querySelectorAll('button')[suggested]?.focus();
    // Once, on opening: a stamp landing later must not steal the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') useGame.getState().setPhase('landed');
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const rows = [...(list.current?.querySelectorAll('button') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (step === 0 || at === -1) return;
    e.preventDefault();
    rows[(at + step + rows.length) % rows.length].focus();
  };

  return (
    <section className="panel panel--board" data-panel role="dialog" aria-label="Departures" onKeyDown={onKeyDown}>
      <h1 className="panel__title">DEPARTURES</h1>
      <ol className="board" ref={list}>
        {PAD_CONDITIONS.map((c, i) => (
          <li key={CHAPTERS[i].id}>
            <button type="button" onClick={() => useGame.getState().depart(i)}>
              <span className="board__no">{i + 1}</span>
              <span className="board__name">
                {CHAPTERS[i].pad}
                {i === pad && <small> YOU ARE HERE</small>}
              </span>
              <span className="board__when">{c.time}</span>
              <span className="board__sky">
                {c.wind > 0 ? `${c.sky} ${(c.wind * MS_TO_KT).toFixed(0)} KT` : c.sky}
              </span>
              <span className="board__best">{best[i] === null ? '—' : `BEST ${best[i]}`}</span>
              <span className="board__stamp" data-stamped={stamps[i]}>
                {stamps[i] ? 'VISITED' : 'OPEN'}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <fieldset className="choice">
        <legend>WEATHER</legend>
        {WEATHERS.map((w) => (
          <label key={w}>
            <input
              type="radio"
              name="weather"
              checked={weather === w}
              onChange={() => useGame.getState().setWeather(w)}
            />
            <span>{w === 'forecast' ? 'AS FORECAST' : w.toUpperCase()}</span>
          </label>
        ))}
      </fieldset>

      <button type="button" className="panel__close" onClick={() => useGame.getState().setPhase('landed')}>
        BACK TO THE COCKPIT
      </button>
    </section>
  );
}
