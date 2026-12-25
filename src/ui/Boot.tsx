import { useEffect, useRef, useState } from 'react';
import { loadAudio, startAudio } from '../audio/sound';
import { PROFILE } from '../content/portfolio';
import { RADIO } from '../content/radio';
import { RAILS } from '../device';
import { ENTRIES, written } from '../store/library';
import { useCockpit } from '../store/useCockpit';
import { BOOT_STAGES, useGame } from '../store/useGame';
import { Flaps } from './Flaps';
import { holdBehind, liftLoader, setLoaded } from './loader';
import { SkyChoices } from './ViewSwitcher';
import './boot.css';

/**
 * Who this is, over the city, with the aircraft going round above it.
 *
 * Two questions, a screen each. First whether to fly at all, or go straight to all of it on one
 * page. Then who flies, and under which sky, which changes behind the words as it is picked.
 * Whoever is flown starts with the first page open: they came to read. A phone has nothing to
 * fly with, and is not asked who does.
 *
 * The button is the gesture browsers want before any sound. The loader in `index.html` stands in
 * front of this until all of what comes after has been loaded, and gone through once: see
 * `scene/WarmUp.tsx`. From there on nothing has to be waited for.
 */
const WAYS = [
  { auto: false, name: 'FLY YOURSELF', what: 'It shows you how' },
  { auto: true, name: 'AUTOMATED', what: 'It flies, you read' },
] as const;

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
      {flying ? (
        <div className="boot__who" onKeyDown={(e) => e.key === 'Escape' && setFlying(false)}>
          <div className="boot__ways" role="group" aria-label="Who flies">
            {WAYS.filter((w) => w.auto || !RAILS).map((w, i) => (
              <button
                key={w.name}
                ref={i === 0 ? button : undefined}
                type="button"
                className="boot__enter"
                onClick={() => enter(w.auto)}
              >
                <strong>{RAILS ? 'START' : w.name}</strong>
                <span>{w.what}</span>
              </button>
            ))}
          </div>
          <div className="boot__sky" role="group" aria-label="Sky">
            <SkyChoices />
          </div>
        </div>
      ) : (
        <div className="boot__who">
          <h1 aria-label={name}>
            {/* Again once it can be seen. */}
            <Flaps key={String(ready)} text={name} />
          </h1>
          <p className="boot__role">{ENTRIES.about[0].note}</p>
          <p className="boot__summary">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
          <div className="boot__ways">
            <button ref={button} type="button" className="boot__enter" onClick={() => setFlying(true)}>
              <strong>FLY</strong>
              <span>See it from a helicopter</span>
            </button>
            <a className="boot__enter" href="/portfolio">
              <strong>PORTFOLIO</strong>
              <span>Straight to all of it, on one page</span>
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
