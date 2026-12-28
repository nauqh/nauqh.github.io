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
- **Status deck.** A small closed fan of cards in the corner says what Quan is
  doing now. Closed, it is only shapes: the current card in black with its line
  drawing (moon, mug, laptop, game controller) and one white card leaning out
  evenly on each side. Hover brings it closer with its handwritten name and the
  hour it lasts until, and a click opens the whole day as a hand of cards with the
  current one lifted. Black and white only. Cards of 144 x 128 were too large, and
  words on the closed stack looked heavy. At 1280px it stands in the margin, clear
  of the column. No "Melbourne time": the header already says it. Every day has the
  same four cards. It is the boot intro's last beat, springing in from the edge just
  after the keys. Scrolling, Esc or a click elsewhere gathers the cards, but not the
  rest of a glide that began before the click. After the intro it is on screen
  exactly when the nav is: both leave as you scroll down and come back as you scroll
  up, in every section. Only an opened project hides it.
- **About is a postcard.** The section card is the postcard itself: the message
  on the left, the stamp, the postmark and the address on the right, a fold
  line between them. Text alone always leaned to one side, and a giant title
  would sit right under the hero's. An object gives both halves weight without
  either. Quan is the stamp, cropped so the face reads at that size. The
  postmark carries today's date in Melbourne, and its waves stop before the
  face. The address says what Quan is open to, by hand, with a rule under each
  line. Those rules and the fold are the only thin lines, because a postcard
  has them. The message is four short paragraphs at one size, signed by hand:
  who Quan is and what Quan has made, how the work changed, what Quan enjoys
  about it, and the line Quan goes by. Every detail is a real one, in plain
  words. A version that went through each employer, client and side project
  read as bragging, so there are no numbers and no client names: the sections
  below hold those. One big sentence alone was too little text at too large a
  size. Both halves end level, and all of it fits one 1280x680 window. The
  stamp lands, the postmark comes down on it, and the name is signed last.
  Phones put the title beside the stamp, so the message starts on the first
  screen.
- **Cursor tag.** A small flat handwritten note in the section's ink,
  tilted. It pops from the corner nearest the cursor. Moving
  to another element swaps it like a split-flap: the old words roll up and
  out, the new ones spring up, the note stretches to fit and re-lands at the
  other tilt, so each project gets its own note. It hides as soon as the
  pointer leaves; a host reached within 150ms still morphs. Mouse only.
- **A year on GitHub.** Every day of the past year is an inked block on one slab,
  as tall as its count, so a busy autumn rises like a skyline. The busiest day is
  the only yellow one, with its number by hand. It is an object, like the passes
  and the postcard. A ring-bound notebook with folders and a talking cat felt
  childish, and a plain bar chart after it looked poor: half of it was empty. The
  blocks land week by week, once, and the cursor tag gives each day's count. On
  phones the recent months fill the screen and the rest runs off its left edge.
  The four latest repos stand under it, each with its last push by hand over
  the name. When GitHub refuses the list, four known repos show without dates
  and the heading stops calling them the latest. Forks stay out, because the title says
  "my work". The drawing and the repos load apart, so GitHub's request limit on
  one cannot hide the other.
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
- **Agent scene.** Three threads in one ink draw all four steps: a tangle, a
  loop each, handwriting, then a braid that flows into one heavy line and winds
  up on the sun, the answer to the tangle. That coil stays one line with wide
  gaps: three thin threads looked messy, and a tick looked like a stock icon.
  One flat sun moves behind them from left to right. Terminal windows with cards
  and taped briefs stood here before and were too much, so no boxes, no outlines
  and no second ink. The section holds still while its steps go by in giant
  type. It states the process and tells no story. Text always sits on a thread:
  the sentence on the loose ends of the tangle, the branch names, the parts of a
  brief, and at the end the two links, where the thread grows heavier as their
  underline. Phones have no room for that last one, so the links keep a line of
  their own, and the ball sits at the right with its threads turning back under
  it. The line is a pen stroke, heavy on the way down and light on the way up.
  It is a canvas because SVG paths took half as long again per frame, and a
  canvas can cut a thread where another lies on it. Each drawing is the same
  number of points, so any step turns into any other, also from halfway. Only
  handwriting and coil do not blend, because that crumples the letters: their
  loops shrink into the thread, then it twists and winds. The scroll only picks
  the step, and the change then runs along the threads from the left and plays
  to its end. Nothing may cross the column or the padding, and the space under
  the scene stays, because the studied sheet lies one radius over it. Without
  motion, or in a low window, the last drawing stands under all four steps.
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
- **Project panel.** One project at a time fills the window: a panel in the
  project's own colour, with the page's card margin on all four sides. Shorter
  covers with the name under them made the whole section look short, so the name
  is now printed on the panel, as quynh.moe does. It reads from top to bottom: the
  project's question by hand, its line in the product's own type as the answer,
  then the name and tag on one bottom line. The line is the one big text; a giant
  name beside it fought with it, and without the line the panel looked empty.
  The product stands at the right, whole and as large as fits.
  The scroll picks the project, and its panel slides up over the last one like a
  sheet of paper. That is the only move: nothing on a panel changes size or
  shifts, and the mouse changes nothing, not even a cursor label, because hover on
  top of scroll felt messy. Each project holds for 0.8 of a window of scrolling
  and slides in within 0.6s. With half of that, a normal scroll skipped projects.
  The next panel is drawn while this one is read, or its first slide stutters.
  The section title scrolls away first. Outlined screenshots looked ugly,
  touching strips felt compact, and a row of small prints was too narrow.
  Upright windows stack the same parts: question, line, product, name. A phone's
  header is two rows tall, so there it may cover the question but never the line.
  The keyboard brings each project up, and a click or tap opens it. Without
  motion, or in a low window, the panels are a plain list with descriptions.
  A panel is built from two pictures on a clear background, `<name>-line.webp` and
  `<name>-shot.webp` (with a 1000px copy), so it fits any window. `--paper` and
  `--ink` are its colours. A line is set on a panel 1600 units wide, `--line` is
  its width in those units, and it keeps 12 of them free at its left, so every
  first letter stands on one edge.
  A clicked project grows into its sheet, which shows the whole screenshot: the
  picture and title travel, the rest swaps, and the header steps aside. Closing
  puts it back in its place.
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
  at once and the projects are a plain list.
- **Real numbers only.** Metrics come from the resume. If a number cannot
  be backed, it comes off the page.
- **Title.** "Software Engineer" everywhere except the experience entries,
  which keep the real job titles.
