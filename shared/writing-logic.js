// Write Letters: what help a letter comes with, which letter comes next, and
// when the one on the page is done.
//
// Every letter has its own place on the steps below, because they come to her at
// different times: she could already write an A when the game was made. Each step
// takes one kind of help away, from a wide hollow road down to a pale letter to
// write over. The letter itself never goes: an empty page to write one on looked
// like the game had lost it.
//
// Lengths are in units of a letter 100 tall.

// `road` is how wide the hollow letter is. On the first two steps it has walls;
// after that it is only how far off the line still counts. The first width is
// what the coloring book she traced so well has.
const WRITING_STEPS = [
  { key: 'wide', about: 'Wide roads to stay inside', road: 28, walls: true, pips: true, demo: true },
  { key: 'narrow', about: 'Narrow roads', road: 19, walls: true },
  { key: 'dashes', about: 'A dotted line to follow', road: 26, dashes: true },
  { key: 'pale', about: 'A pale letter to write over', road: 24, pale: true }
];
const FIRST_OPEN_STEP = 2;

// New letters open a group at a time. The first are the ones from her book, and
// the second finishes her name; then straight lines come before curves.
const WRITING_GROUPS = ['FUNA', 'IRLT', 'EHOC', 'VXYP', 'DBJK', 'MWZ', 'QGS'];

// Where a letter starts if she could already write it.
const WRITING_HEAD_START = { A: 3 };

const PIP_GAP = 13;
const WOBBLE_SAMPLES = 10;
const FINGER_PX = 30;
const TURNS_BEFORE_MORE_LETTERS = 2;
const SAMPLE_GAP = 2.5;
const WALL_MARGIN = 1.5;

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
  return { samples, pips, taken: pips.map(function() { return false; }), from: 0, to: last, done: false };
}

// How far off the middle of the road still counts as on it.
function roadReach(step) {
  return WRITING_STEPS[step].road / 2 + 1;
}

function fingerReach(step, pxPerUnit) {
  return Math.max(roadReach(step), Math.min(roadReach(0), FINGER_PX / pxPerUnit));
}

function nearestSample(samples, x, y, from, to) {
  const direction = from <= to ? 1 : -1;
  let distance = Infinity;
  let at = from;
  for (let i = from; i !== to + direction && samples[i]; i += direction) {
    const p = samples[i];
    const gap = Math.hypot(x - p[0], y - p[1]);
    if (gap < distance) {
      distance = gap;
      at = i;
    }
  }
  return { distance, at };
}

function outsideRoad(traces, x, y, reach) {
  return traces.every(function(trace) {
    return nearestSample(trace.samples, x, y, 0, trace.samples.length - 1).distance > reach + WALL_MARGIN;
  });
}

function startTraces(traces, x, y, reach, left) {
  const paths = [];
  traces.forEach(function(trace, t) {
    if (trace.done) return;
    for (const direction of [1, -1]) {
      const resume = direction === 1 ? trace.from : trace.to;
      const end = direction === 1 ? 0 : trace.samples.length - 1;
      const wobbled = !!left && left.t === t && left.direction === direction;
      const near = nearestSample(trace.samples, x, y, end, resume + (wobbled ? direction * WOBBLE_SAMPLES : 0));
      if (near.distance > reach) continue;
      const ahead = near.at + direction * Math.ceil(reach / SAMPLE_GAP);
      const start = nearestSample(trace.samples, x, y, near.at, ahead).at;
      paths.push({ t, direction, wobbled, start, at: start, stray: 0, travel: 0 });
    }
  });
  return paths;
}

