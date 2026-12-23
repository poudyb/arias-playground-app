// Write Letters: what help a letter comes with, which letter comes next, and
// whether what she drew is that letter.
//
// Every letter has its own place on the steps below, because they come to her at
// different times: she could already write an A when the game was made. Each step
// takes one kind of help away, from a wide hollow road down to an empty page.
//
// The order and direction of the strokes are shown and said, never checked. A
// letter is right when all of it is there.
//
// Lengths are in units of a letter 100 tall.

// `road` is how wide the hollow letter is. On the first two steps it has walls;
// after that it is only how far off the line still counts. The first width is
// what the coloring book she traced so well has.
const WRITING_STEPS = [
  { key: 'wide', about: 'Wide roads to stay inside', road: 28, walls: true, pips: true, demo: true },
  { key: 'narrow', about: 'Narrow roads', road: 19, walls: true },
  { key: 'dashes', about: 'A dotted line to follow', road: 26, dashes: true },
  { key: 'starts', about: 'Only the starting dots', free: true, starts: true },
  { key: 'alone', about: 'An empty page', free: true }
];
const LAST_GUIDED_STEP = 2;

// New letters open a group at a time. The first are the ones from her book, and
// the second finishes her name; then straight lines come before curves.
const WRITING_GROUPS = ['FUNA', 'IRLT', 'EHOC', 'VXYP', 'DBJK', 'MWZ', 'QGS'];

// Where a letter starts if she could already write it.
const WRITING_HEAD_START = { A: 4 };

const PIP_GAP = 13;
const SAMPLE_GAP = 2.5;

// ---- Lines -------------------------------------------------------------------------

