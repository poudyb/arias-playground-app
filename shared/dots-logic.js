// Where the dots of a picture go.
//
// The picture is one closed line, given as points close together. Any number of
// dots can be put on it: each new one goes where the straight lines between the
// dots so far miss the picture by most, so a few dots already look like it and
// more dots only make it finer.

const DOT_LEVELS = [
  { about: 'pictures that end on 7 or G, the next dot always lit', last: { numbers: 7, letters: 7 }, glow: 0, gap: 18, miss: 15 },
  { about: 'pictures that end on 10 or J, the next dot lit after a moment', last: { numbers: 10, letters: 10 }, glow: 2500, gap: 15.5, miss: 12 },
  { about: 'pictures that end on 15 or O', last: { numbers: 15, letters: 15 }, glow: 6000, gap: 12, miss: 9 },
  { about: 'pictures that end on 17 or S, no dot lit', last: { numbers: 17, letters: 19 }, glow: null, gap: 9, miss: 9 },
  { about: 'pictures that end on 20 or Z, no dot lit', last: { numbers: 20, letters: 26 }, glow: null, gap: 7.5, miss: 8 }
];
const FIFTEEN_RUNG = 2;
const WIDEST_GAP = 24;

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

function chooseDots(points, count, gap) {
  const n = points.length;
  const lengths = lineLengths(points);
  let far = 0;
  points.forEach(function(p, i) {
    if (Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[far][0] - points[0][0], points[far][1] - points[0][1])) far = i;
  });
  const dots = [0, far];
  const isRoomy = function(i) {
    return dots.every(function(d) { return Math.hypot(points[d][0] - points[i][0], points[d][1] - points[i][1]) >= gap; });
  };
  while (dots.length < count) {
    dots.sort(function(a, b) { return a - b; });
    let best = null;
    dots.forEach(function(from, k) {
      const to = k + 1 < dots.length ? dots[k + 1] : n;
      for (let i = from + 1; i < to; i++) {
        if (!isRoomy(i)) continue;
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

function dotsFor(rung, kind, picture) {
  const level = DOT_LEVELS[rung];
  const count = level.last[kind] - 1;
  for (let gap = WIDEST_GAP; gap >= level.gap; gap -= 0.5) {
    const dots = chooseDots(picture.points, count, gap);
    if (dots.length === count && worstMiss(picture.points, dots) <= level.miss) return dots;
  }
  return null;
}

function picturesFor(rung, kind, pictures) {
  return pictures.filter(function(picture) { return dotsFor(rung, kind, picture) != null; });
}

function closestDots(points, dots) {
  let near = Infinity;
  dots.forEach(function(d, k) {
    dots.slice(k + 1).forEach(function(e) {
      near = Math.min(near, Math.hypot(points[d][0] - points[e][0], points[d][1] - points[e][1]));
    });
  });
  return near;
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
    FIFTEEN_RUNG,
    chooseDots,
    dotsFor,
    closestDots,
    worstMiss,
    lineStretches,
    picturesFor,
    dotFigure,
    dotLabel,
    dotsRoundOutcome
  };
}
