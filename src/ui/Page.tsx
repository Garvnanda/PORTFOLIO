import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { CHOICES } from '../content/cockpit';
import { EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SKILLS, type SectionId } from '../content/portfolio';
import { RAILS } from '../device';
import { PADS } from '../sim/pad';
import { INKS } from '../scene/instruments';
import { ENTRIES, sectionAt, written } from '../store/library';
import { flyTo, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { Flaps } from './Flaps';
import { Awards, ContactList, ProjectBody, SkillGroups, Timeline, TITLE, Words } from './parts';
import './page.css';

const TEXT_STEP = 0.14;

/**
 * What is kept at one of the four places, beside the place itself: the aircraft on its pad and
 * the terminal behind it go on living in what is left of the window, and `CameraRig` moves the
 * picture over to there. On a screen taller than it is wide the page is the whole screen.
 *
 * Until 2026-12-25 this lay on the main display in the cockpit. A display has a bezel, and two
 * thirds of the window were bezel.
 */
export function Page() {
  const open = useGame((s) => s.phase === 'page');
  return open ? <Reading /> : null;
}

function Reading() {
  const section = useGame((s) => s.section);
  const item = useGame((s) => s.item);
  const choice = useCockpit((s) => s.choice);
  const auto = useCockpit((s) => s.auto);
  const pad = useGame((s) => s.pad);
  const { open: go, close } = useGame.getState();
  const body = useRef<HTMLDivElement>(null);
  const before = pad > 0 ? sectionAt(pad - 1) : null;
  const after = pad < PADS.length - 1 ? sectionAt(pad + 1) : null;
  const title = TITLE[sectionAt(pad).id];

  // Each page starts at its top, or at the one of its parts that was asked for, and has the
  // keys: the arrows scroll it.
  useEffect(() => {
    body.current?.focus({ preventScroll: true });
    body.current?.scrollTo(0, 0);
    if (item > 0 || section === 'skills' || section === 'education') body.current?.querySelector('[data-marked="true"]')?.scrollIntoView();
  }, [section, item]);

  const onKeyDown = (e: KeyboardEvent) => {
    const onControl = e.target instanceof Element && e.target.closest('a, button, summary') !== null;
    if (e.key === 'Escape' || (e.key === ' ' && !onControl)) close();
    else if (e.key === 'ArrowLeft' && before) go(before.id);
    else if (e.key === 'ArrowRight' && after) go(after.id);
    else return;
    e.preventDefault();
  };

  const style = {
    '--ink': INKS[choice.ink],
    '--text': 1 + TEXT_STEP * CHOICES.textSize.indexOf(choice.textSize as (typeof CHOICES.textSize)[number]),
  } as CSSProperties;

  return (
    <article className="page" style={style} data-panel aria-labelledby="page-title" onKeyDown={onKeyDown}>
      <div className="page__body" ref={body} tabIndex={-1} key={pad}>
        <header className="page__head">
          <h1 id="page-title" aria-label={title}>
            <Flaps text={title} />
          </h1>
          <button type="button" onClick={close}>
            CLOSE {!RAILS && <kbd>SPACE</kbd>}
          </button>
        </header>
        <Content section={section} item={item} />
      </div>
      <footer className="page__foot">
        {before ? <button type="button" onClick={() => go(before.id)}>BACK TO {before.label}</button> : <span />}
        {after ? (
          <span>
            <button type="button" onClick={() => go(after.id)}>OPEN {after.label}</button>
            <button type="button" className="page__on" onClick={() => flyTo(pad + 1)}>
              {auto ? 'FLY' : 'FLY YOURSELF'} TO {after.label}
            </button>
          </span>
        ) : (
          <button type="button" className="page__on" onClick={close}>
            LOOK ROUND THE CITY
          </button>
        )}
      </footer>
    </article>
  );
}

function Content({ section, item }: { section: SectionId; item: number }) {
  const go = useGame.getState().open;
  // Two of the four hold two kinds of thing, one under the other.
  switch (section) {
    case 'about':
    case 'skills':
      return (
        <div className="about">
          <h2>{ENTRIES.about[0].name}</h2>
          <p className="role">{ENTRIES.about[0].note}</p>
          <p className="lead">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
          <Words of={PROFILE.about} />
          <p className="ways">
            <button type="button" onClick={() => go('projects')}>SEE THE PROJECTS</button>
            <button type="button" onClick={() => go('contact')}>GET IN TOUCH</button>
            {PROFILE.cv && <a href={PROFILE.cv} target="_blank" rel="noreferrer">OPEN THE CV</a>}
          </p>
          <h2 className="also">Hackathons</h2>
          <Awards onProject={(i) => go('projects', i)} />
          <h2 className="also">{TITLE.skills}</h2>
          <SkillGroups marked={section === 'skills' ? item : undefined} onProject={(i) => go('projects', i)} />
        </div>
      );
    case 'projects':
      return (
        <>
          <ol className="departures" aria-label="Projects">
            {ENTRIES.projects.map((p, i) => (
              <li key={i}>
                <button type="button" aria-current={i === item} onClick={() => go('projects', i)}>
                  <span>{i + 1}</span>
                  <strong>{p.name}</strong>
                  <em>{p.note}</em>
                  <span>{written(PROJECTS[i].year)}</span>
                </button>
              </li>
            ))}
          </ol>
          {PROJECTS.map((p, i) => (
            <section key={i} className="case" data-marked={i === item} aria-label={ENTRIES.projects[i].name}>
              <h2 aria-label={ENTRIES.projects[i].name}>
                <span aria-hidden="true">{i + 1}</span>
                <span>
                  <Flaps text={ENTRIES.projects[i].name} />
                </span>
              </h2>
              {p.image && <img src={p.image} alt="" loading="lazy" />}
              <ProjectBody item={i} onSkill={(skill) => go('skills', Math.max(SKILLS.findIndex((g) => g.skills.includes(skill)), 0))} />
            </section>
          ))}
        </>
      );
    case 'experience':
    case 'education':
      return (
        <>
          <Timeline of={EXPERIENCE} kind="Job" marked={section === 'experience' ? item : undefined} />
          <h2 className="also">{TITLE.education}</h2>
          <Timeline of={EDUCATION} kind="Study" marked={section === 'education' ? item : undefined} />
        </>
      );
    case 'contact':
      return <ContactList />;
  }
}
