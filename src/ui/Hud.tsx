import { useEffect, useRef } from 'react';
import { RAILS } from '../device';
import { press } from '../sim/input';
import { flight } from '../sim/state';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import './hud.css';

/**
 * Speed, altitude, vertical speed, and the one context prompt.
 *
 * The numbers are written straight to the DOM on a 10Hz interval — not through
 * React state, and not per frame. Nobody can read a digit that changes 60 times
 * a second, and rendering one costs frames that the flight model wants.
 *
 * The prompts, the captions and the legend *are* React state: they change a
 * handful of times per session, which is exactly what zustand is for.
 */

/** Instruments update at 10Hz. See CLAUDE.md. */
const REFRESH_MS = 100;

const MS_TO_KT = 1.94384;
const M_TO_FT = 3.28084;
const MS_TO_FPM = 196.85;

/**
 * Q and E rather than Ctrl and Shift, which also work: Ctrl+W closes the tab. See
 * `sim/input.ts`.
 */
const KEYS: readonly [string, string][] = [
  ['W S', 'FORWARD / BACK'],
  ['A D', 'BANK'],
  ['E Q', 'UP / DOWN'],
];

export function Hud() {
  const speed = useRef<HTMLSpanElement>(null);
  const altitude = useRef<HTMLSpanElement>(null);
  const vspeed = useRef<HTMLSpanElement>(null);

  const prompt = useGame((s) => s.prompt);
  const lost = useGame((s) => s.lost);
  const radio = useGame((s) => s.radio);
  const caption = useGame((s) => s.caption);
  const phase = useGame((s) => s.phase);
  const strip = useSettings((s) => s.hud);
  const subtitles = useSettings((s) => s.subtitles);
  // Shown until the first landing this browser has ever made, then never again:
  // guidance for someone who has not flown, clutter for someone who has.
  const novice = useLogbook((s) => s.flights === 0);

  useEffect(() => {
    const tick = () => {
      // textContent, not setState. This runs 10 times a second forever.
      if (speed.current) speed.current.textContent = Math.abs(flight.speed * MS_TO_KT).toFixed(0);
      if (altitude.current) altitude.current.textContent = (flight.pos.y * M_TO_FT).toFixed(0);
      if (vspeed.current) {
        const fpm = Math.round((flight.vs * MS_TO_FPM) / 10) * 10;
        vspeed.current.textContent = `${fpm > 0 ? '+' : ''}${fpm}`;
      }
    };
    tick();
    const id = setInterval(tick, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  // The reading view and the start-up are different rooms — instruments have no
  // business in either.
  const stowed = phase === 'chapter' || phase === 'boot' || phase === 'board';
  const legend = !RAILS && novice && (phase === 'briefing' || phase === 'flying');

  return (
    <div className={stowed ? 'hud hud--stowed' : 'hud'} inert={stowed}>
      {strip && (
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
      )}

      <div className="hud__voice" role="status">
        {radio !== null && <p className="hud__radio">{radio}</p>}
        {subtitles && caption !== null && <p className="hud__caption">{caption}</p>}
      </div>

      <div className="hud__foot">
        {legend && (
          <ul className="hud__keys">
            {KEYS.map(([keys, what]) => (
              <li key={keys}>
                {keys.split(' ').map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
                {what}
              </li>
            ))}
          </ul>
        )}
        {prompt !== null && (
          <button type="button" className="hud__prompt" onClick={() => press('Space')}>
            {!RAILS && <kbd>SPACE</kbd>} {prompt}
          </button>
        )}
        {lost && !RAILS && (
          <button type="button" className="hud__prompt" onClick={() => press('KeyR')}>
            <kbd>R</kbd> BACK TO THE APPROACH
          </button>
        )}
      </div>
    </div>
  );
}
