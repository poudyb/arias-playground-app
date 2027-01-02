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
It ladder, Mix Colors' pigment mixing and color names, the tangram pictures (each one a real, solvable tangram) and how pieces turn and fit, where the dots go in Connect the Dots, Go Fishing's wishes and how the pond is stocked for them, Write Letters' letter shapes, when one is finished and how much help each one comes with, who comes to Animal Friends and which answers are right for them, Memory's strategy rules, Walk and Jump's moves and board ladder, Garden Maze's boards (each one checked that walking straight at the friend never works) and its straight-line walking, session index validation, and the ladder progressions
that step a game's difficulty up and down — both the single on/off step and
the multi-rung ladders Clock Match, Quiz and Next climb) is unit-tested with
**Node's built-in test runner** — no dependencies to install for these.

```bash
node --test "test/*.test.js"   # or: npm test
```

These functions live in `shared/*.js` and end with a small
`if (typeof module !== 'undefined') module.exports = …` guard so they can be
`require`d under Node while remaining plain globals in the browser.

One command runs those and plays the main thing in each game, and everything in a
game you changed, in headless Chrome at iPad size. It takes seconds. It needs Node and
Python 3, and installs Playwright and its browsers the first time.

```bash
npm run check
```

`npm run check:every` plays everything at desktop and iPad sizes, and on a Mac in
WebKit, Safari's engine, too. It takes minutes. GitHub plays the Chrome part after every push
that changes more than Markdown, and `npm run check:safari` plays the WebKit part on a Mac.

On a Mac with Xcode, `npm run check:ipad` tries what only Safari on an iPad can
show, such as pinching and the home screen app, on a simulated iPad.

## Holidays

The whole app dresses up for a holiday by itself and goes back to normal after it.

| Holiday | From | Through | What goes on |
| --- | --- | --- | --- |
| New Year | December 31 | January 1 | paper streamers, tassels and balloons, the new year in gold, friends in party hats, and fireworks that open where she taps |
| Christmas | the first day of Advent | January 5, the twelfth day | snow that piles up on things |
| Valentine's Day | February 7 | February 14 | roses climb along things, hearts float up and pop |
| St. Patrick's Day | March 11 | March 17 | clovers sprout, coins bounce, someone is hiding |
| Blue Fifteen Day | April 10 | April 10 | everything is blue and about 15, the games too |
| Easter | Palm Sunday | the Sunday after | butterflies sit on things, a bunny leaves eggs that hatch |
| Fourth of July | June 28 | July 4 | bunting, and a fuse that sets off rockets |
| Halloween | October 15 | October 31 | cobwebs, spiders, ghosts, bats |
| Thanksgiving | ten days before | that Saturday | gusts of wind and leaves, a turkey out for a walk |

- `shared/season-days.js` has the dates. What each one looks like is in `shared/season-looks.js` (Christmas) and `shared/season-holidays.js` (the others), with drawings from `shared/season-art.js`; what moves and grows is in `shared/season-life.js`; and `shared/season.js` puts it all on the page. Styles are in `styles/season.css`.
- To see one early, open `index.html?season=christmas`. It lasts until the tab is closed, or until `?season=today`. `?season=none` shows the app undressed.
- Blue Fifteen Day is the one that changes how the games play: each right answer anywhere adds a ball to a pyramid of 15, a count that puts 15 on a blue ball in the Calculator sets everything off, and 15 and blue turn up more in the rest. What the games ask for is in `shared/blue-fifteen.js`.
- Otherwise a holiday never takes a tap or changes how a game plays. A new page needs the same `season` lines the other pages have; a new holiday is a row in the dates, a look, and a life of its own rather than another's in new colors.
- The other checks run on an ordinary day. `E2E_DAY=2026-12-20 npm run check` plays them on a holiday.

## Repository

This project was originally created as `abc-app`. The repository / folder name is **`arias-playground-app`**; the product name shown in the app is **Aria's Playroom**.
