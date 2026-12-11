# Design direction

Personal portfolio for hiring managers in AI, automation and data roles.
It should read as a working notebook, made by hand: playful, but every claim
checkable.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

## Choices and why

- **Notebook motif.** Shantell Sans margin notes, sticker seams between
  sections, hard offset shadows (no blur) and the "verb I *word*" section
  titles. They tie the page to the handwritten name in the hero.
- **Hero on graph paper.** A notebook page behind the handwritten name. It
  fades out around the hero text, so it never sits behind body copy.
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
- **Motion has a job or it goes.** The intro draws the logo once per
  session. Titles get one emphasis pass, the note peel shows there is a
  second page, and the gallery advances with a pause button. Nothing loops
  in the background. Everything checks `prefers-reduced-motion`.
- **Real numbers only.** Metrics come from the resume. If a number cannot
  be backed, it comes off the page.
- **Title.** "Software Engineer" everywhere except the experience entries,
  which keep the real job titles.
