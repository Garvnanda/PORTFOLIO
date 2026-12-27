# PROGRESS

Derived from `IMPLEMENTATION.md`. Update after every meaningful change.
A phase is done only when its exit criterion passes.

**Current phase:** Phases 3 to 7 are built, and the content of Phase 8 is in. The project is waiting on the
owner for four things, and on nothing else:

1. **Read what it says**, and add what the resume does not have: a picture for each project and links for
   DevLens, BundleFlow and the live demos, both with `npm run admin`, and the tower's lines in `content/radio.ts`.
2. **Fly it by hand.** The feel has never been signed off by a person (Phase 1's exit).
3. **Listen to it.** The audio plays without errors, but nobody has heard it.
4. **The stranger test**. The site is on Vercel since 2026-12-26, from `main`.

---

## 2026-12-27: the new resume

- `public/resume.pdf` is the owner's latest one. It and the site say the same again: "5x hackathon awardee" in About, and Ctrl+Alt+Vibe in
  November 2025. BundleFlow, the project that won there, says 2025 too (owner).

---

## 2026-12-27: the name in the middle of its space

- **"The space above my name and below my name is not equally distributed."** On the owner's laptop there were 164 px over it and
  54 under it, and the band touched the G. The name now hangs halfway between the top of the window and the band: 116 and 114. It is
  worked out and not set, so it holds from a phone to a wide screen; measured at nine sizes.
- The two ends of the band came up towards the name. They are lower, so that the room under the name is much the same all along it.
- **"The moving trail of skills has text too big."** The words are at about two thirds of the size, in the letters as they are drawn: a
  short word is no longer stretched to the width of a long one. The cards are a tenth smaller, which keeps the band as far from the text under it as
  it was.

---

## 2026-12-27: the pilot, the start and the colours, step 3

- In the panel, under "pilot": all 38 lines, by when they are said. An empty one is not said. The words in braces are filled in, and the panel
  says so when there is one that nothing is filled in for. The tower's lines are not in it: they are not on the site yet.
- Under "look": the hour and the view of a first visit, and the ten colours of the site. Somebody who has been here finds the hour they left it at.
- The panel warns when text gets hard to read on a colour. The buildings, the sky and the lamps keep theirs.
- Each of them has "as it was" beside it once it is changed. What is as it was built is not written down, so the content file is
  the same as before for as long as nothing is changed.
- The winners' row on the board and the arrows to follow had the site's yellow written out a second time. They follow it now.
- The browser tests go by the owner's start, sections and lines, and were run with all of them changed as well.

---

## 2026-12-27: sections of the owner's own, step 2

- **"Will add one more section even if possible."** In the panel, under "own sections": a name, and entries with title, place, date,
  text, links and a picture, laid out like Education. For each section the owner says whether it is on the plain page only or in the
  city as well. Which helipad is not asked: it is the one with the least to read, worked out when it is put in the city, and it
  stays there.
- In the city it is a section like the others: a row at the foot of the board, a name in the bar, a lamp, a stop on the knob, in the
  search, read aloud, and on the page of its helipad under what is there. Four at most, because each takes a row of a board.
- They come after all the others. Nothing that was there has moved, and with none of them the site is as it was.
- **What is left empty is left out now.** A study without a place said "Where it was goes here." to visitors. What cannot be left out,
  such as the short text about the owner, the panel does not save empty.
- The last row of the Education board, when there is more than fits, opened a study that does not exist. It opens the first that is not
  on the board.
- Built and tested in a copy: the owner had the panel open in this folder at the time.

---

## 2026-12-27: a panel for the owner, step 1

- **"Let's make an admin panel that will handle all of it: add, remove anything, change content on my behalf."** `npm run admin`. The
  owner chose where it runs (only this laptop), the password, that Save does not commit, and the look. `IMPLEMENTATION.md`, Phase 9, has
  the rest of it: sections of the owner's own, and then the pilot's lines, the start and the colours.
- The words moved from `content/portfolio.ts` to `content/portfolio.json`, by a script and compared one by one; the page before and
  after was compared pixel by pixel. Title and description moved there from `index.html`.
- **Now that anything can be changed, the site was built with one of each and with far too many of each.** Found and fixed: a name with a
  Q or a dot in it stopped the start screen, so the panel does not take one; an award that is for no project, or for a hidden one, pointed
  at project 0; anything that was no win counted as a runner-up place; the rows of achievements had holes with other than three wins.
- The achievements are laid out by how much room there is and no longer on six columns. With three wins and two others it is the same.
- Old chat logs, old models, videos and the second CV are out of the folder.

---

## 2026-12-26: the first deploy, without its styles

- The owner opened the site a minute after the first deploy and saw it with no styles: plain buttons, Times, the picture in a
  strip at the top. The main stylesheet had answered 404 at that moment, and `vercel.json` said to keep everything under
  `/assets/` for a year. Vercel says so for a 404 too, so the browser kept the 404. Found in the owner's Chrome: 404 in the
  cache, 200 from the server.
- The caching rules are gone, for `/audio/` as well, and the built files are in `/static/`, where nobody holds a 404.
- The check before the deploy missed it: the stand-in for Vercel sent its 404s without those headers.

---

## 2026-12-26: blades that go round, and stand

- **"Can you make the wings of helicopter really move instead of a circle moving, and still when helicopter is standing."** The
  blurred disc is gone, on the tail as well. The four blades are always there, with a short smear behind each, which is what a
  film would have. They turn at 16 rad/s and not the real 41: at 41 there are 33 degrees between two pictures, and the eye sees
  blades jumping about in place of going round. It is 12.7 degrees now at 72 fps.
- On the ground they run down in five seconds and stand, and the rotor is silent with them. They start with whatever lifts it. How
  it flies has nothing to do with it: `flight.rotor` is for the eye and the ear only.
- The story said the engine was running. It no longer does.

---

## 2026-12-26: a view button, and no hole over About

- **"Adds a view button (1st person, 2nd or 3rd, best view)."** The fifth in the corner. The best view is what the menu calls
  "Let the camera choose". An eye on the button's helicopter moves to where it is looked at from.
- **"A huge gap between content and about."** On the plain page the names of the sections are as wide as the page, and About comes
  right under them. From the addresses to the heading it was 190 px, half of it nothing.
- In windows under 1240 px what the pilot says is above the buttons, and under 820 px the buttons go up the side.

---

## 2026-12-26: About, Education and Experience on cards

- **"This is looking too white and plain, but the below achievements + projects look awesome."** On the plain page those three are
  on yellow, paper and slate cards now, picked by the owner from pictures. Skills are as they were. On paper it is still a black
  list on white.
- The helicopter in front of a strip of skills was at the top for an hour, and sent back: "keep the garv nanda, as previous one".
  The top is the name alone.

---

## 2026-12-26: a new order, four buttons in the corner, and which way a drag goes

- **"You gave achievements very much priority."** The order is About, Education, Experience, Projects, Achievements, then Skills and
  Contact, on the plain page, in the bar, on the lamps in the cockpit and round the helipads. Five topics and four pads: Education and
  Experience share the roof (chosen by the owner), Projects has the island and Achievements the park. The city, the flights and
  their tuning are what they were; only what the boards say has moved. What a visitor had read is forgotten once, as it is kept by number.
- **"Add the buttons from the right bottom corner."** Hour, weather, sound and next helipad, always there, with the name sliding out
  under the mouse (picked by the owner from two pictures, as were the four). The icons act out what they do. `ui/Tools.tsx`.
- **"When I drag, the helicopter peeks in the opposite."** The picture went where the hand went for a while. Left and
  right, and then up and down, were put back the same day: dragging right looks right, dragging down looks down, as before.

72 fps in flight, 68 and up while the sky changes or the list opens (Intel UHD, tier `low`). 45 draw calls and 118k triangles.

---

## 2026-12-26: the old seat, the lower panel, and a question before the flight

- **"The maximum view is blocked by the front screens, make it like the previous one."** The seat is back. In flight by hand it is
  exactly where it was before both rounds. With the pilot flying it is there too, and on the pad 8 cm
  further back, so that the name on the terminal and the keys of the lower panel are both in the picture (chosen by the owner). Leaning back and forth when
  the controls change hands is gone, and the code for it.
- **"Find a method to show the buttons below."** A click anywhere on the lower panel brings all of it close. A click beside it, the
  stick or taking off goes back. From the seat its keys cannot be pressed by accident any more.
- **"The information of buttons is still not there … a card at the start: do you want to get info about all this?"** In the seat,
  every time: *Would you like a quick look at the cockpit buttons?* Yes is eight steps, one button at a time, each with its name, one
  sentence, Next and Skip. No is flying at once. Nothing happens behind the question: the pilot's first page and first words
  wait. *What do these do?* stays in the corner of the seat, on the pad and in the air, where everything holds still for it.

Found on the way and fixed:

- The view drifted two degrees in the first second after the start, as the rehearsal behind the loader left the head where it is in
  flight. It is at rest from the first picture on now.
- Coming back from the lower panel, the head stopped a few degrees short: the way back ended with the zoom and not with the head.
- Close to the panel a frame took 19 ms, as the panel was painted first and then covered by its controls. The controls go first now:
  14.6 ms.
- The browser test of all 196 controls clicked while the head was still moving, which is why it failed once in a while on a busy
  machine. It waits for it now.

Measured on the owner's laptop (Intel UHD, tier `low`, 1904 x 905): 72 fps in flight, 63 to 72 in the tour. 44 draw calls and
114k triangles at the end of that run.

---

## 2026-12-26: most of the last round taken back, by the owner's word

The section under this one went further than what had been asked for. What the owner said, and what was done:

- **"The flight experience is changed, I don't want that."** The keys on the screen, the lesson, the card with every place and
  "Fly it myself" are gone, and the code for them with it (`ui/Keys.tsx`, `ui/keys.css`). Flying looks as it did before. On a
  pad there is one button, *Press Space to explore this helipad*. With the pilot flying, the page also opens by itself, as it did.
- **"I don't like the cockpit screens, undo them."** The panel has its nine screens again, where they were. The metal of the
  buttons stays ("looks good, don't change them"). The screens are drawn with twice the pixels, sampled finer, and are no
  longer smoothed with the rest of the picture. The seat was moved 18 cm nearer, which was taken back the same day (above).
- **"5x hackathon winner: remove this line from everywhere."** It is one plain sentence in the text about the owner, and
  nowhere else: not on the start screen, the board, the panel, the pages or in the description for search engines.
- **"Give priority to winners, name all three as Winner."** Three winners first, on yellow, then the two runners-up. The board
  has them in the same order.
- **"I just want my skills, in short, every skill of the same length."** The band of the start screen carries twelve names, one
  to a card, all set to one width. No groups and no awards there. The full list on the pages is as it was.

Fixed on the way: in the bar, the name of the page that is open could not be read with the pointer on it.

Measured (Intel UHD, 1904 × 905): 142,368 triangles at the worst of 32 places and at most 54 draw calls. 65 to 72 frames a second
on every step from the start screen into the air, one frame of 35 ms on a change of view. The finer screens cost nothing that
can be measured: with and without them it is 66 and 67 in the seat, 69 and 70 in flight. The three pictures of "where do you
want to sit?" were taken again.

Checked: 388 unit tests, the boundary check, types, lint and the production build. 60 of 61 browser tests in the full run. In the
other one the very first click after the start did nothing; it passed three times out of three when run again, also under load.

---

## 2026-12-26: a cockpit that can be read, controls that are taught, and achievements in front

"Very good, I loved it", and then what was still wrong. Each of them, and what became of it:

- **"I'm still unable to understand the helicopter's control."** The first flight by hand is a lesson now: the pilot names a
  key or two, and does not go on before they have been used. The six keys stand at the bottom left, as they lie on the
  keyboard, with what each does. They light up as they are used, can be held with the mouse, and Hide puts them away.
  The lesson comes once per browser. It is over early for whoever gets to a pad without it.
- **"The buttons still feel like a model, I want them to feel like metal, with shadows."** Knobs are knurled and spun, keys
  milled with a bright edge, levers chromed, the plates brushed. All of it is worked out in the shader from the size of
  each piece. Each throws a shadow that gets smaller as it is pressed. Long knobs, which hid their own names, are shorter,
  and keys that lay flat stand up. No draw call more, no light more.
- **"The screen in the cockpit is not visible from normal distance."** Nine small screens became
  three large ones, a strip over them and the computer on the pedestal, in a panel laid out afresh, and the seat is 14 cm
  nearer. A screen was some 105 px wide in a window of 1536 × 730 and is some 210 now, with half as much on it. Leaning in
  still works, and nothing needs it.
- **"After landing everything stays the same."** Every landing ends with a card: where this is, *Press Space to explore this
  helipad*, and the other places to go straight to. What has been explored says so. The page does not open by itself any
  more, with the pilot flying either.
- **"Too much numbers and data in my projects."** The figures beside each project are gone. The ones that matter are in its
  text.
- **"My achievements are missing in the whole thing."** They have a helipad (the second island), a board with its
  headline in yellow, a page, a name in the bar, five keys and the middle screen of the cockpit, a line on the start screen,
  and they come first on the plain page. There may be only four pads, so **contact moved in with Experience**. It keeps its own
  page and its name in the bar.
- **"I just don't want my projects to be there"**, on the band of the start screen. It carries the five awards now, on yellow
  and white, with a group of skills between every two.

What somebody had read before this is forgotten once, because the sections are numbered differently.

Also: a second click on a screen leans back out from wherever the head was when it leaned in. The name of a place no longer
shows round the edges of the one being flown to. The loader goes through all five pages, not four.

Measured (Intel UHD, 1904 × 905): 140,498 triangles and 50 draw calls at the worst of 32 places, 72 frames a second in
flight, no light more than before. The three pictures of "where do you want to sit?" were taken again.

Checked: 391 unit tests and all 61 browser tests, the boundary check, types, lint and the production build. The one browser
test that times its pictures now goes by itself before the rest. With two more browsers on the same GPU it measured them.

---

## 2026-12-26: a story, a pilot, and hands off the controls

What the owner asked for after living with the palette for a day, and what became of each:

- **"This deep colours, like blue and red, are not looking good."** Day is slate and dusk is clay. Night was graphite and
  stays. The two loud coats of paint on the helicopter went with them.
- **"By default select the night mode."** It starts at night, also for whoever was here when it was dusk, and the arrows
  on the first screen change it.
- **"The rings part is controlling my helicopter."** It was: `helm` held the line and the height to the next ring. Rings,
  instructor and that help are gone (`sim/coach.ts`, `scene/Gates.tsx`). By hand, nothing moves but what is moved. The
  protection against buildings stays. There is a third answer to "who flies": you fly, and explore.
- **"Arrow based directions, visible and not blocking the view."** Eight yellow arrows run ahead to the next pad, over the
  roofs, below the line of sight. One draw call.
- **"A story thing", "which mode you like, with images".** Between the first screen and the seat are three sheets: the
  story and what there is to do, where to watch from with a picture of each, and who flies.
- **"If possible add a person or driver."** A pilot sits in the right-hand seat, holds the stick, looks into a turn and at
  whoever is spoken to. It is one of the two figures of the model the aircraft came from, in a suit of our own:
  nothing was downloaded. The pilot tells the story in subtitles.
- **"People should get to know about my each button, but it shouldn't be boring."** Every one of the 196 says what it is for
  in a sentence. What has been tried stays lit and is counted. Show me the cockpit goes round the eight best, each ringed,
  each worked and not explained. When it is quiet the pilot remembers something odd about a switch.
- **"Remove unnecessary things from the screen."** Gone from it: the six key buttons, the lit key, the radio card, the
  sidebar of lines, who flies, sky, camera, settings and plain page. All that can be chosen is behind Menu. In the air
  there is no button at all. Numbers are off.
- The boards stopped in the middle of a word ("BUILD M.."). They stop at the end of a clause now.
- The landing lamp burnt out the paint of the deck it stood on.

**Numbers.** Worst view of the flight: 141,729 triangles of the 150,000, 54 draw calls at most. The pilot is 6,519 of them.
On the Intel laptop 72 fps on the start screen, the sheets and in the air, 65 to 70 while a page opens. The longest frame
after the loader was 42 ms, once in three runs, at take-off; the others were 35 ms or less.

**Checked** with 388 unit tests, the 59 browser tests (three failed in the full run, for reasons in the tests
themselves, and passed after those were put right), the production build, and pictures of the new screens at three hours, on
a desktop and a phone both ways up. Not yet seen by the owner, and nobody has flown it by hand.

---

## 2026-12-26: one palette for everything

The owner liked the new start screen, and asked for the whole project in its colours.

- **One list of colours**, `palette.ts`. Before, the city had airport black and yellow, the pages white paper, the panel
  mint and magenta, and the plain page a light and a dark version of its own.
- **The hour's colour is on everything**: the bar, the pages, the settings, the buttons, the loader, the plain page, and
  in the city the helicopter, the pads, the split-flap boards, the letters on the roofs by day and the screens in the
  panel. Changing the hour fades all of it, and repaints the helicopter.
- **Pages** come in as one of the start screen's two sides, with its round edge. Titles are its letters, and the
  projects its cards, in the same three colours in the same order. The plain page opens on the same backdrop.
- **Two shapes.** What is pressed is round, and the one to press next is white with an arrow. What is read has corners.
- **Yellow means the way to go**: the rings, the pad on the map, the key to press next, the name it is bound for.
- Capitals are for the boards and the panel, where the real thing has them. Buttons are written like sentences.
- The names over the roofs were outlined text, which was hard to read by day. They are small labels now, and stay clear
  of the panels in the corners.
- Gone: `ui/Flaps.tsx`, a font of 60 kB for the roofs, and two sets of colours.

**Numbers.** Worst view of the flight: 136,906 triangles, 53 draw calls at most. On the Intel laptop 72 fps on the start
screen and in the air, 70 to 72 while a page opens, and no frame longer than 21 ms after the loader.

**Checked** with 394 unit tests, all 57 browser tests, the production build, and pictures of every room at all three
hours, on a desktop, a tablet, and a phone both ways up. Not yet seen by the owner.

---

## 2026-12-26: a start screen that is a studio

The owner called the first start screen "AI slop", and did not like the second either, which had the name in lit
letters on a bridge: "creative, not glowing, better animations", with three references. That one is gone, with its
sign, its lap and its reflections. This one is a mix of the three references.

- **Flat colour, one word, one object.** The name is as wide as the window, in capitals drawn for this. The real
  helicopter hangs in front of it, its tail behind the letters, and follows the pointer a little.
- **Three hours are three colours.** The arrows send the helicopter off over one side and bring it in from the
  other in another coat of paint: blue for day, red for dusk, grey for night. The city has that hour, and that helicopter.
- **The projects go by behind it** on a band, a card each. A click opens that project on the plain page, which now
  goes to the part of it that a link names.
- **The second screen says the hour** instead of the name. Rain falls down the backdrop, and haze takes its edges away.
- **The way in is a curtain.** The two sides close on the studio and open on the city. What is written over the city
  waits until it can be seen.
- Entrances are letters rising from behind their own line. Nothing glows. With reduced motion all of it stands still.

**Numbers.** Start screen: 26 draw calls, 35,330 triangles. Worst view of the flight: 137,926 triangles, 53 draw
calls at most. On the Intel laptop it holds 72 fps through every swap, into the seat and into the air, and the longest
frame after the loader is 21 ms.

**Found on the way.** The plain page crashed when it was opened at one of its parts: this Chrome returns a promise from
`scrollIntoView`, and React took it for something to call on the way out.

**Checked** with 390 unit tests, all 57 browser tests, the production build, and pictures of both screens on a desktop,
a wide one, a tablet, and a phone both ways up. Not yet seen by the owner.

---

## 2026-12-26: ready for Vercel

**The meter is off.** The `r3f-perf` overlay is shown in development at `/?perf` only, at the owner's request.
It was never in the production build.

**Checked** by a clean install from the lockfile, `vercel build`, and Chrome on what that made, served by the
routes Vercel wrote: desktop, phone, the plain page, and a 10 Mbit line (loader at once, start screen after
5.5 s, 3.7 MB). No error, no failed request, no request to another host, no placeholder.

**Found and fixed**
- The build would have failed on Vercel. `scripts/check-boundaries.mjs` cut the first character off its path,
  which is right on Windows and turns an absolute path into a relative one on Linux. It also failed in any
  folder with a space in its name.
- `/portfolio/`, with a slash at the end, was a 404. It goes to `/portfolio` (`trailingSlash` in `vercel.json`).
- Vercel compiles `api/` by the root `tsconfig.json`, which did not know Node's types: five errors in its log.
- Node is pinned to 24, the version it is tested on.
- A rule for `Cache-Control` that never matched `/` is gone. Vercel's own default does the same.

**Left:** `npm audit` has five findings in development tools (Vite's server, Vitest) and none in what ships.
`npm audit fix` updates them.

---

## 2026-12-25: a loader, and nothing late after it

The owner: "if you want a loader, add that, but don't add the start jitter of even 0.1s".

**The loader** is a helipad with blades turning over it, in `index.html`, so it is there before the site is.
Behind it everything is loaded, and then gone through once: the seat, the settings, flying, all four pages
(`rehearse` in `scene/WarmUp.tsx`). The black cover and "One moment, the city is still loading" are gone.
2.5 seconds to the start screen on the owner's machine, from a local server.

**An even pace.** The larger part of what looked like jitter was not slow frames but uneven ones: on a 144 Hz
display a frame was up for one, two or three refreshes, in no order. The site now measures the display and
itself behind the loader, and shows every frame for the same number of refreshes. See `TECHNICAL.md`.

Integrated graphics, 1904 x 905, 144 Hz, by when frames were really drawn:

| | Before | After |
|---|---|---|
| Longest frame, start screen | 56 ms | 21 ms |
| FLY YOURSELF | 77 ms | 28 ms |
| First page | 56 ms | 21 ms |
| PROJECTS, first time | 70 ms | 21 ms |
| Frames unlike the one before, start screen | 69% | 5% |
| The same, flying | 49% | 6% |

**Found on the way**
- 70 ms on entering the cockpit was the browser drawing the old favicon, a stock one with 15 blur filters. It is
  a helipad now, in four shapes.
- Opening a page in the middle of a lift-off spoiled the next one: the aircraft hung 10 cm over the deck. An
  older fault, that the rehearsal brought up every time. `settle` in `CameraRig.tsx` ends it.

New browser test: `loader`. It fails if any frame after the loader takes 0.1 s.

---

## 2026-12-25: walls, smoothness and two start screens

The owner: "i can bump my helicopter into the building", "some glitches and some smoothness issues", two
start screens, and the seat as the camera to begin with.

**Buildings.** They were met by a point under the mast, so 12 m of rotor went into every wall, and then the
speed went to nothing in one step. Now `keepOff` in `sim/assist.ts` lets the aircraft go slower and slower
towards a wall and never nearer than about 8 m, keeps what speed it has along it, and holds it above roofs, the
river and the edge of a deck. The only roof to land on is the one with a deck. In rough flying through the real
city part of the rotor was in a building 10% of the time, and is now never.

**The camera behind** went into buildings and jumped by as much as 11 m where a roof began. It comes in when
there is a wall behind it, and eases. Both are tested in `scene/flyingInTown.test.ts`.

**Judder.** Flying took 13.7 ms a frame on integrated graphics at 1904 x 905, so on a 144 Hz screen frames came
after two refreshes or three, in turn. The step down in resolution waited for a page to be opened, which
nobody flying does. Now it is taken in the air, for one frame of 35 ms: 62 fps became 86.

**Start.** FLY or PORTFOLIO, then FLY YOURSELF or AUTOMATED with the sky under them. Everybody starts in the
1ST PERSON VIEW; BEST VIEW is still in the list.

---

## 2026-12-25: the owner's content

Filled in from `resume.pdf` at the owner's request: name, role, seven projects, five awards, two jobs, a
degree and two certificates, 40 skills in four groups, three ways to get in touch, the CV itself, and the
title and description of the page. The line about aviation and travel is from `IDEA.md`. Nothing else is
known, and nothing else is said.

**New for it**
- `AWARDS`: a list of hackathons on the ABOUT page, and a yellow line at the project that won it.
- `results` of a project: the few numbers worth reading first, set large. 0.998 AUROC, 22 of 22.
- A board gives as many entries a second row as there is room for, and of dates that do not fit beside a
  name it keeps the last year.
- LIVE is the sky over New Delhi, and no visitor is asked for a position any more.
- The role is left out of the bar where it does not fit. On a phone it pushed the bar onto a third line.

**Found on the way:** a sound that failed to load before the start screen was listening, behind an ad blocker
for one, kept the site on its start screen for good. It came up once in a full run of the browser tests.
Now it is listened for from the start, with a test (`src/audio/sound.test.ts`).

**Kept quiet, as the owner asked:** the phone number is folded away under the other ways to get in touch, one
click from being read, and is on no board, cockpit screen or search. "5x hackathon winner" is a small line
over the list of hackathons and nowhere else: it was the first thing the start screen said.

---

## 2026-12-25: a portfolio from the first second

The owner: "still not impressed, make it better as per your perspective". What was wrong with it, looked
at as a stranger who has been sent a link: the start screen hid the city behind black; every flight ended
in small text on a screen inside a metal frame; about 25 small buttons were in sight at all times; and the
plain page looked like another site. `IDEA.md`, `PRD.md`, `ARCHITECTURE.md`, `TECHNICAL.md` and `README.md`
are changed to match.

**The start screen** is the city at dusk, live, with the helicopter going round over it and the owner's name
in front. The list of self-tests is gone. On a phone the picture is above the words.

**Pages** are a sheet down the right of the window, with the place they belong to beside it: the terminal
with its board, and the aircraft on its pad. They used to lie on the cockpit's main display, where two
thirds of the window were bezel. Projects are a list like a departure board and then one large section
each; jobs are stops on a line; contacts are large enough to hit.

**One yellow button** leads through all of it. AUTO DRIVE opens the first page at once, the foot of each
page flies to the next, and the page there opens by itself a moment after landing.

**Split-flap titles** (`ui/Flaps.tsx`), like the boards on the terminals, for the name, the pages and the
projects. Nothing else on a page moves.

**Fewer controls.** Sky and camera are two words, each with its choices behind it. The credit for the
aircraft is at the foot of SETTINGS.

**The plain page** has the same yellow, black and white, and is dark for whoever's computer is.

**Also**
- Taking off right overhead, the aircraft left the picture at the top. The camera beside the pad follows it, and the
  cut to the next one comes sooner.
- A page opened and closed again between two frames left the aircraft at the place before. A test found it.
- `PageCamera.tsx` and the `gsap` package are gone. The lens is shifted, not turned, to make room for words.

**Checked:** 384 unit tests; all 54 browser tests; build and boundary check. A few changes were made after the
full browser run, and the tests they touch were run again. On the owner's laptop, at 1920 by 1000: 81
fps on the start screen, 77 beside a page, 74 while scrolling it. The lap behind the name is at most 44
draw calls and 122,665 triangles; the most anywhere is still 147,598 in flight, which is close to the
ceiling of 150,000.

---

## 2026-12-25: who flies, and something to do on the way

The owner liked the one city, and asked for: far more for the visitor to do, helipads that can be seen,
a choice of auto drive or manual at the start, and better flying in both. `IDEA.md`, `PRD.md`,
`ARCHITECTURE.md`, `TECHNICAL.md` and `README.md` are changed to match.

**The choice**
- The start screen asks: AUTO DRIVE or MANUAL. It stays as chosen from flight to flight, and the same two
  words at the bottom right change it. A phone has nothing to fly with and gets one START button.

**Something to do**
- On every flight there is a ring of light for each thing that is kept at the place ahead, five at most.
  Each one flown through sounds the next note and puts up a line, PROJECT 2, that opens that page.
- By hand, an instructor names one key at a time, and that key lights up on the screen, where it can be
  held too. After the landing: the score, the rings, and the best so far at that pad.
- Wherever the visitor stands there is a button for each of the other places.

**Pads that can be seen**
- Fresh white and yellow paint on a darker deck, rings twice as broad, an H of 5.4 m where it was 4.2, a
  dashed white ring on the apron and a yellow one round it, bigger lights, and lights in the ring. A beam of light stands on the pad it is bound for, and
  fades once the H can be made out. The name says how far it is, and at the edge of the picture an
  arrow points the way.
- The camera behind the aircraft climbs and looks down on the way in, so the H is in the picture to the end.
  From the seat the panel hides any pad inside 40 m, as it does in the real thing. The pilot sits up to put
  that off, and the hover display takes over.

**Auto drive**
- Curves instead of three straight parts, banking in the turns, coming in forwards with the board ahead.
  18 to 23 seconds. It used to come in sideways, turning on the spot.
- BEST VIEW cuts between four cameras: beside the pad, outside, the seat, beside the other pad. Picking a
  view turns that off.

**Manual**
- A and D turn it at any speed. They used to slide it sideways when it was slow, and nobody could tell why.
- It turns in half the room, climbs twice as fast, and S stops it in half the distance. Q can be held all
  the way down: a cushion of air takes the last of it.
- Hands off, it keeps to the line and the height of the next ring, slows down for the pad, and turns to
  face the board over it. TAKE OFF FOR X lifts off by itself; over the pad SPACE is LAND IT FOR ME.
- A unit test flies all twelve pairs of pads doing nothing but what the instructor says, a third of a
  second late: on the right pad, facing the board, within 40 seconds, every time.

**Found by flying it in the browser**
- Below 60 frames a second the take-off by hand put an end to itself: the second physics step in a frame
  took the first one's own lever for the visitor's.
- Down in the river, FLY ME TO ABOUT did not fly anybody anywhere once MANUAL had been chosen.
- Names over the city ran under the panels in the corners; on a phone the prompt ran under the view buttons.

**Measured** over 360 positions on all twelve routes, day and night, four cameras:

| | Worst found | Ceiling |
|---|---|---|
| Draw calls | 53, leaving ABOUT, chase view | 100 |
| Triangles | 147,598, leaving ABOUT for EXPERIENCE, from the seat | 150k |

The triangles are close. Whatever is added next has to be paid for with something taken out.

---

## 2026-12-25: one city, four places, any sky

The owner, looking at it as a stranger would: the idea is good, the execution is not. What is the
point of flying and landing? Everything must be there for a reason. One world with four places to land,
not four worlds. Day, night, haze, and the weather as it is now. And of the first answer to that, with
the content on black panels round the pads: "like ai generated posters standing in air".

This replaces the four cities, the approach funnel, the chevrons, the cruise through cloud and the
board of stops. `IDEA.md`, `PRD.md`, `ARCHITECTURE.md`, `TECHNICAL.md` and `IMPLEMENTATION.md` are
changed to match.

**One city**
- Four pads: an island (ABOUT), a roof among the towers (PROJECTS), the next island (EXPERIENCE), a
  park (CONTACT). Each can be seen from the first.
- At each a terminal: stone end walls, a timber soffit with lamps in it, a hall behind glass, the name
  on the roof in letters, and across the front a split-flap board listing what is kept there. It turns
  to its text as somebody arrives. Pointing at a row shows it on the panel; a click opens it.
- The names of the places stand over the roofs, each with a line down to its own. A click flies there.

**Getting there**
- The autopilot plans one smooth curve, 13 to 21 seconds, over every roof on the way.
- By hand it brakes before walls, climbs over roofs, and is drawn to the middle of a deck.
- Closing a page leaves the visitor on the pad where that page belongs.

**The sky**
- DAY, DUSK, NIGHT by CLEAR, HAZE, RAIN, easing from one to the next. LIVE follows the real time and
  weather (Open-Meteo, position rounded to 0.1°, only when asked), or the clock alone.

**The look of everything on top**
- The nose camera tilts up on a pad and a phone held upright turns to the left, so that the board is in
  the picture. The letters on the roofs are lit at night and dark metal by day.
- One typeface and one yellow, from airport signs. The stack of boxes at the bottom right is two lines
  of words. The equipment hut on every pad is gone: it had no reason to be there.

**Measured**, on the integrated Intel GPU, power scheme "Silent", 1904 x 905, in a headless Chrome:

| | Worst found | Ceiling |
|---|---|---|
| Draw calls | 53, taking off from ABOUT, chase view | 100 |
| Triangles | 145,798, in flight to PROJECTS, from the seat | 150k |
| Model textures | 50 MB | 150 MB in all |
| Download | 4.7 MB | 40 MB |

- First flight, at full resolution: 60 fps on average, 1% of frames over 27.7 ms. Not a locked 60.
- After the first page is opened the low tier is on: 74 fps on a roof, 82 in flight, 1% over 20.9 ms.
- 331 unit tests and 46 browser tests pass. The owner's own Chrome was looked at but not timed with the
  terminals in it: its display was off, and Chrome draws once a second then.

**Bugs found and fixed on the way**
- Put under the ground, the aircraft stayed there: running into a wall is undone by going back to where
  it was, and that was under the ground as well.
- On a screen with one pixel to a pixel, stepping down from the high tier went to a middle tier of the
  same resolution and saved nothing. It goes straight to the low one now.
- The specks on the deck were squares of up to seven centimetres. From the nose camera they looked like
  what they were. The grain is in the shader now.
- Names held at the top of the window lay over the panel when looking down at it.
- The check for shaders compiled in flight counted the ones its own measuring had caused.

---

## 2026-12-25: a portfolio first

The owner flew it and still found it incomplete: buttons without meaning, a row of brightness
knobs, levers that did not move, traffic made of boxes. And the larger point: it is a portfolio,
not a game. People should come, interact, and get to know its owner. This changes the concept, so
`IDEA.md`, `PRD.md`, `ARCHITECTURE.md` and the rest are rewritten to match.

**The portfolio**
- Six sections instead of four chapters, open from anywhere at any time: a bar along the top, the
  panel's screens, keys and lamps, the computer's search, or a landing. All from one file,
  `content/portfolio.ts`, still `PLACEHOLDER` throughout.
- The start screen says whose site it is. The aircraft flies itself; SPACE or the stick takes over.
  Only a landing flown by hand is scored.
- The seat leans in to the panel to read, and back to fly or to look down.

**The cockpit**
- Every control rethought. Keys show and open projects, skills and jobs, and light when they are
  the one showing; knobs turn through them. Others change the hour, the weather, the city, the
  traffic, the paint, the autopilot's speed, the voice that reads aloud. The dimmers are gone.
- Keys sink and flash, knobs turn by dragging, each kind has its own sound, and pointing at
  anything says what it does and what it is set to.
- Stick, collective and pedals follow the flight and can be dragged to fly it.

**The city**
- Saloons, hatchbacks, 4x4s, vans and buses with windows, wheels, lamps and light on the road, each
  lane at one speed and never touching.

**Smoother** in the owner's own Chrome at 1920x889, quality HIGH, "Silent" power plan: 57 to 62 fps,
slowest hundredth of frames 19 to 21ms. 37 to 40 draw calls, 139k triangles, 50MB of model textures.
- The screens were drawn by the graphics chip, which then waited for itself at every upload. The
  slowest twentieth of frames went from 41ms to 20ms.
- Nothing is drawn behind an open page: 38 fps to 144 while reading.

**Tests:** 313 unit tests; 43 browser tests, which click all 196 controls, drag a knob and the
stick, open every section from the air and land by autopilot.

`@react-three/drei` is uninstalled: nothing used it any more.

---

## 2026-12-25: a real aircraft, a real city, and a cockpit that works

The owner still found it cartoonish: shapes floating when zoomed out, no shadows on parts, a
bland world, and buttons that did nothing. Asked for more metal, better colours, more detail
than the EC135 model had, every button embedded and working, and roads, trees and buildings.
Third-party assets are allowed again. This replaces "every model must be ours" from the same day.

**Aircraft**
- The EC135 is back, rebuilt by `scripts/build-aircraft.mjs`: crew and stretcher dropped, every
  knob, key and lever found and numbered, and how much sky each vertex sees stored as shading.
  That is the soft shadow between parts, at no cost per frame. `build-livery.py` removes the
  real operator's livery, logos and registration and leaves our own gunmetal and copper.
- Its shadow is its own outline, drawn once from above; it sharpens as the skids come down.
- Metal reflects the pad's own sky with a lit skyline under it. The landing light and the
  searchlight fall on the ground, water and walls.

**Cockpit**
- 196 controls, each with its own name and its own job (`content/cockpit.ts`), all of them part of
  the panel's mesh. Nine screens and five round gauges show live data. Clicking a screen leans in.
- The chapter page sits on the main screen inside its own metal frame.

**World** (`scene/city.ts` and what draws it)
- An island helipad in a river that runs under the whole approach, through a city: streets with
  markings and crossings, shops, traffic, street lamps, parks, trees, bridges and towers. A
  different city for each pad. Water, wet asphalt and glass reflect it.

**Bugs found and fixed on the way**
- Painting the city's shade on a GPU canvas hung the owner's Intel driver four times
  (LiveKernelEvent 141). It is done on the CPU now, as one path. Not seen since.
- A browser that refuses WebGL left the start screen waiting for ever. It gets the plain page now.
- Clicking a screen a second time did not lean back out while the speed was changing.

**Measured** in Chrome at 1904x905, Intel UHD, "Silent" power plan, on mains:

| View | Medium | Low |
|---|---|---|
| Seat, on the approach | 53 fps | 67 fps |
| Seat, on the pad | 48 fps | 61 fps |
| Third person, at the pad | 46 fps | 60 fps |

At most 41 draw calls, 133k triangles, 50MB of model textures; `public/` is 3.1MB. Medium misses 60
on this machine, so the site steps itself down to low during the briefing. That is resolution and
nothing else. Not yet measured on the "Balanced" or "Performance" plan.

**Tests:** 303 unit tests, including one per control. The browser suite clicks every control with a
real mouse except the two that leave the page or fill the screen, which it only points at.

**Decided by the owner, 2026-12-25: FXAA stays.** It is not on the effects list in `CLAUDE.md`, but the
cockpit's long edges crawl without it.

---

## 2026-12-25: dark and realistic

The owner found the daylight look cartoonish and asked for real graphics and a dark theme.
This replaces the "stylized golden-hour" decision in `IDEA.md`.

- **Light:** pad 1 before dawn, pad 2 last light, pad 3 fog after dusk, pad 4 night.
- **Materials** (`scene/surface.ts`): grain, stains and uneven gloss on every surface, skin
  joints, rivets and soot on the hull, backlit keys, and screen light falling on the cabin.
- **Ground:** soil and grass at every scale instead of flat fields; wet tarmac that
  reflects the lamps and the sky.
- **Trees** (`scene/trees.ts`): grown leaf by leaf onto one texture, 620 of them.
- **Also:** clouds lit from the sun's side, town lights to the horizon, navigation lights,
  reflections taken from each pad's own sky.
- **Bug found and fixed:** the contrast effect turned near-black pixels solid white. A film curve
  that cannot go negative replaces it.
- **Measured** in the owner's Chrome (1920 wide, Intel UHD, "Silent" plan, quality high): 90fps on
  the approach, 80fps in the hover, 85fps on the cruise to pad 4, p99 21ms, worst frame 28ms.
  15 draw calls, 29k triangles, 11MB of textures. The daylight version ran at 55 to 68fps.
  The gain came from drawing the glass from outside only and a cheaper cabin material.

---

## Phase 0 — Scaffold

- [x] Vite + React + TS project created
- [x] All dependencies from `TECHNICAL.md` installed, `three` version pinned
- [x] Folder structure created exactly as in `ARCHITECTURE.md`
- [x] `<Canvas>` rendering an empty scene with a grid helper
- [x] `r3f-perf` overlay visible and staying visible for the rest of the project
- [x] `leva` dev panel wired up
- [x] `docs/PROGRESS.md` created from this file
- [x] ESLint rule or documented convention banning `new` inside `useFrame`
      — implemented as `scripts/check-boundaries.mjs` (oxlint ships no
      `no-restricted-syntax`); also blocks React/Three imports in `sim/`

**Exit:** empty scene renders at 60fps with the perf overlay showing draw calls.
- [ ] Exit criterion passed — grid, overlay and panel confirmed rendering by
      screenshot; the 60fps reading needs a human with the tab in the foreground,
      because R3F does not start its loop in a backgrounded tab

### Deviations from the docs, for the record

- `three` pinned to `0.182.0`, not a version named in the docs.
  `@react-three/postprocessing@3` peer-requires `>= 0.182.0`.
- Vite's React-TS template now ships **oxlint**, not ESLint. Kept oxlint and
  wrote the two architectural rules as an AST script instead of adding ESLint
  plus typescript-eslint for two rules.
- `"strict": true` added to `tsconfig.app.json` — the template omits it and
  `CLAUDE.md` requires it.
- `r3f-perf` pulls its own nested `@react-three/drei@9` (peer `react@18`).
  Install warns; renders fine. Revisit if it breaks at Phase 3.

---

## Phase 1 — Feel

- [x] `sim/state.ts` — the mutable `flight` object
- [x] `sim/flightModel.ts` — `stepFlight`, `damp`, `TUNING`
- [x] `sim/loop.ts` — fixed timestep accumulator with delta clamping
- [x] `sim/input.ts` — W/S, A/D, Shift/Ctrl, blur handler
- [x] Flat ground plane, white runway box, plain gradient sky
- [x] `CameraRig` at seat position with damping, roll lean, FOV response
- [x] Ground contact detection logging `fpm` and `centreline` to console
- [x] ~~`leva` sliders bound to all seven tuning constants~~ — superseded, see below
- [x] Render interpolation using the returned alpha
- [x] ~~Two full days of flying it and moving sliders~~ — superseded, see below

**Exit:** fly a descent, hold it steady without fighting, land on the rectangle.
Feels good with zero art. Constants hard-coded, panel still available.
- [x] Exit criterion passed — owner flew it and confirmed it feels good.

Also added: `sim/runway.ts` (runway geometry and the axis convention every other
sim module depends on), `sim/ground.ts` (touchdown detection), `sim/presets.ts`
(player-facing flight settings), 23 vitest tests.

### Decision: the constants are a player setting, not a tuning target

**Owner's call, 2026-08-11.** IMPLEMENTATION.md's Phase 1 assumes the seven
constants get tuned once and hard-coded ("hard-code the winning values and delete
the panel"). They are not being hard-coded, because how twitchy the controls
should be and how fast the approach runs are *preferences* — they differ per
player, and one person's tuned values are wrong for everyone else.

Instead: sensible defaults ship, and the player adjusts two settings.

| Setting | Drives | Options |
|---|---|---|
| sensitivity | `PITCH_RATE`, `ROLL_RATE`, `TURN_GAIN` | low / medium / high |
| speed | `MIN_SPEED`, `MAX_SPEED` | low / medium / high |

Speed bands: low 40–70, medium 55–90, high 90–150 m/s. High sits well past a
real airliner's approach speed on purpose — the owner flew it and 70–115 still
read as slow, because a grey box gives the eye nothing to measure against.
Worth re-checking once Phase 3 puts real terrain outside the window.

Three named options, never a slider and never a raw number — a visitor cannot
form an opinion about `CLIMB_GAIN` before they have flown, and being asked to is
how a portfolio loses someone in the first ten seconds.

`CLIMB_GAIN` and `THROTTLE_K` stay fixed. They set the aircraft's character
rather than the player's comfort.

Values live in `sim/presets.ts`; medium is the default and matches the constants
declared in `flightModel.ts` (a test enforces that, so they cannot drift apart).
**Phase 6 owes this the real settings UI on the overhead panel, plus persistence.**
Until then only the dev panel switches between them.

Measured: **3 draw calls, 4 triangles, 2 shaders**, 109fps windowed. Nothing is
near a ceiling — the budget only starts mattering at Phase 3.

### Deviations from the docs, for the record

- **`TURN_GAIN` sign flipped.** TECHNICAL.md has `f.heading += f.roll * TURN_GAIN`.
  With its own integration (`pos.x += sin(heading)`) a positive heading moves
  toward +X, and in a right-handed world facing +Z the pilot's right is -X — so
  as written, banking right turns left. Changed to `-=`. Two unit tests pin the
  direction so it cannot silently flip back.
- **`PITCH_RATE` / `ROLL_RATE` are now actually used.** TECHNICAL.md lists them
  among the seven but `stepFlight` ignores them in favour of hardcoded damping
  rates of 3.0 and 4.0. They are now the damping rate divided by the attitude
  limit, which makes the documented unit ("rad/s at full input") true.
- **Camera inherits full bank, not 0.15 of it.** TECHNICAL.md's `-flight.roll * 0.15`
  leaves the horizon nearly level in a 34° turn. Exposed as `ROLL_VIEW_GAIN` in
  `CameraRig.tsx`, currently 1.0. Revisit once there is a cockpit frame in Phase 3.
- **`R` rewind landed early** (it is a Phase 2 line item). Phase 1 is two days of
  repeated approaches and is impractical without a reset. Nothing else from
  Phase 2 came with it.

---

## Phase 2 — Vertical slice

- [x] `sim/corridor.ts` — invisible approach cone
- [x] `scene/Chevrons.tsx` — instanced guidance markers, static positions, colour changes with corridor state
- [x] TARGET marker showing next altitude
- [x] `sim/grading.ts` — score, bands, ATC verdict lines
- [x] Context action system + `SPACE — X` prompt in the HUD
- [x] Gear up/down state and animation hook
- [x] `R` rewind to 2km from threshold
- [x] `store/useGame.ts` phase machine: briefing → flying → landed → chapter
      (`boot` arrives with `ui/Boot.tsx` in Phase 4)
- [x] `content/chapters.ts` with four PLACEHOLDER chapters
- [x] `ui/Chapter.tsx` on the FMS via `<Html transform occlude>` — **true for
      the code-built cockpit this was built against. Went stale, silently,
      when Phase 3 pivoted to the EC135 — see "Chapter display reconnected
      to the EC135" under Phase 3, 2026-09-01. Re-fixed there, not here.**
- [x] GSAP camera tween into and out of the reading view
- [x] Minimal HUD: speed, altitude, vertical speed

- [x] `ui/coldRun.ts` — discoverability counters for the revised exit criterion

**Exit:** full loop runs end to end, and a cold run reads clean on the three
counters in `window.__coldRun()`. See `IMPLEMENTATION.md` for the thresholds.
- [ ] Exit criterion passed — awaiting one cold run by the owner

### Decision: the stranger test moves to Phase 4

**Owner's call, 2026-08-11.** Phase 2's original exit was "a stranger flies it with
no instructions". Correct instinct, wrong phase: there is no way to run it on a
localhost build, and an exit criterion that cannot be run is one that gets waved
through. It is now split.

The measurable half stays here as `ui/coldRun.ts` — time to first input, rewinds
per touchdown, and keys pressed that the sim does not use. Dev-only, one keydown
listener, read via `window.__coldRun()`. It measures whether the *interface*
explains itself; it cannot measure whether anyone enjoyed it.

The stranger half is now a Phase 4 line item, where the site is deployed and
sharing it costs one message. Phase 4 is the anti-abandonment ship checkpoint, so
"three people who have never seen it completed the loop" belongs in its exit
criterion rather than Phase 2's.

49 tests across `flightModel`, `loop`, `presets`, `corridor`, `grading`, `context`.
Measured in browser: **7 draw calls, 310 triangles, 82-96fps**.

### Fixed during browser verification

Five bugs that only showed up on screen — none of them catchable by a unit test:

1. **The briefing never placed the camera.** `applyTransforms` sat inside the
   `phase !== 'briefing'` guard, so before START the camera was at the renderer's
   default origin, at ground level, facing backwards.
2. **The chevron ladder spans the aircraft's start point**, so the nearest gates
   were metres from the eye and filled the screen with green walls. Gates outside
   a 350m-4500m window ahead are now scaled to nothing, fading in rather than
   popping.
3. **`<Html distanceFactor>` sizes DOM independently of the mesh it is anchored
   to**, rendering the chapter as a black slab several times the panel's width.
   Replaced with an explicit scale, calibrated by measurement — drei's transform
   mode applies its own pixel-to-world ratio (~32) on top of `scale`.
   **Recheck `DREI_TRANSFORM_RATIO` in `Fms.tsx` if drei is upgraded.**
4. **The TARGET marker was invisible for the entire approach.** A `ringGeometry`
   faces +Z, the approach comes from -Z, and the default `FrontSide` material
   culled it. Now `DoubleSide`.
5. **The perf overlay sat exactly on top of the HUD readout.** Moved to
   bottom-left.

Also: the HUD now fades out during the chapter — instruments have no business in
the reading view.

### Known, not yet addressed

- Chevrons rewrite their instance matrices every frame (24 writes plus a buffer
  upload). Cost is visible but small: CPU went from ~2.7ms to ~4.3ms. Fine at 7
  draw calls; revisit if Phase 3 leaves no headroom.
- The reading view inherits the panel's tilt, so the horizon sits skewed behind
  the chapter. Reads as deliberate for now; worth a look once there is a cockpit.

### Deviations from the docs, for the record

- **The corridor is asymmetric.** TECHNICAL.md's cone is symmetric about the
  glideslope, which makes the "too low" correction unreachable: the vertical
  slack (30-430m) is wider than the glideslope's own height (0-314m) at every
  distance, so nothing catches an undershoot. Below-slope slack is now
  proportional to the slope height. A unit test covers the case that failed.
- **`GEAR UP` is gated on climbing.** TECHNICAL.md offers it on altitude alone,
  so descending through 800m the prompt asks for gear down and then instantly
  asks to raise it again.
- **`REWIND_DISTANCE` is 2km** per IMPLEMENTATION.md, but the *first* approach
  starts at 5km (`START_DISTANCE`) to leave room to settle in.
- Camera ownership during the chapter tween is tracked by a flag in
  `ChapterCamera.tsx`, not by the phase — the journey back to the seat outlives
  the `chapter` phase, and without it CameraRig fights the tween.

---

## Phase 3 — Art direction

- [x] Aircraft and landing site sourced, processed and rendering —
      EC135 + heliport pad, see "Decision: the helicopter pivot"
- [x] `scripts/build-models.mjs` — the raw-download → shippable `.glb` pipeline
- [x] `scene/Helicopter.tsx`, `scene/Helipad.tsx`, `scene/fitModel.ts`
- [x] Rotor driven from code, not from the model's baked animation
- [x] `ui/HeliDemo.tsx` at `?demo=heli` — asset viewer, orbit + cockpit + rotor
- [x] `content/credits.ts` + on-page credit line — both models are CC-BY-4.0
- [x] EC135 wired into the real `CameraRig` in `App.tsx` — `localhost:5173`
      shows the actual cockpit now, not just the demo. See "Fixed: fitModel
      broke under a rotated parent" below.
- [x] Cockpit camera placed in the seat — now measured off the model's own
      seated-crew eye meshes rather than tuned by eye. `SEAT` and all three
      views live in `scene/views.ts`. **Left seat**, owner's call 2026-08-16
- [x] Three camera views + the switcher — 1st person / helicopter's POV /
      3rd person, the owner's names. `scene/views.ts`, `ui/ViewSwitcher.tsx`
- [x] Drag-to-look with clamps, double-click to centre — `sim/look.ts`. Pulled
      forward from Phase 6; the third-person view is not much use without it
- [x] Environment map so the panel is legible at all — see "the cockpit was
      dark because it is metal", below
- [x] **`sim/` rewritten from fixed-wing to rotary** — see "The rotary rewrite"
- [x] The helipad is the landing site, replacing the white runway rectangle
- [ ] **The feel re-tuned and Phase 1's exit criterion re-run — owner's job**
- [x] Triangle budget brought under its ceiling — see "Fixed: 259k triangles
      against a 150k ceiling", below. **Download budget untouched** — see there
- [ ] Wing view (deferred — the three views above cover what was asked for)
- [x] ~~Cockpit shell built in code~~ — superseded by the pivot, kept on disk.
      See the decision below.
      `scene/cockpitParts.ts` (~110 boxes as data) + `scene/Cockpit.tsx` (merges
      by material at mount). 9 draw calls, ~1400 triangles, 0 bytes downloaded.
      Verified on screen against the owner's reference footage.
- [ ] ~~Cockpit materials — CC0 textures from Poly Haven / ambientCG~~ — n/a.
      Owner's call, 2026-09-01: superseded by the pivot, the EC135 ships its
      own PBR materials, there is no code-built cockpit left to texture
- [ ] ~~Cockpit interior model sourced, decimated, Draco+KTX2 processed~~ — n/a
- [ ] Lightmaps baked in Blender for cockpit and terrain — no Blender in this
      loop. Owner's call, 2026-09-01: skip for this phase, keep the PMREM
      stand-in (`CabinEnvironment.tsx`)
- [x] Modular terrain kit built (~6 building shapes, chunks, trees, pad
      surrounds) — see "The terrain kit", below
- [x] Repeated geometry (trees, ~200 of them) converted to `InstancedMesh` —
      see "The terrain kit" for why buildings are merged instead
- [ ] Texture atlases: one world, one cockpit — still nothing to atlas; the
      terrain kit is flat colour, same as the ground plane and the old
      code-built cockpit, not a texture pass
- [x] Sky + post stack — see "Sky and post stack", below
- [x] Fog tuned to hide the draw-distance cut — sourced from `Sky.tsx` now
- [x] DPR capped at 1.5 — `MAX_DPR` in `App.tsx`
- [x] Budget audit against `TECHNICAL.md` ceilings, re-measured live after
      terrain v2 — 79k-147.5k triangles, 28-60 draw calls, all three views.
      Worst case 147,511 (3rd person, near the pad). See "Terrain v2 verified
      live" below for the breakdown
- [x] Chapter display reconnected to the EC135's own MFD — `Fms.tsx` +
      `ChapterCamera.tsx` back in `App.tsx`. **Anchor position measured off
      the model; rake is a first-pass guess, not screenshot-corrected yet.**
      See "Chapter display reconnected to the EC135", below

**Exit:** airport 1 looks genuinely good; ≤100 draw calls, ≤150k triangles, locked 60fps.
- [ ] Exit criterion passed — budget and fps are met (fps confirmed by the
      owner 2026-09-16; chapter framing confirmed "good now" 2026-09-02, so
      `FMS_TILT` needs no further pass). **What remains is only the owner's:**
      the feel re-tune (fly, hold steady, land on the pad) and the call that
      pad 1 "looks genuinely good"

### Fixed: the chapter anchor was measuring the wrong material entirely

**2026-09-02, same session.** Owner, after the Suspense fix: the black-square-
all-the-time bug was gone, but the chapter screen was still "a stale random
screen" — not embedded in the real panel.

Root cause, found by going back to first principles instead of re-guessing:
`FMS_ANCHOR`'s previous measurement (2026-09-01) raycasted `Object_11` /
`EC135_Glass_Mat` against a screenshot. **`EC135_Glass_Mat` is the windshield
and side windows** — every island it has is 0.5-1.7m deep and curved, nothing
flat and small like a display. It was never anchored to a screen at all; it
was anchored to wherever a ray happened to pass through the windshield glass
from one particular camera angle, which is why it read as "random." The real
screens are baked texture on `EC135_CockpitButtons_Mat`
(`assets-src/ec135/x/textures/EC135_CockpitButtons_Mat_baseColor.png` shows
it directly — a grid of lit blue-grey rectangles with a scratch overlay,
alongside knob and dial textures) — a completely different material the
first measurement pass never touched.

**Re-measured offline, against the source glTF's real geometry, no browser
involved** — sidesteps the Chrome automation outage this session hit
entirely, and is arguably more trustworthy than a screenshot raycast even
when Chrome does work. `assets-src/ec135/x/scene.gltf` loaded via
`@gltf-transform/core`'s `NodeIO`; every triangle on
`EC135_CockpitButtons_Mat` walked with its node-transform chain composed by
hand; `fitModel.ts`'s own two-pass scale/centre algorithm re-implemented
exactly so results land in the same space `SEAT`/`scene/views.ts` already
use; 23,379 triangle centroids (essentially the whole instrument cluster)
averaged for position and face normal. Cross-checked two ways: (1) a
small-sample probe on one screen's approximate UV rectangle landed on
almost the same face normal independently, and (2) the *rotation* half of
the old, wrong measurement turned out to have been close to right all along
(-18° guessed vs. -17.5° now measured) — it was specifically the *position*
that was 0.6m off in depth, not everything.

New `FMS_ANCHOR = [0.35, -0.24, -0.66]` (was `[0.679, -0.399, -1.269]`),
`FMS_TILT` now `[-17.5°, -0.3°, 0]` (was `[-18°, 0, 0]`). **This is the
average of the whole instrument cluster, not one exact screen's quad** —
isolating a single bezel's UV island reliably turned out to be its own
fiddly problem blind (see the temp scripts this was worked out with, since
deleted — not worth keeping around). Roughly centred in the panel and facing
the right way should beat floating in front of it either way; screenshot-
correct from here once someone can actually look at it. `npm run check`,
`tsc -b`, 69 tests and `npm run build` all pass. **Confirmed by the owner on
screen, 2026-09-02: "good now."** The chapter display sits correctly in the
panel. Chrome automation stayed disconnected on the agent's side for this
entire session — this fix shipped and was verified without it ever coming
back, on the strength of the offline glTF measurement alone.

### Terrain v2 verified live, and a real triangle-margin finding

**2026-09-16.** Chrome automation reconnected this session (it was
disconnected for the entirety of 2026-09-02). Used it to verify, with real
renders, the three items still open after the last pass — with one hard
limitation, read below before trusting the FPS conclusion.

**1. The real Kenney trees/buildings look right on screen.** Flown to a
building cluster and a tree scatter and looked at them up close: houses read
as actual low-poly houses (painted walls, windows, distinct roof colour, not
a flat box), trees read as actual low-poly pines/oaks, not primitives. This
was the one item from the owner's original four-part complaint that had
never been confirmed visually since it shipped — now confirmed.

**2. A real, previously unmeasured triangle-budget finding: 3rd person near
the pad renders 147,511 / 150,000 triangles — 1.7% headroom.** Measured with
`window.__budget()` (exact, post-culling, not an estimate) at four fixed
camera poses:

| View / position | Draw calls | Triangles |
|---|---|---|
| 1st person, near pad (5m out) | 28 | 123,186 |
| 3rd person, near pad (5m out) | 49 | **147,511** |
| 3rd person, over the west building cluster | 33 | 130,785 |
| Helicopter's POV, briefing distance (1200m out) | 60 | 79,386 |

Worse than the "~145-155k, a few thousand triangles of uncertainty either
way" estimate this project had been carrying since the terrain kit shipped
(that number was `gltf-transform inspect` arithmetic, not a live render) —
now confirmed near the *top* of that range, not the middle. Still inside the
150k ceiling, not a breach, but a thin margin. Draw calls are fine everywhere
(28-60 against a ceiling of 100).

**Owner's call, 2026-09-16: leave the terrain as-is for now, fly the current
build first, only trim if FPS is still bad after that.** Recorded here so
nobody "fixes" this preemptively — the margin is real but unconfirmed as the
actual cause of anything the owner is seeing.

**3. Pad overhang, visually reconfirmed.** Aircraft placed exactly centred on
`PAD` (`x:0, z:0`, heading 0) via `window.__flight` — the tail/fenestron
still hangs off the deck edge even perfectly centred, matching the
2026-09-02 written explanation exactly rather than just asserting it.
**Owner's call, 2026-09-16: leave as-is.** Not a bug; normal for an elevated
pad this size relative to the airframe. Not revisiting unless the owner asks
again.

**4. FPS — could not be measured, and here is exactly why, so nobody assumes
it was checked and passed.** Every attempt to sample real frame times hit
the identical `requestAnimationFrame` throttle documented on 2026-09-01 for
this same automation tooling:

- A held-key approach (`KeyW` + `ControlLeft` dispatched as real
  `KeyboardEvent`s, read by the app's own `sim/input.ts` listener, not a
  simulated shortcut) was left running inside one blocking, awaited script
  for up to 45 seconds. It visibly flew on screen once the script's CDP call
  itself timed out and a screenshot was taken — but a second, identical
  attempt, time-boxed to 7 real seconds and instrumented to always release
  the keys in a `finally` block, produced **zero position change and zero
  console errors** across the full 45-second tool-level timeout. The
  aircraft's `flight.pos.z` was bit-for-bit identical before and after.
- This means the physics loop is not ticking at all while no CDP command is
  actively pinned to the tab, exactly as the 2026-09-01 entry found ("a
  bang-bang autopilot driven through real dispatched `KeyboardEvent`s for 28
  real seconds moved the aircraft 0m"). Reconnecting the extension did not
  fix this — it is a property of how this session's tab sits outside the
  focused window, not of whether the extension is attached.
- The discrete, single-frame numbers captured via `window.__budget()` and
  screenshot-forced paints (the table above) are trustworthy, because each
  is one forced render at a fixed camera pose, not a sampled rate over time.
  Anything that needs *continuous* frames — real flight, real FPS, real
  stutter — cannot be produced or measured this way.

**What this means practically: FPS is still entirely the owner's own test.**
Fly the current build (terrain v2 + the Suspense fix + the tightened
triangle margin above) and report what the overlay actually reads, and
where — that is the only trustworthy number available for this item.

**Confirmed by the owner, 2026-09-16, same day: "flying it now, checking fps
at the pad, fps is goodd. no issue."** The original complaint ("fps is never
above 60") is resolved — via the terrain rewrite's restored per-object
frustum culling plus the Suspense fix, not via the 147,511-triangle margin
being touched. Item 1 of the owner's original four-part complaint is closed.

### Fixed: `<Terrain />` had no Suspense boundary

**2026-09-02, same session, found immediately after the entry below.** The
owner re-sent the same complaint with the same screenshots (confirmed by
file timestamp — not new evidence), but this was worth checking regardless
and turned up a real bug: `World.tsx` still carried the comment "No Suspense
needed, it never loads anything" over `<Terrain />` — true for the
primitive-only kit that comment was written for, **false** the moment
`Terrain.tsx` started calling `useGLTF()` for the real Kenney models below.
A suspending hook with no local Suspense ancestor throws its loading promise
further up the tree than intended instead of showing a scoped fallback.
Wrapped in `<Suspense fallback={null}>`, matching the pattern `<Helipad />`
already uses two lines above it in the same file. `npm run check`, `tsc -b`,
69 tests and `npm run build` all still pass. **Still not verified on
screen** — see the entry below for why.

### The terrain kit, take two — real models, and the chapter screen restyled

**2026-09-02, continued.** Owner flew the fixed build and flagged four more
things, verbatim: "the fps is never above 60... the helicopter landing
inside of the helipad... the trees, houses are useless, i want them to be
real... the chapter screen appearing all the time... instead of a very
different black screen for chapter, i want the cockpit's screen to act like
this." Four separate items, addressed in order of how confidently they could
be fixed without live verification — see "Not independently verified this
pass" at the end of this entry for the one honest gap.

**1. Real trees and buildings, replacing the code-built kit entirely.**
`scene/terrainParts.ts` and `scene/Terrain.tsx` rewritten from scratch.
Sourced from Kenney's **Nature Kit** and **City Kit (Suburban)** — both
**CC0**, both downloaded directly (`kenney.nl`, no account needed, unlike
Sketchfab), both genuinely textured low-poly models rather than flat-coloured
primitives:

| Asset | Files kept | Shipped size |
|---|---|---|
| Trees (Nature Kit) | 6 of 61 variants | ~85KB total |
| Buildings (City Kit Suburban) | 6 of 21 variants, + 1 shared 11.7KB colormap | ~700KB total |

CC0 needs no attribution, unlike the EC135/pad's CC-BY — nothing added to
`content/credits.ts`.

**Trades one budget problem for a smaller one.** A real Kenney house is
1,067-1,757 triangles against the old code-built shed's ~20; a real tree is
78-262 against the old primitive tree's ~40. Kept small on purpose: **6
buildings** (~8.5k triangles) and **~50 trees** after the approach-corridor
exclusion (~65 placed before it, ~9.2k triangles) — down from the first
pass's 18 buildings / ~200 trees, which by this arithmetic would have landed
somewhere around 195k triangles, comfortably past the ceiling. Total terrain
now ~18.4k triangles (buildings + trees + the kept fence/lamp ring, still
code-built — untextured boxes, nobody flagged those). Added to the
~126k-136k baseline this project has been measuring since the sky/post pass,
worst case lands **around 145-155k** — this is arithmetic from
`gltf-transform inspect` on each file, not a live measurement (see the gap
noted below), so treat it as an estimate with a few thousand triangles of
uncertainty either way, not a guarantee.

**Draw calls also got real attention, not just triangles.** The obvious
approach — one `<primitive>` per placed tree — would have been ~50 extra draw
calls on trees alone, on top of 6 for buildings: comfortably past the 100
ceiling by itself. Trees are instead grouped **per type**, one `InstancedMesh`
per mesh part found in that type's model (Kenney's trees are trunk + foliage
as two separate meshes/materials, not one) — collected via
`collectMeshParts()`, which walks a freshly-loaded, not-yet-parented GLTF
scene and records each mesh's transform relative to that scene's own root,
then composes it with each placement's own transform when writing instance
matrices. ~12 draw calls for all ~50 trees combined, not ~50-100. Buildings
stay individual `<primitive>` clones (6 draw calls, one material each) —
worth it there because each is heavy enough (1,000+ triangles) that per-object
frustum culling actually saves something, which merging would have thrown
away again (see the note below on why that mattered).

**This also directly addresses the "always above 60fps" complaint, not just
coincidentally.** The *first* terrain pass (2026-09-01) merged everything
into one mesh per material — cheap in triangle count, but its bounding sphere
spanned the whole ~900m scatter, so the merged mesh drew in full every frame
regardless of where the camera was pointed (documented at the time as a
known, accepted trade-off — accepted because the triangle cost was small
enough not to matter). Individual objects (the new buildings) and
per-type-grouped instances (the new trees) get Three's ordinary per-object
frustum culling back, for free — geometry behind the camera or far outside
the view frustum stops costing anything, which the merged version never did.
This is a real, defensible improvement to make regardless of the live-fps
question below; it just isn't a *guarantee* the frame rate the owner is
seeing is now solid, because the other three items below (EC135's own
triangle count, the post stack, whatever the actual test device is) are
untouched and unmeasured this pass.

**2. The chapter screen no longer renders during flight, and no longer
reads as a hole.** `Fms.tsx` mounted the display mesh unconditionally —
every phase, including `briefing` and `flying`, which is exactly what "a
black dot or square all the time" describes. Now gated on
`phase === 'landed' || phase === 'chapter'`; nothing renders otherwise.
Separately, its backing colour (`#0b1014`, near-black — correct for the old
code-built cockpit's *unlit* displays) read as visibly different from the
EC135's real glass panels, which show as a lit blue-grey rather than a hole.
Retinted to `#26333c`, and `ui/chapter.css`'s `.fms` background moved off
`#060a0d` to match, so the open chapter reads as "one of the panel's screens,
now showing something" rather than a separate black plane dropped onto the
dash. Phosphor-style green/amber text kept — a coloured MFD readout on tinted
glass is still a normal instrument look, the flat-black backing was the part
that clashed.

**3. The helicopter appearing to hang off the pad edge — not fixed, explained
instead.** The EC135 is 12.2m long; the deck it lands on is 11.2m across
(`sim/pad.ts`, measured off the model, not guessed). Even a perfectly centred,
perfectly aligned landing overhangs both ends by ~0.5m — that was already
documented as intentional ("normal for an elevated pad," 2026-08-17 entry).
What the owner's screenshot shows is more than that: the nose sitting well
past the edge, near the boarding ramp. The likely explanation is an
off-centre or off-heading touchdown — the grading and the "on pad" check both
key off the aircraft's *centre point* being within the deck radius
(`groundHeight()` in `pad.ts`), not off how much of the 12.2m airframe that
centre point is actually carrying — so a landing several metres off-centre,
which the "no fail state" design explicitly permits and scores rather than
rejects, can rest with a large fraction of the aircraft past the edge and
still read as a landing. **Deliberately not changed without asking:**
enlarging the deck, tightening the "on pad" tolerance, or scoring overhang
directly are all real difficulty/realism trade-offs, not a bug fix — flagged
for the owner rather than guessed at.

**Not independently verified this pass.** The Chrome automation extension
was disconnected for this entire session (`tabs_context_mcp` returned "not
connected" on every retry) — unlike every previous pass in this project's
history, nothing here was screenshotted or measured live. Verified instead
by: `gltf-transform inspect` on every shipped `.glb` (triangle counts,
material counts, node structure — this is where the budget arithmetic above
comes from), `npm run check` / `tsc -b` / `npm run lint` / 69 tests /
`npm run build`, and a careful re-read of drei's `Html.js` and Three's
`InstancedMesh`/`Object3D.matrixWorld` semantics rather than guessing. The
scale factors (`TREE_SCALE = 4.5`, `BUILDING_SCALE = 5.5` in `Terrain.tsx`)
and the terrain's overall look were consequently unconfirmed on screen at the
time this was written. **Confirmed 2026-09-16** — see "Terrain v2 verified
live, and a real triangle-margin finding" below: the scale reads correctly,
and the same pass found the triangle margin is tighter than this section's
estimate.

### Fixed: the chapter's occlude bug, and a panel too small to read

**2026-09-02.** Owner's own words: "i flew it, found many bugs... i found the
chapter opening bug, and the fps bug, also some more." Both are the same root
cause, plus one more found independently while verifying the fix.

**Root cause: `<Html transform occlude>` with `occlude` as a bare boolean.**
Read drei's own source (`node_modules/@react-three/drei/web/Html.js`) rather
than guess. When `occlude` is `true` and `transform` is set, the check on
line ~230 runs **unconditionally, every single frame** — `transform || ...`
is always true, there's no movement threshold gating it the way non-transform
mode gets. Inside: `raytraceTarget = [scene]`, then
`raycaster.intersectObjects([scene], true)` — a full recursive raycast
against **the entire scene graph**, every frame. This line was carried over
unchanged from the old code-built cockpit (`~1,400 triangles`, all this ever
cost there) into a scene now holding the EC135 (100k+ triangles, no BVH
acceleration) plus the terrain kit. That is the FPS bug.

It is also the chapter bug: `isObjectVisible` compares the raycast's first
hit distance to the panel's own distance from the camera, and hides the DOM
outright (`el.style.display = 'none'`) if anything comes back closer. This
project's own `FMS_ANCHOR`/`FMS_TILT` are first-pass, unverified estimates
(see the entry above) — if the panel sits even slightly behind the real
dashboard surface from the camera's angle, that raycast hides the whole
display, silently, with nothing in the console to explain why. Confirmed by
removing `occlude` entirely and reading `document.querySelector('.fms--open')
.getBoundingClientRect()` directly — before the fix this was
`{width:0,height:0}` while the phase and content were both correct; after,
a real non-zero rect.

**Fix:** dropped `occlude` from `Fms.tsx`. The panel sits flush with the
dashboard and the reading view parks the camera 0.42m directly in front of
it, so nothing else is expected to occlude it in practice — the one
theoretical cost is a handful of CSS pixels of the DOM content able to draw
through the fuselage from the outside views (measured: ~10x7px at third
person's normal framing, i.e. not something a player would ever notice, and
only while the panel is in its tiny standby state — the moment a chapter
actually opens, `ChapterCamera` locks the view to a clean front-on shot with
nothing else in frame). Not worth the complexity of a scoped `occlude={[ref]}`
or `'blending'` mode for that.

**Found independently while verifying the fix — the panel was also too
small to read.** `PANEL_W`/`PANEL_H` (0.12 x 0.09) were a rough guess sized
to match the EC135's actual tiny MFD bezel. Measured via the same
`getBoundingClientRect()` technique, at the reading view's own camera pose:
**50 x 36 CSS pixels.** Nothing at that size is legible — the chapter would
have opened onto a smudge even with the occlude bug fixed. Restored to the
old code-built cockpit's proportions (0.24 x 0.17), which this project
already used at the same `READ_DISTANCE` without a legibility complaint.
Confirmed after the fix: the standby score/verdict and the full chapter text
both read cleanly on screen at 1568px width.

**How this was verified, given the same backgrounded-tab limitation as
before:** every check used `flight`/`useGame` mutated directly through the
real imported modules (not re-implemented), each followed by a forced
screenshot paint, then read back through `getBoundingClientRect()` and
`textContent` on the real DOM rather than eyeballing pixels alone — a more
reliable instrument than a screenshot for "is this element actually there
and populated." Landed → standby score readable ("88", "GREASER.") →
chapter opened → full PLACEHOLDER content readable, properly styled, "SPACE
— CLOSE" footer present → closed → rewound → **radio line correctly clears**
(the 2026-09-01 fix, now confirmed against the real code path rather than
just the replicated one) → third-person view checked for the DOM
bleed-through risk above (present but imperceptible, as predicted). Console
clean throughout. `npm run check`, `tsc -b`, `npm run lint`, 69 tests and
`npm run build` all pass.

**Still open, unchanged from the 2026-09-01 entry:** `FMS_TILT` (the panel's
rake) is a first-pass guess, not a measurement — now at least producing a
readable, reasonably-framed reading view (confirmed on screen), but not
screenshot-corrected against a real interactive session. The fence colour
in the terrain kit is still hard to read against the ground (noted
2026-09-01, not touched here — cosmetic, not something the owner flagged).

### How Phase 3 was tested, end to end

**2026-09-01.** `npm run check`, `tsc -b`, `npm run lint`, 69 tests and
`npm run build` all pass — table stakes, not the interesting part. The full
loop (briefing → flying → landed → chapter → landed → flying/rewind) was
driven through the **real production functions** in the running app, not a
re-implementation: `stepFlight`, `correct`, `checkGround`, `grade`,
`contextAction`, and the real `useGame` store, imported live via
`await import('/src/sim/...')` against the app's own already-loaded module
instances (verified same-instance before trusting it) — because this
automation tab runs backgrounded and its `requestAnimationFrame` barely
fires (see below), so the app's own frame loop couldn't be relied on to
drive a multi-second flight in real time the way a person's tab would.

A bang-bang autopilot (same law as `approachFlight.test.ts`) flew the full
1400m approach this way: **113.8s, GREASER (score 94, 78fpm, 0 drift, on
pad), worst funnel deviation 0.14** — matches the vitest integration test
closely, which is exactly the point: same functions, same live `flight`
object, driven a different way, same result. Confirmed on screen too (not
just in the console) — screenshotted mid-approach, at touchdown (HUD showing
0kts/5ft, "GREASER." banner, "SPACE — OPEN CHAPTER" prompt, terrain and pad
correctly framed) and after rewind (900m out, climbing). Console clean
throughout except the expected `TOUCHDOWN` log line from `ground.ts`.

Running the full loop end to end surfaced something no earlier pass had
caught: **landing correctly reached `OPEN CHAPTER`, but
the chapter had nowhere to render.** `scene/Fms.tsx` (the display anchor) and
`scene/ChapterCamera.tsx` (the tween into reading view) were still commented
out from the 2026-08-12 Sketchfab-evaluation era and were never reconnected
after the helicopter pivot three days later. Phase 2's checklist has this
checked off — true at the time, for the old code-built cockpit, and silently
stale ever since. Confirmed with the owner before touching it (this is FR4's
core mechanic, not a nice-to-have) and re-wired:

- `App.tsx` — `<Fms ref={fms} />` and `<ChapterCamera panel={fms} />` back in,
  `<Cockpit />` stays parked (unrelated; that's the whole airframe, not the
  display)
- `Fms.tsx` — no longer imports `PANEL_CENTRE`/`PANEL_RAKE` from
  `cockpitParts.ts` (that's the old panel, gone). New `FMS_ANCHOR`/`FMS_TILT`
  measured directly off the EC135's own glass, described below

**How the anchor was measured.** The EC135 doesn't expose six separate
display meshes — all six panes share one mesh, `Object_11` /
`EC135_Glass_Mat`, 554 vertices. Every vertex was projected through the live
camera (by hand — matrix math against `camera.matrixWorldInverse` /
`projectionMatrix`, since a bare `import('three')` from devtools doesn't
resolve outside Vite's own module graph) and filtered down to the ones
landing inside one screen's rectangle in a cockpit screenshot, then converted
into the rig's own local frame — confirmed to be the frame `scene/views.ts`'s
view offsets already use, by checking `SEAT-offset-group.position` against
`-SEAT` and getting an exact match. That gave `FMS_ANCHOR = [0.679, -0.399,
-1.269]` (metres from the pilot's eye), which reads as physically sensible —
forward, right, and below the eye, where the centre-lower display sits in
every cockpit screenshot this project has taken.

**`FMS_TILT` is a guess, not a measurement, and says so in the file.** The
z-spread across the 12 matched vertices was too large (23cm across a ~16cm
y-range) for a trustworthy plane fit — most likely some contamination from
the bezel below the intended screen, not a real 55°-ish rake. A two-axis
estimate computed from that data pointed the camera *inside* the panel
geometry on the one check this session could get. Backed off to a single
X-axis rake at −18°, the same convention `PANEL_RAKE` used for the old
code-built cockpit — a safer starting guess than trusting the noisy number.
**Not yet screenshot-corrected against the running app.**

**Why not corrected further this session: a real tooling limitation, not a
shortcut.** `document.hidden` stayed `true` for this automation tab
throughout — Chrome throttles a backgrounded tab's `requestAnimationFrame`
essentially to nothing, confirmed directly (`requestAnimationFrame`) and by
measurement (a bang-bang autopilot driven through *real* dispatched
`KeyboardEvent`s for 28 real seconds moved the aircraft 0m — `flight.pos`
never advanced at all). `<Html transform>`'s screen-space projection and
GSAP's tween both need actual frame ticks to animate, which this tab mostly
doesn't get outside the brief moment a screenshot forces one paint. Physics
and the zustand store don't have that problem (driven directly, verified
solid — see below); a small 3D anchor's exact pose does. **The owner's own
browser tab won't hit this** — it's specific to how this session's automation
sits in the tab strip, not a property of the app. Screenshot-and-correct from
here the normal way, the same as every other cockpit measurement in this
project's history.

**Confirmed independently of the pose, via direct DOM inspection** (more
reliable than screenshot pixel-peeping for this): `document.querySelector('
.fms--open')` returns a real element with `class="fms fms--open"`,
`PLACEHOLDER` content from `content/chapters.ts`, and the `SPACE — CLOSE`
footer, the moment `phase` is set to `'chapter'`. **The React/zustand data
path is fully correct end to end** — phase drives `Chapter`, `Chapter` reads
the right chapter data, the DOM renders. What's unconfirmed is only the 3D
placement: is it framed on screen, readable, not clipped by `occlude` against
the panel geometry.

**Also found and fixed while testing: rewind didn't clear the radio line.**
`CameraRig.tsx`'s `KeyR` branch called `game.setGrade(null)` but not
`game.setRadio(null)` — confirmed on screen: rewinding after a touchdown left
the "GREASER." verdict banner showing over an aircraft back at 900m and
climbing, not landed. One line.

### The terrain kit

**2026-09-01.** Buildings, trees and pad-edge dressing around pad 1 —
`scene/terrainParts.ts` (data) + `scene/Terrain.tsx` (the merge/instance).
Same reasoning as the code-built cockpit: no purchases, so a small settlement
is written as boxes, cones and cylinders, flat-coloured, no textures. Owner's
call, 2026-09-01, choosing this over a free CC0 kit (Kenney/Quaternius) or
skipping the terrain kit for this phase.

**Six building shapes** (`cottage`, `townhouse`, `warehouse`, `tower`,
`barn`, `shed`), each a body + roof primitive, placed 18 times across two
loose clusters either side of the approach plus a few pieces behind the pad
for the orbit/chase view. **~200 trees** (after the approach-corridor
exclusion below drops some of a 260-point scatter), a lamp-post ring
(8, radius 27m) and a low fence ring (28 posts, radius 24m) around the pad
compound. Placement is deliberately clear of the approach: nothing sits
within 150m of the centreline ahead of the pad (z < 100m), which is the
chevron ladder's lane — `sim/approach.ts`'s funnel narrows from 200m to 8m
across the last 1.6km, and scenery under that would fight the guidance it's
meant to frame.

**Merged, not instanced, except the trees.** Buildings and the lamp/fence
ring never move, so they are merged by material at mount — one draw call per
material (`wall`, `wallAlt`, `roof`, `roofAlt`, `fence`, `lamp`), same
pattern `Cockpit.tsx` already uses and already shipped. Instancing buys
nothing here: there is no per-frame instance-matrix write to save, since
nothing about a building ever changes, and merging is one fewer indirection.
Trees are the one thing repeated at real volume (~200), so they use two
`InstancedMesh`es (trunk, foliage) — TECHNICAL.md's instancing rule, applied
where there's actually a *why*.

**Known ceiling: the merged terrain draws in full every frame, regardless of
camera position.** `mesh.frustumCulled` (the default, left on) computes one
bounding volume for the *entire* merged geometry — which spans the whole
~900m scatter — so as long as any part of that volume is in frustum, the
whole mesh submits, buildings behind the camera included. Confirmed in the
browser: triangle count barely moves between the far briefing position
(z = -1400) and a close pass over a building cluster. This is a real
trade-off, not an oversight — per-building culling would need either
per-building meshes (drawback: back to N draw calls) or a chunk-level split
merged by *area* as well as material. Not worth it at this kit's size: the
whole terrain kit costs ~10-16k triangles, and there is 14-24k of headroom
left under the 150k ceiling even with it always fully drawn. Revisit if pads
2-4 (Phase 5) reuse this kit at a scale where that stops being true.

**Measured in the browser** (`window.__budget()`, not the r3f-perf overlay —
the overlay's "calls" figure includes the post stack's own composer passes,
which is a different number from the scene draw calls the CLAUDE.md ceiling
is about):

| View / position | Before terrain | After terrain |
|---|---|---|
| 1st person, far (briefing start) | 120,607 tri, 24-27 calls | 136,303 tri, 34 calls |
| 3rd person, close over a cluster | 126,215 tri, 24-27 calls | 126,007 tri, 41 calls |
| Cockpit, near the pad | — | 130,856 tri, 35-ish calls |

All comfortably under 150k triangles / 100 draw calls. `npm run check`,
`tsc -b`, `npm run lint`, 69 tests and `npm run build` all pass; no new lint
warnings, no console errors.

**Verified visually, not just by the numbers**: screenshotted from 3rd person
close over the west cluster and from the seat looking out at the pad
compound. Buildings read as a stylized low-poly village — warm tan/brick
walls, dark roofs, consistent with `IDEA.md`'s "stylized golden-hour, not
photoreal". One open nit: the fence posts (`#3a3f45`, chosen to read as dark
metal) are quite hard to pick out against the grey ground and dusk-toned
shadow under the aircraft — worth a lighter colour if the owner wants the
compound boundary more readable. Not fixed here, since it's a one-line colour
tune once there's a preference, not an engineering question.

**Deferred by explicit owner decision, 2026-09-01**, recorded so nobody
revisits without checking first:
- **Wing view** — stays deferred. `IMPLEMENTATION.md` already recorded this
  as a scope cut in favour of cockpit + chase; the owner confirmed it stays
  that way rather than adding a fourth view now that the terrain gives it
  something to look at.
- **Lightmap bakes** — stays skipped. No Blender in this loop; the PMREM
  environment stand-in (`CabinEnvironment.tsx`) is what ships for this phase.

### Sky and post stack

**2026-08-18.** `scene/Sky.tsx` (a gradient dome) and `scene/Effects.tsx` (the
post stack) replace the flat Phase 1 background colour and the un-graded
render. Both are code-only — no new binary assets, no new npm dependency:
`@react-three/postprocessing` and its `postprocessing` peer were already
installed per `TECHNICAL.md`'s original stack, just never wired up.

**Sky.** A low-poly (24×16, ~750 tri) sphere around the world origin, shaded by
a small custom vertex/fragment pair that mixes a horizon colour into a zenith
colour by world-space height, clamped flat above and below so neither the
overhead nor the underground direction drifts toward some unplanned third
colour. Static, not camera-following — the flight area is a couple of
kilometres across against a 20km dome, so the parallax error is smaller than
anything worth chasing the camera for.

**No cloud planes.** TECHNICAL.md offers "gradient or HDRI + cloud planes";
clouds need either a texture this project has no licensed source for, or a
procedural noise shader that is its own tuning pass, not a five-minute add-on
to a gradient. Skipped rather than half-done — say if you want them and that
becomes its own piece of work.

**The fog/sky colour coupling is load-bearing, not cosmetic.** `World.tsx`'s
fog now imports `HORIZON` from `Sky.tsx` instead of holding its own copy —
they *must* be the same colour, because that identity is what makes the 6km
draw-distance cut read as atmosphere instead of a wall. Two constants that
happened to match was already fragile; one export removes the way they could
have drifted apart on a future edit.

**Post stack.** `EffectComposer` wrapping `Bloom` (mipmap-blur, the library's
cheap path — standing in for "half-res"), `Vignette`, `Noise`, and
`BrightnessContrast` + `HueSaturation` in place of a true LUT. No SSAO, SSR, or
depth of field — those three are the ones CLAUDE.md explicitly bans, and nothing
here is one of them.

**"LUT grade" is approximated, not implemented.** A real LUT needs a
colour-cube texture; this project has no licensed one, the same asset gap
blocking the cockpit texture pass. `BrightnessContrast` + `HueSaturation` reads
as "graded" rather than raw without needing a file. Swap in `LUT` from the same
package the moment a real cube texture exists — nothing else in `Effects.tsx`
has to change.

**Measured with both wired in** (numbers include their cost, not measured
before/after separately): 121,344 / 126,952 / 58,810 triangles across
first-person / third-person / helicopter's-POV, 24-27 draw calls, GPU 0-3.4ms
and CPU 1.8-4ms per frame at 91fps windowed. The sky dome added roughly 700
triangles and one draw call per view; the post stack adds composer passes
(`programs` in `__budget()` roughly doubled, 22→44) but no scene draw calls —
none of it moved any number closer to a ceiling.

### Fixed: 259k triangles against a 150k ceiling

**2026-08-18.** Measured with `window.__budget()` (`ui/Dev.tsx`), which reads
`renderer.info` after a forced render — the real, post-frustum-culling count,
not a guess from the glTF source stats. Before this fix, **every view broke the
ceiling**, including the cheapest one:

| View | Before | After |
|---|---|---|
| 1st person (crew already off) | 172,916 | **120,607** |
| Helicopter's POV | 258,880 | **58,073** |
| 3rd person | 258,880 | **126,215** |

Two cuts, both zero-cost to what a player actually sees:

1. **The helipad's perimeter safety net is 46,845 triangles** — nearly a third
   of everything the pad costs, for a chain-link fence modelled as literal wire
   geometry instead of an alpha-mapped plane. It is world geometry, present and
   fully rendered in every view regardless of camera angle; nothing a scene
   change could cull. Hidden in `scene/Helipad.tsx` by matching the mesh's
   material name (`toori_1`, per `pad.ts`'s own measurements) rather than its
   glTF node name — node names shift if the asset pipeline ever re-runs,
   material names are what the rest of this project already keys off.
2. **The two rescue-crew figures are 85,964 triangles combined** — 42,982
   each — for background dressing. `showCrew` already existed as a toggle
   (first-person always had it off, since the pilot doesn't see their own
   head); `scene/views.ts` now sets it `false` for the helicopter's-POV and
   third-person views too. Not a taste call — the nose camera looks forward,
   away from the seats, so it never saw them anyway, and third person's number
   simply would not fit otherwise.

**The 40MB download budget is untouched by either cut, and that is expected.**
Hiding a mesh with `.visible = false` stops it from being *rendered*; the
bytes are still in the downloaded `.glb`, licence credit included. The two
ceilings in CLAUDE.md are independent — visible triangles is a render-time
cost, total download is a network cost — and this fix only ever addressed the
first one. Revisit the download number separately if it ever needs cutting.

**Both cuts are runtime work-arounds, not the fix TECHNICAL.md assumed.** The
doc's own budget section calls for decimating geometry like this in Blender;
nobody has Blender in this loop, so hiding at runtime is what is available.
Worth reversing once the models get an actual decimation pass — the safety net
and the crew figures are still fine geometry to have, just not at this
triangle cost for what they contribute.

### The rotary rewrite

**2026-08-17.** The owner flew the built site and said the plain thing: *"the
controls are of an airplane, not a helicopter — a helicopter doesn't land like
that, and doesn't move like that."* Correct. Until now the EC135 was riding a
fixed-wing approach: it looked like a helicopter and flew like an airliner.

Deleted: `sim/runway.ts`, `sim/corridor.ts`. Added: `sim/pad.ts`,
`sim/approach.ts`. Rewritten: `flightModel`, `grading`, `ground`, `context`,
`state`, `presets`, and every test attached to them.

#### What actually makes it a helicopter

Three lines carry almost all of it, and each one fails on the old model:

1. **Release the cyclic and it stops.** Nose attitude commands a speed;
   `DRAG_K` decides how fast it gets there; the target at neutral is zero. The
   fixed-wing model had a `MIN_SPEED` of 55 m/s that the aircraft could never
   go below. Hovering is not a feature bolted on here — it is what the equation
   does when you let go.
2. **The collective is its own axis.** Vertical speed no longer comes from
   pitch-times-airspeed. On the old model the only way to arrest a descent was
   to raise the nose, which also bled off the speed holding the aircraft up —
   that is precisely why it "didn't land like a helicopter", and no amount of
   tuning would have fixed it.
3. **Bank turns you when moving and slides you when not.** Blended on speed
   through `turnAuthority()`. Banking on the spot and spinning like a top is
   the single most obviously wrong thing a rotary model can do, and sliding
   sideways is how anyone actually lines up on a pad.

Backwards flight falls out for free (nose up past neutral), and the collective
lifts off again from the ground, because trying to take off after landing is
the first thing anyone does.

#### Decision: the collective is spring-centred, not a lever

A real collective holds where you put it. This one returns to the hover when
released, and that is a deliberate arcade choice rather than an oversight.

The reason is the keyboard. `inThrottle` is only ever -1, 0 or 1, so a lever
would offer exactly three descent rates — full up, nothing, full down — and no
way at all to ask for the gentle one a landing needs. Spring-centred, with
`COLLECTIVE_LAG` in front of it, turns a short tap into a small vertical speed.
That is what makes the last few metres flyable at all. It also means releasing
everything holds the altitude, which is the forgiving default a stranger needs
from a portfolio that must be landable first time.

#### Decision: `ACCEL_GAIN` dropped from the seven

TECHNICAL.md's sketch had `ACCEL_GAIN` and `DRAG_K` as separate constants. They
are the same equation as a damp toward a pitch-proportional target — but written
apart they set the top speed *implicitly*, at `ACCEL_GAIN * MAX_CYCLIC / DRAG_K`,
which then silently disagrees with the `MAX_SPEED` sitting next to it. With the
sketched numbers that would have been 22 m/s against a declared 55, and
`MAX_SPEED` would have been a clamp that never fired. Written as a damp,
`MAX_SPEED` means what it says. `COLLECTIVE_LAG` takes the freed slot.

#### The pad, measured

`sim/pad.ts` is read off the fitted `helipad.glb`, not guessed — the previous
`PAD_TOP = 1.35` in the demo was measured while `fitModel` was still broken.

| Part | Material | Geometry |
|---|---|---|
| Apron | `Disc_1` | 30m across at y 0.06 — this is "the ground" |
| **Deck** | `badan_1` | **radius 5.6, top surface y 1.51** |
| Marking band | `zard_1` | radius 5.7 |
| Safety net | `toori_1` | radius 6.5 — **and 46,845 triangles** |
| Net posts | `paye_toori_1` | to y 1.65 |
| Lamps | `lamp_1` | y 1.89, the tallest thing |
| Staircase | `PELEH_1` | off the far side, z +5.5 to +9.5 |

**The aircraft is larger than the pad.** The EC135 is 12.2m long with a 10.1m
rotor span; the deck is 11.2m across, so the tail overhangs. That is normal for
an elevated pad and it is why the grade measures where the skids went rather
than whether the airframe fits.

"The ground" also stopped being one number. `groundHeight()` returns the deck
inside the deck radius and the field outside it — without that, the aircraft
either sinks through the deck or hovers 1.5m above the grass beside it, and
landing beside the pad has to be possible because there is no fail state.

#### Deviation: the rewind distance

`START_DISTANCE` is 1400m and `REWIND_DISTANCE` 900m. **IMPLEMENTATION.md and
PRD FR2 both say 2km**, and this is a deliberate departure, recorded so nobody
"fixes" it back.

2km was set for an airliner holding 55-90 m/s — about half a minute. This
helicopter cruises at 40 and can stop dead, so the same 2km is nearer fifty
seconds of re-flying, every time. There is no fail state, so `R` gets pressed a
lot. What the doc is protecting is that a retry costs seconds rather than a
commute; these numbers protect that better than its own do.

#### What the tests now cover

69 tests, up from 49. The rotary-specific ones are written so that each fails
against the fixed-wing model that used to be there: comes to a hover when the
cyclic is released, climbs on the collective alone at zero airspeed, slides
rather than yaws when banked in the hover, lifts off again from the deck.

`approachFlight.test.ts` is new and different in kind — it flies the entire
approach with a bang-bang autopilot (only -1/0/1 inputs, because that is all a
keyboard gives) and asserts it arrives. Currently: **78 fpm, 1.9m from the pad
centre, 0.0 m/s drift**. Approach geometry, top speed, drag, collective
authority and the funnel all have to agree for that to pass, and any one of
them being wrong shows up as an aircraft that arrives still doing 30 m/s or
never gets there at all.

**It does not prove a human can land it, and it is not a substitute for the
owner flying it.** It proves the weaker, necessary thing: the numbers are
self-consistent and there is a way down.

#### Known, not yet addressed

- **259,008 triangles in the third-person view** against a 150k ceiling, 39
  draw calls against 100. The pad's safety net (46,845) and the two crew
  figures are the obvious first cuts, and neither is visible from the seat.
- A gentle touchdown 30m off the pad still reads `GREASER.`, because the
  verdict bands speak only to sink rate. `Grade.onPad` exists for the UI to use;
  the line itself is content and belongs to the owner in Phase 8.
- The pad's painted "H" is assumed to point back down the approach. Only the
  heading term of the grade depends on it — worth an eye up close.
- Sliding from the field onto the deck while settled snaps the aircraft up
  1.5m. Speed bleeds off in under a second so it is hard to provoke, and the
  fix is interpolating the surface height rather than stepping it.

### Fixed: the aircraft was silently disappearing

**2026-08-16.** Reported as "the dashboard is not visible". It was not a camera
problem: on most loads **the entire EC135 was not being rendered**, and the
grey-box world was all that was left. On the loads where it did appear, it was
correct — which is what made it look like a framing issue rather than a bug.

Root cause is one line in `scene/fitModel.ts`: `Box3.setFromObject`.

`Box3.expandByObject` prefers `Mesh.boundingBox` when a mesh has one, and
`SkinnedMesh.computeBoundingBox` builds that box from `getVertexPosition`,
which walks the **bone world matrices**. Under `bindMode: 'attached'` the
mesh's own world transform is only cancelled while it still matches
`bindMatrixInverse` — i.e. while the aircraft is sitting at the origin. Once
the rig has flown out to the approach start at z = -5000, that "local" box
comes back carrying the aircraft's world position: measured **5,025 m deep**
instead of the EC135's real 12.2 m.

`fitModel` then did exactly what it was told — scaled the aircraft to fit that
box (**0.00243 instead of 0.16755, about 69x too small**) and parked it 6 m
behind the pilot's eye. A 15 cm helicopter, out of frame, behind the camera.

And the box is **cached on first use**, so which of the two outcomes you got
depended on a race between the GLTF resolving and the first physics step. That
is the whole explanation for "it worked yesterday".

Fix: measure `geometry.boundingBox` through the node matrices and never
consult `Mesh.boundingBox`. Nothing world-dependent can leak in, so the result
is identical whenever it runs. Verified by measuring the fitted model in the
running app: 12.20 m long, 10.10 m rotor span, 3.89 m tall, skids on y = 0.

**Note this supersedes the 2026-08-15 entry below.** That parent-space bug was
real and its fix is still in the file, but it was not the whole story — and
the seat values re-tuned against it were tuned against a broken fit.

Known ceiling of the new version: it measures the **bind** pose, because it
ignores skinning entirely. True for the EC135, whose skeleton only drives the
two rotor bones and never leaves bind pose. A future model with a real
deformation rig would need measuring once, before it is parented to the rig.

### Decision: the seat is measured, not guessed — and it is the left one

**Owner's call, 2026-08-16.** The pilot flies from the **left** seat. Worth
recording as a deliberate departure rather than an error: a helicopter's
pilot-in-command conventionally flies from the *right*, which is why the model
puts its lead crew figure there.

Every previous seat value in this file was somebody's estimate. It does not
have to be — **the model ships two seated crew figures with actual eye meshes**,
so the eye point is readable directly off `Eyes_Body6_0_1`:

| | x | y | z |
|---|---|---|---|
| Left-seat eye (used) | -0.325 | 1.815 | -2.795 |
| Right-seat eye | +0.370 | 1.815 | -2.795 |

The camera then sits 300mm aft and 160mm above that, which is a pull-back, not
a correction. An EC135 cockpit is genuinely cramped: from the true eye point
the centre pedestal is **95 mm** from your face and swallows a third of the
frame. Every simulator that ships a "virtual cockpit" sits its camera behind
and above the head for the same reason.

### Decision: three views, the owner's names

**Owner's call, 2026-08-16.** `IMPLEMENTATION.md` said "chase and wing views".
What shipped is three views under the owner's own names, and no wing view:

| Label | What it is | Look behaviour |
|---|---|---|
| `1ST PERSON VIEW` | In the left seat | Turns in place, like a head |
| `HELICOPTER'S POV` | Nose camera, front tip in frame | Turns in place |
| `3RD PERSON VIEW` | Chase, whole aircraft | **Orbits** the aircraft |

Buttons rather than a key: `IDEA.md` budgets five keys and all five are spoken
for, and the view switch is the one control a visitor is likely to want before
they have read anything.

The two look behaviours are the point of the `orbit` flag in `scene/views.ts`.
A seat camera that orbited would swing your head around the cockpit; a chase
camera that turned in place would just look away from the aircraft. Same drag,
two correct answers.

**The nose camera has exactly one place it can go.** Measured top-of-fuselage
profile down the centreline:

| z | -4.5 | -4.0 | -3.5 | -3.0 | -2.5 | -2.0 | -1.0 | -0.5 |
|---|---|---|---|---|---|---|---|---|
| top y | 1.53 | 1.86 | 2.09 | 2.30 | 2.79 | 2.81 | 2.94 | 2.96 |

The main rotor disc occupies y 2.60 → 3.32 across all of it, so aft of z = -3.0
the cabin roof and the blades leave no gap whatsoever. Forward of that the nose
drops away and opens a ~350mm slot. The camera sits in the middle of it. The
nose then falls away at about 33°, so the view has to look down at least that
far to hold the tip in frame at all — every degree of which is sky given up.
That trade-off is the reason for the pitch value, not framing taste.

### Fixed: the cockpit was dark because it is metal

Adding lights was never going to work. **Every material on the EC135 carries a
real `metalnessMap`** from the original PBR authoring — the `metalness: 1,
roughness: 1` scalars are correct glTF factors multiplying those maps, not the
exporter defaulting. A metal surface has no diffuse response at all; it is only
a reflection. With no environment in the scene, large parts of the instrument
panel rendered very close to black no matter how many lamps were pointed at it.

`scene/CabinEnvironment.tsx` generates a PMREM from three's own
`RoomEnvironment` at boot. No new dependency, and nothing against the 40MB
download budget — the cube map is built on the GPU from a handful of boxes.
This is a stand-in for legibility, not art direction; the Phase 3 lighting pass
and the lightmap bake replace it.

An `ambientLight` was added alongside it for the cabin interior, which the roof
shades from both the hemisphere and the directional light.

### Measured after the change

| View | Draw calls | Triangles |
|---|---|---|
| 1st person | 15 | 110,776 |
| Helicopter's POV | 14 | 106,098 |
| 3rd person | 32 | **202,348** |

Draw calls are comfortable against the ceiling of 100. **Triangles are not:
third person is 35% over the 150k ceiling**, because it shows the whole
airframe plus both crew figures. This is the budget problem `PROGRESS` already
flagged at the pivot, now with a number attached and a view that provokes it.
Cutting the crew figures and the cabin interior from exterior views is the
obvious first move and costs nothing visible.

### Decision: the helicopter pivot

**Owner's call, 2026-08-15.** The aircraft is a **Eurocopter EC135** and the
four airports become **four helipads**. This supersedes every earlier cockpit
decision in this file — the A400M, the code-built shell, the Spitfire, the
M.S.406 embed. Those sections are kept below because the reasoning still
applies to any future model hunt, not because any of them is still live.

**How it got here.** Five fixed-wing candidates were shortlisted with real
interiors; the owner inspected each on Sketchfab and rejected all five. The
recurring blocker was not the models — it was that Sketchfab's viewer orbits
from outside and usually refuses to go inside a fuselage, which made a good
cockpit impossible to judge. Rather than keep hunting, the owner proposed
helicopter + helipad. The assets available there are visibly better, and a pad
replaces a 3km runway, its approach lighting, its taxiways and its terminal.

| Asset | Licence | Raw | Shipped |
|---|---|---|---|
| `EC 135` by GRIP420 | CC-BY-4.0 | 201,260 tris, 65MB of PNG | 13.3MB `.glb` |
| `Heliport Helipad air base helicopter` by ahmagh2e | CC-BY-4.0 | 56,678 tris, 77MB | 12.0MB `.glb` |

Both are downloaded, not embedded. **There is no Sketchfab loading screen, no
watermark and no third-party code in the page** — that was only ever a property
of the iframe embed, which is gone. CC-BY requires the credit to appear on the
page, so it lives in `content/credits.ts` and renders in the corner.

**What was verified on screen** (`?demo=heli`, orbit view): the aircraft sits on
the pad at the right scale, the textures survive the compression, the main rotor
and fenestron spin, and the cockpit has a real instrument panel with a glass
MFD — so the chapters-on-a-screen mechanic from `IDEA.md` survives the pivot.
Measured: median 13.7ms/frame, p95 14.1ms, worst 27.6ms.

**Rotor is code-driven, not the model's baked animation.** The model ships one
animation track; it is deliberately unused. Its keyframes were read to find the
axes (main rotor about local Z, fenestron about local X), and the blades are
then turned in `useFrame`. Rotor speed can follow engine state that way, and
there is no `AnimationMixer` to update. The blades are bones inside a skinned
mesh, so the joint is rotated, not the mesh node.

**What this costs — stated plainly.** `sim/` is the finished, tested,
signed-off core of the project and most of it is fixed-wing by construction:

| File | Fate |
|---|---|
| `flightModel.ts` | Rewritten. Pitch→VS-scaled-by-airspeed and roll→banked-turn become cyclic and collective |
| `corridor.ts` | Replaced. A 3° glideslope narrowing onto a runway means nothing to a pad |
| `grading.ts` | Mostly rewritten. Sink rate survives; centreline and flare do not |
| `runway.ts` | Replaced by a pad |
| `context.ts` | Gear prompts go — the EC135 has skids |
| 49 tests | Most of them live in exactly those files |

Phase 1's feel tuning, which the owner signed off, gets redone. This is
replacement cost rather than added complexity — a pad approach has no stall
speed and no lateral corridor — but it is real, and it is the price of the
better art.

**Known problems, none of them blocking the look:**

- **201k triangles against a 150k ceiling**, before any terrain. Attack it by
  deleting geometry never visible (the two rescue-crew figures alone are a
  large share) before any decimation.
- **25.3MB of a 40MB download budget** for two assets, with sky, terrain and
  audio still to come. Textures are at 1024; dropping to 512 roughly quarters
  them and is the obvious first cut.
- **The cockpit seat is still a single tuned point**, not a modelled
  eye-relief. Good enough to sit in and look forward; revisit once the panel
  needs to be read precisely (e.g. instrument overlays).

### Fixed: fitModel broke under a rotated parent

**2026-08-15, found while wiring the EC135 into the real `CameraRig`** (the
owner asked for the cockpit in the actual game, not just `?demo=heli` — see
FR2/IDEA.md). The cockpit view came out looking up at the aircraft's belly
from underneath, mirrored text and all.

Root cause was in `scene/fitModel.ts`, not in `Helicopter.tsx`. It measures
with `Box3.setFromObject`, which returns a **world-space** box, then writes the
result straight into `object.position` — a **local** property, interpreted in
the parent's space. Those are the same space only when the parent has no
rotation, which is true for `?demo=heli` (a plain `<group position-y>`) and
false for `CameraRig`'s `rig`, which carries the aircraft's heading. Every
`Box3` measurement fitModel took was silently in the wrong frame the moment it
sat under a rotating parent, and the corrective position it computed was
consequently wrong in a way that doesn't fail loudly — it just points the
model somewhere plausible-looking and wrong.

Fix: carry the box back into the parent's own space (via the parent's inverse
world matrix) before using it to set position. Confirmed against both
`?demo=heli` (unaffected, as expected — its parent isn't rotated) and the real
`CameraRig` (fixed). The earlier note above about `Box3` returning "bind pose"
for a skinned mesh was chasing the wrong bug — the skeleton never leaves bind
pose here, so `Box3` was fine; the parent-space bug was the actual cause.

`SEAT` was re-measured and re-tuned after the fix (values had drifted with the
old, wrong placement): `{ x: 0.3, y: 1.85, z: -3.15 }`. `CameraRig`'s
`EYE_HEIGHT` now imports `SEAT.y` directly rather than carrying its own
separate guess, so the two can't drift apart again. `VIEW_PITCH` came off its
parked `0` to `-18°` (upward) so the panel doesn't fill the whole frame.

### Decision: no purchased assets, cockpit written in code

**Owner's call, 2026-08-11.** `TECHNICAL.md` calls the cockpit "the only asset
worth real money". The owner is not spending money on this project, so the
question became what free routes exist. Researched and rejected:

| Route | Why not |
|---|---|
| Free Sketchfab / CGTrader cockpits | Free tier is spaceships and fighters; airliner flight decks are paid |
| FlightGear / FGAddon | Real 737 decks, free — but GPLv2+, which would make the whole portfolio copyleft |
| X-Plane / MSFS freeware | Almost never actually licensed for reuse; usually no license at all |
| AI text-to-3D (Meshy, Tripo) | Hard-surface interiors are their worst case — non-planar, wrong scale |
| Museum scans | Public domain but scan topology, not game-ready |

What survived: **CC0 texture libraries** (Poly Haven, ambientCG, Kenney,
Quaternius, KayKit, Poly Pizza) — and the observation that a flight deck is
boxes. Flat panels, square bezels, extruded frame members. The reference footage
the owner supplied confirms it: nothing in a 737 flight deck needs a modeller.

So the geometry is written as data in `cockpitParts.ts` and merged by material
at mount. This costs 5 draw calls and 408 triangles against ceilings of 100 and
150k, adds nothing to the 40MB download budget, and skips the Draco/KTX2/gltfjsx
pipeline entirely. Retuning the panel rake is editing one constant rather than a
round trip through Blender.

The trade-off, stated honestly: this will not reach the fine surface detail of a
good paid model — screw heads, panel scuffs, placard text. Textures recover some
of it. The rest is genuinely given up.

### What the first pass got wrong, and how it was found

Proportions were verified by screenshotting the running app and measuring it
against the reference frames. Five errors, none of which a unit test or a type
checker could have caught:

1. **The flight deck was built symmetric about the eye.** It is symmetric about
   the *aircraft centreline*, and the pilot sits in the left seat — `CX` metres
   to the left of it. This is why the view ahead is one large windscreen with
   the centre post off to the right, not two panes flanking your nose. Every
   other proportion was wrong downstream of this one.
2. **A sign error in the panel-plane transform.** The `proud` offset used
   `+sin/−cos` where the rotation matrix calls for `−sin/+cos`, so every display
   was pushed 5cm *behind* the panel it was mounted in. The panel rendered as a
   featureless slab. The same error was in `FMS_ANCHOR`.
3. **The glareshield's rear segment masked the top 60% of every display.** Found
   by computing the sight line from the eye past its lower edge, not by looking.
4. **The MCP was mounted on top of the hood**, which buries it inside the hood's
   own box. It belongs on the aft face, the steep slope looking back at the pilots.
5. **The panel was raked at 17° below the eye line when it should be ~32°** —
   17° is what a panel looks like to somebody standing up in the flight deck.

### Known ceiling

This is a flight deck built from ~110 untextured boxes. It now matches the
reference's *structure and proportions* — horizon at 34% of frame height,
glareshield at 47%, centre post at 70%, displays at 81%, all within a couple of
percent of the reference. It does not match its *surfaces*: no panel wear, no
placard text, no screw heads, no specular falloff across the glareshield.

That gap closes with materials, not geometry, and materials are the next task.
Anyone expecting a commercial simulator's flight deck from untextured primitives
should recalibrate now rather than after the texture pass.

### Result: the Sketchfab embed failed, and why

**2026-08-13.** Measured in the running app, then removed. It failed on two
counts, the second worse than the first:

- **Framerate**: median 48fps, p95 24fps, worst frame 69ms — with our own scene
  at 6 draw calls and 308 triangles, i.e. *emptier* than before the embed went
  in. Sketchfab runs its own render loop at full viewport with PBR, shadows and
  an environment, and we control none of it.
- **Occlusion**: Sketchfab's scene ships its own green ground plane, and the
  model includes the aircraft's wing. Together they cover the lower half of the
  view — exactly where the runway sits on final. Even at 120fps you could not
  land.

Neither was fixable from our side; that is simply what an iframe is. Removed.

### Survey: most Sketchfab "cockpits" are exterior aircraft

107 downloadable candidates were checked **by thumbnail, not triangle count**.
Only six turned out to be cockpits you can sit in; everything else was an
exterior aircraft model, an untextured blob, or a ragged photogrammetry scan.
Two recommendations made on triangle count alone were both wrong.

| Model | Triangles | Verdict |
|---|---|---|
| Spitfire with cockpit V3 | 17,040 | Exterior aircraft, cockpit is a stub |
| Boeing CH-47 Chinook | 15,386 | Exterior helicopter |
| WWII Soviet Plane (with interior) | 39,672 | Exterior; "interior" is a pilot under glass |
| Kawasaki Ki-61 Hien | 136,180 | Exterior aircraft |
| The Spitfire Cockpit experience | 427,641 | Real interior; owner rejected on looks |
| Star Trek DS9 Runabout | 36,841 | Real and in-budget, but sci-fi. Runner-up |
| **Airbus Military A400M Grizzly Flight Deck** | **334,032** | **Chosen** |

**The lesson worth keeping:** on Sketchfab, "cockpit" in a title usually means
an aircraft that has one, not a cockpit you can sit in. Always open the
thumbnail before shortlisting on triangle count.

### Decision: the A400M flight deck

**Owner's call, 2026-08-13.** `Airbus Military A400M Grizzly Flight Deck` by
NG (@XRTL), CC Attribution, downloadable, no animations,
uid `b873e5300da24f79baa315385419d9a7`.

It won on one decisive point: **it is the only candidate with glass displays.**
The owner chose to keep chapters rendering inside the cockpit, and its PFD / ND
/ map screens give that a home, so the `IDEA.md` mechanic survives intact rather
than needing a kneeboard substitute. It also matches the airliner premise the
rest of the project already assumes — runway approaches, gear prompts, ATC
phraseology, a 3° glideslope.

**Blocked on the owner:** Sketchfab downloads need an authenticated session, so
the agent cannot fetch the file. The owner downloads it as glTF into
`assets-src/a400m/` (gitignored). Nothing else can start until it exists.

Budget tension to resolve once it lands: 334k triangles against a 150k ceiling,
and the cockpit is on screen 100% of the time so it competes with terrain.
Target ≤80k, reached by first deleting geometry not visible from the seat (free,
no quality cost) before any decimation. If ≤80k can only be had by wrecking the
panel, stop and bring the owner the trade-off.

### Decision: multiple camera views — a deliberate departure from the docs

**Owner's call, 2026-08-13.** The owner's reference footage is RFS (Real Flight
Simulator) and Infinite Flight: switchable cockpit / chase / wing views with a
visible exterior aircraft. They want the same.

**This contradicts `TECHNICAL.md`**, which states: *"Never model the aircraft
exterior. Pilot POV means it is never seen."* The 150k-triangle and 40MB budgets
were both set on that assumption. The rule is being overridden knowingly, not
forgotten — record it here so nobody "fixes" it back later.

Scoped down from the full vision after discussion:

| View | Status |
|---|---|
| Cockpit | Core, as before |
| Chase / exterior | **In.** One extra asset, the biggest visual payoff |
| Wing | **In.** Free — same exterior asset |
| Cabin | **Deferred.** Highest cost, lowest payoff — it is rows of seats and shows nothing about flying |

Only one view renders at a time, so the per-frame triangle ceiling survives with
correct culling. **The binding constraint is the 40MB download**, not draw calls.

Consequence for asset choice: cockpit and exterior must come from the *same*
model, or the two views will visibly disagree. This rules out pairing the A400M
flight deck with a separate airliner exterior.

The owner also relaxed the aircraft type — anything that flies and lands.
Weighting stays with **fixed-wing**: `sim/corridor.ts` and `sim/grading.ts`
implement a 3° glideslope, a lateral runway corridor and touchdown grading. A
jet or transport uses all of that unchanged; a helicopter descends vertically
and would mean reworking the flight model that was signed off in Phase 1.

### Rejected: Airbus A380 (full interior hd)

Owner inspected it on Sketchfab: exterior good, **cockpit poor and window
transparency broken**. Worth noting for future candidates that broken glass is
usually a material export artifact and fixable in-engine; a poor cockpit is not.

### Decision: cockpit parked, Sketchfab embed under evaluation

**Owner's call, 2026-08-12.** The code-built cockpit is good enough structurally
and not good enough visually. Rather than spend the texture pass on it, the
owner is evaluating a Sketchfab model they prefer the look of — the
Morane-Saulnier M.S.406 cockpit by Tom van de Wijdeven.

**It cannot be loaded into the scene.** Sketchfab's API is unambiguous:

```
isDownloadable: false
license: {}            (no reuse licence granted)
faceCount: 10501
```

So the embed iframe is the only lawful option, and an iframe is a separate
WebGL context: it cannot follow the aircraft's attitude, cannot share a depth
buffer, and doubles the WebGL contexts on the page. It is in as
`ui/SketchfabCockpit.tsx` purely so the owner can judge the look. It is not a
candidate for shipping.

Commented out, not deleted — `App.tsx` carries the restore instructions:

- `<Cockpit />`, `<Fms />`, `<ChapterCamera />` and their imports
- `const fms = useRef<Mesh>(null)`
- `VIEW_PITCH` in `CameraRig.tsx`, set to 0 (was 12°)

`scene/Cockpit.tsx`, `scene/cockpitParts.ts`, `scene/Fms.tsx` and
`ui/Chapter.tsx` are untouched on disk. `scene/ChapterCamera.tsx` is
deliberately still imported — `CameraRig` needs its `cameraOwnership` export.

**Where chapters render is now an open question.** The M.S.406 has no flight
display, and the FMS panel was the entire content mechanic from `IDEA.md`.
Parked by the owner until the cockpit is settled. Nothing else in the project
depends on the answer, so it does not block Phase 4.

#### If the embed disappoints — downloadable fallbacks

All CC Attribution, all `isDownloadable: true`, all inside the 150k ceiling.
Each needs a credit line. Loading path is the `gltf-transform` → `useGLTF`
pipeline already in `TECHNICAL.md`.

| Triangles | Model |
|---|---|
| 10,636 | Accurate aircraft avionics pack |
| 15,386 | Boeing CH-47 Chinook flight deck |
| 20,339 | Russian Ka-52 Alligator |
| 39,672 | WWII Soviet plane (with interior) |
| 47,460 | Bat-Wing 1989 |

#### For the record: the cockpit does not recur in a later phase

The owner asked whether cockpit and aircraft design come back later, so it is
worth stating plainly: they do not. Phase 3 is the only phase that touches the
cockpit. Phase 5 is airports 2-4, and `ARCHITECTURE.md` is explicit that those
are re-dressings — same geometry kit, different bake, palette, fog and wind.
There is no later aircraft-design phase.

Deferring cockpit art to the end of the project is therefore a deliberate
reordering, not something the plan already allows for. It is defensible, but
Phase 4 is the "deploy it at a real URL" checkpoint and would ship with
whatever cockpit exists at that moment.

---

## Phase 4 — Shippable (SACRED)

- [x] `ui/Boot.tsx` — cold and dark cockpit, battery switch, progressive avionics
- [x] Full asset preload during boot
- [x] `renderer.compileAsync` + 1×1 warm-up render of every material
- [x] Object pool warm-up
- [x] Howler decode-all
- [x] Skip control, permanently visible, understated
- [x] Static portfolio route — code-split, zero Three imports, <1s load
- [x] Skip page keyboard navigable and screen-reader usable
- [x] Mobile detection → separate on-rails build (look around, auto-flight)
- [ ] Deploy to Vercel/Netlify with immutable asset headers — `vercel.json` is written;
      needs the owner's `vercel login`
- [x] Adaptive quality tiering from first-3s frame time
- [ ] Stranger test — three unaided first-timers complete the loop (moved from Phase 2)

**Exit:** deployed at a real URL. Boot under 20s. Zero hitches after boot. Skip page
and mobile build both work. Three strangers completed the loop unaided.
- [ ] Exit criterion passed

---

## Phase 5 — The remaining three helipads

- [x] Pad 2: golden hour, light haze, amber palette
- [x] Pad 3: dusk, fog, cool blue, reduced visibility
- [x] Pad 4: night, crosswind, pad lighting, hardest approach
- [x] Wind constant per pad feeding the approach funnel and flight model
- [x] Departure board UI for selecting the next destination
- [x] Cruise segment between pads — nothing to stream, see PROGRESS.md 2026-12-24
- [ ] Per-pad lightmap bakes

**Exit:** all four fly end to end in one session with no load hitch between them.
- [ ] Exit criterion passed

---

## Phase 6 — Sound and polish

- [x] Rotor loop with collective-driven `rate()`
- [x] Wind loop with airspeed-driven volume
- [x] Blade slap on descent, skid contact scaled by sink rate
- [x] Altitude callouts: five hundred / one hundred / fifty / over the pad
- [ ] ATC lines per pad, dry and professional, radio-EQ filtered — playback, captions
      and `scripts/build-voice.py` are done; the words are the owner's (Phase 8)
- [x] Two seconds of deliberate silence at touchdown
- [x] Mouse look inside the cockpit with clamps and auto-recentre
- [x] Local logbook: flights, best score per pad, stamps
- [x] Overhead panel settings: quality override, HUD toggle, subtitles
- [x] Overhead panel: flight sensitivity and speed (low/med/high), persisted —
      presets already exist in `sim/presets.ts`, this is the UI and the storage
- [x] Weather selectable before an approach
- [x] Easter eggs (owner's choice)

**Exit:** eyes closed, the audio alone tells you what the aircraft is doing.
- [ ] Exit criterion passed

---

## Phase 7 — Optional backend

- [x] `POST /api/flights` with `zod` validation and rate limiting
- [x] `GET /api/logbook` returning top scores and aggregates
- [x] Single `flights` table
- [x] Client fires and forgets — never awaited in the render path
- [x] Static fallback for every consumer
- [x] Global logbook displayed on the FMS

**Exit:** kill the API in production and the site is unaffected.
- [ ] Exit criterion passed

---

## Phase 8 — Content (owner's work, not the agent's)

- [ ] Chapter organisation decided (chronological vs thematic)
- [ ] Four helipads named (mix of real and invented)
- [ ] Real chapter copy replacing every PLACEHOLDER
- [ ] Project blocks written
- [ ] Personal images for the out-the-window blocks
- [ ] ATC lines written per pad
- [ ] Skip page content written

**Exit:** no `TODO(content)` markers remain in the repo.
- [ ] Exit criterion passed

---

## 2026-12-24: phases 3 to 7

The owner asked for everything in IMPLEMENTATION.md and IDEA.md to be completed. That was
read as permission to pass the "do not start N+1 until N exits" gate, because the gates
still shut are ones only the owner can open. Their boxes are left unticked.

### Measured

Headless Chrome on the development laptop's integrated GPU (Intel UHD), 1440x810.

| | Before | Now | Ceiling |
|---|---|---|---|
| Draw calls, worst seen | 60 | 47 | 100 |
| Triangles, worst seen | 147,528 | 132,175 | 150k |
| Total transferred | ~27MB | 10.85MB | 40MB |
| Texture memory (decoded, with mips) | ~250MB | 93MB | 150MB for everything |
| Sim JavaScript | 1754kB | 1200kB | — |

Production build: median frame 14ms, slowest 21ms, none over 33ms, in 1st and 3rd person.
All four pads were flown in one session on the dev build with the autopilot: each cruise
has one slow frame, 21 to 42ms, at the moment of the swap, hidden inside the cloud.

**One unexplained event.** A test run ended with Chrome reporting "Page crashed" on pad 4.
That run also had a 170s kill limit and needs about 200s, so the limit is the likely cause,
but killing a run on purpose did not reproduce the message. Two later runs through pad 4
were clean, with the heap flat at 17MB. Watch for it on a real machine.
Start-up from switch to controls: 7.2s from a local server. Shader programs: the same
number at the start and after flying all four pads. Skip page: 65kB, no Three, 0.8s.

**Memory is the ceiling to watch.** The 93MB excludes render targets, which grow with the
window: roughly another 30MB at 1440x810, but over 100MB on a large screen at the 1.5 DPR
cap, which would pass 150MB. That is arithmetic, not a measurement. If it matters, lower
`TIER_DPR.high`.

### Bugs found and fixed

- **The windscreen was nearly opaque.** `EC135_Glass_Mat` is exported as 74% opaque metal;
  from the seat the ground was invisible. Overridden in `Helicopter.tsx`.
- **Texture memory was about 100MB over the ceiling**, unnoticed because `r3f-perf` counts
  textures rather than sizing them. Both models rebuilt with smaller maps, and the geometry
  that was being hidden at runtime (crew, safety net) removed from the files.
- **The funnel fought the landing.** Its path ends in a hover 30m up, so it pushed the
  aircraft back up through the last ten metres of a correct descent.
- **The funnel pushed a hovering aircraft away from the pad.** Lateral sign wrong.
- **A touchdown could be missed or graded late** when the display did not run at 60Hz.
- **Lifting off after landing left the game in `landed`.**
- **R3F 9.7 copies uniforms.** Numbers handed to `<shaderMaterial uniforms>` freeze at
  their first value while colours stay live. Custom materials are built with `new`.
- **The terrain loader fetched a decoder from Google's CDN** that nothing used.

### Deviations from the docs

- **Q and E also work the collective, and are what the legend shows.** Ctrl with W is
  "descend while flying forward" and also "close tab", which no page can block; five taps
  of Shift opens Sticky Keys on Windows. Shift and Ctrl still work. This touches the
  five-key rule in IDEA.md, so it is the owner's to overrule.
- **The cruise does not stream.** All four pads are one kit at one origin, so there is
  nothing to load. The swap happens inside solid cloud instead.
- **The leva panel is gone.** `TuningPanel.tsx` and `useDevControls.ts` were deleted and
  the dependency removed: their settings are now on the overhead panel, for players.
- **Quality tiers change resolution only.** Dropping effects would recompile shaders
  mid-flight, causing the hitch the tier exists to avoid.
- **A hover display was added** (`ui/HoverAid.tsx`): the pad seen from above, near the pad
  only. From the seat it disappears under the instrument panel as the descent starts.
- **Lightmaps are still not baked.** No Blender here; the owner's 2026-09-01 call stands.
- **Callout voice** is synthetic (Piper, `ljspeech`, public-domain dataset); every other
  sound is synthesised by `scripts/build-audio.mjs`. No sampled audio, nothing to license.

### Phase 7 is off until it is asked for

`api/` answers 503 without `TURSO_DATABASE_URL`, and the client does not call it unless
built with `VITE_LOGBOOK_API=1`. See `.env.example`. Tested against a local SQLite file,
never against a hosted database.

---

## 2026-12-24: smoothness, and a browser test suite

The earlier "no frame over 33ms" was true and misleading. At the laptop's real resolution
(1536x730 CSS pixels at 1.25, a 1920x912 canvas, 144Hz) 1st person alternated between 14,
21 and 28ms frames, which looks like judder, and the quality probe caused a 133ms hitch
three seconds into the first flight.

| Intel UHD, 1st person | Before | After |
|---|---|---|
| GPU time per frame at 1920x912 | 22ms | 15ms |
| Frame rate in flight | about 50fps | about 97fps, at the tier it now picks (1536x730) |
| Worst frame after start-up | 133ms | 21ms |

JavaScript is 0.6ms of a frame; all of the cost is pixels. What changed:

- **Draw order.** The cockpit first, then ground, then sky. The sky was painted first and
  then mostly covered up.
- **Post buffers are 8-bit sRGB**, and bloom looks for bright pixels at half resolution.
- **Motion runs on the display's clock** (`scene/frameClock.ts`), not on the moment the
  callback happened to run.
- **The quality probe counts late frames instead of averaging**, and only changes
  resolution while nothing is moving. The judgement is in `sim/quality.ts`, with tests.
- **A 3.2 megapixel ceiling**, recomputed on resize, keeps large screens inside the memory
  budget. This replaces the "lower `TIER_DPR.high`" advice above.

`npm run test:e2e` (`scripts/e2e.mjs`) drives the site in installed Chrome. Bugs it found:

- Rewinding after reading a chapter offered DEPART at the next landing, not the chapter.
- Clicking the display after reading opened the departure board. It now reopens the chapter.
- Resizing the window ignored the resolution ceiling.

---

## 2026-12-25: our own models, tested in real Chrome

**Decision, owner's call:** no downloaded models. Everything 3D is ours, so everything is
under control. The EC135, the Sketchfab helipad and the Kenney kit are gone, with Draco,
`build-models.mjs`, `fitModel`, the credits, the `?demo=heli` viewer and the parked airliner
cockpit. All are in git history. `assets-src/` was left alone.

- **The chapter display is part of the panel.** It was DOM laid over the canvas, a frame
  behind it. It is now a textured face behind a bezel; the page takes over once the camera stops.
- **Live instruments:** attitude, speed, height and a pad map.
- **The seat looks out better:** the panel leaves the pilot's left side open, with a window at
  their feet where the pad is in the last thirty metres.
- **Cheaper pixels:** sky and ground read a baked noise texture instead of hashing per pixel,
  and the bloom blur runs one size smaller.
- **FXAA added.** CLAUDE.md allows bloom, LUT, vignette and grain only. This is a deviation, for
  the owner to accept or reject: without it the cockpit frame has stair-stepped edges. It cost
  about 2ms of GPU time.
- **Quality probe** waits for the briefing and needs two bad seconds before stepping down.

| | Before | After |
|---|---|---|
| Draw calls | 58 | 17 |
| Triangles | 132k | 54k |
| Model textures | 93MB | 8MB |
| Built site | 10.85MB | 1.9MB |

Real Chrome, 1920x889, Intel UHD, Windows "Silent" power plan, quality set to high: 53fps with
the new models before the shader work, 67-68fps after it, including the cruises. GPU time per
frame went from 13.9ms to 9.9ms. An earlier 130fps reading was a smaller window at reduced
resolution, so it is not comparable.

A later full flight from the 900m rewind point, in the same browser, ran at 55 and 61fps
(p99 35ms, worst frame 97ms) and the cruise to pad 4 at 68fps. Smooth, but not yet a locked
60 on this power plan. Not measured on any other plan.

98 unit tests and 32 browser scenarios pass.

## Change log

- 2026-09-26 — **Helipad CC-BY credit restored on the main route.** `App.tsx`
  only rendered `AIRCRAFT_CREDIT`, under a stale comment claiming the pad
  model didn't render there — it has since the rotary rewrite (`World.tsx`).
  Footer now maps over `CREDITS` (aircraft + pad), same as `?demo=heli`.
  `tsc -b`, boundary check and lint pass.
- 2026-09-26 — **Phase 3 docs brought up to date.** Budget line now quotes
  the live 2026-09-16 numbers (worst 147,511 tri) instead of the pre-terrain-v2
  estimate; the chapter-framing blocker dropped from the exit line (owner
  confirmed "good now" 2026-09-02). IMPLEMENTATION.md's terrain line said
  "code-built primitives" — now Kenney CC0. Phase 6/8 checklists here synced
  to IMPLEMENTATION.md's rotary wording (rotor, skids, pads — not engine,
  gear, airports). No code changed. Phase 3 now waits only on the owner.
- 2026-09-16 — **Terrain v2 verified live; a real triangle-margin finding;
  FPS confirmed good by the owner flying it.** Chrome automation
  reconnected. Confirmed on screen: real Kenney trees/buildings look right,
  not primitives (the one unconfirmed item from 2026-09-02). New finding via
  `window.__budget()` at fixed poses: 3rd person near the pad renders
  147,511/150,000 triangles (1.7% headroom), worse than the prior estimate.
  Owner's call: leave terrain as-is, fly first, trim only if FPS is still
  bad. Pad overhang re-confirmed visually (centred aircraft still overhangs)
  — owner's call: leave as-is. FPS itself could not be sampled from this
  session's tooling (same backgrounded-tab `requestAnimationFrame` throttle
  as 2026-09-01 — zero physics advance across a 45s bounded, key-held
  sampling attempt, no errors), so the owner flew it directly instead:
  **"flying it now, checking fps at the pad, fps is goodd. no issue."**
  Item 1 of the original four-part complaint (2026-09-02) is closed. See
  "Terrain v2 verified live, and a real triangle-margin finding" for the
  full account. No code changed this pass — verification and owner
  decisions/confirmation only.
- 2026-09-02 (continued) — **Terrain kit v2: real CC0 Kenney models,
  replacing the code-built primitives. Chapter screen gated + restyled.**
  Owner flew the fixed build and flagged four things: FPS still not solid,
  the helicopter overhanging the pad edge, the primitive trees/buildings
  reading as fake, and the chapter screen showing as a black square during
  normal flight. Addressed: (1) trees and buildings replaced with Kenney
  Nature Kit / City Kit Suburban models (CC0, direct-downloaded, no
  Sketchfab account needed) — 6 building variants (~8.5k tri) and ~50 trees
  (~9.2k tri) after trimming down from a first draft that would have
  overshot the triangle ceiling; trees grouped into per-type `InstancedMesh`
  by mesh part (~12 draw calls for all of them) rather than one draw call
  per placed tree. Individual/per-type objects also restore Three's normal
  per-object frustum culling, which the old merged-mesh terrain never had —
  a real fix in the direction of the FPS complaint, not a guarantee of it.
  (2) `Fms.tsx` only mounts its display mesh during `landed`/`chapter` now,
  and its backing colour + `chapter.css` moved off near-black to match the
  EC135's own lit glass. (3) The pad overhang was investigated and explained
  (12.2m aircraft on an 11.2m deck, worse off-centre) rather than blindly
  patched — enlarging the deck or tightening the landing tolerance are
  difficulty trade-offs for the owner to call, not bugs. **Not verified on
  screen** — Chrome automation was disconnected for this entire session;
  see "Not independently verified this pass" for exactly what that means.
  `npm run check`, `tsc -b`, `npm run lint`, 69 tests and `npm run build`
  all pass.
- 2026-09-02 — **Fixed the chapter-invisible bug and the FPS bug the owner
  found flying it — same root cause.** `Fms.tsx`'s `<Html transform occlude>`
  had `occlude` as a bare boolean, which (per drei's own source) raycasts
  the *entire scene graph* every single frame, unconditionally, whenever
  `transform` is set. Free against the old ~1,400-triangle code-built
  cockpit this was written for; a real, confirmed frame-time cost once
  reconnected to the 100k+-triangle EC135 plus the terrain kit — and the
  same raycast was silently hiding the panel's DOM (`display:none`) whenever
  the first-pass, unverified anchor placed it even slightly behind the real
  dashboard. Dropped `occlude` entirely. Also found and fixed while
  verifying: the panel was sized to the EC135's real (tiny) MFD bezel and
  measured 50x36 CSS pixels at reading distance — unreadable regardless of
  the occlude fix. Restored to the old code-built cockpit's proportions.
  Verified via `getBoundingClientRect()`/`textContent` on the real DOM
  through the full loop: standby score legible, full chapter text legible,
  rewind still clears the radio line. Console clean. 69 tests, lint,
  boundary check and build all pass.
- 2026-09-01 — **Full-loop test + chapter display reconnected.** Requested:
  "complete Phase 3, whole, test it properly." Drove the entire loop
  (briefing→flying→landed→chapter→rewind) through the real production
  functions against the live app state — 113.8s autopilot approach, GREASER
  (94, 78fpm, 0 drift), console clean. Found and fixed two real bugs:
  (1) `Fms.tsx`/`ChapterCamera.tsx` were still commented out from the
  Sketchfab-evaluation era and never reconnected after the EC135 pivot —
  landing correctly reached `OPEN CHAPTER` but the chapter had nowhere to
  render. Re-wired, anchor measured off the EC135's own glass mesh; rake is
  a first-pass guess, not yet screenshot-corrected (this session's automation
  tab ran backgrounded throughout, which stalls the frame loop `<Html
  transform>` and GSAP both need — confirmed directly, not assumed. The
  owner's own tab won't have this problem). (2) `CameraRig`'s rewind branch
  cleared the grade but not the radio line — "GREASER." stayed on screen
  through a rewound, unlanded approach. One line. 69 tests, lint, boundary
  check and build all pass.
- 2026-09-01 — **Terrain kit.** Six code-built building shapes, ~200 instanced
  trees, a lamp/fence ring around the pad compound — `scene/terrainParts.ts` +
  `scene/Terrain.tsx`, no textures, no purchases, same reasoning as the
  code-built cockpit. Buildings and pad-edge fixtures merged by material
  (static, never move); trees are the one thing repeated at volume, so they're
  `InstancedMesh`. Clear of the approach funnel by construction. Re-measured:
  ~126k-136k triangles / 34-41 draw calls across all three views (was
  121k/127k/59k / 24-27), still comfortably under the 150k/100 ceilings.
  Owner also closed out three smaller Phase 3 items: cockpit materials marked
  n/a (superseded by the EC135's own PBR materials), lightmap bakes skipped
  for this phase (no Blender in this loop, PMREM stand-in stays), wing view
  stays deferred. 69 tests, lint, boundary check and build all pass. **The
  owner's feel re-tune is still the one item blocking Phase 3's exit.**
- 2026-08-18 — **Sky and post stack.** `scene/Sky.tsx` — gradient dome, no
  clouds (needs a texture or a noise-shader pass this project doesn't have
  yet). `scene/Effects.tsx` — bloom, vignette, grain, and a `BrightnessContrast`
  + `HueSaturation` stand-in for a true LUT (no cube-texture asset available).
  No new dependency — `@react-three/postprocessing` was already installed.
  `World.tsx`'s fog now imports its colour from `Sky.tsx` instead of holding a
  second copy, so the draw-distance cut can't silently stop matching the sky.
  121k / 127k / 59k triangles across the three views with both wired in, 24-27
  draw calls, 2-4ms frame cost — nothing near a ceiling. 69 tests, lint,
  boundary check and build all pass.
- 2026-08-18 — **Triangle budget fixed.** Every view was over the 150k
  ceiling (worst: 258,880 in third person). Hid the helipad's safety net
  (`toori_1`, 46,845 tri, always rendered regardless of view) and the two
  rescue-crew figures (85,964 tri combined) in the exterior views. New
  numbers: 120,607 / 58,073 / 126,215 across first / heli-POV / third person.
  Download budget unaffected — the geometry is still shipped, only unrendered.
  See "Fixed: 259k triangles against a 150k ceiling". 69 tests, lint, boundary
  check and build all pass.
- 2026-08-17 — **The rotary rewrite.** Owner flew it and said the controls were
  an aeroplane's. They were. `runway.ts` and `corridor.ts` deleted; `pad.ts` and
  `approach.ts` added; `flightModel`, `grading`, `ground`, `context`, `state`
  and `presets` rewritten. Release the cyclic and it hovers; the collective is
  its own axis; bank turns at speed and slides in the hover. The white runway
  rectangle is gone and `helipad.glb` is the landing site, with `pad.ts`
  measured off the model (deck top 1.51m, radius 5.6m). Gear prompts removed —
  the EC135 has skids. 69 tests including a full start-to-touchdown approach
  flight; lint, boundary check and build pass. **The feel has not been flown by
  a human and that is the outstanding item.**
- 2026-08-16 — **The aircraft was invisible on most loads.** Root-caused to
  `Box3.setFromObject` in `fitModel.ts` reading a skinned mesh's cached
  bounding box, which carries the aircraft's world position once the rig has
  flown out — measured 5,025m deep, fit the EC135 69x too small, parked it
  behind the camera. Cached on first use, hence intermittent. See "Fixed: the
  aircraft was silently disappearing".
  Then, on top of that fix: seat re-measured off the model's own crew eye
  meshes and moved to the **left** seat; three named camera views with a
  switcher (`scene/views.ts`, `ui/ViewSwitcher.tsx`); drag-to-look with clamps
  and double-click-to-centre (`sim/look.ts`, pulled forward from Phase 6);
  `RoomEnvironment` PMREM so the metal instrument panel is legible
  (`scene/CabinEnvironment.tsx`). 55 tests, lint, boundary check and build all
  pass. 15 draw calls / 111k triangles in the seat; 32 / 202k in third person,
  which is over the triangle ceiling.
- 2026-08-15 — EC135 wired into the real `CameraRig` (`App.tsx`), not just
  `?demo=heli` — the owner asked for it in the actual running site. Found and
  fixed a real bug in the process: `fitModel.ts` measured in world space and
  wrote the result into a local property, which only happens to be correct
  under a non-rotating parent — silently wrong under the rig's heading
  rotation, which is why the cockpit view was looking up at the aircraft's
  belly. See "Fixed: fitModel broke under a rotated parent". `SEAT` re-measured
  and re-tuned post-fix; `CameraRig.EYE_HEIGHT` now sources `SEAT.y` directly
  instead of its own separate constant. `VIEW_PITCH` off its parked `0`, to
  -18°. Lint/typecheck/49 tests/build all pass.
- 2026-08-15 — **Helicopter pivot.** All five fixed-wing candidates rejected by
  the owner; aircraft is now an EC135 and airports become helipads. Both models
  downloaded, run through the new `scripts/build-models.mjs` pipeline
  (sharp → webp → prune/dedup/weld → Draco) and rendering at `?demo=heli` with
  a code-driven rotor. 13.7ms median frame. `IDEA`, `PRD`, `ARCHITECTURE`,
  `TECHNICAL`, `IMPLEMENTATION` and `CLAUDE.md` updated to match. `sim/` is
  untouched and still fixed-wing — that rewrite is the next task.
- 2026-08-10 — Docs read, `PROGRESS.md` created. No code written yet.
- 2026-08-10 — Phase 0 built: Vite scaffold, deps installed, folder structure,
  grey canvas with grid, `r3f-perf` overlay, `leva` panel, boundary check script.
  `npm run lint`, `npm run check` and `npm run build` all pass.
- 2026-08-10 — Phase 1 built: full sim layer (`state`, `flightModel`, `loop`,
  `input`, `ground`, `runway`), `CameraRig` with alpha interpolation, grey-box
  world, leva sliders on all seven constants. 18 tests pass. 3 draw calls.
- 2026-08-11 — Owner flew it: feel confirmed. Sliders replaced with two
  low/med/high presets in `sim/presets.ts`; constants deliberately not
  hard-coded. Phase 1 closed. 23 tests pass.
- 2026-08-11 — Phase 2 built: corridor, grading, context action, phase machine,
  chevrons, TARGET marker, HUD, FMS chapters, GSAP reading view. 49 tests pass.
  Corridor bug found and fixed by test: undershoot was uncatchable.
- 2026-08-11 — Full loop driven end to end in the browser. Five rendering bugs
  found and fixed (see Phase 2 notes). 7 draw calls, 310 triangles, 82-96fps.
- 2026-08-11 — Phase 2 exit criterion revised: measurable discoverability
  counters here (`ui/coldRun.ts`), stranger test moved to Phase 4.
- 2026-08-11 — Phase 3 art direction decided: cockpit geometry built in code
  from primitives, surfaced with CC0 textures. No purchased assets. Owner is
  supplying a screen recording as the visual reference.
- 2026-08-11 — Cockpit shell built from the owner's reference footage, then
  corrected across eight screenshot passes against the reference frames. ~110
  boxes, 9 draw calls, ~1400 triangles. Hemisphere + two directional lights, no
  shadow casters. Displays carry unlit PFD/ND content. `FMS_ANCHOR` derives from
  the panel pose so the chapter display cannot drift off the panel.
- 2026-08-13 — Sketchfab embed measured (48fps median / 24fps p95, and its own
  ground plane hid the runway) and removed. `@gltf-transform/cli` added as a dev
  dependency; `assets-src/` created and gitignored. Awaiting the owner's
  download of `The Spitfire Cockpit experience`. Note: `npm i` rewrote
  `package-lock.json` wholesale — a large diff, but only gltf-transform's own
  dependencies were added and `r3f-perf`'s nested `drei@9` is intact.
- 2026-08-13 — Spitfire rejected by the owner on looks. 107 downloadable
  candidates surveyed by thumbnail; six were real cockpits. Owner chose the
  Airbus A400M flight deck, the only one with glass displays — which keeps the
  chapters-on-a-screen mechanic from `IDEA.md` intact. Awaiting the download.
- 2026-08-12 — Code-built cockpit and FMS commented out of `App.tsx`; Sketchfab
  M.S.406 embed added as `ui/SketchfabCockpit.tsx` for the owner to evaluate.
  `VIEW_PITCH` back to 0. Model is not downloadable and carries no licence, so
  the iframe is evaluation only, never shippable. 49 tests, lint and build pass.
- 2026-08-11 — `VIEW_PITCH` added to `CameraRig`: the camera looks 12° below the
  airframe's pitch axis. **This is a feel change, not just framing** — it moves
  the horizon to 34% of frame height and changes where the runway sits on the
  approach. Without it the panel and yoke fall off the bottom of the viewport.
  Owner has not yet flown an approach with it.
