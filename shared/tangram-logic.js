// The seven tangram pieces, and everything about where they fit.
//
// One unit is the short side of a small triangle. A place for a piece is
// { piece, turn, flip, x, y }: the piece turned `turn` eighths of a circle
// clockwise (y grows downward) about its first corner, which sits at (x, y).
// Every length is a whole number or a whole number of square roots of two, so
// corners that should meet do meet, to within EPS.

const R2 = Math.SQRT2;
const EPS = 1e-6;

const TANS = {
  L: { name: 'big triangle', corners: [[0, 0], [2, 0], [0, 2]], states: 8 },
  M: { name: 'middle triangle', corners: [[0, 0], [R2, 0], [0, R2]], states: 8 },
  S: { name: 'small triangle', corners: [[0, 0], [1, 0], [0, 1]], states: 8 },
  Q: { name: 'square', corners: [[0, 0], [1, 0], [1, 1], [0, 1]], states: 2 },
  P: { name: 'slanted one', corners: [[0, 0], [1, 0], [2, 1], [1, 1]], states: 4 }
};

const TAN_SET = ['L', 'L', 'M', 'S', 'S', 'Q', 'P'];

function turnPoint(p, eighths) {
  const a = eighths * Math.PI / 4;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
}

function tanCorners(place) {
  return TANS[place.piece].corners.map(function(corner) {
    const p = turnPoint([place.flip ? -corner[0] : corner[0], corner[1]], place.turn);
    return [p[0] + place.x, p[1] + place.y];
  });
}

function middleOf(points) {
  return points.reduce(function(sum, p) { return [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length]; }, [0, 0]);
}

// Written as "this corner of the piece goes here", which is how a figure is
// built by eye: [piece, turn, corner, x, y, flip].
function placeByCorner(row) {
  const place = { piece: row[0], turn: row[1], flip: !!row[5], x: 0, y: 0 };
  const corner = tanCorners(place)[row[2]];
  place.x = row[3] - corner[0];
  place.y = row[4] - corner[1];
  return place;
}

function areaOf(points) {
  let sum = 0;
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    sum += p[0] * q[1] - q[0] * p[1];
  });
  return sum / 2;
}

// The part of one convex shape inside another (Sutherland and Hodgman).
function overlapArea(a, b) {
  let out = areaOf(a) < 0 ? a.slice().reverse() : a.slice();
  const by = areaOf(b) < 0 ? b.slice().reverse() : b;
  by.forEach(function(p, i) {
    const q = by[(i + 1) % by.length];
    const side = function(r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };
    const kept = [];
    out.forEach(function(r, j) {
      const s = out[(j + 1) % out.length];
      const dr = side(r);
      const ds = side(s);
      if (dr >= 0) kept.push(r);
      if ((dr > 0 && ds < 0) || (dr < 0 && ds > 0)) {
        const t = dr / (dr - ds);
        kept.push([r[0] + (s[0] - r[0]) * t, r[1] + (s[1] - r[1]) * t]);
      }
    });
    out = kept;
  });
  return out.length < 3 ? 0 : Math.abs(areaOf(out));
}

function samePlace(a, b) {
  if (a.length !== b.length) return false;
  return a.every(function(p) {
    return b.some(function(q) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02; });
  });
}

// ---- The puzzles ---------------------------------------------------------------------

// What changes from one level to the next. `outline` is what the board shows:
// each piece's place in its own color, plain places, or only the whole shape.
// `turned` is how many pieces she has to turn before they fit.
const TANGRAM_LEVELS = [
  { about: '3 or 4 pieces, with colored places', outline: 'color', turned: 0, figures: ['fish', 'boat', 'butterfly', 'duck', 'house'] },
  { about: '5 or 6 pieces, with colored places', outline: 'color', turned: 0, figures: ['rocket', 'whale', 'tree', 'bird'] },
  { about: 'all 7 pieces, with plain places', outline: 'plain', turned: 0, figures: ['fish7', 'sailboat', 'bighouse', 'cat', 'swan', 'rabbit', 'dinosaur', 'dog', 'bigrocket', 'bigbird'] },
  { about: 'all 7 pieces, some to turn', outline: 'plain', turned: 3, figures: ['cat', 'dog', 'bigrocket', 'bigbird', 'swan', 'fish7', 'rabbit', 'sailboat', 'dinosaur', 'bighouse'] },
  { about: 'all 7 pieces, only the whole shape to go by', outline: 'whole', turned: 7, figures: ['sailboat', 'cat', 'bigrocket', 'rabbit', 'fish7', 'swan', 'bighouse', 'dog', 'dinosaur', 'bigbird'] }
];

function figurePlaces(figure) {
  return figure.pieces.map(placeByCorner);
}

