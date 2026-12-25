import { useEffect } from 'react';
import { EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SECTIONS, type SectionId } from '../content/portfolio';
import { ENTRIES, written } from '../store/library';
import { Awards, ContactList, ProjectBody, SkillGroups, Timeline, TITLE, Words } from './parts';
import { Word } from './Word';
import './skip.css';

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
        {SECTIONS.slice(0, -1).map((s) => (
          <a key={s.id} className="pill pill--less" href={`#${s.id}`}>
            {TITLE[s.id]}
          </a>
        ))}
      </nav>

      <main>
        <Leg id="about">
          <p className="lead">{written(PROFILE.summary, 'One or two sentences on what you do go here.')}</p>
          <Words of={PROFILE.about} />
          <h3 className="also">Hackathons</h3>
          <Awards />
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
        <Leg id="skills">
          <SkillGroups />
        </Leg>
        <Leg id="experience">
          <Timeline of={EXPERIENCE} kind="Job" />
        </Leg>
        <Leg id="education">
          <Timeline of={EDUCATION} kind="Study" />
        </Leg>
      </main>
    </div>
  );
}

function Leg({ id, children }: { id: SectionId; children: React.ReactNode }) {
  return (
    <section className="leg" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} aria-label={TITLE[id]}>
        <Word text={TITLE[id]} />
      </h2>
      {children}
    </section>
  );
}
