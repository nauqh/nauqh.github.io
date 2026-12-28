# Portfolio checks

Use Node 24 LTS and npm. Run from the repository root.

## First run or after a lockfile change

```sh
npm ci
npx playwright install --only-shell chromium
```

Use `npx playwright install --with-deps --only-shell chromium` on a fresh Linux runner.
To keep the browser inside this checkout instead of the shared cache, run `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install --only-shell chromium` in Bash. Repeat after `npm ci`.
`npm ci` replaces `node_modules`. In a shared checkout, coordinate reinstalls with other sessions. Skip installation when the dependencies and browser are already available.

## Choose a check

| Change | Command |
| --- | --- |
| Hero computer and clock | `npm run test:hero` |
| Boot, reload or reduced motion | `npm test -- tests/loading.spec.js` |
| Navigation and keyboard focus | `npm test -- tests/navigation.spec.js` |
| Layout, scaling or breakpoints | `npm test -- tests/responsive.spec.js` |
| Phone layout, swipes and tap targets | `npm test -- tests/mobile.spec.js` |
| Worked pages and role list | `npm test -- tests/experience.spec.js` |
| Section entrances and opening a project | `npm test -- tests/motion.spec.js` |
| Project panel: scroll steps, mouse, keyboard and the plain list | `npm test -- tests/projects.spec.js` |
| Study ruler and its dates | `npm test -- tests/qualification.spec.js` |
| `visualisation.html`: every chart, its scroll steps and its numbers | `npm test -- tests/visualisation.spec.js` |
| Hero screenshots (Windows) | `npm run test:visual` |
| HTML, CSS and JS lint | `npm run lint` |
| Site JavaScript syntax | `npm run check:js` |
| Shared files, dependencies or test infrastructure | `npm run check` |

`npm run dev` serves the site at http://127.0.0.1:4173/ for manual inspection.
Playwright starts and stops a separate server on 4174. If another session is testing, use a free port:

```sh
PW_PORT=4180 npm test -- tests/hero.spec.js
```

In PowerShell, set `$env:PW_PORT = '4180'` before the command and remove it afterwards.
Failure screenshots and traces go to `test-results/<port>/`. The next run on that port replaces them. Inspect a trace with `npx playwright show-trace <path-to-trace.zip>`.

## Reviewing visual changes

Windows Chromium compares the hero at 390, 834 and 1440 pixels with the PNGs in
`tests/visual.spec.js-snapshots/`. The time-dependent deck is hidden for these
screenshots. Linux runs the behavioral tests without comparing Windows pixels.
CI retains failure screenshots for seven days.

1. Run `npm run test:visual` on Windows. Compare the expected, actual and diff images under `test-results/<port>/`.
2. If a change is intentional, refresh only the affected widths, for example
   `npm run test:visual -- --grep 390px --update-snapshots=changed`.
3. Review the changed PNGs and run the comparison again without update flags.
   Normal runs never create or replace baselines.

## What the checks cover

Biome checks syntax and a small set of correctness rules, not formatting.
Boot styles are in `assets/css/boot.css`. The inline script in `index.html` controls
the virtual timeline and passes the typing start to CSS. The landing waits for
the actual animations rather than a second timer.

Tests use Chromium. Motion is reduced except in the boot, agents, experience, projects and motion tests. Geometry checks cover the layout edges at 767/768 and 991/992 CSS pixels. Resizing a viewport does not test native browser zoom.

`tests/portfolio.js` serves the homepage's CDN scripts from locked npm packages, keeping the HTML integrity checks. It substitutes local Latin fonts and blocks other external HTTPS requests, including icons and GitHub statistics. When changing a CDN script, update its test mapping and pinned package together.

For visual changes, also use the manual server with normal motion, real fonts and icons. Check the affected section at mobile, tablet and desktop sizes. For boot changes, reload at the top and halfway down the page, try Escape and enable reduced motion. Record anything not verified.