function boxAround(shapes) {
  const xs = [];
  const ys = [];
  shapes.forEach(function(points) {
    points.forEach(function(p) {
      xs.push(p[0]);
      ys.push(p[1]);
    });
  });
  const x = Math.min.apply(null, xs);
  const y = Math.min.apply(null, ys);
  return { x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
}

function pickTangram(rung, lastKey, random) {
  const roll = random || Math.random;
  const keys = TANGRAM_LEVELS[rung].figures.filter(function(key) { return key !== lastKey; });
  return keys[Math.min(keys.length - 1, Math.floor(roll() * keys.length))];
}

// Tapping a piece turns it an eighth of the way round. The slanted one looks the
// same after half a turn, so its every fourth tap turns it over instead; tapping
// alone reaches every way each piece can lie.
function turnedOnce(piece, taps) {
  if (piece.piece === 'P' && taps % 4 === 3) {
    return { piece: piece.piece, turn: piece.turn, flip: !piece.flip };
  }
  return { piece: piece.piece, turn: piece.turn + 1, flip: piece.flip };
}

// Do these lie the same way, wherever they are? A square turned a quarter does.
function liesLike(a, b) {
  if (a.piece !== b.piece) return false;
  const at = function(place) {
    const corners = tanCorners({ piece: place.piece, turn: place.turn, flip: place.flip, x: 0, y: 0 });
    const m = middleOf(corners);
    return corners.map(function(p) { return [p[0] - m[0], p[1] - m[1]]; });
  };
  return samePlace(at(a), at(b));
}

function turnsToFit(piece, place) {
  let now = { piece: piece.piece, turn: piece.turn, flip: piece.flip };
  let taps = piece.taps || 0;
  for (let n = 0; n < 9; n++) {
    if (liesLike(now, place)) return n;
    now = turnedOnce(now, taps);
    taps += 1;
  }
  return -1;
}

// The middle of a place, which is what a piece is held and drawn by.
function placeMiddle(place) {
  return middleOf(tanCorners(place));
}

function placeAt(piece, middle) {
  const place = { piece: piece.piece, turn: piece.turn, flip: piece.flip, x: 0, y: 0 };
  const m = placeMiddle(place);
  place.x = middle[0] - m[0];
  place.y = middle[1] - m[1];
  return place;
}

// Which free place a piece dropped at `middle` belongs in: the nearest one of
// its shape within reach. `free` is a list of { place, index }.
function nearestPlace(piece, middle, free, reach) {
  let best = null;
  free.forEach(function(slot) {
    if (slot.place.piece !== piece.piece) return;
    const m = placeMiddle(slot.place);
    const d = Math.hypot(m[0] - middle[0], m[1] - middle[1]);
    if (d <= reach && (!best || d < best.distance)) best = { index: slot.index, distance: d };
  });
  return best;
}

// Slides a dropped piece so that one of its corners meets one of `corners`, by
// the shortest way that `isGood` accepts. Null when nothing is in reach.
function snapToCorners(piece, middle, corners, reach, isGood) {
  const place = placeAt(piece, middle);
  const own = tanCorners(place);
  const moves = [];
  own.forEach(function(p) {
    corners.forEach(function(q) {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d <= reach) moves.push({ x: q[0] - p[0], y: q[1] - p[1], d: d });
    });
  });
  moves.sort(function(a, b) { return a.d - b.d; });
  for (let i = 0; i < moves.length; i++) {
    const moved = { piece: place.piece, turn: place.turn, flip: place.flip, x: place.x + moves[i].x, y: place.y + moves[i].y };
    if (isGood(tanCorners(moved))) return moved;
  }
  return null;
}

// With only the whole shape to go by, a piece may go anywhere it lies inside the
// shape and on top of nothing, so every way of filling it counts.
function isInside(corners, shapes) {
  const inside = shapes.reduce(function(sum, shape) { return sum + overlapArea(corners, shape); }, 0);
  return Math.abs(Math.abs(areaOf(corners)) - inside) < 0.01;
}

function isClearOf(corners, others) {
  return others.every(function(other) { return overlapArea(corners, other) < 0.01; });
}

// Where a piece lands when there is only the whole shape: first the places that
// are sure to leave room for the rest, then anywhere else it fits.
function seatInWhole(piece, middle, places, seated, reach) {
  const shapes = places.map(tanCorners);
  let best = null;
  places.forEach(function(place, i) {
    if (!liesLike(piece, place) || !isClearOf(shapes[i], seated)) return;
    const m = placeMiddle(place);
    const d = Math.hypot(m[0] - middle[0], m[1] - middle[1]);
    if (d <= reach && (!best || d < best.d)) best = { d: d, middle: m };
  });
  if (best) return placeAt(piece, best.middle);
  return snapToCorners(piece, middle, [].concat.apply([], shapes.concat(seated)), reach, function(shape) {
    return isInside(shape, shapes) && isClearOf(shape, seated);
  });
}

function tangramRoundOutcome(misses, hinted) {
  if (misses > 2) return 'missed';
  return hinted ? 'assisted' : 'clean';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    TANS,
    TAN_SET,
    TANGRAM_LEVELS,
    tanCorners,
    placeByCorner,
    figurePlaces,
    boxAround,
    areaOf,
    overlapArea,
    pickTangram,
    turnedOnce,
    liesLike,
    turnsToFit,
    placeMiddle,
    placeAt,
    nearestPlace,
    snapToCorners,
    isInside,
    isClearOf,
    seatInWhole,
    tangramRoundOutcome
  };
}
