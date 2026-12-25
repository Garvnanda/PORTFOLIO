import { useEffect, useRef } from 'react';
import { PILOT } from '../content/story';
import { AWARDS_LINE, SECTIONS } from '../content/portfolio';
import { RAILS } from '../device';
import { press } from '../sim/input';
import { PADS } from '../sim/pad';
import { flight } from '../sim/state';
import { HOLDS, sectionAt } from '../store/library';
import { destination, goTo, showRound, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { Keys, spell } from './Keys';
import { TITLE } from './parts';
import { Arrow } from './Word';
import './hud.css';

/**
 * As little as there can be in front of a city: what can be done just now, always in the same
 * corner, and what the pilot is saying. On the ground that is a question, what next, and flying by
 * hand it is the keys. The numbers are for whoever asks for them in the menu.
 *
 * They are written straight to the DOM on a 10Hz interval, not through React state and not per
 * frame. Nobody can read a digit that changes 60 times a second, and rendering one costs frames
 * that the flight model wants. The rest changes a handful of times per session, which is
 * exactly what zustand is for.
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
  const caption = useGame((s) => s.caption);
  const phase = useGame((s) => s.phase);
  const pad = useGame((s) => s.pad);
  const overhead = useGame((s) => s.overhead);
  const strip = useSettings((s) => s.hud);
  const subtitles = useSettings((s) => s.subtitles);
  const auto = useCockpit((s) => s.auto);
  const touring = useCockpit((s) => s.tour !== null);
  const keys = useSettings((s) => s.keys);
  const numbers = strip && !auto && phase === 'flying';

  useEffect(() => {
    if (!numbers) return;
    const tick = () => {
      // textContent, not setState. This runs 10 times a second for as long as they are up.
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
  }, [numbers]);

  // Reading, the menu and the start screen are different rooms.
  const stowed = phase === 'page' || phase === 'boot' || overhead;
  const here = TITLE[sectionAt(pad).id];
  const byHand = phase === 'flying' && !auto;

  return (
    <div className={stowed ? 'hud hud--stowed' : 'hud'} inert={stowed}>
      {numbers && (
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

      <div className="hud__voice" role="status">
        {subtitles && !touring && caption !== null && <p key={caption}><span>{spell(caption)}</span></p>}
      </div>

      <div className="hud__foot">
        {phase === 'landed' && prompt !== null && !touring && <Choices key={pad} />}
        {phase === 'flying' && auto && (
          <>
            <button type="button" className="pill hud__prompt" onClick={() => press('Space')}>
              Open {here} now
              <i>
                <Arrow />
              </i>
            </button>
            {!RAILS && (
              <button type="button" className="pill pill--less hud__prompt" onClick={() => useCockpit.setState({ auto: false, hold: false })}>
                Fly it myself
              </button>
            )}
          </>
        )}
        {byHand && !touring && !RAILS && (keys ? (
          <section className="card-hud" aria-label="The keys it is flown with">
            <Keys said={caption ?? ''} />
            <button type="button" className="space" onClick={() => press('Space')}>
              <kbd>Space</kbd>
              {prompt === 'LAND' ? 'Set it down for me' : `Fly me to ${here}`}
            </button>
            <p>
              Let go and it hovers.
              <button type="button" onClick={() => useSettings.setState({ keys: false })}>Hide</button>
            </p>
          </section>
        ) : (
          <button type="button" className="pill pill--less hud__prompt" onClick={() => useSettings.setState({ keys: true })}>
            Keys
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * What next, asked on every landing and before the first take-off: explore what is kept here, or
 * go on to another of the four. Space is the first of them, whichever that is.
 */
function Choices() {
  const { pad, onPad } = useGame.getState();
  const prompt = useGame((s) => s.prompt);
  const seated = useGame((s) => s.view === 'first');
  const auto = useCockpit((s) => s.auto);
  const untouched = useLogbook((s) => s.tried.length === 0);
  const read = useLogbook((s) => s.read);
  useCockpit((s) => s.choice.destination); // It says where Space goes.
  const explored = prompt === 'NEXT';
  const to = explored ? destination() : pad;
  const id = sectionAt(pad).id;
  const says = { READ: 'to explore this helipad', NEXT: `to ${auto ? 'fly to' : 'take off for'} ${TITLE[sectionAt(to).id]}`, AUTOPILOT: `to be flown to ${TITLE[id]}` };
  const what = says[prompt as keyof typeof says] ?? '';
  return (
    <section className="card-hud choices" aria-label="What next">
      <p>{onPad ? 'You are at' : PILOT.roof}</p>
      {onPad && <h2>{TITLE[id]}</h2>}
      {onPad && <p className="choices__what">{id === 'awards' ? AWARDS_LINE : HOLDS[pad]}</p>}
      <button type="button" className="choices__first" onClick={() => press('Space')}>
        {RAILS ? <span>{what.slice(3)}</span> : <span>Press <kbd>Space</kbd> {what}</span>}
        <Arrow />
      </button>
      <h3>{explored ? 'Or' : 'Or go straight to'}</h3>
      <ul>
        {explored && (
          <li>
            <button type="button" onClick={() => goTo(pad)}>Explore it again</button>
          </li>
        )}
        {PADS.map((_, i) => i !== pad && i !== to && (
          <li key={i}>
            <button type="button" onClick={() => goTo(i)}>
              {TITLE[sectionAt(i).id]}
              {read[SECTIONS.indexOf(sectionAt(i))] && <em>explored</em>}
            </button>
          </li>
        ))}
        {/* Until something in the cockpit has been tried, nobody knows that it can be. */}
        {seated && untouched && !RAILS && (
          <li>
            <button type="button" onClick={() => showRound()}>Show me the cockpit</button>
          </li>
        )}
      </ul>
      {!auto && !RAILS && <p>Or hold <kbd>E</kbd> and lift off yourself.</p>}
    </section>
  );
}