// The same line as points an even distance apart, both ends included.
function evenPoints(points, gap) {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const long = at[at.length - 1];
  const count = Math.max(1, Math.round(long / gap));
  const even = [];
  let k = 1;
  for (let i = 0; i <= count; i++) {
    const want = long * i / count;
    while (k < at.length - 1 && at[k] < want) k += 1;
    const span = at[k] - at[k - 1] || 1;
    const f = points.length < 2 ? 0 : Math.max(0, Math.min(1, (want - at[k - 1]) / span));
    const a = points[Math.max(0, k - 1)];
    const b = points[Math.min(k, points.length - 1)];
    even.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return even;
}

function inkLength(points) {
  let long = 0;
  for (let i = 1; i < points.length; i++) long += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return long;
}

// ---- Tracing ------------------------------------------------------------------------

// A stroke ready to be traced: close points along it, and the ones among them
// (`pips`) she has to pass for the stroke to be done.
function makeTrace(points) {
  const samples = evenPoints(points, SAMPLE_GAP);
  const last = samples.length - 1;
  const count = Math.max(2, Math.round(last * SAMPLE_GAP / PIP_GAP));
  const pips = [];
  // The end ones stand a little way in, where a small hand turns back.
  for (let i = 0; i <= count; i++) pips.push(Math.max(1, Math.min(last - 1, Math.round(last * i / count))));
  return { samples: samples, pips: pips, taken: pips.map(function() { return false; }), done: false };
}

// How far off the middle of the road still counts as on it.
function roadReach(step) {
  return WRITING_STEPS[step].road / 2 + 1;
}

// Ink at (x, y). Returns the pips it takes, as { trace, pip }, and whether it is
// on the letter at all.
function inkTraces(traces, x, y, reach) {
  const taken = [];
  let near = Infinity;
  traces.forEach(function(trace, t) {
    trace.samples.forEach(function(p) { near = Math.min(near, Math.hypot(p[0] - x, p[1] - y)); });
    trace.pips.forEach(function(at, i) {
      const p = trace.samples[at];
      if (trace.taken[i] || Math.hypot(p[0] - x, p[1] - y) > reach) return;
      trace.taken[i] = true;
      taken.push({ trace: t, pip: i });
    });
    if (!trace.done && trace.taken.every(Boolean)) trace.done = true;
  });
  return { taken: taken, on: near <= reach + 1.5 };
}

// How a traced letter went, from how long its lines are and how much ink she
// used, on it and off it. Coloring the whole road in is fun, but it isn't
// writing the letter, so it doesn't count toward less help.
function tracedOutcome(long, on, off, helped) {
  const all = on + off;
  if (off > all * 0.45 || all > long * 5) return 'missed';
  if (helped || off > all * 0.2 || all > long * 2.4) return 'assisted';
  return 'clean';
}

// ---- Writing on her own -----------------------------------------------------------------

const JUDGE_REACH = 17;
const JUDGE_TURN = Math.cos(50 * Math.PI / 180);
// The least a letter has to look like itself, and how far another may beat it.
const JUDGE_LEAST = 0.55;
const JUDGE_DOUBT = 0.04;
// A scribble covers every letter at once, so ink much longer than the letter has
// to keep to its lines. Going over a line twice does that.
const JUDGE_LONG = 1.5;
const JUDGE_LONGEST = 3;
const JUDGE_TIDY = 0.7;

function boxOf(strokes) {
  const box = { x: Infinity, y: Infinity, r: -Infinity, b: -Infinity };
  strokes.forEach(function(points) {
    points.forEach(function(p) {
      box.x = Math.min(box.x, p[0]);
      box.y = Math.min(box.y, p[1]);
      box.r = Math.max(box.r, p[0]);
      box.b = Math.max(box.b, p[1]);
    });
  });
  return { x: box.x, y: box.y, w: box.r - box.x, h: box.b - box.y };
}

// What she drew, stretched to stand exactly where the letter `w` wide stands.
// `lean` is how much wider or narrower than the letter it was.
function fitInk(ink, w) {
  const box = boxOf(ink);
  const sx = w / Math.max(1, box.w);
  const sy = 100 / Math.max(1, box.h);
  return {
    box: box, lean: sy / sx,
    strokes: ink.map(function(points) {
      return points.map(function(p) { return [(p[0] - box.x) * sx, (p[1] - box.y) * sy]; });
    })
  };
}

// Points along the strokes with the way the line runs at each.
function withTurns(strokes, gap) {
  const list = [];
  strokes.forEach(function(points, s) {
    const even = evenPoints(points, gap);
    even.forEach(function(p, i) {
      const a = even[Math.max(0, i - 2)];
      const b = even[Math.min(even.length - 1, i + 2)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      list.push({ x: p[0], y: p[1], dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d, stroke: s });
    });
  });
  return list;
}

// How well the line at `p` is matched by the other lines: 1 right on top of one
// that runs the same way, down to 0 when there is none within reach.
function closeness(p, list) {
  let best = 0;
  for (let i = 0; i < list.length; i++) {
    const q = list[i];
    const d = Math.hypot(p.x - q.x, p.y - q.y) / JUDGE_REACH;
    if (d >= 1) continue;
    const along = Math.abs(p.dx * q.dx + p.dy * q.dy);
    best = Math.max(best, (1 - d * d) * (along > JUDGE_TURN ? 1 : 0.35));
  }
  return best;
}

function average(list) {
  return list.reduce(function(sum, v) { return sum + v; }, 0) / list.length;
}

// How well ink (strokes of points) makes a letter { w, lines }: `there` is how
// much of the letter was drawn, `clean` how much of the ink belongs to it,
// `least` how much of its worst stroke is there.
function likeness(ink, letter) {
  const fit = fitInk(ink, letter.w);
  const drawn = withTurns(fit.strokes, 4);
  const wanted = withTurns(letter.lines, 4);
  const found = wanted.map(function(p) { return closeness(p, drawn); });
  const there = average(found);
  const clean = average(drawn.map(function(p) { return closeness(p, wanted); }));
  const least = Math.min.apply(null, letter.lines.map(function(_, s) {
    return average(found.filter(function(_, i) { return wanted[i].stroke === s; }));
  }));
  // Both have to be good: a letter with a piece missing is another letter.
  return { there: there, clean: clean, least: least, lean: fit.lean, score: Math.min(there, clean) * 0.7 + Math.max(there, clean) * 0.3 };
}

function mirrored(letter) {
  return { w: letter.w, lines: letter.lines.map(function(line) { return line.map(function(p) { return [letter.w - p[0], p[1]]; }); }) };
}

// Whether the ink is the letter `key`, out of `letters` ({ key: { w, lines } }).
// It has to look like it, and more like it than like any other letter or itself
// backwards.
function isLetter(ink, key, letters) {
  const strokes = ink.filter(function(points) { return points.length > 1; });
  if (!strokes.length || strokes.reduce(function(sum, p) { return sum + inkLength(p); }, 0) < 60) return false;
  const long = function(lines) { return lines.reduce(function(sum, p) { return sum + inkLength(p); }, 0); };
  const times = long(fitInk(strokes, letters[key].w).strokes) / long(letters[key].lines);
  if (times > JUDGE_LONGEST) return false;
  const like = likeness(strokes, letters[key]);
  if (like.score < JUDGE_LEAST || like.least < 0.35 || like.lean < 0.4 || like.lean > 2.5) return false;
  if (times > JUDGE_LONG && like.clean < JUDGE_TIDY) return false;
  const bar = like.score + JUDGE_DOUBT;
  if (likeness(strokes, mirrored(letters[key])).score > bar) return false;
  return Object.keys(letters).every(function(other) {
    return other === key || likeness(strokes, letters[other]).score <= bar;
  });
}

// ---- Which letter, and how much help ---------------------------------------------------------

// What is remembered for each letter: `step`, `hard` tries in a row, `last` (the
// round it was last written, 0 for never) and `own` once she has written it alone.
function readBook(raw) {
  let saved = null;
  try { saved = JSON.parse(raw); } catch (_) {}
  const book = {};
  WRITING_GROUPS.join('').split('').forEach(function(key) {
    const was = saved && typeof saved === 'object' && saved[key] || {};
    const whole = function(value, low, high, or) {
      return typeof value === 'number' && Number.isFinite(value) ? Math.max(low, Math.min(high, Math.floor(value))) : or;
    };
    book[key] = {
      step: whole(was.step, 0, WRITING_STEPS.length - 1, WRITING_HEAD_START[key] || 0),
      hard: whole(was.hard, 0, 1, 0),
      last: whole(was.last, 0, 1e9, 0),
      own: was.own === true
    };
  });
  return book;
}

function roundsWritten(book) {
  return Object.keys(book).reduce(function(most, key) { return Math.max(most, book[key].last); }, 0);
}

function openLetters(book) {
  let open = [];
  for (let g = 0; g < WRITING_GROUPS.length; g++) {
    open = open.concat(WRITING_GROUPS[g].split(''));
    // The next group opens once these need no walls.
    if (open.some(function(key) { return book[key].step < LAST_GUIDED_STEP; })) break;
  }
  return open;
}

// The one that has waited longest. A letter she writes alone can wait longer.
function chooseLetter(book) {
  const now = roundsWritten(book);
  let best = null;
  openLetters(book).forEach(function(key) {
    const waited = book[key].last === 0 ? 1000 : now - book[key].last - (book[key].own ? 5 : 0);
    if (!best || waited > best.waited) best = { key: key, waited: waited };
  });
  return best.key;
}

// One tidy try takes some help away; two hard ones in a row bring some back.
function recordLetter(book, key, outcome) {
  const entry = book[key];
  entry.last = roundsWritten(book) + 1;
  if (outcome === 'clean') {
    entry.hard = 0;
    if (entry.step === WRITING_STEPS.length - 1) entry.own = true;
    else entry.step += 1;
  } else if (outcome === 'missed') {
    entry.hard += 1;
    if (entry.hard >= 2) {
      entry.hard = 0;
      entry.own = false;
      entry.step = Math.max(0, entry.step - 1);
    }
  }
  return entry;
}

// Her name comes first and then every fourth time. Otherwise it is a word made
// of letters she has met, as far as there are any left.
function chooseWord(book, special, pool, turn, recent, random) {
  const rand = random || Math.random;
  if (turn % 4 === 0) return special[0];
  if (turn < special.length) return special[turn];
  const open = openLetters(book);
  const fresh = special.slice(1).concat(pool).filter(function(w) { return recent.indexOf(w.word) < 0; });
  let most = [];
  let known = -1;
  fresh.forEach(function(w) {
    const met = w.word.toUpperCase().split('').filter(function(key) { return open.indexOf(key) >= 0 || book[key].last > 0; }).length;
    if (met > known) { known = met; most = []; }
    if (met === known) most.push(w);
  });
  return most[Math.floor(rand() * most.length)];
}

// ---- Her own letters -----------------------------------------------------------------------------

// What she drew, small enough to keep: whole numbers, and no points closer
// together than the eye can tell.
function packInk(strokes) {
  return strokes.map(function(points) {
    const flat = [];
    let last = null;
    points.forEach(function(p, i) {
      if (last && i < points.length - 1 && Math.hypot(p[0] - last[0], p[1] - last[1]) < 2) return;
      last = p;
      flat.push(Math.round(p[0]), Math.round(p[1]));
    });
    return flat;
  }).filter(function(flat) { return flat.length > 2; }).slice(0, 30);
}

function unpackInk(lines) {
  return lines.map(function(flat) {
    const points = [];
    for (let i = 0; i + 1 < flat.length; i += 2) points.push([flat[i], flat[i + 1]]);
    return points;
  });
}

// The kept drawings, { A: { step, color, lines } }, leaving out anything that
// can't be drawn.
function readDrawings(raw) {
  let saved = null;
  try { saved = JSON.parse(raw); } catch (_) {}
  const kept = {};
  if (!saved || typeof saved !== 'object') return kept;
  WRITING_GROUPS.join('').split('').forEach(function(key) {
    const was = saved[key];
    if (!was || !Array.isArray(was.lines)) return;
    const lines = was.lines.filter(function(flat) {
      return Array.isArray(flat) && flat.length > 2 && flat.length % 2 === 0 && flat.every(function(v) { return typeof v === 'number' && Math.abs(v) < 400; });
    });
    if (lines.length) kept[key] = { step: Number(was.step) || 0, color: Number(was.color) || 0, lines: lines };
  });
  return kept;
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WRITING_STEPS, LAST_GUIDED_STEP, WRITING_GROUPS, WRITING_HEAD_START, evenPoints, inkLength, makeTrace, roadReach, inkTraces,
    tracedOutcome, fitInk, likeness, isLetter, readBook, openLetters, chooseLetter, recordLetter, chooseWord,
    packInk, unpackInk, readDrawings
  };
}
