import { CHAPTERS, type Block } from '../content/chapters';
import { useGame } from '../store/useGame';
import './chapter.css';

/**
 * Chapter content, rendered as real DOM onto the flight display.
 *
 * Every visible string here is PLACEHOLDER by design — see content/chapters.ts.
 * The layout is what Phase 2 establishes; the words arrive in Phase 8.
 */
export function Chapter() {
  const phase = useGame((s) => s.phase);
  const airport = useGame((s) => s.airport);
  const grade = useGame((s) => s.lastGrade);
  const chapter = CHAPTERS[airport];

  if (phase === 'chapter') {
    return (
      <article className="fms fms--open">
        <header className="fms__head">
          <span className="fms__code">{chapter.code}</span>
          <h1 className="fms__title">{chapter.title}</h1>
        </header>
        <div className="fms__body">{chapter.blocks.map(renderBlock)}</div>
        <footer className="fms__foot">SPACE — CLOSE</footer>
      </article>
    );
  }

  // Standby: the display is on but there is nothing to read yet.
  return (
    <article className="fms">
      <div className="fms__standby">
        {grade ? (
          <>
            <div className="fms__score">{grade.score}</div>
            <div className="fms__verdict">{grade.verdict}</div>
            <div className="fms__detail">
              {grade.fpm.toFixed(0)} FPM · {grade.offset.toFixed(1)}M OFF CENTRE ·{' '}
              {grade.drift.toFixed(1)} M/S DRIFT
            </div>
          </>
        ) : (
          <div className="fms__verdict">STANDBY</div>
        )}
      </div>
    </article>
  );
}

function renderBlock(block: Block, i: number) {
  switch (block.kind) {
    case 'text':
      return (
        <p key={i} className="fms__text">
          {block.body}
        </p>
      );
    case 'project':
      return (
        <section key={i} className="fms__project">
          <h2 className="fms__projectName">{block.name}</h2>
          <p className="fms__role">{block.role}</p>
          <p className="fms__text">{block.body}</p>
        </section>
      );
    case 'image':
    case 'window':
      // TODO(content): the owner supplies images in Phase 8. Until then the
      // slot is drawn but empty — no placeholder art, no stock photography.
      return (
        <figure key={i} className="fms__imageSlot" aria-label={block.alt}>
          <span>IMAGE</span>
        </figure>
      );
  }
}
