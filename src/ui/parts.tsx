import { AWARDS, CONTACT, OWN, PHONE, PROJECTS, SKILLS, WON, type Link, type OwnPost, type Post, type SectionId } from '../content/portfolio';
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
      {of.map((l, i) => (
        <li key={i}>{l.href ? <a href={l.href} {...outside(l.href)}>{l.label}</a> : l.label}</li>
      ))}
    </ul>
  );
}

/** One project in full. `onSkill` turns its skills into a way to find the others. */
export function ProjectBody({ item, onSkill }: { item: number; onSkill?: (skill: string) => void }) {
  const p = PROJECTS[item];
  return (
    <>
      {p.summary && <p className="lead">{written(p.summary, 'One line on what it is goes here.')}</p>}
      {(p.year || p.role) && <p className="when">{[written(p.year), written(p.role)].filter(Boolean).join(', ')}</p>}
      <Won by={p.name} />
      <Words of={p.body} />
      <ul className="tags" aria-label="Skills used">
        {p.skills.map((s, i) => (
          <li key={i}>{onSkill ? <button type="button" className="pill pill--less" onClick={() => onSkill(s)}>{written(s, 'SKILL')}</button> : written(s, 'SKILL')}</li>
        ))}
      </ul>
      <Links of={p.links} />
    </>
  );
}

/** What one project has won. */
function Won({ by }: { by: string }) {
  const won = AWARDS.filter((a) => a.project === by);
  if (won.length === 0) return null;
  return (
    <ul className="won">
      {won.map((a, i) => (
        <li key={i}>
          <strong>{a.what}</strong> {a.event}{a.by && ', '}{a.by}
        </li>
      ))}
    </ul>
  );
}

/** What has been won, each on a card, with the project that won it. `onProject` as in `SkillGroups`. */
export function Awards({ marked, onProject }: { marked?: number; onProject?: (item: number) => void }) {
  return (
    <ol className="awards">
      {AWARDS.map((a, i) => {
        const item = PROJECTS.findIndex((p) => p.name === a.project);
        return (
          <li key={i} id={onProject ? undefined : `award-${i + 1}`} className="card" data-won={a.what === WON} data-marked={i === marked}>
            <h3>{a.what}</h3>
            <p>
              <strong>{a.event}</strong>
              {a.by}
            </p>
            <p className="when">{[a.when, a.note].filter(Boolean).join(', ')}</p>
            {/* Not every award is for a project, and the project can be hidden. */}
            {item >= 0 && (
              <p>
                With {onProject ? <button type="button" onClick={() => onProject(item)}>{a.project}</button> : <a href={`#project-${item + 1}`}>{a.project}</a>}
              </p>
            )}
          </li>
        );
      })}
    </ol>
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

/** What is empty is left out: not everything somebody lists has a place or a date. */
export function Timeline({ of, kind, marked }: { of: readonly (Post & Partial<OwnPost>)[]; kind: string; marked?: number }) {
  return (
    <ol className="timeline">
      {of.map((p, i) => (
        <li key={i} data-marked={i === marked}>
          {p.when && <time>{written(p.when, 'When')}</time>}
          <div>
            <h3>{written(p.what, `${kind} ${i + 1}`)}</h3>
            {p.where && <p className="where">{written(p.where, 'Where it was goes here.')}</p>}
            {p.image && <img src={p.image} alt="" loading="lazy" />}
            {p.body.length > 0 && (
              <div className="what">
                <Words of={p.body} />
              </div>
            )}
            {p.links && <Links of={p.links} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ContactList() {
  return (
    <>
      <ul className="contact">
        {CONTACT.map((c, i) => (
          <li key={i}>
            <span>{SPELLED[c.label] ?? c.label}</span>
            {c.href ? <a href={c.href} {...outside(c.href)}>{written(c.value, 'Yours goes here')}</a> : <b>{written(c.value, 'Yours goes here')}</b>}
          </li>
        ))}
      </ul>
      {PHONE && (
        <details className="phone">
          <summary>Phone</summary>
          <a href={`tel:${PHONE.replaceAll(' ', '')}`}>{PHONE}</a>
        </details>
      )}
    </>
  );
}

/** As they spell themselves. On the boards everything is in capitals. */
export const SPELLED: Readonly<Record<string, string>> = { EMAIL: 'Email', GITHUB: 'GitHub', LINKEDIN: 'LinkedIn' };

/** What a section is called when it is a heading and not a button. */
export const TITLE: Readonly<Record<SectionId, string>> = {
  about: 'About', awards: 'Achievements', projects: 'Projects', skills: 'Skills', experience: 'Experience', education: 'Education', contact: 'Contact',
  ...Object.fromEntries(OWN.map((s) => [s.id, s.name])),
};
