// Where the dots of a picture go.
//
// The picture is one closed line, given as points close together. Any number of
// dots can be put on it: each new one goes where the straight lines between the
// dots so far miss the picture by most, so a few dots already look like it and
// more dots only make it finer.

// What changes from one level to the next. `glow` is how long the next dot
// waits before it lights up; null leaves that to the hint.
const DOT_LEVELS = [
  { about: 'pictures with 7 dots, the next one always lit', dots: { numbers: 7, letters: 7 }, glow: 0, miss: 15 },
  { about: 'pictures with 10 dots, the next one lit after a moment', dots: { numbers: 10, letters: 10 }, glow: 1600, miss: 12 },
  { about: 'pictures with 14 dots', dots: { numbers: 14, letters: 14 }, glow: 4000, miss: 9 },
  { about: 'pictures with 17 dots, none lit', dots: { numbers: 17, letters: 19 }, glow: null, miss: 8 },
  { about: 'pictures with 20 dots (or A to Z), none lit', dots: { numbers: 20, letters: 26 }, glow: null, miss: 7 }
];

// Dots nearer than this (on a board of 100) are too close for small fingers.
const DOT_GAP = 7.4;

function lineLengths(points) {
  const at = [0];
  for (let i = 1; i <= points.length; i++) {
    const a = points[i - 1];
    const b = points[i % points.length];
    at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return at;
}

function distanceToChord(p, a, b) {
  const long = Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2);
  if (long === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / long));
  return Math.hypot(a[0] + (b[0] - a[0]) * t - p[0], a[1] + (b[1] - a[1]) * t - p[1]);
}

// The places of `count` dots, as positions in `points`, in the order she
// connects them. The first is always the line's own start.
function chooseDots(points, count) {
  const n = points.length;
  const lengths = lineLengths(points);
  let far = 0;
  points.forEach(function(p, i) {
    if (Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[far][0] - points[0][0], points[far][1] - points[0][1])) far = i;
  });
  const dots = [0, far];
  const isRoomy = function(i, gap) {
    return dots.every(function(d) { return Math.hypot(points[d][0] - points[i][0], points[d][1] - points[i][1]) >= gap; });
  };
  while (dots.length < count) {
    dots.sort(function(a, b) { return a - b; });
    let best = null;
    dots.forEach(function(from, k) {
      const to = k + 1 < dots.length ? dots[k + 1] : n;
      for (let i = from + 1; i < to; i++) {
        if (!isRoomy(i, DOT_GAP)) continue;
        const miss = distanceToChord(points[i], points[from], points[to % n]);
        // On a straight stretch nothing is missed, so the longest gap is split.
        const middle = Math.min(lengths[i] - lengths[from], lengths[to] - lengths[i]);
        const score = miss * 4 + middle * 0.12;
        if (!best || score > best.score) best = { i: i, score: score };
      }
    });
    if (!best) break;
    dots.push(best.i);
  }
  return dots.sort(function(a, b) { return a - b; });
}

// How far the dots' straight lines are from the picture at their worst.
function worstMiss(points, dots) {
  let worst = 0;
  dots.forEach(function(from, k) {
    const to = k + 1 < dots.length ? dots[k + 1] : points.length;
    for (let i = from + 1; i < to; i++) {
      worst = Math.max(worst, distanceToChord(points[i], points[from], points[to % points.length]));
    }
  });
  return worst;
}

// The line from each dot to the next, as points: it is drawn straight, then
// springs into this shape. The last one leads back to the first dot.
function lineStretches(points, dots) {
  return dots.map(function(from, k) {
    const to = k + 1 < dots.length ? dots[k + 1] : points.length;
    const out = [];
    for (let i = from; i <= to; i++) out.push(points[i % points.length]);
    return out;
  });
}

// Where each dot's number goes: outside the line if it can, and clear of the
// line, the other dots and the other numbers. A label is wider than it is tall,
// so it sits `across` from its dot sideways and `away` from it up and down.
function placeLabels(points, dots, away, across) {
  const labels = [];
  let area = 0;
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  const sign = area > 0 ? 1 : -1;
  dots.forEach(function(d, k) {
    const p = points[d];
    const a = points[dots[(k + dots.length - 1) % dots.length]];
    const b = points[dots[(k + 1) % dots.length]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const out = [(b[1] - a[1]) / long * sign, -(b[0] - a[0]) / long * sign];
    let best = null;
    for (let step = 0; step < 16; step++) {
      const angle = step * Math.PI / 8;
      // A little further out on the slant, where a label's corner would touch.
      const slant = 1 + Math.abs(Math.sin(angle * 2)) * 0.16;
      const spot = [p[0] + Math.cos(angle) * across * slant, p[1] + Math.sin(angle) * away * slant];
      let room = Infinity;
      points.forEach(function(q) { room = Math.min(room, Math.hypot(q[0] - spot[0], q[1] - spot[1])); });
      dots.forEach(function(e) {
        if (e !== d) room = Math.min(room, Math.hypot(points[e][0] - spot[0], points[e][1] - spot[1]) - 1.5);
      });
      labels.forEach(function(l) { room = Math.min(room, Math.hypot(l[0] - spot[0], l[1] - spot[1]) - away * 0.55); });
      const score = Math.min(room, away) + (Math.cos(angle) * out[0] + Math.sin(angle) * out[1]) * away * 0.35;
      if (!best || score > best.score) best = { spot: spot, score: score };
    }
    labels.push(best.spot);
  });
  return labels;
}

// The pictures that still look like themselves with this level's dots.
function picturesFor(rung, kind, pictures) {
  const level = DOT_LEVELS[rung];
  const count = level.dots[kind];
  return pictures.filter(function(picture) {
    const dots = chooseDots(picture.points, count);
    return dots.length === count && worstMiss(picture.points, dots) <= level.miss;
  });
}

// The finished picture as something shared/come-alive.js can wake. The line she
// drew is there from the start; everything else grows in.
function dotFigure(picture, box) {
  const late = function(part) { return Object.assign({ late: true }, part); };
  const detail = function(part) { return Object.assign({ detail: true }, part); };
  return Object.assign({}, picture, {
    inked: true,
    box: box,
    parts: (picture.behind || []).map(late).concat(
      [{ points: picture.points, fill: picture.color, on: 'body' }],
      (picture.parts || []).map(late),
      picture.details.map(detail))
  });
}

function dotLabel(kind, i) {
  return kind === 'letters' ? String.fromCharCode(65 + i) : String(i + 1);
}

function dotsRoundOutcome(misses, hinted) {
  if (misses > 2) return 'missed';
  return hinted ? 'assisted' : 'clean';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DOT_LEVELS,
    DOT_GAP,
    chooseDots,
    worstMiss,
    lineStretches,
    placeLabels,
    picturesFor,
    dotFigure,
    dotLabel,
    dotsRoundOutcome
  };
}
