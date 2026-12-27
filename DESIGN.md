# Design direction

Personal portfolio for hiring managers in AI, automation and data roles.
It should read as a working notebook, made by hand: playful, but every claim
checkable.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

## Choices and why

- **Notebook motif.** Shantell Sans margin notes, sticker seams between
  sections, hard offset shadows (no blur) and the "verb I *word*" section
  titles. They tie the page to the handwritten "Systems" in the hero.
- **One column.** Every section starts on the same left edge and shares one
  width (`--content-width`, 70rem) and one title size (`--section-title`).
  Sections used to have seven widths and start on six different lines, and most
  put a second giant under a 60px title, so the page felt scattered and
  crowded in a 1280x680 window. Now each section has one big thing and its
  main block fits that window. A margin note must sit beside what it
  explains; the free-floating ones were removed.
- **Computer sketch.** The blue case borrows the work section's palette.
  It types "Hello, World!" while the page opens and keeps it on screen.
  A click swaps it for the live Melbourne time.
  The two oversized keys keep Connect and Resume part of the drawing.
- **No smileys.** The same two eyes and a smile sat on the computer, the tool
  cards, the agent windows, the chip and the database, and looked like any
  robot mascot. A portrait of Quan on the computer screen looked worse. Each
  drawing now shows what the object does: message lines, a prompt, a button.
  The GitHub cat is the only character.
- **Status deck.** One drawn object in the corner says what Quan is doing now: a
  mug, a laptop, a game controller or a moon, with a handwritten label where the
  margin has room. Phones show the drawing alone. A click opens a speech bubble
  like the one in what I use, with the day as one strip to scale and a marker at
  the current time. The blue never changes: a colour per status read as noise, so
  only the current stretch of the day is filled in. No table and no "Melbourne time": the
  header already says it. Weekends have no working hours. Two earlier versions, a
  black pile of cards and a plain tab, looked like they came from another page.
  It is the boot intro's last beat, springing in from the edge just after the
  keys. Scrolling, Esc or a click elsewhere closes the bubble. Past the hero it
  springs off the edge with the nav as you scroll down, so it never covers the
  content you are reading, and comes back with the nav when you scroll up. It
  stays hidden whenever any part of Projects or an opened project is visible.
- **Cursor tag.** A small flat handwritten note in the section's ink,
  tilted. It pops from the corner nearest the cursor. Moving
  to another element swaps it like a split-flap: the old words roll up and
  out, the new ones spring up, the note stretches to fit and re-lands at the
  other tilt, so each project gets its own note. It hides as soon as the
  pointer leaves; a host reached within 150ms still morphs. Mouse only.
- **GitHub cat.** It leans on the rule above the repo list, always visible,
  so it never covers the text. Its eyes follow the pointer. Picking a repo
  makes it duck behind the rule and come back in that repo's outfit with a
  one-line comment; clicking or tapping the cat walks through the repos.
  It sleeps until GitHub answers. Day counts use the cursor tag.
- **Study ruler.** Study and work ran side by side for years, and a list hides
  that. Paper strips lie under a ruler, to scale, one track per month. Study
  strips use the section's ink, work strips the yellow of the Worked band
  below. Labels sit on the strips and the cursor tag gives the dates. Every
  strip closes at both ends, the current job too. On phones names never fit
  in the strips, across the page or down it. There the strips become plain
  lines, still to scale, and two underlined words in the sentence above them
  are the key: black for work, the section's ink for study. Each degree
  follows as its subject in large type over a line, and the thick part of
  that line is the months it took, right under its strip. The underlines and
  the strips draw together.
  Screen readers skip it, because the education and role lists hold the same
  facts.
  `tests/qualification.spec.js` checks every strip against those dates.
- **Greyfall demo.** The picture sits straight on the band with an ink
  outline and no card around it. It stays at 720px or less, because the clip
  and screenshots are 1440px wide and look soft any larger. The browser's
  player bar waits for the first play, so the poster stays clean.
- **Agent scene.** One terminal window splits into three, a brief comes up in
  each, and they join again with every file ticked. The section holds still
  while its four steps go by in giant type. It states the process and tells no
  story. The windows, flat colours and hard shadows are the ones in what I
  use, because that is where you come from, and the cursor that presses the
  button at the end is the same cursor. Every file is a card with a box to tick,
  on its owner's colour, so the split shows before the windows part. Highlighted
  names on white read as a table. Blue is the lead: its title bar, the ticks and
  the tape on the briefs. The scroll only picks the step, and
  the change then plays to its end. Names that slid across the window with the
  scroll came to rest as half words on its edge, so they now roll in place
  like the section titles. Nothing may cross the column or the padding: briefs
  stay inside their own window, and the space under the scene stays, because
  the studied sheet lies one radius over it.
