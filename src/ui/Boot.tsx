import { useEffect, useRef, useState } from 'react';
import { loadAudio, startAudio } from '../audio/sound';
import { PROFILE } from '../content/portfolio';
import { RADIO } from '../content/radio';
import { RAILS } from '../device';
import { ENTRIES, written } from '../store/library';
import { useCockpit } from '../store/useCockpit';
import { BOOT_STAGES, useGame } from '../store/useGame';
import { holdBehind, liftLoader, setLoaded } from './loader';
import { SkyChoices } from './ViewSwitcher';
import './boot.css';

/**
 * Whose site it is stands in the city, in lit letters across a bridge (`scene/NameSign.tsx`),
 * and is only said here for whoever cannot see it. Under the picture is a strip of signs, like
 * the ones over the way out of an airport: what this is on the left, and where to go on the right.
 *
 * Two questions, a strip each. First whether to fly at all, or go straight to all of it on one
 * page. Then who flies, and under which sky, which changes behind the strip as it is picked.
 * Whoever is flown starts with the first page open: they came to read. A phone has nothing to
 * fly with, and is not asked who does.
 *
 * The button is the gesture browsers want before any sound. The loader in `index.html` stands in
 * front of this until all of what comes after has been loaded, and gone through once: see
 * `scene/WarmUp.tsx`. From there on nothing has to be waited for.
 */
const WAYS = [
  { auto: false, name: 'Fly yourself', what: 'It shows you how' },
  { auto: true, name: 'Automated', what: 'It flies, you read' },
] as const;

/** As on any sign: ahead and up, or this way. */
const Arrow = ({ up = false }: { up?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={up ? { rotate: '-45deg' } : undefined}>
    <path d="M2 12H21M12.5 3.5L21 12L12.5 20.5" />
  </svg>
);

export function Boot() {
  const phase = useGame((s) => s.phase);
  const done = useGame((s) => Object.values(s.ready).filter(Boolean).length / BOOT_STAGES.length);
  const ready = done === 1;
  const [flying, setFlying] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const name = ENTRIES.about[0].name;

  useEffect(() => {
    const voices = RADIO.flatMap((r) => [r.briefing, r.cleared, r.shortFinal]).flatMap((l) => l.audio ?? []);
    void loadAudio(voices).then(() => useGame.getState().markReady('audio'));
  }, []);

  // The last fifth is the rehearsal, which counts for itself.
  useEffect(() => {
    if (ready) liftLoader();
    else setLoaded(done * 0.8);
    holdBehind(!ready);
    return () => holdBehind(false);
  }, [done, ready]);

  useEffect(() => {
    if (ready) button.current?.focus();
  }, [flying, ready]);

  const enter = (auto: boolean) => {
    startAudio();
    useCockpit.setState({ auto });
    const game = useGame.getState();
    game.enter();
    if (auto) game.open('about');
  };

  // Kept for one fade after boot, then gone from the tree.
  const [gone, setGone] = useState(false);
  if (gone) return null;

  return (
    <section
      className={phase === 'boot' || !ready ? 'boot' : 'boot boot--out'}
      data-ready={ready}
      data-panel
      aria-label="Start"
      onTransitionEnd={(e) => {
        if (ready && phase !== 'boot' && e.target === e.currentTarget && e.propertyName === 'opacity') setGone(true);
      }}
    >
      <h1>{name}</h1>
      {flying ? (
        <div className="boot__strip" onKeyDown={(e) => e.key === 'Escape' && setFlying(false)}>
          <div className="boot__sky" role="group" aria-label="Sky">
            <SkyChoices />
          </div>
          {WAYS.filter((w) => w.auto || !RAILS).map((w, i) => (
            <button key={w.name} ref={i === 0 ? button : undefined} type="button" className="boot__enter" onClick={() => enter(w.auto)}>
              <strong>{RAILS ? 'Start' : w.name}</strong>
              <span>{w.what}</span>
              <Arrow up />
            </button>
          ))}
        </div>
      ) : (
        <div className="boot__strip">
          <div className="boot__about">
            <p>{ENTRIES.about[0].note}</p>
            <p>{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
          </div>
          <button ref={button} type="button" className="boot__enter" onClick={() => setFlying(true)}>
            <strong>Fly</strong>
            <span>See it from a helicopter</span>
            <Arrow up />
          </button>
          <a className="boot__enter" href="/portfolio">
            <strong>Portfolio</strong>
            <span>All of it on one page</span>
            <Arrow />
          </a>
        </div>
      )}
    </section>
  );
}
