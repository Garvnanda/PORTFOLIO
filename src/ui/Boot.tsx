import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { loadAudio, startAudio } from '../audio/sound';
import { AWARDS_LINE, CONTACT, PROFILE } from '../content/portfolio';
import { RADIO } from '../content/radio';
import { SEATS, STORY, WAYS, type Way } from '../content/story';
import { RAILS } from '../device';
import { cardAt, over } from '../scene/ribbon';
import { leave, makeRoom, repaint, stage, turnTo } from '../scene/stage';
import { VIEW_ORDER } from '../scene/views';
import { ENTRIES, written } from '../store/library';
import { fill, HOW_MANY } from '../store/pilot';
import { useCockpit } from '../store/useCockpit';
import { BOOT_STAGES, useGame } from '../store/useGame';
import { TIMES, useSettings, type Time } from '../store/useSettings';
import { holdBehind, liftLoader, setLoaded } from './loader';
import { HowToFly } from './Keys';
import { Sky } from './Menu';
import { SPELLED } from './parts';
import { SeatPicture } from './Seats';
import { Arrow, Word } from './Word';
import './page.css';
import './boot.css';

/**
 * A studio, drawn by `scene/Studio.tsx`: the owner's name across all of the window, and the
 * helicopter in front of it. Here is what is written round that, and what can be pressed.
 *
 * First whether to fly at all, or go straight to all of it on one page. Whoever flies is told the
 * story on a sheet beside the helicopter: what this is and what there is to do, then where to
 * watch it from, then who holds the stick. A phone has nothing to fly with, and is not asked that.
 * The arrows send the helicopter off and bring it back in another colour, for another hour of the
 * day, and the city will have both.
 *
 * The last button is the gesture browsers want before any sound. The loader in `index.html` stands
 * in front of this until all of what comes after has been loaded, and gone through once: see
 * `scene/WarmUp.tsx`. From there on nothing has to be waited for.
 */
const STEPS = ['home', 'story', 'seat', 'pilot'] as const;
type Step = (typeof STEPS)[number];
const TITLES: Readonly<Record<Exclude<Step, 'home'>, string>> = { story: 'The story', seat: 'Your view', pilot: 'Who flies' };
const SHEETS = RAILS ? 2 : 3;
const TEXT = { '--text': 1 } as CSSProperties;

/** Only where nothing that is written, or can be pressed, is in front of it. */
const cardUnder = (e: MouseEvent): string | null => {
  if (e.target === e.currentTarget && stage.camera) return cardAt((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2, stage.camera);
  over.card = -1;
  return null;
};

export function Boot() {
  const phase = useGame((s) => s.phase);
  const done = useGame((s) => Object.values(s.ready).filter(Boolean).length / BOOT_STAGES.length);
  const ready = done === 1;
  const [step, setStep] = useState<Step>('home');
  const sheet = step === 'home' ? 0 : STEPS.indexOf(step);
  const go = (by: number) => setStep(STEPS[Math.max(STEPS.indexOf(step) + by, 0)]);
  const chosen = useGame((s) => s.chosen);
  const button = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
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
    body.current?.scrollTo(0, 0);
  }, [step, ready]);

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
  useEffect(() => makeRoom(sheet > 0), [sheet]);

  const [leaving, setLeaving] = useState(false);
  const enter = ({ auto, arrows }: Way) => {
    startAudio();
    setLeaving(true);
    leave(() => {
      useCockpit.setState({ auto, arrows });
      const { enter: sitDown, choose } = useGame.getState();
      sitDown();
      choose(chosen);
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
        if (e.key === 'ArrowRight' && !sheet) next(1);
        else if (e.key === 'ArrowLeft' && !sheet) next(-1);
        else if (e.key === 'Escape' && sheet) go(-1);
      }}
      // The cards going by behind all this.
      onPointerMove={(e) => (e.currentTarget.style.cursor = cardUnder(e) ? 'pointer' : '')}
      onClick={(e) => {
        const leads = cardUnder(e);
        if (leads) window.location.assign(leads);
      }}
    >
      <h1>{name}</h1>
      {step === 'home' ? (
        <>
          <nav className="boot__top" aria-label="Elsewhere">
            {CONTACT.filter((c) => c.href.startsWith('https:')).map((c) => (
              <a key={c.label} href={c.href}>
                {SPELLED[c.label] ?? c.label}
              </a>
            ))}
            {PROFILE.cv && <a href={PROFILE.cv}>CV</a>}
          </nav>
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
          </div>
          <div className="boot__foot">
            <div>
              <p className="boot__role">
                {ENTRIES.about[0].note}
                <a href="/portfolio#awards">{AWARDS_LINE}</a>
              </p>
              <button ref={button} type="button" className="pill boot__enter" onClick={() => go(1)}>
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
        </>
      ) : (
        <article className="page boot__sheet" style={TEXT} aria-labelledby="sheet-title">
          <div className="page__body" ref={body} key={step}>
            <header className="page__head">
              <h2 id="sheet-title" aria-label={TITLES[step]}>
                <Word text={TITLES[step]} />
              </h2>
            </header>
            {step === 'story' && (
              <>
                <p className="lead">{STORY.lead}</p>
                <p className="boot__why">{fill(STORY.why, { name })}</p>
                <ol className="boot__todo">
                  {STORY.todo.map((t) => (
                    <li key={t.what}>
                      <h3>{t.what}</h3>
                      <p>{fill(t.how, { controls: HOW_MANY })}</p>
                    </li>
                  ))}
                </ol>
                <p>{STORY.end}</p>
              </>
            )}
            {step === 'seat' && (
              <>
                <p className="lead">Where do you want to watch from? You can change it at any time.</p>
                <div className="boot__seats" role="radiogroup" aria-label="View">
                  {VIEW_ORDER.map((id) => (
                    <button key={id} type="button" role="radio" aria-checked={chosen === id} onClick={() => useGame.setState({ chosen: id })}>
                      <SeatPicture of={id} />
                      <strong>{SEATS[id].name}</strong>
                      <span>{SEATS[id].what}</span>
                    </button>
                  ))}
                </div>
                <Sky />
              </>
            )}
            {step === 'pilot' && (
              <>
                <p className="lead">Last question, and then we go.</p>
                <div className="boot__ways">
                  {WAYS.map((w, i) => (
                    <button key={w.id} ref={i === 0 ? button : undefined} type="button" className="card" onClick={() => enter(w)}>
                      <strong>{w.name}</strong>
                      <span>{w.what}</span>
                      <i>
                        <Arrow />
                      </i>
                    </button>
                  ))}
                </div>
                <h3 className="boot__if">If you fly</h3>
                <HowToFly />
              </>
            )}
          </div>
          <footer className="page__foot">
            <button type="button" className="pill pill--less" onClick={() => go(-1)}>
              Back
            </button>
            <span className="boot__at">
              {sheet} of {SHEETS}
            </span>
            {sheet < SHEETS ? (
              <button ref={button} type="button" className="pill page__on" onClick={() => go(1)}>
                Next
                <i>
                  <Arrow />
                </i>
              </button>
            ) : RAILS ? (
              <button ref={button} type="button" className="pill page__on" onClick={() => enter(WAYS[0])}>
                Start
                <i>
                  <Arrow />
                </i>
              </button>
            ) : (
              <span />
            )}
          </footer>
        </article>
      )}
    </section>
  );
}
