# arias-playground-app

**Aria's Playroom** — a simple static web app with letter/number, animal sounds, shapes & colors, paint mixing, tangrams, connect the dots, fishing, letter writing, animal homes, food and babies, clock, spelling, calculator, walk-and-jump and garden maze activities for young learners.

## Run locally

The app is served over HTTP and has no build step. Opened from `file://`,
Chrome blocks the animal sound fetches, so run a local server:

```bash
python3 -m http.server 8080
```

Open [http://localhost:8080](http://localhost:8080) and use `index.html` as the home screen.

## Tests

The pure logic (stats normalization, clock wording / digit segments, the
spelling word helpers and Read It ladder, the calculator's key rules and Make
It ladder, Mix Paint's pigment mixing and color names, the tangram pictures (each one a real, solvable tangram) and how pieces turn and fit, where the dots go in Connect the Dots, Go Fishing's wishes and how the pond is stocked for them, Write Letters' letter shapes, when one is finished and how much help each one comes with, who comes to Animal Friends and which answers are right for them, Memory's strategy rules, Walk and Jump's moves and board ladder, Garden Maze's boards (each one checked that walking straight at the friend never works) and its straight-line walking, session index validation, and the ladder progressions
that step a game's difficulty up and down — both the single on/off step and
the multi-rung ladders Clock Match, Quiz and Next climb) is unit-tested with
**Node's built-in test runner** — no dependencies to install for these.

```bash
node --test "test/*.test.js"   # or: npm test
```

These functions live in `shared/*.js` and end with a small
`if (typeof module !== 'undefined') module.exports = …` guard so they can be
`require`d under Node while remaining plain globals in the browser.

One command runs those and plays the app in headless Chrome at desktop and iPad
sizes. It needs Node and Python 3, and installs Playwright and its Chrome the
first time.

```bash
npm run check
```

## Holidays

The whole app dresses up for a holiday by itself and goes back to normal after it. Christmas runs from the first day of Advent through the twelfth day of Christmas (January 5).

- `shared/season-days.js` has the dates, `shared/season-looks.js` what each holiday looks like, `shared/season-art.js` the drawings, and `shared/season.js` puts them on the page. Styles are in `styles/season.css`.
- To see one early, open `index.html?season=christmas`. It lasts until the tab is closed, or until `?season=today`. `?season=none` shows the app undressed.
- It never takes a tap or changes how a game plays. A new page needs the same `season` lines the other pages have; a new holiday is a row in the first two files.
- The other checks run on an ordinary day. `E2E_DAY=2026-12-20 npm run check` plays them on a holiday.

## Repository

This project was originally created as `abc-app`. The repository / folder name is **`arias-playground-app`**; the product name shown in the app is **Aria's Playroom**.
