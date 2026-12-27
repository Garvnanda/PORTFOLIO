import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { CHOICES } from '../content/cockpit';
import { EDUCATION, EXPERIENCE, OWN, PAGES, PLACES, PROFILE, PROJECTS, SKILLS, type SectionId } from '../content/portfolio';
import { RAILS } from '../device';
import { ENTRIES, padOf, pageOf, written } from '../store/library';
import { flyTo, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { Awards, ContactList, ProjectBody, SkillGroups, Timeline, TITLE, Words } from './parts';
import { Arrow, Word } from './Word';
import './page.css';

const TEXT_STEP = 0.14;
/** A page is called what the place is. How to get in touch is the second one at the last of them. */
const titleOf = (page: (typeof PAGES)[number]): string => (page === 'contact' ? TITLE.contact : PLACES[padOf(page)]);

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
  const page = pageOf(section);
  const before = PAGES[PAGES.indexOf(page) - 1];
  const after = PAGES[PAGES.indexOf(page) + 1];
  const title = titleOf(page);
  /** The last page is at the same place as the one before it: there is nowhere to fly to. */
  const flight = after && padOf(after) !== pad;

  // Each page starts at its top, or at the one of its parts that was asked for, and has the
  // keys: the arrows scroll it.
  useEffect(() => {
    body.current?.focus({ preventScroll: true });
    body.current?.scrollTo(0, 0);
    if (item > 0 || section !== pageOf(section)) body.current?.querySelector('[data-marked="true"]')?.scrollIntoView();
  }, [section, item]);

  const onKeyDown = (e: KeyboardEvent) => {
    const onControl = e.target instanceof Element && e.target.closest('a, button, summary') !== null;
    if (e.key === 'Escape' || (e.key === ' ' && !onControl)) close();
    else if (e.key === 'ArrowLeft' && before) go(before);
    else if (e.key === 'ArrowRight' && after) go(after);
    else return;
    e.preventDefault();
  };

  const style = {
    '--text': 1 + TEXT_STEP * CHOICES.textSize.indexOf(choice.textSize as (typeof CHOICES.textSize)[number]),
  } as CSSProperties;

  return (
    <article className="page" style={style} data-panel aria-labelledby="page-title" onKeyDown={onKeyDown}>
      <div className="page__body" ref={body} tabIndex={-1} key={page}>
        <header className="page__head">
          <h1 id="page-title" aria-label={title}>
            <Word text={title} />
          </h1>
          <button type="button" className="pill pill--less" onClick={close}>
            Close {!RAILS && <kbd>Space</kbd>}
          </button>
        </header>
        <Content section={section} item={OWN.some((s) => s.id === section) ? -1 : item} />
        {OWN.map((s) => s.pad !== null && pageOf(s.id) === page && (
          <section key={s.id} data-marked={section === s.id && item === 0}>
            <h2 className="also">{s.name}</h2>
            <Timeline of={s.entries} kind={s.name} marked={section === s.id ? item : undefined} />
          </section>
        ))}
      </div>
      <footer className="page__foot">
        {before ? <button type="button" className="pill pill--less" onClick={() => go(before)}>Back to {titleOf(before)}</button> : <span />}
        {after ? (
          <span>
            {flight && <button type="button" className="pill pill--less" onClick={() => go(after)}>Open {titleOf(after)}</button>}
            <button type="button" className="pill page__on" onClick={() => (flight ? flyTo(padOf(after)) : go(after))}>
              {!flight ? 'Open' : auto ? 'Fly to' : 'Fly yourself to'} {titleOf(after)}
              <i>
                <Arrow />
              </i>
            </button>
          </span>
        ) : (
          <button type="button" className="pill page__on" onClick={close}>
            Look round the city
            <i>
              <Arrow />
            </i>
          </button>
        )}
      </footer>
    </article>
  );
}

function Content({ section, item }: { section: SectionId; item: number }) {
  const go = useGame.getState().open;
  // Two of the four hold two kinds of thing, one under the other.
  switch (pageOf(section)) {
    case 'about':
      return (
        <div className="about">
          <h2>{ENTRIES.about[0].name}</h2>
          <p className="role">{ENTRIES.about[0].note}</p>
          <p className="lead">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
          <Words of={PROFILE.about} />
          <p className="ways">
            <button type="button" className="pill" onClick={() => go('projects')}>See the projects</button>
            <button type="button" className="pill pill--less" onClick={() => go('awards')}>See the achievements</button>
            <button type="button" className="pill pill--less" onClick={() => go('contact')}>Get in touch</button>
            {PROFILE.cv && <a className="pill pill--less" href={PROFILE.cv} target="_blank" rel="noreferrer">Open the CV</a>}
          </p>
          <h2 className="also">{TITLE.skills}</h2>
          <SkillGroups marked={section === 'skills' ? item : undefined} onProject={(i) => go('projects', i)} />
        </div>
      );
    case 'projects':
      return (
        <>
          <ol className="departures" aria-label="Projects">
            {ENTRIES.projects.map((p, i) => (
              <li key={i} className="card" style={{ '--letters': p.name.length } as CSSProperties}>
                <button type="button" aria-current={i === item} onClick={() => go('projects', i)}>
                  <em>{p.note.replace(/\.$/, '')}</em>
                  <strong>{p.name}</strong>
                </button>
              </li>
            ))}
          </ol>
          {PROJECTS.map((p, i) => (
            <section key={i} className="case card" data-marked={i === item} aria-label={ENTRIES.projects[i].name}>
              <h2 aria-label={ENTRIES.projects[i].name}>
                <Word text={ENTRIES.projects[i].name} />
              </h2>
              {p.image && <img src={p.image} alt="" loading="lazy" />}
              <ProjectBody item={i} onSkill={(skill) => go('skills', Math.max(SKILLS.findIndex((g) => g.skills.includes(skill)), 0))} />
            </section>
          ))}
        </>
      );
    case 'awards':
      return <Awards marked={item} onProject={(i) => go('projects', i)} />;
    case 'education':
      return (
        <>
          <h2 className="also">{TITLE.education}</h2>
          <Timeline of={EDUCATION} kind="Study" marked={section === 'education' ? item : undefined} />
          <h2 className="also">{TITLE.experience}</h2>
          <Timeline of={EXPERIENCE} kind="Job" marked={section === 'experience' ? item : undefined} />
        </>
      );
    case 'contact':
      return <ContactList />;
  }
}