function followPath(path, samples, x, y, reach, travel, multiple) {
  const ahead = path.at + path.direction * Math.ceil(reach / SAMPLE_GAP);
  const near = nearestSample(samples, x, y, path.at, ahead);
  if (near.distance > reach + WALL_MARGIN) return false;
  path.moved = Math.abs(near.at - path.at) * SAMPLE_GAP;
  path.stray = Math.max(0, path.stray + travel - 2 * path.moved);
  path.at = near.at;
  path.distance = near.distance;
  path.travel += travel;
  const along = (near.at - path.start) * path.direction * SAMPLE_GAP;
  const toEnd = (path.direction === 1 ? samples.length - 1 - path.start : path.start) * SAMPLE_GAP;
  const enough = path.wobbled ? Math.min(SAMPLE_GAP * 4, toEnd) : multiple ? reach * 2 : SAMPLE_GAP * 4;
  path.following = path.travel >= enough && along >= enough * 0.75;
  return path.stray < PIP_GAP * 2;
}

function inkTraces(pen, traces, x, y, reach) {
  const taken = [];
  if (pen.traces !== traces) {
    if (!pen.traces) Object.assign(pen, { x, y, travel: 0, finished: false });
    Object.assign(pen, { traces, paths: [], end: null, left: null });
  }
  if (pen.end) {
    const [ex, ey] = pen.end;
    const distance = Math.hypot(x - ex, y - ey);
    if (distance > reach + WALL_MARGIN) pen.end = null;
    else if (distance < Math.hypot(pen.x - ex, pen.y - ey)) pen.paths = startTraces(traces, x, y, reach);
  }
  const travel = Math.hypot(x - pen.x, y - pen.y);
  pen.x = x;
  pen.y = y;
  pen.travel += travel;
  if (!pen.paths.length && !pen.end) {
    const anyStroke = pen.finished || pen.travel <= reach * 2;
    pen.paths = startTraces(traces, x, y, reach, pen.left).filter(function(path) {
      return anyStroke || (pen.left && pen.left.t === path.t);
    });
  }
  let best = null;
  pen.paths = pen.paths.filter(function(path) {
    if (traces[path.t].done) return false;
    if (!followPath(path, traces[path.t].samples, x, y, reach, travel, pen.paths.length > 1)) return false;
    if (path.following && (!best || path.distance < best.distance)) best = path;
    return true;
  });
  if (!best) return { taken, on: !!pen.end || pen.paths.length > 0, keep: !!pen.end };
  const trace = traces[best.t];
  pen.left = { t: best.t, direction: best.direction };
  if (best.direction === 1) trace.from = Math.max(trace.from, best.at);
  else trace.to = Math.min(trace.to, best.at);
  const joined = (trace.to - trace.from) * SAMPLE_GAP <= reach;
  trace.pips.forEach(function(at, i) {
    if (trace.taken[i] || (!joined && at > trace.from && at < trace.to)) return;
    trace.taken[i] = true;
    taken.push({ trace: best.t, pip: i });
  });
  trace.done = trace.taken.every(Boolean);
  if (trace.done) {
    pen.end = trace.samples[best.direction === 1 ? trace.to : trace.from];
    pen.finished = true;
  }
  pen.paths = trace.done ? startTraces(traces, x, y, reach) : [best];
  return { taken, on: true, keep: best.moved > 0 };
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

// ---- Which letter, and how much help ---------------------------------------------------------

// What is remembered for each letter: `step`, `hard` tries in a row, `last` (the
// round it was last written, 0 for never) and `own` once she has written it with
// the least help there is.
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
  const rounds = roundsWritten(book);
  let open = [];
  for (let g = 0; g < WRITING_GROUPS.length; g++) {
    open = open.concat(WRITING_GROUPS[g].split(''));
    const needsWalls = open.some(function(key) { return book[key].step < FIRST_OPEN_STEP; });
    if (needsWalls && rounds < open.length * TURNS_BEFORE_MORE_LETTERS) break;
  }
  return open;
}

// The one that has waited longest. One she writes with the least help can
// wait longer.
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

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WRITING_STEPS, WRITING_GROUPS, WRITING_HEAD_START, evenPoints, inkLength, makeTrace, roadReach, fingerReach, outsideRoad, inkTraces, tracedOutcome,
    readBook, openLetters, chooseLetter, recordLetter, chooseWord
  };
}
