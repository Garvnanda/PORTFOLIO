import { useEffect } from 'react';
import { ASK, TOUR } from '../content/discover';
import { mark } from '../scene/Cockpit';
import { lookAhead } from '../sim/look';
import { showRound, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import './tour.css';

/** ms to look at what it did, from further back, before the next one. */
const LOOK = 2600;

/**
 * First whether to at all: nobody has to sit through it to fly. Then shown round the cockpit. The head goes up to one control, the pilot says what it is for, and
 * the visitor works it: then it goes back, for what it did, and on to the next. Also the ring
 * round whatever is being pointed out, in this and by the menu, which `Cockpit` keeps in place.
 */
export function Tour() {
  const at = useCockpit((s) => s.tour);
  const done = useCockpit((s) => s.tour !== null && s.worked !== null && s.worked === TOUR[s.tour]?.id);
  const shown = useCockpit((s) => s.shown);
  const away = useGame((s) => s.phase === 'page' || s.phase === 'boot' || s.overhead);
  const seated = useGame((s) => s.view === 'first');

  // In the air it is held for this. Not any more, or never: somebody has taken the stick.
  const held = useCockpit((s) => s.hold);
  const flying = useGame((s) => s.phase === 'flying') && !held;

  // Gone off to read something, to look from outside or to fly: that is the end of it.
  useEffect(() => {
    if (at !== null && (away || !seated || flying)) showRound(null);
  }, [at, away, seated, flying]);
  useEffect(() => {
    if (at === null) return;
    const enough = (e: KeyboardEvent) => e.key === 'Escape' && showRound(null);
    addEventListener('keydown', enough);
    return () => removeEventListener('keydown', enough);
  }, [at]);
  useEffect(() => {
    if (at === null || !done) return;
    if (at === TOUR.length - 1) return showRound(null);
    lookAhead();
    const next = setTimeout(() => showRound(at + 1), LOOK);
    return () => clearTimeout(next);
  }, [at, done]);

  return (
    <>
      <div ref={mark} className="mark" data-on="false" aria-hidden="true" key={shown?.id}>
        <i />
      </div>
      {at === -1 && !away && (
        <section className="tour" role="dialog" aria-label="The cockpit">
          <p>{ASK.says.replace('{count}', String(TOUR.length))}</p>
          <div>
            <button type="button" className="pill pill--less" onClick={() => showRound(null)}>
              {ASK.no}
            </button>
            <button type="button" className="pill" onClick={() => showRound(0)}>
              {ASK.yes}
            </button>
          </div>
        </section>
      )}
      {at !== null && at >= 0 && !away && (
        <section className="tour" role="dialog" aria-label="Round the cockpit">
          <p key={at} aria-live="polite">
            <strong>{TOUR[at].name}</strong>
            {TOUR[at].says}
          </p>
          <div>
            <button type="button" className="pill pill--less" onClick={() => showRound(null)}>
              Skip
            </button>
            <span>
              {at + 1} of {TOUR.length}
            </span>
            <button type="button" className="pill" onClick={() => showRound(at + 1)}>
              {at + 1 < TOUR.length ? 'Next' : 'Done'}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
