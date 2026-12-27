# IDEA

## What this is

A personal portfolio laid out as a city, with a helicopter to get around it.

**The city is the portfolio** (owner's call, 2026-12-25: "make it meaningful, everything must be
for a reason", and one world instead of four). There is one city on one river, and four places in
it to land. At each stands a small terminal, and across its front hangs a split-flap board like the
ones that used to hang in every airport. The board lists what is kept there, one thing to a row: the
projects, the jobs, the ways to get in touch. It clatters round to its text as somebody comes near.
The name of the place stands on the roof in letters, and floats over the city from everywhere else.

Nothing else out there says anything. The first version had black panels on poles round each pad, and
the owner called them "AI generated posters standing in air". What there is to read has to be a part
of something that would really be there.

| Place | Where | What is there |
|---|---|---|
| About | An island in the river. Every visit starts here, standing on the pad | Who this is, and the skills |
| Education + Experience | A roof among the towers | The studies, then the jobs |
| Projects | The next island up the river, past a footbridge | One row for each project |
| Achievements | A park on the west bank | The hackathons, and what was won, and how to get in touch |

That is the order of everything: the bar, the plain page, the lamps in the cockpit and the way the pilot goes round (owner's
call, 2026-12-26: "take about first, then education, then experience, then projects, then achievements then extra things").
There are five of them and four pads, so Education and Experience share one, which the owner chose as well.

So flying is how you turn the page, and landing is how you open it. That is the whole reason for
both. Click a name and the helicopter takes you there in fifteen to twenty seconds; click it again, or
the name in the bar, and you are there at once.

It is told as a story (owner's call, 2026-12-26: "i want this to be in a storytelling format"). A helicopter stands by
the river. There is a pilot in the right-hand seat, and the left one is yours. The city around
it is somebody's portfolio, and the job is to get round all four places. Before setting off there are two questions:
where to watch from, and who flies. The pilot can do all of it. Whoever flies has arrows to follow, or, if they would
rather explore, nothing at all. Nothing ever takes the controls away.

From then on it is the pilot who says what there is to be said, one or two sentences at a time: where this is, what is
kept there, how that landing was. On the first flight by hand the pilot also teaches it, a key at a time, and waits for
each. And when it is quiet the pilot remembers
something odd about one of the switches.

The cockpit is the other half (owner's call, the same day: "people should get to know about my each button, but it
shouldn't be boring at all"). A lesson in 196 controls would be. So every one of them says what it is for when it is
pointed at, in one dry sentence; the lettering of those that have been tried stays lit; there is a count; and
in the seat, before every flight, there is a question: a quick look at the buttons, yes or no? Yes is eight short steps, and No
is flying at once. What do these do?, in the corner of the seat, asks again at any time.

It is a portfolio first and a flight second. None of it waits for a landing.

And it has to look like one from the first second (2026-12-25, after "I'm still not impressed"). The best
thing here is the city at dusk with a helicopter over it, so that is what the name stands in front of.
What somebody came to read is set like a page, large, with the place it belongs to beside it, and not
shown on a screen inside a screen.

**The aircraft is a helicopter and the sites are helipads** (owner's call,
2026-08-15). The premise is unchanged — an approach, a landing, something to read — but
the way there ends in a hover over a pad rather than a touchdown on a runway.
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
  one coherent world. The single city in this project is the same idea.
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

The owner recorded six sessions across Infinite Flight and RFS/Aerofly. What was taken, and
what was dropped again when the city became one place:

- ~~Green chevrons + magenta TARGET marker~~ showing the glideslope. Gone: they said where to fly and
  nothing else. The rings that came after steered whoever flew through them, and went on 2026-12-26. Yellow arrows show the way now,
  for whoever asks for them, and touch nothing.
- **Instruction popups from a captain figure** — the narrative slot, already proven. Since 2026-12-26 it is the
  pilot in the other seat, who has a face, and tells more than instructs.
- **A rewind button** (`R`): a landing to try by hand, from the air near the place. No fail state on a
  portfolio, ever.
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
| One city, four places to land | Changed by the owner on 2026-12-25. Four separate cities made the journey between them meaningless: there was nowhere to get to. In one city every place can be seen from the others, and going there is the point. |
| Day, dusk, night; clear, haze, rain; or live | Added 2026-12-25. Whoever is reading picks the sky, or asks for the one outside their own window. It starts at night (owner's call, 2026-12-26; it was dusk before), and the choice is on the first screen. Realistic in all of them, not stylised. |
| Who flies is asked at the start | Added 2026-12-25, in place of "it flies itself until asked", which nobody found out about. "The pilot flies" is the first answer, because somebody who came to read should never have to learn to fly. Then "arrows show the way", and "explore", which was asked for on 2026-12-26. It can be changed at any moment, from the menu or by touching a key. Only a landing flown by hand is scored. |
| The pad has to be seen | Added 2026-12-25. Bright paint, a lit ring, a beam that stands on it, and a camera that looks at it on the way down. Realism gives way here: a real pad from 300 m is a grey line. |
| Every control means something here | Added 2026-12-25. A key shows a project, a skill or a job; a knob turns through them; the rest change the flight, the sky, the picture or the voice that reads aloud. No row of dimmers. |
| Arcade flight, invisible help | Full control, cannot crash: it brakes before a wall, climbs over a roof, and is drawn to the middle of a deck it is nearly over. Landing quality is the variable, not landing success. |
| Landing is graded, never failed | A visitor who rage-quits leaves with a negative impression of the owner. |
| One palette, the hour's | Changed 2026-12-26: "the whole project has different colours, and the intro has different". All of it now has the colours of the start screen: one flat colour that belongs to the hour (slate by day, clay at dusk, graphite at night; the first ones were a deep blue and a deep red, and "are not looking good"), off-white, black, and yellow. That goes for the bar, the pages, the menu, the plain page and the loader, and for what is in the city too: the helicopter, the pads, the boards and the screens in the panel. Yellow is one card in three, and the way to go next, and nothing else. What is pressed is round; what is read has corners. |
| The start screen is a studio | Changed 2026-12-26, twice in a day. A name over a darkened picture was "AI slop"; lit letters on a bridge in the city were rejected too: "creative, not glowing, better animations". The owner sent three references, and this is a mix of them: flat colour, one word as wide as the window, and the real helicopter in front of it with its tail behind the letters. Everything in it has a job. The three colours are the three hours of the day, and the one that is up is the one the city will have. The cards going by are twelve skills, one to a card and all of one length, and open the list of them (they were the projects at first: "i just don't want my projects to be there", and then awards and groups of skills: "i just want my skills, and also in short"). The two dark sides are the curtain that closes on the studio and opens on the city. |
| Titles are the letters of the start screen | Changed 2026-12-26. The title of every page and the name of every project is in the same extra-wide capitals as the name, and rises from behind its own line once. The letters on the roofs of the terminals are the same ones. The split-flap boards are what hangs on the terminals, and are nowhere else. |
| Next to nothing on the screen | Added 2026-12-26: "the screen is too much covered with many elements". At rest there is the bar with four names and Menu, and what the pilot says. In the bottom left corner is what can be done just now, and nothing anywhere else. Numbers are off until somebody asks for them. |
| On a pad there is one button | Changed 2026-12-26. A card with every place on it, and keys and a lesson on the screen in flight, were tried and sent back the same day: "the flight experience is changed, i don't want that. i just wanted an option that appears on landing to press space to explore that particular helipad". So flying looks as it did before, and the one button on a pad says that. Five small round ones at the bottom right were asked for after that: hour, weather, sound, view, next helipad. With the pilot flying, the page also opens by itself. |
| Achievements have a pad of their own | Added 2026-12-26: "highlight at max". The winners come first and are all called Winner, and the runners-up after them. "5x hackathon awardee" is said once, in the text about the owner, and is a headline nowhere. There may be only four pads, so how to get in touch shares one, and has a page and a name in the bar as before. Changed the same day: they come after Projects, and are the last pad and not the third. |
| The panel keeps its nine screens | Decided 2026-12-26. Three large ones in their place were tried and sent back: "i don't like the cockpit screens, undo them". The nine are drawn finer and are not smoothed with the rest of the picture, and the seat stays where it was: nearer was tried, and "the maximum view is blocked by the front screens". On the pad it is 8 cm further back than in flight, with the first keys of the lower panel in the picture. A click on them comes close to all of it, and one beside it goes back. |
| A page stands beside its place | Added 2026-12-25, in place of pages on the cockpit's main display. Two thirds of the window were bezel. |
| Five keys, one context action | W/S cyclic, A/D turn, E/Q (or Shift/Ctrl) collective, Space contextual, R a practice landing. Nothing else. |
| Dry, professional ATC voice | Real radio phraseology. Restraint reads as authentic; jokes would cheapen it. |
| 15–20s loading screen is acceptable | Bought deliberately, to precompile shaders and fully resident assets. Zero jitter afterward is non-negotiable. |
| No music in the cockpit | Engine, wind, and radio. Silence used deliberately. Music would fight immersion. |
| Plain page, permanently linked | The gamble only works if there's an escape hatch to plain content. |
| Separate mobile experience | Not a shrunk desktop build. On-rails, look-around only. |

## The failure modes to design against

1. **It reads as "great animator, unclear engineer."** The pages and the plain page
   have to carry the technical substance. The sim is the vessel, not the cargo.
2. **Any stutter.** One hitch destroys the illusion more thoroughly than low-poly
   models ever would. Smoothness is the product.
3. **A visitor who can't land.** The
   autopilot is one key away at all times, and what helps somebody flying by hand must be
   invisible but firm. A hover is more forgiving than a runway approach, which helps — but a
   pad is a much smaller target.
4. **Flying for its own sake.** If a part of the flight does not get the visitor to something about
   the owner, it goes.
5. **Never shipping.** The real risk. A beautiful 70%-built thing that's never live
   is worth less than an ugly one that is. Hence Phase 4 before Phase 5.

## Non-goals

- Realistic flight dynamics
- Real places, satellite imagery or photogrammetry. The city is invented and built in code
- Multiple aircraft, ATC vectoring, taxi navigation, weather that has to be flown through
- Anything that requires the visitor to read instructions before flying
