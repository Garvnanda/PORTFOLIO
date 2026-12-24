# IDEA

## What this is

A personal portfolio built as a browser flight simulator, played from the pilot's seat.

The visitor sits in a cockpit. They fly an approach. They land. The chapter of the
owner's life tied to that landing site loads onto the flight display in front of them.
Four sites, four chapters, one continuous experience they never leave the seat for.

**The aircraft is a helicopter and the sites are helipads** (owner's call,
2026-08-15). The premise is unchanged — an approach, a landing, a chapter — but
the approach ends in a hover over a pad rather than a touchdown on a runway.
See `PROGRESS.md`, "Decision: the helicopter pivot", for why and what it cost.

## Why this instead of a normal portfolio

Most engineering portfolios prove one thing: that the person can build software.
They prove nothing about the person. The fake terminal, the fake OS, the scroll-
triggered fade-ins — they're borrowed shells, and every one looks like every other one.

This portfolio exists to show that its owner has a life outside the field. Aviation
and travel are genuine obsessions of his, not a theme picked for novelty. That's the
entire point: the format is unrepeatable because it came from a specific person.

## The taste this is built from

Reference sites the owner loves, and specifically what he loves about them:

- **andreatoffanello.com** — a ship with full free control, bounded to a region you
  never feel the edge of. Buttery smooth, no jitter, sound and graphics all serving
  one coherent world. The approach corridor in this project is the same idea.
- **ishant periwal's portfolio** — obsessive detail. Every element considered. The
  feeling that the maker thought of everything anyone could think of.
- **ky.fyi** — a playable piano and a button that spawns cats. Toys, not decoration.
- **wiscaksono.com** — an emoji whose eyes track your cursor.
- **utkarsh-singhal.is-a.dev** — cursor movement and animation.

The pattern across all of them: **the visitor discovers something rather than reads
something.** Nothing on that list is a scroll animation. They're all toys.

The two favourites (Toffanello, Periwal) share a second property the others lack:
one strong premise executed obsessively deep, with every element — cursor, sound,
copy, layout — obeying the same metaphor. That is the standard here. Unpredictable
does not mean scattered gimmicks. It means one committed world.

## What was borrowed from real flight sims

The owner recorded six sessions across Infinite Flight and RFS/Aerofly. What to take:

- **Green chevrons + magenta TARGET marker** showing the glideslope. Guidance that
  shows the player where to go without flying for them.
- **Instruction popups from a captain figure** — the narrative slot, already proven.
- **A rewind button.** No hard fail state on a portfolio, ever.
- **Cockpit framing.** The pillars around a centred runway is a genuinely beautiful shot.

What to reject:

- **Their terrain.** Those apps stream gigabytes of satellite photogrammetry and still
  drop from 60fps to 30 when the city loads. A browser tab gets a fraction of that
  budget. Chasing it produces muddy, stretched textures at half framerate.
- **Their control panels.** Gear, spoilers, trim, flaps, park brakes, systems menus,
  autopilot, seven-item data strips. That's a UI for people who already fly. The
  visitor here has thirty seconds of patience.

## Design decisions already made

| Decision | Rationale |
|---|---|
| Pilot POV as the core view | The camera lives in the seat. Forces every UI element to be an instrument. Chase and wing views were added later (see `PROGRESS.md`) and cost nothing extra now that the aircraft is our own model with an exterior. |
| Dark and realistic, not stylised | Changed by the owner on 2026-12-25: flat bright colours read as a cartoon. All four pads now sit between last light and first light. Darkness also makes realism affordable, because lamps, wet tarmac and a lit cockpit carry the picture and distant detail is not seen. |
| Arcade flight, invisible funnel | Full control, cannot crash. Landing quality is the variable, not landing success. |
| Landing is graded, never failed | A visitor who rage-quits leaves with a negative impression of the owner. |
| Five keys, one context action | W/S cyclic, A/D bank, E/Q (or Shift/Ctrl) collective, Space contextual, R rewind. Nothing else. |
| Dry, professional ATC voice | Real radio phraseology. Restraint reads as authentic; jokes would cheapen it. |
| Helipads: mix of real and invented | Real ones ground it, invented ones let the chapters be shaped freely. |
| 15–20s loading screen is acceptable | Bought deliberately, to precompile shaders and fully resident assets. Zero jitter afterward is non-negotiable. |
| No music in the cockpit | Engine, wind, and radio. Silence used deliberately. Music would fight immersion. |
| Skip button, permanently visible | The gamble only works if there's an escape hatch to plain content. |
| Separate mobile experience | Not a shrunk desktop build. On-rails, look-around only. |

## The failure modes to design against

1. **It reads as "great animator, unclear engineer."** The chapters and the skip page
   have to carry the technical substance. The sim is the vessel, not the cargo.
2. **Any stutter.** One hitch destroys the illusion more thoroughly than low-poly
   models ever would. Smoothness is the product.
3. **A visitor who can't land.** Guidance must be generous and visible. The
   approach funnel must be invisible but firm. A hover is more forgiving than a
   runway approach, which helps — but a pad is a much smaller target.
4. **Never shipping.** The real risk. A beautiful 70%-built thing that's never live
   is worth less than an ugly one that is. Hence Phase 4 before Phase 5.

## Non-goals

- Realistic flight dynamics
- Realistic terrain or photogrammetry
- Multiple aircraft, ATC vectoring, taxi navigation, weather systems
- Anything that requires the visitor to read instructions before flying
