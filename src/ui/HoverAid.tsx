import { useEffect, useRef } from 'react';
import { DECK_RADIUS, PADS } from '../sim/pad';
import { flight } from '../sim/state';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import './hoverAid.css';

/**
 * The hover display: the pad seen from directly above, with the aircraft fixed in
 * the middle of it.
 *
 * From the seat the pad slides behind the instrument panel at about the point the
 * vertical descent starts, which is the one moment the visitor most needs to know
 * where it is. From the other cameras it is in the picture, and this is not. Real helicopters solve this with exactly this instrument.
 *
 * Same rule as the HUD numbers: written straight to the DOM at 10Hz, with a CSS
 * transition carrying the motion between ticks.
 */
const REFRESH_MS = 100;
const RANGE = 45; // m from the middle of the display to its edge
const SIZE = 132; // px
const PX_PER_M = SIZE / 2 / RANGE;
/** Shown inside this distance of the pad, and only in the air. */
const SHOW_WITHIN = 90; // m

export function HoverAid() {
  const root = useRef<HTMLDivElement>(null);
  const pad = useRef<SVGGElement>(null);
  const height = useRef<HTMLSpanElement>(null);
  const flying = useGame((s) => s.phase === 'flying');
  const hud = useSettings((s) => s.hud);
  const byHand = useCockpit((s) => !s.auto);
  const bound = PADS[useGame((s) => s.pad)];
  const seated = useGame((s) => s.view === 'first');
  const on = flying && hud && byHand && seated;

  useEffect(() => {
    if (!on) return;
    const tick = () => {
      const dx = bound.x - flight.pos.x;
      const dz = bound.z - flight.pos.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      if (root.current) root.current.dataset.on = String(distance < SHOW_WITHIN && !flight.onGround);
      if (!pad.current || !height.current) return;

      // Into the aircraft's own axes: ahead is up, the pilot's right is right.
      const sin = Math.sin(flight.heading);
      const cos = Math.cos(flight.heading);
      const ahead = dx * sin + dz * cos;
      const right = -dx * cos + dz * sin;
      // Held at the rim when out of range, so it still says which way.
      const k = Math.min(1, (RANGE * 0.92) / Math.max(distance, 0.001)) * PX_PER_M;
      pad.current.style.transform = `translate(${right * k}px, ${-ahead * k}px)`;
      pad.current.dataset.over = String(distance <= DECK_RADIUS);
      height.current.textContent = Math.max(0, (flight.pos.y - bound.elevation) * 3.28084).toFixed(0);
    };
    tick();
    const id = setInterval(tick, REFRESH_MS);
    return () => clearInterval(id);
  }, [on, bound]);

  if (!on) return null;
  const c = SIZE / 2;
  return (
    <div className="hover-aid" ref={root} data-on="false" aria-hidden="true">
      <svg width={SIZE} height={SIZE} viewBox={`${-c} ${-c} ${SIZE} ${SIZE}`}>
        <circle r={c - 1} className="hover-aid__rim" />
        <g ref={pad} className="hover-aid__pad">
          <circle r={DECK_RADIUS * PX_PER_M} />
          <path d="M-3 -4V4M3 -4V4M-3 0H3" />
        </g>
        <path className="hover-aid__self" d="M0 -9V9M-9 0H-4M9 0H4" />
      </svg>
      <p>
        <span ref={height}>0</span> feet to the deck
      </p>
    </div>
  );
}
