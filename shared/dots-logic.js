// Where the dots of a picture go.
//
// The picture is one closed line, given as points close together. Every corner
// gets a dot. The rest are shared out along the sides, and the straighter a side
// is, the fewer it gets.

const DOT_LEVELS = [
  { about: 'pictures that end on 7 or G, the next dot always lit', last: { numbers: 7, letters: 7 }, glow: 0, gap: 12, miss: 22 },
  { about: 'pictures that end on 10 or J, the next dot lit after a moment', last: { numbers: 10, letters: 10 }, glow: 2500, gap: 12, miss: 13 },
  { about: 'pictures that end on 15 or O', last: { numbers: 15, letters: 15 }, glow: 6000, gap: 11.5, miss: 8.5 },
  { about: 'pictures that end on 17 or S, no dot lit', last: { numbers: 17, letters: 19 }, glow: null, gap: 9, miss: 8.5 },
  { about: 'pictures that end on 20 or Z, no dot lit', last: { numbers: 20, letters: 26 }, glow: null, gap: 7.5, miss: 8.5 }
];
const FIFTEEN_RUNG = 2;
const SHARPEST_BEND = Math.PI / 6;
const STRAIGHT = 1;
const STRAIGHT_SHARE = 0.4;
const FULL_BEND = 0.21;
const TIP_REACH = 4;
const FINEST_STEP = 0.5;
const LEANS = [0, -0.35, 0.35];
const TIGHTEST_TIP = Math.PI / 3.6;

function fineLine(line) {
  const out = [];
  line.forEach(function(p, i) {
    const q = line[(i + 1) % line.length];
    const steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / FINEST_STEP);
    for (let k = 0; k < steps; k++) out.push([p[0] + (q[0] - p[0]) * k / steps, p[1] + (q[1] - p[1]) * k / steps]);
  });
  return out;
}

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

function turnAt(points, lengths, i, reach) {
  const n = points.length;
  const around = lengths[n];
  const heading = function(way) {
    let k = 1;
    while (k < n - 1) {
      const gone = ((lengths[(i + way * k + n) % n] - lengths[i]) * way + around) % around;
      if (gone >= reach) break;
      k++;
    }
    const q = points[(i + way * k + n) % n];
    return Math.atan2((q[1] - points[i][1]) * way, (q[0] - points[i][0]) * way);
  };
  const turn = Math.abs(heading(1) - heading(-1));
  return Math.min(turn, Math.PI * 2 - turn);
}

function cornersOf(points) {
  const lengths = lineLengths(points);
  const around = lengths[points.length];
  const corners = [];
  const tips = [];
  points.forEach(function(p, i) {
    if (lengths[i + 1] - lengths[i] < 1e-6) return;
    if (turnAt(points, lengths, i, 1e-6) > SHARPEST_BEND) corners.push(i);
    const turn = turnAt(points, lengths, i, TIP_REACH);
    if (turn > TIGHTEST_TIP) tips.push({ i: i, turn: turn });
  });
  tips.sort(function(a, b) { return b.turn - a.turn; }).forEach(function(tip) {
    const isNew = corners.every(function(c) {
      const apart = Math.abs(lengths[c] - lengths[tip.i]);
      return Math.min(apart, around - apart) > TIP_REACH * 2;
    });
    if (isNew) corners.push(tip.i);
  });
  return corners.sort(function(a, b) { return a - b; });
}

function spreadAlong(lengths, side, many, lean) {
  const out = [];
  let i = side.from;
  for (let k = 1; k <= many; k++) {
    const at = lengths[side.from] + side.long * (k + lean) / (many + 1);
    while (lengths[i + 1] - at < at - lengths[i]) i++;
    out.push(i);
  }
  return out;
}

function fixedDots(points) {
  const corners = cornersOf(points);
  return corners[0] === 0 ? corners : [0].concat(corners);
}

function sidesOf(points, corners) {
  const lengths = lineLengths(points);
  return corners.map(function(from, k) {
    const to = k + 1 < corners.length ? corners[k + 1] : points.length;
    const long = lengths[to] - lengths[from];
    const miss = stretchMiss(points, from, to);
    return { from: from, to: to, long: long, dots: [], miss: miss, share: STRAIGHT_SHARE + (1 - STRAIGHT_SHARE) * Math.min(1, miss / long / FULL_BEND) };
  });
}

