import { useEffect, useRef } from 'react';
import { ASK } from '../content/discover';
import { PLACES } from '../content/portfolio';
import { RAILS } from '../device';
import { press } from '../sim/input';
import { flight } from '../sim/state';
import { destination, showRound, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import { Tools } from './Tools';
import { Arrow } from './Word';
import './hud.css';

/**
 * As little as there can be in front of a city: the one thing there is to do here, what the
 * pilot is saying, and in the other corner the few things people reach for. The numbers are for whoever asks for them in the menu.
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
  const seated = useGame((s) => s.view === 'first');
  const overhead = useGame((s) => s.overhead);
  const strip = useSettings((s) => s.hud);
  const subtitles = useSettings((s) => s.subtitles);
  const auto = useCockpit((s) => s.auto);
  const touring = useCockpit((s) => s.tour !== null);
  useCockpit((s) => s.choice.destination); // The prompt names the next place.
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
  const here = PLACES[pad];
  const says = {
    READ: RAILS ? 'Explore this helipad' : <span>Press <kbd>Space</kbd> to explore this helipad</span>,
    NEXT: `${auto ? 'Fly to' : 'Take off for'} ${PLACES[destination()]}`,
    'OPEN NOW': `Open ${here} now`,
    AUTOPILOT: `Fly me to ${here}`,
    LAND: 'Set it down for me',
  };
  // In the middle of the air it is an offer nobody has asked for. Space still takes it.
  const offered = prompt !== null && !touring && !(phase === 'flying' && prompt === 'AUTOPILOT');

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
        {subtitles && !touring && caption !== null && <p key={caption}><span>{caption}</span></p>}
      </div>

      <div className="hud__foot">
        {offered && (
          <button type="button" className="pill hud__prompt" onClick={() => press('Space')}>
            {says[prompt]}
            <i>
              <Arrow />
            </i>
          </button>
        )}
        {seated && !touring && !RAILS && (
          <button type="button" className="pill pill--less hud__prompt" onClick={() => showRound()}>
            {ASK.later}
          </button>
        )}
      </div>
      {!touring && <Tools />}
    </div>
  );
}
