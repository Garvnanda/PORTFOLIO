import { CONTACT, PROJECTS, SKILLS, type Link, type Post, type SectionId } from '../content/portfolio';
import { ENTRIES, written } from '../store/library';

/**
 * The pieces a page about somebody is made of, as plain HTML. The page in the cockpit and the
 * plain one at /portfolio are both built from them, so there is one place that decides what is
 * said and in what order. How they look is each page's own stylesheet.
 */
const outside = (href: string) => (href.startsWith('http') ? ({ target: '_blank', rel: 'noreferrer' } as const) : {});

export function Words({ of }: { of: readonly string[] }) {
  return of.map((text, i) => <p key={i}>{written(text, 'The longer story goes here.')}</p>);
}

export function Links({ of }: { of: readonly Link[] }) {
  if (of.length === 0) return null;
  return (
    <ul className="links">
      {of.map((l) => (
        <li key={l.label}>{l.href ? <a href={l.href} {...outside(l.href)}>{l.label}</a> : l.label}</li>
      ))}
    </ul>
  );
}

/** One project in full. `onSkill` turns its skills into a way to find the others. */
export function ProjectBody({ item, onSkill }: { item: number; onSkill?: (skill: string) => void }) {
  const p = PROJECTS[item];
  return (
    <>
      {p.image && <img src={p.image} alt="" loading="lazy" />}
      <p className="lead">{written(p.summary, 'One line on what it is goes here.')}</p>
      <dl className="facts">
        <div>
          <dt>Year</dt>
          <dd>{written(p.year, '-')}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{written(p.role, '-')}</dd>
        </div>
      </dl>
      <Words of={p.body} />
      <ul className="tags" aria-label="Skills used">
        {p.skills.map((s, i) => (
          <li key={i}>{onSkill ? <button type="button" onClick={() => onSkill(s)}>{written(s, 'SKILL')}</button> : written(s, 'SKILL')}</li>
        ))}
      </ul>
      <Links of={p.links} />
    </>
  );
}

/** Every skill, with the projects it was used in. `onProject` opens one; without it they are links down the page. */
export function SkillGroups({ marked, onProject }: { marked?: number; onProject?: (item: number) => void }) {
  return (
    <div className="groups">
      {SKILLS.map((g, i) => (
        <section key={i} data-marked={i === marked}>
          <h3>{ENTRIES.skills[i].name}</h3>
          <ul>
            {g.skills.map((skill, n) => (
              <li key={n}>
                {written(skill, `Skill ${n + 1}`)}
                {PROJECTS.map((p, item) =>
                  p.skills.includes(skill) && skill !== 'PLACEHOLDER' ? (
                    onProject ? <button key={item} type="button" onClick={() => onProject(item)}>{ENTRIES.projects[item].name}</button> : <a key={item} href={`#project-${item + 1}`}>{ENTRIES.projects[item].name}</a>
                  ) : null,
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function Timeline({ of, kind, marked }: { of: readonly Post[]; kind: string; marked?: number }) {
  return (
    <ol className="timeline">
      {of.map((p, i) => (
        <li key={i} data-marked={i === marked}>
          <time>{written(p.when, 'When')}</time>
          <div>
            <h3>{written(p.what, `${kind} ${i + 1}`)}</h3>
            <p className="where">{written(p.where, 'Where it was goes here.')}</p>
            <Words of={p.body} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ContactList() {
  return (
    <ul className="contact">
      {CONTACT.map((c) => (
        <li key={c.label}>
          <span>{c.label}</span>
          {c.href ? <a href={c.href} {...outside(c.href)}>{written(c.value, 'Yours goes here')}</a> : <b>{written(c.value, 'Yours goes here')}</b>}
        </li>
      ))}
    </ul>
  );
}

/** What a section is called when it is a heading and not a button. */
export const TITLE: Readonly<Record<SectionId, string>> = {
  about: 'About', projects: 'Projects', skills: 'Skills', experience: 'Experience', education: 'Education', contact: 'Contact',
};
