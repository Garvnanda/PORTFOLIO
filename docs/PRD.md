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
- The first screen asks Fly or Portfolio, which is the plain page. It starts at night, unless the owner has
  chosen another hour in the panel
- Fly goes on to three sheets, one thing on each: the story, with what there is to do; where to watch from, 1st, 2nd or
  3rd person with a picture of each, and the sky; and who flies, with the keys. The last answer is the way in, and the
  gesture that lets sound play. A phone, which has nothing to fly with, has the first two and a Start button
- Nothing glows, and nothing moves for nothing. With reduced motion nothing moves at all
- A loader stands in front of it: a helipad with the blades going round over it, a bar, and the link to the
  plain page. Everything is loaded, compiled and gone through once behind it, so that nothing stalls after it:
  no frame of 0.1 s, on the first screen, on the way in, on the first page or at take-off
- All of them start on the first pad, in the view that was chosen. If the pilot flies, the first page opens after a
  word of welcome

### FR2 — Flight
- The aircraft is a helicopter; the landing sites are helipads
- The pilot flies: it flies itself to any place that is clicked, in 18 to 23 seconds, along one smooth curve
  clear of every roof. The stick, the keys or the menu take over
- You fly: clicking a place lifts it off and says which way, and the visitor flies. Nothing steers, holds back over a
  pad, or goes anywhere by itself: with hands off it hovers. SPACE gives it back,
  or, over the pad, sets it down. The choice stays until it is changed
- Arrows run ahead of the aircraft to the next pad, over the roofs in between, low enough not to be in the way. In "You
  fly, and explore" there are none, and nobody says where to
- The cockpit's stick, collective and pedals follow the controls and can be dragged
- Player controls cyclic (forward, back and turn) and collective only
- Aircraft cannot crash or stall: by hand it cannot touch a building with any part of it, brakes before a wall, climbs over a roof, stays over the
  city, and is drawn to the middle of a deck while it is being set down on it
- The pad it is bound for can be seen from anywhere in town, in any weather: a beam of light stands on it,
  its name shows how far it is, and at the side of the picture an arrow says which way it is. On the way
  down the H is in the picture from outside and from the nose; from the seat, the hover display shows it
- A context prompt (`SPACE — X`) appears only when an action is available
- `R` starts a practice landing at the place being flown to, at any time
- ATC lines are dry and professional, and are not shown until the owner has written them

### FR3 — Landing
- A landing flown by hand is graded on sink rate, offset from the pad centre, drift, and heading
- A score 0–100 and a one-line verdict are said by the pilot. The best of each pad are in the menu
- No landing outcome blocks progress
- Once the skids are down and settled, the context action becomes `READ` and what is kept here,
  and after reading, `FLY TO` the next place. One button says so: "Press Space to explore this helipad".
  When the pilot has flown there, the page also opens by itself after a moment. After a flight by hand it waits
- Landing by hand on another pad than the one chosen opens that one instead. Landing anywhere else
  offers to be flown to a pad

### FR4 — The portfolio
- One city, four places: ABOUT (with the skills), EDUCATION + EXPERIENCE, PROJECTS, ACHIEVEMENTS (with
  how to get in touch). In that order everywhere, with skills and contact last.
  Each has a pad and a terminal in front of it, with the real content on its split-flap board, one row
  for each thing there is to read
- Everything opens from anywhere, at any time: a row of a board, a name over the city, the bar, the
  panel's screens, keys and lamps, the computer, or a landing
- A section opens as a page down the right of the window. Beside it, live, is the place it is kept at: the
  terminal, and the aircraft on its pad. Closing it leaves the visitor there
- The foot of a page flies to the next one, and the page there opens by itself or on Space, so that one key leads through
  the whole portfolio
- The panel shows real content before anything is opened: the section, a project, a skill group, a job
- A skill leads to the projects that used it. The computer searches everything written
- Everything comes from one file, `content/portfolio.json`
- The owner can add sections. Up to four of them are in the city, each at the helipad with the least to read
- At rest the screen has on it the bar, what the pilot says and five small buttons at the bottom right; on a pad, one button as well.
- Those are the hour, the weather, the sound, the view (three, and the best one for right now) and the next helipad. A click is the next one along, and the picture on the
  button acts it out. The last opens a list of the four pads. The name slides out for the mouse, the keyboard and a tap.
- Dragging right looks right, and dragging down looks down, in every view. Everything that can be
  chosen is behind Menu
- The visitor chooses the sky: DAY, DUSK or NIGHT; CLEAR, HAZE or RAIN; or LIVE, which follows the
  real time and weather where they are (or, as it is set now, over the owner's city: `SKY_AT`). LIVE asks
  first, sends no more than a rough place (0.1°), and falls back to the clock

### FR4a — The story, and finding out what is what
- There is a pilot in the right-hand seat, seen from inside and outside, whose hands move with the levers and who looks
  at whoever is being spoken to
- The pilot tells the story in subtitles, one or two sentences at a time and nothing twice in a flight. It is about the
  city and the helicopter. It never says which key is next, and nothing about the owner that is not in `portfolio.json`
- Pointing at any of the 196 controls says what it is called, what it is set to and what it is for
- What has been tried is counted, kept, and seen on the panel by its lettering
- In the seat, at every start, a card asks whether to have a quick look at the buttons. Yes goes round eight of them: each is
  ringed, with its name and a sentence, and Next, Skip or working it goes on. No is flying at once. Nothing else happens meanwhile
- "What do these do?" in the corner of the seat does the same later, also in the air, where the aircraft holds still for it
- A click on the lower panel brings all of it close. A click beside it, the stick or taking off goes back
- The menu lists all of them, and picking one shows where it is

### FR5 — Plain page
- A permanently visible PLAIN PAGE link
- The name large at the top. Who, the studies and the jobs are on cards like the projects. On paper it is a plain list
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

The aircraft is a third-party model under CC BY 4.0, so its credit line has to stay on the site. It is at the foot of the menu.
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
- A CMS on the site. Content is typed data in the repo. The owner has a panel for it on the owner's own laptop (`npm run admin`)
- Any second aircraft type
- Realistic navigation, taxi, or takeoff procedures