function roomOf(points, corners, dots) {
  const tightest = sidesOf(points, corners).reduce(function(least, side) {
    const extra = dots.filter(function(d) { return d > side.from && d < side.to; }).length;
    return extra ? Math.min(least, side.long / (extra + 1) * side.share) : least;
  }, Infinity);
  const closest = closestDots(points, dots);
  return closest + Math.min(closest, tightest);
}

function chooseDots(points, corners, count, gap) {
  const lengths = lineLengths(points);
  if (corners.length > count || closestDots(points, corners) < gap) return null;
  const missOf = function(side, dots) {
    const stops = [side.from].concat(dots, side.to);
    return Math.max.apply(null, dots.concat(side.to).map(function(to, k) { return stretchMiss(points, stops[k], to); }));
  };
  const sides = sidesOf(points, corners);
  const allBut = function(side) {
    return sides.reduce(function(all, other) { return other === side ? all : all.concat(other.dots); }, corners.slice());
  };
  let left = count - corners.length;
  while (left > 0) {
    let best = null;
    sides.forEach(function(side) {
      for (let more = 1; more <= Math.min(2, left); more++) {
        const apart = side.long / (side.dots.length + more + 1);
        const need = apart * side.share;
        if (apart < gap || best && need <= best.need) continue;
        const dots = LEANS.map(function(lean) { return spreadAlong(lengths, side, side.dots.length + more, lean); }).find(function(some) {
          return missOf(side, some) <= Math.max(STRAIGHT, side.miss) && closestDots(points, allBut(side).concat(some)) >= gap;
        });
        if (dots) best = { side: side, dots: dots, need: need, miss: missOf(side, dots), more: more };
      }
    });
    if (!best) return null;
    best.side.dots = best.dots;
    best.side.miss = best.miss;
    left -= best.more;
  }
  return allBut(null).sort(function(a, b) { return a - b; });
}

// How far the dots' straight lines are from the picture at their worst.
function stretchMiss(points, from, to) {
  let worst = 0;
  for (let i = from + 1; i < to; i++) {
    worst = Math.max(worst, distanceToChord(points[i], points[from], points[to % points.length]));
  }
  return worst;
}

function worstMiss(points, dots) {
  return Math.max.apply(null, dots.map(function(from, k) {
    return stretchMiss(points, from, k + 1 < dots.length ? dots[k + 1] : points.length);
  }));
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
  const corners = fixedDots(picture.points);
  const widest = Math.min(closestDots(picture.points, corners), lineLengths(picture.points)[picture.points.length] / count);
  let best = null;
  for (let k = Math.max(0, Math.floor((widest - level.gap) * 2)); k >= 0; k--) {
    const dots = chooseDots(picture.points, corners, count, level.gap + k / 2);
    if (!dots || worstMiss(picture.points, dots) > level.miss) continue;
    const room = roomOf(picture.points, corners, dots);
    if (!best || room > best.room) best = { dots: dots, room: room };
  }
  return best && best.dots;
}

function picturesFor(rung, kind, pictures) {
  return pictures.filter(function(picture) { return dotsFor(rung, kind, picture) != null; });
}

function shuffled(list, random) {
  const left = list.slice();
  return list.map(function() { return left.splice(Math.floor(random() * left.length), 1)[0]; });
}

function nextPicture(rung, kind, pictures, seen, random) {
  const last = seen[seen.length - 1];
  const fresh = pictures.filter(function(p) { return seen.indexOf(p.key) < 0; });
  const others = pictures.filter(function(p) { return p.key !== last; });
  for (const [round, before] of [[fresh, seen], [others, []]]) {
    for (const picture of shuffled(round, random)) {
      const dots = dotsFor(rung, kind, picture);
      if (dots) return { picture: picture, dots: dots, seen: before.concat(picture.key) };
    }
  }
  return null;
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
    STRAIGHT,
    fineLine,
    cornersOf,
    fixedDots,
    sidesOf,
    stretchMiss,
    chooseDots,
    dotsFor,
    closestDots,
    worstMiss,
    lineStretches,
    picturesFor,
    nextPicture,
    dotFigure,
    dotLabel,
    dotsRoundOutcome
  };
}
