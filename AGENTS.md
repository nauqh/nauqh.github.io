# Portfolio

Linear: off

Static GitHub Pages site. Node is for local checks only. No production build.

- Homepage: `index.html`, `assets/css/styles.css`, `assets/js/main.js`. The root `styles.css`, `main.js`, `record.js` and `network.js` belong to `visualisation.html`.
- UI or motion: read `DESIGN.md`. Boot styles live in `assets/css/boot.css`. The inline boot script in `index.html` clones the hero SVG before `assets/js/main.js` runs. Check both copies when editing the computer.
- Checks: see `docs/testing.md` for setup, individual tests and parallel runs. Use `npm run check` for shared changes.
- Parallel work: reserve `.agents/status/` for session notes. Put manual screenshots and scratch files in `.agents/artifacts/<session>/`.
- `agents-md.html` is published content, not agent instructions.
