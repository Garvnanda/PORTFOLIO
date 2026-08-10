import { useEffect, useRef } from 'react';
import { flight } from '../sim/state';
import { useGame } from '../store/useGame';
import './hud.css';

/**
 * Speed, altitude, vertical speed, and the one context prompt.
 *
 * The numbers are written straight to the DOM on a 10Hz interval — not through
 * React state, and not per frame. Nobody can read a digit that changes 60 times
 * a second, and rendering one costs frames that the flight model wants. This is
 * the same rule instrument textures follow from Phase 3 on.
 *
 * The prompt and the radio line *are* React state: they change a handful of
 * times per session, which is exactly what zustand is for.
 */

/** Instruments update at 10Hz. See CLAUDE.md. */
const REFRESH_MS = 100;

const MS_TO_KT = 1.94384;
const M_TO_FT = 3.28084;
const MS_TO_FPM = 196.85;

export function Hud() {
  const speed = useRef<HTMLSpanElement>(null);
  const altitude = useRef<HTMLSpanElement>(null);
  const vspeed = useRef<HTMLSpanElement>(null);

  const prompt = useGame((s) => s.prompt);
  const radio = useGame((s) => s.radio);
  const phase = useGame((s) => s.phase);

  useEffect(() => {
    const tick = () => {
      // textContent, not setState. This runs 10 times a second forever.
      if (speed.current) speed.current.textContent = (flight.speed * MS_TO_KT).toFixed(0);
      if (altitude.current) altitude.current.textContent = (flight.pos.y * M_TO_FT).toFixed(0);
      if (vspeed.current) {
        const fpm = flight.vs * MS_TO_FPM;
        vspeed.current.textContent = `${fpm > 0 ? '+' : ''}${fpm.toFixed(0)}`;
      }
    };
    tick();
    const id = setInterval(tick, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      // The reading view is a different room — instruments have no business in it.
      className={phase === 'chapter' ? 'hud hud--stowed' : 'hud'}
      aria-hidden={phase === 'chapter'}
    >
      <dl className="hud__strip">
        <div className="hud__item">
          <dt>KTS</dt>
          <dd>
            <span ref={speed}>0</span>
          </dd>
        </div>
        <div className="hud__item">
          <dt>ALT FT</dt>
          <dd>
            <span ref={altitude}>0</span>
          </dd>
        </div>
        <div className="hud__item">
          <dt>V/S FPM</dt>
          <dd>
            <span ref={vspeed}>0</span>
          </dd>
        </div>
      </dl>

      {radio !== null && <p className="hud__radio">{radio}</p>}

      {prompt !== null && (
        <p className="hud__prompt">
          <kbd>SPACE</kbd> {prompt}
        </p>
      )}
    </div>
  );
}
