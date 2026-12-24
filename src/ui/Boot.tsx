import { useEffect, useRef, useState } from 'react';
import { loadAudio, startAudio } from '../audio/sound';
import { RADIO } from '../content/radio';
import { BOOT_STAGES, useGame, type BootStage } from '../store/useGame';
import './boot.css';

/**
 * Cold and dark, then a battery switch, then a self-test.
 *
 * The switch is the audio gesture browsers require, and the test is the loading
 * screen: each line is a real stage of the preload and only passes when that stage
 * has. The cockpit is already rendering underneath, so the dark lifting off it as
 * the lines pass is the avionics coming alive.
 */
const LABEL: Record<BootStage, string> = {
  airframe: 'AIRFRAME',
  site: 'LANDING SITE',
  terrain: 'TERRAIN DATABASE',
  audio: 'AUDIO PANEL',
  displays: 'DISPLAYS',
};

/** Lines never pass faster than this, or a warm cache makes the test a flicker. */
const LINE_MS = 420;
const READY_MS = 1100;

export function Boot() {
  const phase = useGame((s) => s.phase);
  const ready = useGame((s) => s.ready);
  const [battery, setBattery] = useState(false);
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
    if (!battery || !nextReady) return;
    const id = setTimeout(() => setPassed((n) => n + 1), LINE_MS);
    return () => clearTimeout(id);
  }, [battery, nextReady, passed]);

  const done = passed === BOOT_STAGES.length;
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => useGame.getState().setPhase('briefing'), READY_MS);
    return () => clearTimeout(id);
  }, [done]);

  // Kept for one fade after boot, then gone from the tree.
  const [gone, setGone] = useState(false);
  if (gone) return null;

  const lit = battery ? 0.25 + 0.75 * (passed / BOOT_STAGES.length) : 0;

  return (
    <section
      className={phase === 'boot' ? 'boot' : 'boot boot--out'}
      style={{ '--dark': (0.985 - 0.55 * lit).toFixed(3) } as React.CSSProperties}
      data-panel
      aria-label="Start-up"
      onTransitionEnd={(e) => {
        if (phase !== 'boot' && e.propertyName === 'opacity') setGone(true);
      }}
    >
      {!battery ? (
        <button
          ref={button}
          type="button"
          className="boot__battery"
          onClick={() => {
            startAudio();
            setBattery(true);
          }}
        >
          <span className="boot__guard" aria-hidden="true">
            <span className="boot__lever" />
          </span>
          <span className="boot__label">BATTERY</span>
          <span className="boot__state">OFF — PRESS TO SWITCH ON</span>
        </button>
      ) : (
        <div className="boot__test" role="status">
          <ol>
            {BOOT_STAGES.slice(0, passed + 1).map((stage, i) => (
              <li key={stage} data-pass={i < passed}>
                <span>{LABEL[stage]}</span>
                <span>{i < passed ? 'PASS' : 'TEST'}</span>
              </li>
            ))}
          </ol>
          {done && <p className="boot__ready">READY FOR DEPARTURE</p>}
        </div>
      )}
    </section>
  );
}
