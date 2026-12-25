# PRD — Flight Portfolio

## Goal

A personal portfolio website that is memorable enough to be shared unprompted, while
still letting a recruiter find the substance in under a minute.

## Users

| User | Need | Path through the product |
|---|---|---|
| **The explorer** (friends, dev community, the curious) | To be delighted | Full experience. Reads the board on the terminal, flies to the next place, works the cockpit's keys, changes the sky, takes the stick. |
| **The recruiter** (40 seconds, on a laptop, between other tabs) | To assess capability fast | Sees the name and role at once. Either opens PROJECTS from the bar in two clicks, or takes the plain page. |
| **The mobile visitor** (roughly half of all traffic) | Not to be given a broken desktop build | The same content full screen, and the same city, over an aircraft that flies itself. No flight controls. |

All three are first-class. The skip page is not a fallback — it is a product surface
with the same care as the sim.

## Functional requirements

### FR1 — Start screen
- Says whose site this is: the name across the window, whole and readable in every window and hour, with the
  helicopter in front of it. Role, one or two sentences and the links are small, round the edge
- The projects go by behind the helicopter. A click on one opens it on the plain page
- Two arrows change the hour of the day, and with it the colour, the helicopter's paint and the city to come.
  The left and right keys do the same
- Two screens. The first asks Fly or Portfolio, which is the plain page. The second has Fly yourself, Automated,
  the hour and the weather, and nothing else. Either of the two is the way in, and the gesture that lets sound
  play. A phone, which has nothing to fly with, has one Start button
- Nothing glows, and nothing moves for nothing. With reduced motion nothing moves at all
- A loader stands in front of it: a helipad with the blades going round over it, a bar, and the link to the
  plain page. Everything is loaded, compiled and gone through once behind it, so that nothing stalls after it:
  no frame of 0.1 s, on the first screen, on the way in, on the first page or at take-off
- AUTO DRIVE starts with the first page open, beside the first pad. MANUAL starts in the seat on that pad

### FR2 — Flight
- The aircraft is a helicopter; the landing sites are helipads
- AUTO DRIVE: it flies itself to any place that is clicked, in 18 to 23 seconds, along one smooth curve
  clear of every roof, shown from whichever camera shows it best. The stick, the keys, FLY IT YOURSELF or
  MANUAL take over
- MANUAL: clicking a place lifts it off and sets the course, and the visitor flies. SPACE gives it back,
  or, over the pad, sets it down. The choice stays until it is changed
- Somebody who has never flown gets there by pressing the key that is lit, and nothing else: an
  instructor names one key at a time, and the six keys are on the screen and can be held there too
- A ring of light on the way for each thing that is kept at the place it leads to. Flying through one
  puts up a line about it, which opens it
- The cockpit's stick, collective and pedals follow the controls and can be dragged
- Player controls cyclic (forward, back and turn) and collective only
- Aircraft cannot crash or stall: by hand it cannot touch a building with any part of it, brakes before a wall, climbs over a roof, stays over the
  city, and is drawn to the middle of a deck it is nearly down on
- The pad it is bound for can be seen from anywhere in town, in any weather: a beam of light stands on it,
  its name shows how far it is, and at the side of the picture an arrow says which way it is. On the way
  down the H is in the picture from outside and from the nose; from the seat, the hover display shows it
- A context prompt (`SPACE — X`) appears only when an action is available
- `R` starts a practice landing at the place being flown to, at any time
- ATC lines are dry and professional, and are not shown until the owner has written them

### FR3 — Landing
- A landing flown by hand is graded on sink rate, offset from the pad centre, drift, and heading
- A score 0–100 and a one-line ATC-style verdict are shown, with the rings caught and the best so far
- No landing outcome blocks progress
- Once the skids are down and settled, the context action becomes `READ` and what is kept here,
  and after reading, `FLY TO` the next place
- Landing by hand on another pad than the one chosen opens that one instead. Landing anywhere else
  offers to be flown to a pad

### FR4 — The portfolio
- One city, four places: ABOUT (with the skills), PROJECTS, EXPERIENCE (with the studies), CONTACT.
  Each has a pad and a terminal in front of it, with the real content on its split-flap board, one row
  for each thing there is to read
- Everything opens from anywhere, at any time: a row of a board, a name over the city, the bar, the
  panel's screens, keys and lamps, the computer, or a landing
- A section opens as a page down the right of the window. Beside it, live, is the place it is kept at: the
  terminal, and the aircraft on its pad. Closing it leaves the visitor there
- The foot of a page flies to the next one. Whoever the autopilot has flown somewhere has the page there
  open by itself a moment after landing, so that one button leads through the whole portfolio
- The panel shows real content before anything is opened: a project, a skill group, a job
- A skill leads to the projects that used it. The computer searches everything written
- Everything comes from one file, `content/portfolio.ts`
- At rest the screen has on it the bar, what to do next, who flies, the sky and the camera. The choices of
  sky and camera are a list behind each of those two words
- The visitor chooses the sky: DAY, DUSK or NIGHT; CLEAR, HAZE or RAIN; or LIVE, which follows the
  real time and weather where they are (or, as it is set now, over the owner's city: `SKY_AT`). LIVE asks
  first, sends no more than a rough place (0.1°), and falls back to the clock

### FR5 — Plain page
- A permanently visible PLAIN PAGE link
- Routes to a static, fast, no-WebGL page containing all portfolio content
- Fully keyboard navigable and screen-reader usable
- Independently linkable and shareable

### FR6 — Mobile
- Detected at load and routed to a separate on-rails build
- Touch look-around inside the cockpit; the aircraft flies itself
- Sections open full screen, from the bar, a row of the board, or at each landing

### FR7 — Persistence (optional, Phase 6+)
- A logbook stored locally: flights flown, best score per pad, sections read

## Non-functional requirements

| Requirement | Target | Hard fail |
|---|---|---|
| Framerate | Locked 60fps on mid-tier laptop and modern phone | Any sustained drop below 50 |
| Jitter | Zero visible hitches after boot completes | Any GC pause or shader compile mid-flight |
| Total download | ≤ 40MB | > 60MB |
| Time to interactive | ≤ 20s | > 30s |
| Draw calls | ≤ 100 | > 150 |
| Visible triangles | ≤ 150k | > 220k |
| GPU memory | ≤ 150MB | > 250MB |
| Skip page load | < 1s | > 2s |

Framerate on low-end Android is explicitly out of scope — that is what the mobile
build exists to serve.

## Content model

The content was filled in on 2026-12-25 from the owner's resume, at the owner's request. The agent must
still never invent biography, project descriptions, dates, or personal facts: what the resume does not say
is left out.

Six lists, by subject, kept at four places in one city. Decided with the owner's changes of direction
on 2026-12-25; it replaces the four chapters and the four cities.

The aircraft is a third-party model under CC BY 4.0, so its credit line has to stay on the site. It is at the foot of SETTINGS.
Everything else is our own.

## Success criteria

1. A stranger is reading a project within 30 seconds of arriving, without instructions.
2. A stranger who takes the stick can put the helicopter on the pad on their first attempt without
   instructions.
3. Framerate never drops below 55 during a full four-pad session.
4. A recruiter can reach contact details within 15 seconds of arriving.
5. The site is live and shippable from the end of Phase 4 onward.
6. Someone shares it without being asked to.

## Out of scope

- Accounts, auth, comments, or any user-generated content
- Multiplayer or shared state
- A CMS. Content is typed data in the repo.
- Any second aircraft type
- Realistic navigation, taxi, or takeoff procedures
