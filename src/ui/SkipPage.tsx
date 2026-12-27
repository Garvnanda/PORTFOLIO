import { useEffect } from 'react';
import { EDUCATION, EXPERIENCE, OWN, PROFILE, PROJECTS, type SectionId } from '../content/portfolio';
import { ENTRIES, written } from '../store/library';
import { Awards, ContactList, ProjectBody, SkillGroups, Timeline, TITLE, Words } from './parts';
import { Word } from './Word';
import './skip.css';

/** In the order of the page. How to get in touch is at the top of it. */
const LEGS: readonly SectionId[] = ['about', 'education', 'experience', 'projects', 'awards', 'skills', ...OWN.map((s) => s.id)];

/**
 * Everything the city holds, without the city: who, how to reach them, then the detail in
 * order. It looks like the start screen it is reached from, in the colours of the hour that was
 * up there. No Three, no store of its own; it is its own chunk (see main.tsx).
 */
export default function SkipPage() {
  // Whoever came for one part of it: the browser looked for that before it was there.
  // `void`: Chrome answers with a promise, and React would call it on the way out.
  useEffect(() => void document.getElementById(window.location.hash.slice(1))?.scrollIntoView(), []);
  return (
    <div className="plate">
      <header className="plate__head">
        <nav aria-label="Elsewhere" className="plate__top">
          <a className="pill pill--less" href="/">
            Fly it instead
          </a>
          {PROFILE.cv && (
            <a className="pill pill--less" href={PROFILE.cv}>
              CV (PDF)
            </a>
          )}
        </nav>
        <h1 aria-label={ENTRIES.about[0].name}>
          {ENTRIES.about[0].name.split(' ').map((word) => (
            <Word key={word} text={word} />
          ))}
        </h1>
        <div className="plate__foot">
          <p>{ENTRIES.about[0].note}</p>
          <nav aria-label="Contact" className="plate__contact">
            <ContactList />
          </nav>
        </div>
      </header>
      <nav aria-label="On this page" className="plate__index">
        {LEGS.map((id) => (
          <a key={id} className="pill pill--less" href={`#${id}`}>
            {TITLE[id]}
          </a>
        ))}
      </nav>

      <main>
        <Leg id="about">
          <p className="lead">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
          <Words of={PROFILE.about} />
        </Leg>
        <Leg id="education" cards>
          <Timeline of={EDUCATION} kind="Study" />
        </Leg>
        <Leg id="experience">
          <Timeline of={EXPERIENCE} kind="Job" />
        </Leg>
        <Leg id="projects">
          {PROJECTS.map((p, i) => (
            <article key={i} className="project card" id={`project-${i + 1}`}>
              <h3 aria-label={ENTRIES.projects[i].name}>
                <Word text={ENTRIES.projects[i].name} />
              </h3>
              {p.image && <img src={p.image} alt="" loading="lazy" />}
              <ProjectBody item={i} />
            </article>
          ))}
        </Leg>
        <Leg id="awards">
          <Awards />
        </Leg>
        <Leg id="skills">
          <SkillGroups />
        </Leg>
        {OWN.map((s) => (
          <Leg key={s.id} id={s.id} cards>
            <Timeline of={s.entries} kind={s.name} />
          </Leg>
        ))}
      </main>
    </div>
  );
}

/** `cards`: one large and the rest beside it, and not one under the other. */
function Leg({ id, cards, children }: { id: SectionId; cards?: boolean; children: React.ReactNode }) {
  return (
    <section className={cards ? 'leg leg--cards' : 'leg'} id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} aria-label={TITLE[id]}>
        <Word text={TITLE[id]} />
      </h2>
      {children}
    </section>
  );
}
