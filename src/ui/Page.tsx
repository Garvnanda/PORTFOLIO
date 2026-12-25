import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { CHOICES } from '../content/cockpit';
import { EDUCATION, EXPERIENCE, PROFILE, SKILLS, type SectionId } from '../content/portfolio';
import { RAILS } from '../device';
import { PADS } from '../sim/pad';
import { MAIN_SCREEN } from '../scene/aircraft';
import { INKS } from '../scene/instruments';
import { FILL_HEIGHT, FILL_WIDTH } from '../scene/PageCamera';
import { ENTRIES, sectionAt, written } from '../store/library';
import { flyTo, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { ContactList, ProjectBody, SkillGroups, Timeline, TITLE, Words } from './parts';
import './page.css';

/** The display's own share of the frame: see `readDistance` in PageCamera. */
const ASPECT = MAIN_SCREEN.w / MAIN_SCREEN.h;
const TEXT_STEP = 0.18;

/**
 * What is kept at one of the four places, as real text: selectable, crisp, and there for a screen reader.
 *
 * It appears once the camera has stopped square on to the main display, laid over it to the
 * pixel, and goes the moment the camera leaves. While anything moves, what is on the panel
 * is the panel's own texture, so the page can never trail behind the aircraft. On a screen
 * taller than it is wide it is simply the whole screen.
 */
export function Page() {
  const open = useGame((s) => s.phase === 'page' && s.reading);
  return open ? <Reading /> : null;
}

function Reading() {
  const section = useGame((s) => s.section);
  const item = useGame((s) => s.item);
  const choice = useCockpit((s) => s.choice);
  const pad = useGame((s) => s.pad);
  const { open: go, close } = useGame.getState();
  const body = useRef<HTMLDivElement>(null);
  const before = pad > 0 ? sectionAt(pad - 1) : null;
  const after = pad < PADS.length - 1 ? sectionAt(pad + 1) : null;

  // Each page starts at its top, and has the keys: the arrows scroll it.
  useEffect(() => {
    body.current?.focus({ preventScroll: true });
    body.current?.scrollTo(0, 0);
    body.current?.querySelector('[data-marked="true"]')?.scrollIntoView({ block: 'center' });
  }, [section, item]);

  const onKeyDown = (e: KeyboardEvent) => {
    const onControl = e.target instanceof Element && e.target.closest('a, button') !== null;
    if (e.key === 'Escape' || (e.key === ' ' && !onControl)) close();
    else if (e.key === 'ArrowLeft' && before) go(before.id);
    else if (e.key === 'ArrowRight' && after) go(after.id);
    else return;
    e.preventDefault();
  };

  const style = {
    '--ink': INKS[choice.ink],
    '--text': 1 + TEXT_STEP * CHOICES.textSize.indexOf(choice.textSize as (typeof CHOICES.textSize)[number]),
    '--wide': `min(${FILL_WIDTH * 100}cqw, ${FILL_HEIGHT * ASPECT * 100}cqh)`,
    '--aspect': ASPECT,
  } as CSSProperties;

  return (
    <div className="page-stage">
      <article className="page" style={style} data-panel aria-labelledby="page-title" onKeyDown={onKeyDown}>
        <header className="page__head">
          <h1 id="page-title">{TITLE[sectionAt(pad).id]}</h1>
          <button type="button" onClick={close}>
            {RAILS ? 'CLOSE' : 'SPACE: BACK TO THE COCKPIT'}
          </button>
        </header>
        <div className="page__body" ref={body} tabIndex={-1} key={pad}>
          <Content section={section} item={item} />
        </div>
        <footer className="page__foot">
          {before ? <button type="button" onClick={() => go(before.id)}>PREVIOUS: {before.label}</button> : <span />}
          {after && (
            <span>
              <button type="button" onClick={() => go(after.id)}>NEXT: {after.label}</button>
              <button type="button" onClick={() => flyTo(pad + 1)}>OR FLY THERE</button>
            </span>
          )}
        </footer>
      </article>
    </div>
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
          <h2 className="also">{TITLE.skills}</h2>
          <SkillGroups marked={section === 'skills' ? item : undefined} onProject={(i) => go('projects', i)} />
        </div>
      );
    case 'projects':
      return (
        <div className="work">
          <nav aria-label="Projects">
            <ol>
              {ENTRIES.projects.map((p, i) => (
                <li key={i}>
                  <button type="button" aria-current={i === item} onClick={() => go('projects', i)}>
                    <span>{i + 1}</span> {p.name}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <section key={item}>
            <h2>{ENTRIES.projects[item].name}</h2>
            <ProjectBody item={item} onSkill={(skill) => go('skills', Math.max(SKILLS.findIndex((g) => g.skills.includes(skill)), 0))} />
          </section>
        </div>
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
