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

| Scope | Command |
| --- | --- |
| Syntax, lint and all browser tests | `npm run check` |
| One spec | `npm test -- tests/navigation.spec.js` |
| One test by name | `npm test -- tests/visualisation.spec.js -g "large screen"` |
| List tests without running them | `npm test -- --list` |
| Hero computer and clock | `npm run test:hero` |
| Hero screenshots (Windows) | `npm run test:visual` |

`npm run dev` serves the site at http://127.0.0.1:4173/ for manual inspection.
Playwright starts and stops a separate server on 4174. If another session is testing, use a free port:

```sh
PW_PORT=4180 npm test -- tests/hero.spec.js
```

In PowerShell, set `$env:PW_PORT = '4180'` before the command and remove it afterwards.
Failure screenshots and traces go to `test-results/<port>/`. The next run on that port replaces them. Inspect a trace with `npx playwright show-trace <path-to-trace.zip>`.

## Reviewing visual changes

Windows Chromium compares the hero at 390, 834 and 1440 pixels with the PNGs in
`tests/visual.spec.js-snapshots/`. The clock is fixed at 2:30 pm in Melbourne for
these screenshots, because the hero shows what Quan is doing now. Linux runs the
behavioral tests without comparing Windows pixels.
CI retains failure screenshots for seven days.

1. Run `npm run test:visual` on Windows. Compare the expected, actual and diff images under `test-results/<port>/`.
2. If a change is intentional, refresh only the affected widths, for example
   `npm run test:visual -- --grep 390px --update-snapshots=changed`.
3. Review the changed PNGs and run the comparison again without update flags.
   Normal runs never create or replace baselines.

## What the checks cover

Biome checks syntax and a small set of correctness rules, not formatting.
Chromium checks the main keyboard, mouse and touch flows, representative layouts,
chart data and offline fallbacks. Motion is reduced by default. Boot, scroll
and transition checks opt in to normal motion. Keep fine artwork details
and frame-by-frame animation review manual.

`tests/portfolio.js` serves the homepage's CDN scripts from locked npm packages, keeping the HTML integrity checks. It substitutes local Latin fonts and blocks other external HTTPS requests, including icons and GitHub statistics. When changing a CDN script, update its test mapping and pinned package together.

`tests/visualisation.spec.js` compares charts with the files in `data/`. It blocks external requests and serves silent audio for playback tests.

For visual changes, also use the manual server with normal motion, real fonts and icons. Check the affected section at mobile, tablet and desktop sizes. For boot changes, reload at the top and halfway down the page, try Escape and enable reduced motion. Record anything not verified.
