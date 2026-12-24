import { CHAPTERS, type Block, type Chapter } from '../content/chapters';
import { PROFILE } from '../content/profile';
import './skip.css';

/**
 * Everything the simulator holds, without the simulator.
 *
 * Laid out like an approach plate — the one-page chart a pilot reads in ten seconds
 * before a landing — because that is exactly the reading this page is for: who, how
 * to reach them, then the detail in order. No Three, no store, no images above the
 * fold; it is its own chunk (see main.tsx).
 */
export default function SkipPage() {
  return (
    <div className="plate">
      <header className="plate__head">
        <div className="plate__who">
          <h1>{PROFILE.name}</h1>
          <p>{PROFILE.role}</p>
        </div>
        <nav aria-label="Contact" className="plate__contact">
          <ul>
            {PROFILE.contact.map((c) => (
              <li key={c.label}>
                <span>{c.label}</span>
                {c.href ? <a href={c.href}>{c.value}</a> : <b>{c.value}</b>}
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main>
        <p className="plate__summary">{PROFILE.summary}</p>
        {CHAPTERS.map((chapter) => (
          <ChapterSection key={chapter.id} chapter={chapter} />
        ))}
      </main>

      <footer className="plate__foot">
        <a href="/">Fly it instead</a>
      </footer>
    </div>
  );
}

function ChapterSection({ chapter }: { chapter: Chapter }) {
  return (
    <section className="leg" aria-labelledby={chapter.id}>
      <div className="leg__fix">
        <span>{chapter.code}</span>
        <span>{chapter.pad}</span>
      </div>
      <div className="leg__body">
        <h2 id={chapter.id}>{chapter.title}</h2>
        {chapter.blocks.map((block, i) => (
          <BlockView key={i} block={block} />
        ))}
      </div>
    </section>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'text':
      return <p>{block.body}</p>;
    case 'project':
      return (
        <article className="project">
          <h3>{block.link ? <a href={block.link}>{block.name}</a> : block.name}</h3>
          <p className="project__role">{block.role}</p>
          <p>{block.body}</p>
        </article>
      );
    case 'image':
    case 'window':
      return block.src ? <img src={block.src} alt={block.alt} loading="lazy" /> : null;
  }
}
