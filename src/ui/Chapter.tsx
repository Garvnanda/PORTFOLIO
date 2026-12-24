import { CHAPTERS, type Block } from '../content/chapters';
import { RAILS } from '../device';
import { MAIN_SCREEN } from '../scene/cabin';
import { FILL_HEIGHT, FILL_WIDTH } from '../scene/ChapterCamera';
import { press } from '../sim/input';
import { useGame } from '../store/useGame';
import './chapter.css';

/** The display's own share of the frame: see `readDistance` in ChapterCamera. */
const ASPECT = MAIN_SCREEN.w / MAIN_SCREEN.h;
const SIZE = {
  width: `min(${FILL_WIDTH * 100}cqw, ${FILL_HEIGHT * ASPECT * 100}cqh)`,
  aspectRatio: String(ASPECT),
};

/**
 * The chapter's page, as real text: selectable, crisp, and there for a screen reader.
 *
 * It appears once the camera has stopped square on to the display, laid over it to the
 * pixel, and goes the moment the camera leaves. While anything moves, what is on the panel
 * is the panel's own texture, so the page can never trail behind the aircraft.
 *
 * Every visible string here is PLACEHOLDER by design — see content/chapters.ts.
 */
export function Chapter() {
  const open = useGame((s) => s.phase === 'chapter' && s.reading);
  const pad = useGame((s) => s.pad);
  if (!open) return null;
  const chapter = CHAPTERS[pad];

  return (
    <div className="fms-stage">
      <article className="fms" style={SIZE}>
        <header className="fms__head">
          <span className="fms__code">{chapter.code}</span>
          <h1 className="fms__title">{chapter.title}</h1>
        </header>
        <div className="fms__body">{chapter.blocks.map(renderBlock)}</div>
        <footer className="fms__foot">
          <button type="button" onClick={() => press('Space')}>
            {RAILS ? 'CLOSE' : 'SPACE — CLOSE'}
          </button>
        </footer>
      </article>
    </div>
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
          <h2 className="fms__projectName">
            {block.link ? (
              <a href={block.link} target="_blank" rel="noreferrer">
                {block.name}
              </a>
            ) : (
              block.name
            )}
          </h2>
          <p className="fms__role">{block.role}</p>
          <p className="fms__text">{block.body}</p>
        </section>
      );
    case 'image':
      // TODO(content): the owner supplies images in Phase 8. Until then the
      // slot is drawn but empty — no placeholder art, no stock photography.
      return block.src ? (
        <img key={i} className="fms__image" src={block.src} alt={block.alt} />
      ) : (
        <figure key={i} className="fms__imageSlot" aria-label={block.alt}>
          <span>IMAGE</span>
        </figure>
      );
    case 'window':
      // Out of the windscreen, not on the display. See scene/WindowImage.tsx.
      return null;
  }
}
