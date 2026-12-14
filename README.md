# arias-playground-app

**Aria's Playroom** — a simple static web app with letter/number, animal sounds, shapes & colors, clock, spelling, calculator, walk-and-jump and garden maze activities for young learners.

## Run locally

Open `index.html` directly. The app supports `file://` and needs no server
or build step.

For browser automation that requires HTTP, run:

```bash
python3 -m http.server 8080
```

Open [http://localhost:8080](http://localhost:8080) and use `index.html` as the home screen.

## Tests

The pure logic (stats normalization, clock wording / digit segments, the
spelling word helpers and Read It ladder, the calculator's key rules and Make
It ladder, Memory's strategy rules, Walk and Jump's moves and board ladder, Garden Maze's boards (each one checked that walking straight at the friend never works) and its straight-line walking, session index validation, and the ladder progressions
that step a game's difficulty up and down — both the single on/off step and
the multi-rung ladders Clock Match, Quiz and Next climb) is unit-tested with
**Node's built-in test runner** — no dependencies to install for these.

```bash
node --test "test/*.test.js"   # or: npm test
```

These functions live in `shared/*.js` and end with a small
`if (typeof module !== 'undefined') module.exports = …` guard so they can be
`require`d under Node while remaining plain globals in the browser.

The end-to-end checks play the app in headless Chrome at desktop and iPad
sizes. They use Playwright, so they need `npm install` first and Google Chrome
installed.

```bash
npm run e2e
```

## Repository

This project was originally created as `abc-app`. The repository / folder name is **`arias-playground-app`**; the product name shown in the app is **Aria's Playroom**.
