import { useEffect, useRef } from 'react';
import { RAILS } from '../device';
import { coach, type Cue } from '../sim/coach';
import { press } from '../sim/input';
import { PADS } from '../sim/pad';
import { flight } from '../sim/state';
import { HOLDS, KEPT_AT, sectionAt } from '../store/library';
import { destination, flyTo, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { hasRead, useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { TITLE } from './parts';
import { Arrow } from './Word';
import './hud.css';

/**
 * What to do next, where the aircraft is taking you, what was just said, what the rings on the
 * way have put up, and, for whoever is flying by hand, the numbers, the keys and which of them
 * is next. Somebody who came to read is not shown an altimeter.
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
const KEYS = [
  { key: 'W', code: 'KeyW', what: 'Go' },
  { key: 'E', code: 'KeyE', what: 'Up' },
  { key: 'A', code: 'KeyA', what: 'Left' },
  { key: 'S', code: 'KeyS', what: 'Brake' },
  { key: 'D', code: 'KeyD', what: 'Right' },
  { key: 'Q', code: 'KeyQ', what: 'Down' },
] as const;
type Key = (typeof KEYS)[number]['key'];

/** What the instructor says, and which key it is about. */
const SAYS: Record<Cue | 'on', readonly [Key, string]> = {
  lift: ['E', 'Hold to lift off'],
  climb: ['E', 'Hold to climb'],
  forward: ['W', 'Hold to fly forward'],
  left: ['A', 'Turn left'],
  right: ['D', 'Turn right'],
  slow: ['S', 'Hold to slow down'],
  over: ['W', 'Gently, until you are over the H'],
  down: ['Q', 'Hold to land'],
  on: ['W', 'Keep going, through the rings'],
};

/** Which way each key pushes, for lighting it up. */
const pushed = (key: Key): boolean =>
  key === 'W' ? flight.inPitch < 0 : key === 'S' ? flight.inPitch > 0 : key === 'A' ? flight.inRoll < 0 : key === 'D' ? flight.inRoll > 0 : key === 'E' ? flight.inThrottle > 0.9 : flight.inThrottle < -0.9;

/** A key on the screen works like the one on the keyboard, for as long as the pointer holds it. */
const strike = (type: 'keydown' | 'keyup', code: string) => dispatchEvent(new KeyboardEvent(type, { code }));

const BY_HAND = { auto: false, hold: false } as const;

export function Hud() {
  const speed = useRef<HTMLSpanElement>(null);
  const altitude = useRef<HTMLSpanElement>(null);
  const vspeed = useRef<HTMLSpanElement>(null);
  const advice = useRef<HTMLParagraphElement>(null);
  const pads = useRef<HTMLDivElement>(null);

  const prompt = useGame((s) => s.prompt);
  const radio = useGame((s) => s.radio);
  const caption = useGame((s) => s.caption);
  const phase = useGame((s) => s.phase);
  const pad = useGame((s) => s.pad);
  const onPad = useGame((s) => s.onPad);
  const overhead = useGame((s) => s.overhead);
  const caught = useGame((s) => s.caught);
  const rings = useGame((s) => s.rings);
  const landing = useGame((s) => s.lastGrade);
  const strip = useSettings((s) => s.hud);
  const subtitles = useSettings((s) => s.subtitles);
  const byHand = useCockpit((s) => !s.auto) && phase === 'flying';
  const auto = useCockpit((s) => s.auto);
  // Until something has been read there is one line saying what all of this is for.
  const book = useLogbook();
  const hint = phase === 'landed' && !book.read.some(Boolean);
  useCockpit((s) => s.choice.destination); // The prompt names the next place.

  useEffect(() => {
    const tick = () => {
      // textContent, not setState. This runs 10 times a second forever.
      if (speed.current) speed.current.textContent = Math.abs(flight.speed * MS_TO_KT).toFixed(0);
      if (altitude.current) altitude.current.textContent = (flight.pos.y * M_TO_FT).toFixed(0);
      if (vspeed.current) {
        const fpm = Math.round((flight.vs * MS_TO_FPM) / 10) * 10;
        vspeed.current.textContent = `${fpm > 0 ? '+' : ''}${fpm}`;
      }
      if (!advice.current || !pads.current) return;
      const [next, words] = SAYS[coach(flight, PADS[useGame.getState().pad]) ?? 'on'];
      const [key, text] = advice.current.children;
      if (text.textContent !== words) {
        key.textContent = next;
        text.textContent = words;
      }
      for (let i = 0; i < KEYS.length; i++) {
        const el = pads.current.children[i] as HTMLElement;
        el.dataset.next = String(KEYS[i].key === next);
        el.dataset.down = String(pushed(KEYS[i].key));
      }
    };
    tick();
    const id = setInterval(tick, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  // Reading, the settings and the start screen are different rooms.
  const stowed = phase === 'page' || phase === 'boot' || overhead;
  const next = destination();
  const here = TITLE[sectionAt(pad).id];
  const says = {
    READ: `Read ${here}`,
    NEXT: `${auto ? 'Fly to' : 'Take off for'} ${TITLE[sectionAt(next).id]}`,
    'OPEN NOW': `Open ${here} now`,
    AUTOPILOT: `Fly me to ${here}`,
    LAND: 'Land it for me',
  } as const;
  const kept = KEPT_AT[pad];

  return (
    <div className={stowed ? 'hud hud--stowed' : 'hud'} inert={stowed}>
      {strip && byHand && (
        <dl className="hud__strip">
          <div className="hud__item">
            <dt>Knots</dt>
            <dd>
              <span ref={speed}>0</span>
            </dd>
          </div>
          <div className="hud__item">
            <dt>Feet up</dt>
            <dd>
              <span ref={altitude}>0</span>
            </dd>
          </div>
          <div className="hud__item">
            <dt>Feet a minute</dt>
            <dd>
              <span ref={vspeed}>0</span>
            </dd>
          </div>
        </dl>
      )}

      {!RAILS && byHand && (
        <div className="hud__keys" ref={pads}>
          {KEYS.map(({ key, code, what }) => (
            <button
              key={key}
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                strike('keydown', code);
              }}
              onLostPointerCapture={() => strike('keyup', code)}
            >
              <kbd>{key}</kbd>
              {what}
            </button>
          ))}
        </div>
      )}

      {phase === 'flying' && rings > 0 && (
        <section className="hud__board" aria-label="Seen on the way">
          <h2>
            {here} <span>{caught} of {rings}</span>
          </h2>
          <ol>
            {kept.slice(0, rings).map((e, i) => (
              <li key={i}>
                {i < caught ? (
                  <button type="button" onClick={() => useGame.getState().open(e.section, e.item)}>
                    <strong>{e.name}</strong>
                    {e.note && <span>{e.note}</span>}
                  </button>
                ) : (
                  <i aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="hud__voice" role="status">
        {byHand && strip && (
          <p className="hud__coach" ref={advice}>
            <kbd>W</kbd>
            <span />
          </p>
        )}
        {radio !== null && (
          <p className="hud__radio">
            {landing && <strong>{landing.score}</strong>}
            {radio}
            {landing && (
              <span>
                {rings > 0 && `Rings ${caught} of ${rings}. `}Your best here {book.best[pad] ?? landing.score}
              </span>
            )}
          </p>
        )}
        {subtitles && caption !== null && <p className="hud__caption">{caption}</p>}
      </div>

      <div className="hud__foot">
        {hint && (
          <p className="hud__hint">
            This city is the portfolio, and each of its four helipads is a part of it. {RAILS ? 'Tap' : 'Click'} a line on the board to read it, or a name over the roofs to go there. Drag to look around.
          </p>
        )}
        {phase === 'flying' && (
          <p className="hud__bound">
            {auto ? 'Flying to' : 'You are flying to'} <strong>{here}</strong> <span>{HOLDS[pad]}</span>
          </p>
        )}
        {prompt !== null && (
          <button type="button" className="pill hud__prompt" onClick={() => press('Space')}>
            {says[prompt]}
            {!RAILS && <kbd>Space</kbd>}
            <i>
              <Arrow />
            </i>
          </button>
        )}
        {phase === 'landed' && onPad && prompt !== null && (
          <div className="hud__to">
            {prompt === 'NEXT' && (
              <button type="button" className="pill pill--less hud__prompt" onClick={() => useGame.getState().open(sectionAt(pad).id)}>
                Read {here} again
              </button>
            )}
            {PADS.map((_, i) => sectionAt(i)).map(
              (s) =>
                s.pad !== pad &&
                !(prompt === 'NEXT' && s.pad === next) && (
                  <button key={s.id} type="button" className="pill pill--less hud__prompt" onClick={() => flyTo(s.pad)}>
                    {TITLE[s.id]}
                    {hasRead(book, s.id) && <span>read</span>}
                  </button>
                ),
            )}
          </div>
        )}
        {phase === 'flying' && auto && !RAILS && (
          <button type="button" className="pill pill--less hud__prompt" onClick={() => useCockpit.setState(BY_HAND)}>
            Fly it yourself
          </button>
        )}
      </div>
    </div>
  );
}
