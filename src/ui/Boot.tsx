import { useEffect, useRef, useState } from 'react';
import { loadAudio, startAudio } from '../audio/sound';
import { PROFILE } from '../content/portfolio';
import { RADIO } from '../content/radio';
import { RAILS } from '../device';
import { ENTRIES, written } from '../store/library';
import { useCockpit } from '../store/useCockpit';
import { BOOT_STAGES, useGame, type BootStage } from '../store/useGame';
import './boot.css';

/**
 * Who this is, before anything else, with the cockpit waiting in the dark behind the words.
 *
 * The one question is who flies. Either answer gets to everything there is, and it can be
 * changed at any time. A phone has nothing to fly with, and is not asked.
 *
 * The button is the gesture browsers want before any sound, and the self-test after it is
 * the loading screen: each line is a real stage of the preload and only passes when that
 * stage has. While somebody reads the first screen most of it has already happened.
 */
const LABEL: Record<BootStage, string> = {
  airframe: 'AIRFRAME',
  site: 'HELIPADS',
  terrain: 'CITY',
  audio: 'AUDIO PANEL',
  displays: 'DISPLAYS',
};

const WAYS = [
  { auto: true, name: 'AUTO DRIVE', what: 'Sit back. It flies you there and lands, you look around and read.' },
  { auto: false, name: 'MANUAL', what: 'You fly it. Six keys, and it tells you which one is next.' },
] as const;

/** Long enough to be seen to happen, short enough not to be waited for. */
const LINE_MS = 130;
const READY_MS = 260;

export function Boot() {
  const phase = useGame((s) => s.phase);
  const ready = useGame((s) => s.ready);
  const [entered, setEntered] = useState(false);
  const [passed, setPassed] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const voices = RADIO.flatMap((r) => [r.briefing, r.cleared, r.shortFinal]).flatMap((l) => l.audio ?? []);
    void loadAudio(voices).then(() => useGame.getState().markReady('audio'));
  }, []);

  useEffect(() => button.current?.focus(), []);

  // One line at a time, each waiting for both its turn and its stage.
  const next = BOOT_STAGES[passed];
  const nextReady = next !== undefined && ready[next];
  useEffect(() => {
    if (!entered || !nextReady) return;
    const id = setTimeout(() => setPassed((n) => n + 1), LINE_MS);
    return () => clearTimeout(id);
  }, [entered, nextReady, passed]);

  const done = passed === BOOT_STAGES.length;
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => useGame.getState().setPhase('landed'), READY_MS);
    return () => clearTimeout(id);
  }, [done]);

  // Kept for one fade after boot, then gone from the tree.
  const [gone, setGone] = useState(false);
  if (gone) return null;

  return (
    <section
      className={phase === 'boot' ? 'boot' : 'boot boot--out'}
      data-panel
      aria-label="Start"
      onTransitionEnd={(e) => {
        if (phase !== 'boot' && e.propertyName === 'opacity') setGone(true);
      }}
    >
      <div className="boot__who">
        <h1>{ENTRIES.about[0].name}</h1>
        <p className="boot__role">{ENTRIES.about[0].note}</p>
        <p className="boot__summary">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
        <p className="boot__how">The portfolio is a city with four helipads: about, projects, experience, contact. Fly to one, land, and read what is kept there.</p>
        {!entered ? (
          <div className="boot__ways">
            {WAYS.filter((w) => w.auto || !RAILS).map((w) => (
              <button
                key={w.name}
                ref={w.auto ? button : undefined}
                type="button"
                className="boot__enter"
                onClick={() => {
                  startAudio();
                  useCockpit.setState({ auto: w.auto });
                  setEntered(true);
                }}
              >
                <strong>{RAILS ? 'START' : w.name}</strong>
                <span>{w.what}</span>
              </button>
            ))}
            <a href="/portfolio">READ IT AS A PLAIN PAGE</a>
          </div>
        ) : (
          <ol className="boot__test" role="status">
            {BOOT_STAGES.slice(0, passed + 1).map((stage, i) => (
              <li key={stage} data-pass={i < passed}>
                <span>{LABEL[stage]}</span>
                <span>{i < passed ? 'PASS' : 'TEST'}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