- **Staff passes.** Each job is the staff pass it came with, hung on one rail.
  The colour is the employer, so the two CoderSchool jobs share one. A pass
  shows only the job, employer and dates, because even one line of detail per
  job read as too many words. A click wipes the pass's colour across the whole
  row, over the other passes, with the details on it: three short parts per job,
  from the resume. Automation Engineer also
  names its three parts, data management first and largest: the data platform is
  the engineering work to be seen, and is never sold with a number about
  reports. From 1200px all four fit one window side by side. Below that the
  earlier ones hang from the current one, and on phones they form a chain. They
  drop once, swing until they hang still, and swing again when the mouse
  brushes past.
- **Giant type is the one big thing.** Only the agent steps have it. It never
  shares a window with a second giant.
- **Project index.** Projects are index cards filed into one stack. From
  1200px each card sticks under the header and its handwritten divider tab
  takes the next slot along the top, so the tabs fill in as you scroll and
  show how far through you are. Hovering a buried tab pulls its card out;
  scrolling puts it back. Each screenshot sits under the address it opens,
  so it can be checked. Below 1200px the text column gets too narrow, so
  the cards sit in one column with the tab at the left. Below 768px six
  full cards took five screens, so they flip sideways and the next card
  peeks in from the edge. The numbered tabs show the position; no separate
  picker.
  Each picture grows from its corner as its card arrives and shrinks as the
  next one covers it, tied to the scroll. A clicked card grows into the
  opened project: the picture, address and title travel, the rest swaps.
  Closing puts it back in its slot. A side panel broke that link.
  Opened, the text keeps one order: title, question, what it does, then ruled
  rows for who it was made for, what changed and what it is built with. The
  title always sits at the same height. A project without a result the resume
  backs has no result row. Buttons say what they open, one per address.
- **Topics are things.** Each topic in what I use sits in the thing it is
  about: a message, a database, a server, a browser window. All four are open,
  because the hover list hid three of them. The drawing beside each one does
  its job once as you reach it, and the pipe's shelf runs into the database.
  The section is two windows tall at 1280x680, so each topic and its drawing
  fit in one.
- **Answers stay near the tap.** A tapped tool swaps in its projects inside
  its own card, which keeps its height, so nothing else on the screen moves.
  Controls are at least 44px tall, except the Greyfall thumbnails, which
  repeat the arrows. Titles align left with the text under them.
- **Responsive scale.** Keep the homepage composition proportional within
  mobile (below 768px), tablet (768px to 991px) and desktop (992px up).
  Scale type and spacing together, with limits so browser zoom still works.
- **One pastel band per section, plus a darker ink of the same hue.** The
  band (`background-color`) tells you where you are, and the header picks it
  up as you scroll. The ink (`--cursor-tag`) is the only one of the two used
  for text, because the light accents fail contrast on their own band.
  Neutrals are black, #222, #666 and white. This is the palette system; do
  not add hues outside it.
- **Poppins for body text, Shantell Sans for handwriting only.** Poppins is
  round and friendly at small sizes. Shantell is kept to notes and the
  signature, so it stays an accent.
- **Flat fills only.** No glows, no radial gradients, no blur. Depth comes
  from the hard offset shadow.
- **Motion has a job or it goes.** On every homepage load, the computer
  assembles on graph paper, types “Hello, World!” and settles into the hero.
  First visits and reloads share a slow opening. The parts and counter
  ease up to speed together once the page loads or after 1.9s.
  The percentage tracks the boot sequence, not downloaded bytes.
  Titles rise word by word and get one emphasis pass, papers land at a slant
  and settle straight, leads ink in as you read them, the ruler's strips grow
  in date order so the overlaps appear as they happened, and the gallery
  advances with a pause button. Nothing loops in the background. Everything
  checks `prefers-reduced-motion`; without motion the agent steps are all open
  at once.
- **Real numbers only.** Metrics come from the resume. If a number cannot
  be backed, it comes off the page.
- **Title.** "Software Engineer" everywhere except the experience entries,
  which keep the real job titles.
