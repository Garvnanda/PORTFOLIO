import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { loadAudio, startAudio } from '../audio/sound';
import { CONTACT, PROFILE } from '../content/portfolio';
import { RADIO } from '../content/radio';
import { RAILS } from '../device';
import { over, projectAt } from '../scene/ribbon';
import { leave, repaint, say, stage, turnTo } from '../scene/stage';
import { ENTRIES, written } from '../store/library';
import { useCockpit } from '../store/useCockpit';
import { BOOT_STAGES, useGame } from '../store/useGame';
import { TIMES, useSettings, type Time } from '../store/useSettings';
import { holdBehind, liftLoader, setLoaded } from './loader';
import { SkyChoices } from './ViewSwitcher';
import { SPELLED } from './parts';
import { Arrow } from './Word';
import './boot.css';

/**
 * A studio, drawn by `scene/Studio.tsx`: the owner's name across all of the window, and the
 * helicopter in front of it. Here is what is written round that, and what can be pressed.
 *
 * Two questions, a screen each. First whether to fly at all, or go straight to all of it on one
 * page. Then who flies. The arrows send the helicopter off and bring it back in another colour,
 * for another hour of the day, and the city will have both. Whoever is flown starts with the
 * first page open: they came to read. A phone has nothing to fly with, and is not asked who does.
 *
 * The button is the gesture browsers want before any sound. The loader in `index.html` stands in
 * front of this until all of what comes after has been loaded, and gone through once: see
 * `scene/WarmUp.tsx`. From there on nothing has to be waited for.
 */
const WAYS = [
  { auto: false, name: 'Fly yourself', what: 'It shows you how' },
  { auto: true, name: 'Automated', what: 'It flies, you read' },
] as const;

/** Only where nothing that is written, or can be pressed, is in front of it. */
const cardUnder = (e: MouseEvent): number =>
  e.target === e.currentTarget && stage.camera ? projectAt((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2, stage.camera) : (over.card = -1);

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
    // The ring round it is for whoever then uses the keyboard, and comes with the next key.
    if (ready) button.current?.focus({ focusVisible: false } as FocusOptions);
  }, [flying, ready]);

  const time = useSettings((s) => s.time);
  const [hour, setHour] = useState(time);
  const turn = (to: Time, way: 1 | -1) => {
    setHour(to);
    turnTo(to, way);
  };
  const next = (way: 1 | -1) => turn(TIMES[(TIMES.indexOf(hour) + way + TIMES.length) % TIMES.length], way);
  // LIVE sets it too. The first time round it is the coat of paint for the hour it was left at.
  useEffect(() => {
    if (time === stage.hour || phase !== 'boot') repaint(time);
    else turn(time, 1);
  }, [time]);
  // The name while asking whether to fly, and the hour when it is about flying.
  useEffect(() => say(flying ? 1 + TIMES.indexOf(hour) : 0), [flying, hour]);

  const [leaving, setLeaving] = useState(false);
  const enter = (auto: boolean) => {
    startAudio();
    setLeaving(true);
    leave(() => {
      useCockpit.setState({ auto });
      const game = useGame.getState();
      game.enter();
      if (auto) game.open('about');
    });
  };

  if (leaving && phase !== 'boot') return null;

  return (
    <section
      className={leaving ? 'boot boot--out' : 'boot'}
      data-ready={ready}
      // What has been chosen is chosen: no key and no click any more.
      inert={leaving}
      data-panel
      aria-label="Start"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') next(1);
        else if (e.key === 'ArrowLeft') next(-1);
        else if (e.key === 'Escape') setFlying(false);
      }}
      // The cards going by behind all this.
      onPointerMove={(e) => (e.currentTarget.style.cursor = cardUnder(e) < 0 ? '' : 'pointer')}
      onClick={(e) => {
        const project = cardUnder(e);
        if (project >= 0) window.location.assign(`/portfolio#project-${project + 1}`);
      }}
    >
      <h1>{name}</h1>
      {flying ? (
        <button type="button" className="boot__back" onClick={() => setFlying(false)}>
          <Arrow back />
          Back
        </button>
      ) : (
        <nav className="boot__top" aria-label="Elsewhere">
          {CONTACT.filter((c) => c.href.startsWith('https:')).map((c) => (
            <a key={c.label} href={c.href}>
              {SPELLED[c.label] ?? c.label}
            </a>
          ))}
          {PROFILE.cv && <a href={PROFILE.cv}>CV</a>}
        </nav>
      )}
      <div className="boot__turn" role="group" aria-label="Hour of the day">
        <button type="button" aria-label="The hour before" onClick={() => next(-1)}>
          <Arrow back />
        </button>
        <span key={hour} aria-live="polite">
          {hour}
        </span>
        <button type="button" aria-label="The next hour" onClick={() => next(1)}>
          <Arrow />
        </button>
        {flying && (
          <div className="boot__sky" role="group" aria-label="Weather">
            <SkyChoices hours={false} />
          </div>
        )}
      </div>
      {flying ? (
        <div className="boot__foot" key="who">
          {WAYS.filter((w) => w.auto || !RAILS).map((w, i) => (
            <button key={w.name} ref={i === 0 ? button : undefined} type="button" className="pill boot__enter" onClick={() => enter(w.auto)}>
              <strong>{RAILS ? 'Start' : w.name}</strong>
              <i>
                <Arrow />
              </i>
              <span>{w.what}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="boot__foot" key="whether">
          <div>
            <p className="boot__role">{ENTRIES.about[0].note}</p>
            <button ref={button} type="button" className="pill boot__enter" onClick={() => setFlying(true)}>
              <strong>Fly</strong>
              <i>
                <Arrow />
              </i>
            </button>
          </div>
          <div>
            <p className="boot__summary">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
            <a className="pill boot__enter" href="/portfolio">
              <strong>Portfolio</strong>
              <i>
                <Arrow />
              </i>
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
