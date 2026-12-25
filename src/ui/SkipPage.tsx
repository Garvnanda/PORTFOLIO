import { EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SECTIONS, type SectionId } from '../content/portfolio';
import { ENTRIES, written } from '../store/library';
import { Awards, ContactList, ProjectBody, SkillGroups, Timeline, TITLE, Words } from './parts';
import './skip.css';

/**
 * Everything the cockpit holds, without the cockpit.
 *
 * Laid out like an approach plate, the one-page chart a pilot reads in ten seconds
 * before a landing, because that is exactly the reading this page is for: who, how
 * to reach them, then the detail in order. No Three, no store, no images above the
 * fold; it is its own chunk (see main.tsx).
 */
export default function SkipPage() {
  return (
    <div className="plate">
      <header className="plate__head">
        <div className="plate__who">
          <h1>{ENTRIES.about[0].name}</h1>
          <p>{ENTRIES.about[0].note}</p>
          {PROFILE.cv && (
            <p>
              <a href={PROFILE.cv}>CV (PDF)</a>
            </p>
          )}
        </div>
        <nav aria-label="Contact" className="plate__contact">
          <ContactList />
        </nav>
      </header>
      <nav aria-label="On this page" className="plate__index">
        {SECTIONS.slice(0, -1).map((s) => (
          <a key={s.id} href={`#${s.id}`}>
            {TITLE[s.id]}
          </a>
        ))}
        <a href="/">Fly it instead</a>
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
            <article key={i} className="project" id={`project-${i + 1}`}>
              <h3>{ENTRIES.projects[i].name}</h3>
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
      <h2 id={`${id}-title`}>{TITLE[id]}</h2>
      <div className="leg__body">{children}</div>
    </section>
  );
}
