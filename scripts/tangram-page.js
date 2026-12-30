const canvasEl = document.getElementById('puzzle-canvas');
const nameEl = document.getElementById('picture-name');

const TANGRAM_SESSION_KEY = 'ariaTangramSession';
const TANGRAM_LADDER_KEY = 'ariaTangramLadder';
const TANGRAM_BAG_KEY = 'ariaTangramBag';

// How near a piece has to be let go for the board to pull it in, in units.
const PULL_REACH = 1.05;
const CORNER_REACH = 0.55;
const MOUSE_SLACK_PX = 6;
const TOUCH_SLACK_PX = 16;
const TAP_WOBBLE_PX = 30;
const TOUCH_REACH_PX = 22;
const TOUCH_LIFT_PX = 34;
const CURTAIN_SECONDS = 0.7;
const ROCK_SECONDS = 1.8;
const ROCK_EVERY_SECONDS = 3.5;
const SELF_TURN_SECONDS = 8;
const TRAY_SHARES = [0.42, 0.46, 0.5, 0.54];

const BLUE_PIECES = { L: ['#1565e0', '#64b5ff'], M: ['#0b3f99'], S: ['#2f8bff', '#8ccaff'], Q: ['#1b8fc9'], P: ['#4a5cff'] };

const hands = new Map();
let pieces = [];
let puzzle = null;
let view = { u: 80, x: 0, y: 0 };
let tray = { x: 0, y: 0, w: 0, h: 0 };
let sparks = [];
let curtain = 0;
let roundSerial = 0;
let introTimer = null;
let finishTimer = null;
let toldToTurn = false;

const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

function figureFor(key) {
  return TANGRAM_FIGURES.find(function(f) { return f.key === key; });
}

const nextPicture = createTangramBag({
  storageKey: TANGRAM_BAG_KEY,
  storage: localStorage,
  nameOf: function(key) { return figureFor(key).name; }
});

const ladder = createLadderProgression({
  storageKey: TANGRAM_LADDER_KEY,
  rungs: TANGRAM_LEVELS.length,
  promoteAfter: 2,
  demoteAfter: 2
});

function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

function renderSummary(boardEl, stats) {
  const body = createIntroBody(stats.puzzlesDone === 0 ? 'Fit the pieces to make a picture!' : 'You finished ' + plural(stats.puzzlesDone, 'picture') + '!');
  // For the grown-up: how the rounds change, which she is never told.
  appendBodyNote(body, 'Now on pictures with ' + TANGRAM_LEVELS[ladder.getRung()].about + '. ' +
    'Two in a row without much trouble move her up; two hard ones move her back.');
  if (stats.puzzlesHard.length) {
    appendBodyNote(body, 'Took some extra tries:');
    body.appendChild(createPillWrap(stats.puzzlesHard, function(pill, name) { pill.textContent = name; }));
  }
  appendScoreSection(boardEl, { icon: '🧩', title: 'Tangrams', body: body });
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: TANGRAM_SESSION_KEY,
  statsKey: 'ariaTangramStats',
  defaultStats: createTangramStats,
  normalizeStats: normalizeTangramStats,
  stopGame: stopTangram,
  renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const alive = createComeAlive(audio);

const hint = createHintNudge({
  idleMs: 60000,
  flashEveryMs: 20000,
  missThreshold: 5,
  onFlash: showHint,
  isActive: function() {
    return puzzle != null && !puzzle.done && !isCarrying() && !session.isSessionEnded();
  }
});

const board = createPlayCanvas(canvasEl, {
  onResize: layout,
  onFrame: drawFrame
});

// ---- Pieces ---------------------------------------------------------------------

function makePiece(kind, way, color) {
  return {
    piece: kind, turn: way.turn, flip: way.flip, taps: 0, color: color,
    x: 0, y: 0, angle: way.turn * 45, side: way.flip ? -1 : 1, lift: 0, tilt: 0,
    home: { x: 0, y: 0 }, seat: null, slot: null, parked: null, over: -1, waiting: 0, named: false,
    shake: 0, rock: 0, hop: 0, wait: 0, pace: 13
  };
}

function handOn(p) {
  let found = null;
  hands.forEach(function(hand) { if (hand.p === p) found = hand; });
  return found;
}

function isCarrying() {
  let moved = false;
  hands.forEach(function(hand) { moved = moved || hand.moved; });
  return moved;
}

function toUnits(x, y) {
  return [(x - view.x) / view.u, (y - view.y) / view.u];
}

function toPx(p) {
  return [view.x + p[0] * view.u, view.y + p[1] * view.u];
}

function seatedShapes(except) {
  return pieces.filter(function(p) { return p.seat && p !== except; }).map(function(p) { return tanCorners(p.seat); });
}

// Where a piece's corners are on the screen right now, as it is drawn.
function drawnCorners(p, u) {
  const base = TANS[p.piece].corners;
  const m = middleOf(base);
  const size = u * (1 + p.lift * 0.06 + p.hop * 0.05);
  const rocking = (0.5 - 0.5 * Math.cos(p.rock * Math.PI * 4 / ROCK_SECONDS)) * 13;
  const a = (p.angle + p.tilt + rocking + Math.sin(p.shake * 22) * p.shake * 9) * Math.PI / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return base.map(function(corner) {
    const x = (corner[0] - m[0]) * p.side * size;
    const y = (corner[1] - m[1]) * size;
    return [p.x + x * c - y * s, p.y - p.lift * 8 - p.hop * 12 + x * s + y * c];
  });
}

function isLocked(p) {
  return !!p.seat && puzzle.level.outline !== 'whole';
}

// The piece under her finger, or just beside it: small fingers miss small corners.
function pieceAt(x, y) {
  let best = null;
  pieces.forEach(function(p, i) {
    if (isLocked(p)) return;
    const d = distanceToOutline(drawnCorners(p, view.u), x, y);
    if (d < TOUCH_REACH_PX && (!best || d < best.d || (d === best.d && i > best.i))) best = { p: p, d: d, i: i };
  });
  return best && best.p;
}

// ---- Laying out the table --------------------------------------------------------

function layout(w, h) {
  if (!puzzle) return;
  const wide = w > h * 1.05;
  const table = TRAY_SHARES.map(function(share) { return splitTable(w, h, wide, share); })
    .reduce(function(best, next) { return next.u > best.u ? next : best; });
  const box = puzzle.box;
  tray = table.tray;
  view = {
    u: table.u,
    x: table.room.w / 2 - (box.x + box.w / 2) * table.u,
    y: table.room.h / 2 - (box.y + box.h / 2) * table.u
  };
  table.spots.forEach(function(spot) { spot.p.home = { x: spot.x, y: spot.y }; });
  settleAll();
  if (SEASON.restOn) SEASON.restOn(canvasEl, tray, 26);
}

function splitTable(w, h, wide, share) {
  const room = wide ? { w: w * (1 - share), h: h } : { w: w, h: h * (1 - share) };
  const rect = wide ? { x: room.w, y: 10, w: w - room.w - 10, h: h - 20 } : { x: 10, y: room.h, w: w - 20, h: h - room.h - 10 };
  let u = Math.min(room.w * 0.88 / puzzle.box.w, room.h * 0.88 / puzzle.box.h, Math.min(w, h) * 0.27);
  let spots = packTray(puzzle.tray, rect, u);
  while (!spots && u > 1) {
    u *= 0.97;
    spots = packTray(puzzle.tray, rect, u);
  }
  return { u: u, room: room, tray: rect, spots: spots || [] };
}

function turningRoom(kind) {
  const corners = TANS[kind].corners;
  const m = middleOf(corners);
  return 1.74 * Math.max.apply(null, corners.map(function(p) { return Math.hypot(p[0] - m[0], p[1] - m[1]); }));
}

function packTray(list, rect, u) {
  const gap = u * 0.18;
  const rows = [];
  list.forEach(function(p) {
    const size = turningRoom(p.piece) * u;
    let row = rows[rows.length - 1];
    if (!row || row.w + gap + size > rect.w - gap) {
      row = { w: gap, h: 0, items: [] };
      rows.push(row);
    }
    row.w += size + gap;
    row.h = Math.max(row.h, size);
    row.items.push({ p: p, size: size });
  });
  const used = rows.reduce(function(sum, row) { return sum + row.h + gap; }, gap);
  if (used > rect.h || rows.some(function(row) { return row.w > rect.w; })) return null;
  const spare = (rect.h - used) / (rows.length + 1);
  const spots = [];
  let y = rect.y + gap + spare;
  rows.forEach(function(row) {
    const extra = (rect.w - row.w) / (row.items.length + 1);
    let x = rect.x + gap + extra;
    row.items.forEach(function(item) {
      spots.push({ p: item.p, x: x + item.size / 2, y: y + row.h / 2 });
      x += item.size + gap + extra;
    });
    y += row.h + gap + spare;
  });
  return spots;
}

// After the table changes size, everything goes straight to its new spot.
function settleAll() {
  pieces.forEach(function(p) {
    if (p.wait > 0 || handOn(p)) return;
    const to = restingSpot(p);
    p.x = to.x;
    p.y = to.y;
  });
}

function restingSpot(p) {
  if (p.seat) {
    const at = toPx(placeMiddle(p.seat));
    return { x: at[0], y: at[1] };
  }
  if (p.parked) {
    const at = toPx(p.parked);
    return { x: at[0], y: at[1] };
  }
  return p.home;
}

// ---- Sounds and sparkles --------------------------------------------------------------

function playClick(step) {
  audio.playKnock();
  audio.playPluck(step);
}

function sparkleAround(points, color) {
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    for (let k = 0; k < 4; k++) {
      const t = Math.random();
      const a = Math.random() * Math.PI * 2;
      sparks.push({
        x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t,
        vx: Math.cos(a) * view.u * 0.7, vy: Math.sin(a) * view.u * 0.7, age: 0,
        r: view.u * (0.05 + Math.random() * 0.08), color: k % 2 ? '#ffffff' : color
      });
    }
  });
}

// ---- Drawing ------------------------------------------------------------------------------

// A chunky painted block, lit from the top left whichever way it is turned.
function drawPiece(ctx, p, u) {
  const points = drawnCorners(p, u);
  const drop = 3 + p.lift * 15 + p.hop * 10;
  ctx.fillStyle = 'rgba(20, 40, 60, ' + (0.24 - p.lift * 0.07) + ')';
  ctx.lineJoin = 'round';
  tracePolygon(ctx, points.map(function(q) { return [q[0] + drop * 0.45, q[1] + drop]; }));
  ctx.fill();
  paintBlock(ctx, points, p.color, u);
  if (p.parked) drawTurnArrow(ctx, p.x, p.y, u * 0.2);
}

function drawTurnArrow(ctx, x, y, r) {
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = r * 0.34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, -2.4, 1.9);
  ctx.stroke();
  const end = [x + Math.cos(1.9) * r, y + Math.sin(1.9) * r];
  tracePolygon(ctx, [[end[0] - r * 0.75, end[1] - r * 0.1], [end[0] + r * 0.2, end[1] - r * 0.6], [end[0] + r * 0.15, end[1] + r * 0.62]]);
  ctx.fill();
}

function drawTable(ctx, w, h) {
  const night = nightQuery.matches;
  const cloth = SEASON.table;
  if (!cloth) {
    ctx.fillStyle = night ? '#1c2f33' : '#b2dfdb';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = night ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.4)';
    const gap = 34;
    for (let y = gap / 2; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }
  ctx.fillStyle = cloth ? (cloth[night ? 3 : 2]) : night ? '#24464a' : '#80cbc4';
  drawRounded(ctx, tray.x, tray.y, tray.w, tray.h, 26);
  ctx.fill();
  ctx.strokeStyle = night ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  if (cloth) SEASON.trim(ctx);
}

function drawSlots(ctx) {
  const night = nightQuery.matches;
  const u = view.u;
  const outline = puzzle.level.outline;
  const shapes = puzzle.shapes.map(function(shape) { return shape.map(toPx); });
  const grow = alivePop((puzzle.age - 0.1) / 0.5);
  if (grow <= 0) return;
  ctx.save();
  const mx = view.x + (puzzle.box.x + puzzle.box.w / 2) * u;
  const my = view.y + (puzzle.box.y + puzzle.box.h / 2) * u;
  ctx.translate(mx, my);
  ctx.scale(grow, grow);
  ctx.translate(-mx, -my);
  ctx.lineJoin = 'round';
  // One pale edge around the whole picture, then the places inside it.
  ctx.strokeStyle = night ? '#37565a' : '#ffffff';
  ctx.lineWidth = u * 0.2;
  shapes.forEach(function(shape) { tracePolygon(ctx, shape); ctx.stroke(); });
  shapes.forEach(function(shape, i) {
    tracePolygon(ctx, shape);
    const color = pieces[i].color;
    if (outline === 'color') {
      ctx.fillStyle = night ? '#2a4347' : '#ffffff';
      ctx.fill();
      ctx.globalAlpha = 0.36;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = mixHexColors(color, night ? '#ffffff' : ALIVE_INK, 0.3);
      ctx.lineWidth = Math.max(2.5, u * 0.04);
      ctx.stroke();
    } else {
      ctx.fillStyle = night ? '#4d6b70' : '#90a4ae';
      ctx.fill();
      ctx.strokeStyle = outline === 'plain' ? (night ? '#a7bfc3' : '#ffffff') : ctx.fillStyle;
      ctx.lineWidth = outline === 'plain' ? Math.max(2.5, u * 0.045) : 1.5;
      ctx.stroke();
    }
  });
  if (outline === 'color') drawPaleFace(ctx);
  shapes.forEach(function(shape, i) {
    const glow = puzzle.glow[i];
    if (glow <= 0) return;
    tracePolygon(ctx, shape);
    ctx.globalAlpha = Math.min(1, glow) * 0.6;
    ctx.fillStyle = pieces[i].color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = u * 0.06;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

function drawPaleFace(ctx) {
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.u, view.u);
  ctx.globalAlpha = 0.45;
  ctx.lineCap = 'round';
  puzzle.drawing.forEach(function(part) {
    ctx.beginPath();
    part.strokes.forEach(function(stroke) {
      stroke.points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
      if (stroke.closed) ctx.closePath();
    });
    if (part.fill) {
      ctx.fillStyle = part.fill;
      ctx.fill();
    }
    if (part.line) {
      ctx.strokeStyle = part.line;
      ctx.lineWidth = part.w * puzzle.ink;
      ctx.stroke();
    }
  });
  (puzzle.figure.eyes || []).forEach(function(eye) {
    ctx.save();
    ctx.translate(eye.at[0], eye.at[1]);
    paintAliveEye(ctx, eye.r, 1, [0, 0]);
    ctx.restore();
  });
  ctx.restore();
}

function drawFrame(ctx, w, h, dt) {
  const watching = alive.isOn();
  const busy = stepTable(dt);
  if (watching && curtain === 0) {
    if (!alive.isOpen()) drawTable(ctx, w, h);
  } else {
    drawTable(ctx, w, h);
    drawSlots(ctx);
    const order = pieces.slice().sort(function(a, b) { return (a.seat && !a.lift ? 0 : 1) - (b.seat && !b.lift ? 0 : 1) || a.lift - b.lift; });
    order.forEach(function(p) {
      if (p.wait <= 0) drawPiece(ctx, p, view.u);
    });
    sparks.forEach(function(s) { drawSpark(ctx, s.x, s.y, s.r * Math.sin(Math.min(1, s.age / 0.6) * Math.PI) * 1.6, s.color); });
  }
  if (watching) {
    alive.step(dt, w, h);
    ctx.save();
    if (curtain > 0) {
      // The scene closes back down to a dot, with the next table behind it.
      curtain = Math.max(0, curtain - dt / CURTAIN_SECONDS);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, aliveEase(curtain) * Math.hypot(w, h) * 0.55, 0, Math.PI * 2);
      ctx.clip();
      if (curtain === 0) alive.stop();
    } else if (alive.isOver()) {
      endShow();
    }
    if (alive.isOn()) alive.draw(ctx, w, h, nightQuery.matches);
    ctx.restore();
  }
  return busy || watching;
}

function toward(from, to, dt, pace) {
  return from + (to - from) * (1 - Math.exp(-dt * pace));
}

function stepTable(dt) {
  let busy = sparks.length > 0 || hands.size > 0;
  puzzle.age += dt;
  if (puzzle.age < 1) busy = true;
  puzzle.glow = puzzle.glow.map(function(g, i) {
    let near = false;
    hands.forEach(function(hand) { near = near || hand.near === i; });
    if (g > 0 || near) busy = true;
    return near ? toward(g, 1, dt, 16) : Math.max(0, g - dt * 0.6);
  });
  pieces.forEach(function(p) {
    if (p.wait > 0) {
      p.wait -= dt;
      busy = true;
      return;
    }
    const hand = handOn(p);
    const carried = hand && hand.moved;
    const to = carried ? { x: hand.x + hand.dx, y: hand.y + hand.dy - hand.lift * p.lift } : restingSpot(p);
    const x = toward(p.x, to.x, dt, carried ? 30 : p.pace);
    const lean = carried ? Math.max(-9, Math.min(9, (x - p.x) / dt * 0.012)) : 0;
    if (Math.hypot(to.x - p.x, to.y - p.y) > 0.3) busy = true;
    p.x = x;
    p.y = toward(p.y, to.y, dt, carried ? 30 : p.pace);
    p.tilt = toward(p.tilt, lean, dt, 12);
    p.lift = toward(p.lift, hand ? 1 : p.parked ? 0.25 : 0, dt, 16);
    // Turning is a spring, so a turn overshoots a little and clicks back.
    const want = p.turn * 45;
    p.spin = ((p.spin || 0) + (want - p.angle) * dt * 420) * Math.exp(-dt * 19);
    p.angle += p.spin * dt;
    p.side = toward(p.side, p.flip ? -1 : 1, dt, 13);
    p.shake = Math.max(0, p.shake - dt * 2.2);
    p.rock = Math.max(0, p.rock - dt);
    if (p.hopping > 0) {
      p.hopping = Math.max(0, p.hopping - dt / 0.38);
      p.hop = Math.sin(p.hopping * Math.PI);
    }
    if (p.lift > 0.01 || p.shake > 0 || p.rock > 0 || p.hop > 0.01 || Math.abs(want - p.angle) > 0.2 || Math.abs(Math.abs(p.side) - 1) > 0.01) busy = true;
    if (p.parked && !hand && !puzzle.done) showTurning(p, dt);
  });
  sparks = sparks.filter(function(s) {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    return s.age < 0.6;
  });
  return busy;
}

function showTurning(p, dt) {
  const before = p.waiting;
  p.waiting += dt;
  if (Math.floor(p.waiting / ROCK_EVERY_SECONDS) > Math.floor(before / ROCK_EVERY_SECONDS)) p.rock = ROCK_SECONDS;
  if (puzzle.level.outline === 'color' && p.waiting > SELF_TURN_SECONDS) {
    puzzle.hinted = true;
    turnInPlace(p);
  }
}

// ---- Puzzles --------------------------------------------------------------------------------

function dealPuzzle() {
  roundSerial += 1;
  hands.clear();
  const rung = ladder.getRung();
  const figure = figureFor(nextPicture(rung));
  const places = figurePlaces(figure);
  const shapes = places.map(tanCorners);
  const drawing = (figure.details || []).filter(function(part) { return !part.joins; }).map(function(part) {
    return { strokes: pathPoints(part.d), fill: part.fill, line: part.line, w: part.w || 1 };
  });
  const box = boxAround(drawing.reduce(function(all, part) {
    return all.concat(part.strokes.map(function(stroke) { return stroke.points; }));
  }, shapes));
  const used = {};
  puzzle = {
    figure: figure, level: TANGRAM_LEVELS[rung], places: places, shapes: shapes, drawing: drawing, box: box,
    ink: Math.max(box.w, box.h) * 0.024, tray: [],
    glow: places.map(function() { return 0; }), age: 0, misses: 0, hinted: false, done: false
  };
  pieces = places.map(function(place, i) {
    const nth = used[place.piece] = (used[place.piece] || 0) + 1;
    const color = BLUE_FIFTEEN.on ? BLUE_PIECES[place.piece][nth - 1] : figure.pieces[i][6];
    return makePiece(place.piece, dealtTurn(place.piece, places), color);
  });
  puzzle.tray = trayOrder(pieces);
  board.start();
  const size = board.size();
  layout(size.w, size.h);
  puzzle.tray.forEach(function(p, i) {
    p.wait = 0.25 + i * 0.07;
    p.x = p.home.x;
    p.y = size.h + 160;
  });
  nameEl.classList.remove('is-shown');
  const serial = roundSerial;
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (serial === roundSerial && !session.isSessionEnded()) speakText('Make ' + madeName(figure.name) + '!', { rate: 0.9 });
  }, 650);
  hint.reset();
  board.wake();
}

function turnPiece(p) {
  const next = turnedOnce(p, p.taps, turnStep(p.piece, puzzle.level.outline));
  p.turn = next.turn;
  p.flip = next.flip;
  p.taps += 1;
}

function freePlaces() {
  const list = [];
  puzzle.places.forEach(function(place, i) {
    if (!pieces.some(function(p) { return p.slot === i; })) list.push({ place: place, index: i });
  });
  return list;
}

function isOverPicture(middle) {
  const u = view.u;
  return puzzle.shapes.some(function(shape) { return distanceToOutline(shape.map(toPx), view.x + middle[0] * u, view.y + middle[1] * u) < u * 0.3; });
}

// Tries to settle a piece where it is. Returns 'in', 'turn' (right spot, wrong
// way round), 'no' (over the picture, and it doesn't fit) or 'away'.
function trySeat(p, middle) {
  const near = nearestPlace(p, middle, freePlaces(), PULL_REACH);
  if (puzzle.level.outline === 'whole') {
    const place = seatInWhole(p, middle, puzzle.places, seatedShapes(p), CORNER_REACH);
    if (!place) return isOverPicture(middle) ? 'turn' : 'away';
    p.seat = place;
    return 'in';
  }
  if (!near) return isOverPicture(middle) ? 'no' : 'away';
  const place = puzzle.places[near.index];
  p.turn = squaredTo(p, place);
  p.over = near.index;
  if (!liesLike(p, place)) return 'turn';
  p.seat = place;
  p.slot = near.index;
  return 'in';
}

function settlePiece(p, middle) {
  const result = trySeat(p, middle);
  const wasParked = p.parked;
  p.parked = null;
  p.waiting = 0;
  if (result === 'in') {
    p.pace = 24;
    const count = pieces.filter(function(q) { return q.seat; }).length;
    playClick(count - 1);
    sparkleAround(tanCorners(p.seat).map(toPx), p.color);
    pieces.forEach(function(q) {
      if (q === p) return;
      if (q.seat) q.hopping = 0.6;
      else if (q.parked && q.over === p.slot && p.slot != null) q.parked = null;
    });
    hint.reset();
    if (count === pieces.length) finishPuzzle();
    return;
  }
  p.pace = 9;
  switch (result) {
    case 'turn':
      p.parked = puzzle.level.outline === 'whole' ? middle : placeMiddle(puzzle.places[p.over]);
      hint.poke();
      if (wasParked) return;
      p.rock = ROCK_SECONDS;
      audio.playSoftTone();
      if (puzzle.level.outline === 'whole') puzzle.misses += 0.5;
      if (toldToTurn) return;
      toldToTurn = true;
      speakText('Tap it to turn it!', { rate: 0.9 });
      return;
    case 'no':
      p.shake = 1;
      puzzle.misses += 1;
      audio.playBump();
      hint.registerMiss();
      return;
    case 'away':
      hint.poke();
      return;
    default:
      throw new Error('A piece settled as ' + result);
  }
}

function finishPuzzle() {
  puzzle.done = true;
  hands.clear();
  hint.stop();
  dropTimers();
  const figure = puzzle.figure;
  const outcome = tangramRoundOutcome(puzzle.misses, puzzle.hinted);
  ladder.recordRound(outcome);
  session.mutateStats(function(stats) {
    stats.puzzlesDone += 1;
    if (outcome === 'missed') pushUniqueStruggle(stats.puzzlesHard, figure.name);
  });
  const serial = roundSerial;
  finishTimer = window.setTimeout(function() {
    finishTimer = null;
    if (serial !== roundSerial || session.isSessionEnded()) return;
    audio.playFanfare();
    celebrate();
    speakText('You made ' + madeName(figure.name) + '!', { rate: 0.9 });
    nameEl.textContent = figure.name;
    nameEl.classList.add('is-shown');
    alive.start(wakingFigure(figure), { x: view.x, y: view.y, scale: view.u });
    board.wake();
  }, 520);
}

function celebrate() {
  const rect = canvasEl.getBoundingClientRect();
  spawnConfetti({
    count: 70,
    originLeft: ((rect.left + view.x + (puzzle.box.x + puzzle.box.w / 2) * view.u) / window.innerWidth) * 100 + 'vw',
    originTop: ((rect.top + view.y + (puzzle.box.y + puzzle.box.h / 2) * view.u) / window.innerHeight) * 100 + 'vh',
    minDistance: 24,
    distanceJitter: 48
  });
}

// The finished puzzle as something shared/come-alive.js can wake. Each place
// starts in the color of whichever piece she put there.
function wakingFigure(figure) {
  const parts = puzzle.shapes.map(function(shape, i) {
    const m = middleOf(shape);
    const mine = pieces.find(function(p) { return p.seat && distanceToOutline(tanCorners(p.seat), m[0], m[1]) === 0; }) || pieces[i];
    return { points: shape, fill: mine.color, coat: figure.pieces[i][6], on: i };
  });
  const details = (figure.details || []).map(function(part) { return Object.assign({ detail: true }, part); });
  return Object.assign({}, figure, { blocks: true, box: puzzle.box, parts: parts.concat(details) });
}

function endShow() {
  if (session.endsHere()) return;
  curtain = 1;
  nameEl.classList.remove('is-shown');
  dealPuzzle();
}

function pieceName(p) {
  return TANS[p.piece].name;
}

function showHint(speak) {
  puzzle.hinted = true;
  const waiting = puzzle.tray.filter(function(p) { return !p.seat; });
  let p = null;
  let slot = -1;
  if (puzzle.level.outline === 'whole') {
    const seated = seatedShapes(null);
    puzzle.shapes.some(function(shape, i) {
      if (!isClearOf(shape, seated)) return false;
      p = waiting.find(function(q) { return q.piece === puzzle.places[i].piece; });
      slot = p ? i : -1;
      return !!p;
    });
    if (!p) {
      // What is in there can't be finished: one of them has to come out.
      const stuck = pieces.find(function(q) {
        return q.seat && !puzzle.shapes.some(function(shape) { return samePlace(shape, tanCorners(q.seat)); });
      });
      if (stuck) {
        stuck.rock = ROCK_SECONDS;
        if (speak) speakText('Try moving this one!', { rate: 0.9 });
        board.wake();
      }
      return;
    }
  } else {
    p = waiting.find(function(q) { return q.parked; }) || waiting[0];
    slot = p.parked ? p.over : freePlaces().find(function(f) { return f.place.piece === p.piece; }).index;
  }
  p.rock = ROCK_SECONDS;
  puzzle.glow[slot] = 1;
  if (speak) {
    const turn = p.parked || (puzzle.level.outline === 'whole' && !liesLike(p, puzzle.places[slot]));
    speakText(turn ? 'Tap the ' + pieceName(p) + ' to turn it!' : 'Put the ' + pieceName(p) + ' here!', { rate: 0.9 });
  }
  board.wake();
}

// True while a picture is up and about. Once its scene is closing, the table
// behind it is already hers again.
function isShowing() {
  return alive.isOn() && curtain === 0;
}

// ---- Her hands -------------------------------------------------------------------------------------

function onDown(event) {
  if (session.isSessionEnded()) return;
  event.preventDefault();
  const at = board.at(event);
  if (isShowing()) {
    alive.poke(at.x, at.y);
    return;
  }
  if (!puzzle || puzzle.done) return;
  const p = pieceAt(at.x, at.y);
  if (!p) {
    answerTouch(at);
    return;
  }
  if (p.wait > 0) return;
  hands.forEach(function(hand, id) { if (hand.p === p) hands.delete(id); });
  const isTouch = event.pointerType === 'touch';
  hands.set(event.pointerId, {
    p: p, x: at.x, y: at.y, x0: at.x, y0: at.y, dx: p.x - at.x, dy: p.y - at.y,
    slack: isTouch ? TOUCH_SLACK_PX : MOUSE_SLACK_PX, lift: isTouch ? TOUCH_LIFT_PX : 0,
    moved: false, near: -1, was: { seat: p.seat, slot: p.slot, parked: p.parked }
  });
  board.wake();
}

function answerTouch(at) {
  const isHit = function(points) { return distanceToOutline(points, at.x, at.y) === 0; };
  const seated = pieces.find(function(p) { return p.seat && isHit(drawnCorners(p, view.u)); });
  const place = puzzle.places.find(function(_, i) { return isHit(puzzle.shapes[i].map(toPx)); });
  hint.poke();
  if (seated) {
    seated.hopping = 1;
    audio.playPluck(seated.slot);
  } else if (place) {
    pieces.forEach(function(p) {
      if (!p.seat && (p.piece === place.piece || puzzle.level.outline === 'whole')) p.hopping = 1;
    });
    audio.playHop();
  }
  board.wake();
}

function onMove(event) {
  const hand = hands.get(event.pointerId);
  if (!hand) return;
  const at = board.at(event);
  const p = hand.p;
  hand.x = at.x;
  hand.y = at.y;
  if (!hand.moved) {
    if (Math.hypot(at.x - hand.x0, at.y - hand.y0) < hand.slack) return;
    hand.moved = true;
    p.seat = null;
    p.slot = null;
    p.parked = null;
    alive.sound('pop');
  }
  if (puzzle.level.outline !== 'whole') {
    const near = nearestPlace(p, toUnits(at.x + hand.dx, at.y + hand.dy - hand.lift), freePlaces(), PULL_REACH);
    hand.near = near ? near.index : -1;
  }
}

function onUp(event) {
  const hand = hands.get(event.pointerId);
  if (!hand) return;
  hands.delete(event.pointerId);
  if (Math.hypot(hand.x - hand.x0, hand.y - hand.y0) < (hand.lift ? TAP_WOBBLE_PX : hand.slack)) {
    Object.assign(hand.p, hand.was);
    tapPiece(hand.p);
  } else {
    dropPiece(hand);
  }
  board.wake();
}

function onCancel(event) {
  const hand = hands.get(event.pointerId);
  if (!hand) return;
  hands.delete(event.pointerId);
  if (hand.moved) dropPiece(hand);
  board.wake();
}

function dropPiece(hand) {
  settlePiece(hand.p, toUnits(hand.x + hand.dx, hand.y + hand.dy - hand.lift));
}

function tapPiece(p) {
  hint.poke();
  if (!p.named && introTimer == null && !activeUtterance) {
    p.named = true;
    speakText(pieceName(p), { rate: 0.95 });
  }
  turnInPlace(p);
}

function turnInPlace(p) {
  const middle = p.seat ? placeMiddle(p.seat) : p.parked;
  p.parked = middle;
  p.seat = null;
  p.slot = null;
  p.hopping = 1;
  p.waiting = 0;
  turnPiece(p);
  audio.playStep();
  if (middle) settlePiece(p, middle);
}

// ---- Coming and going ----------------------------------------------------------------------------------

function dropTimers() {
  if (introTimer != null) clearTimeout(introTimer);
  introTimer = null;
  if (finishTimer != null) clearTimeout(finishTimer);
  finishTimer = null;
}

function stopTangram() {
  roundSerial += 1;
  dropTimers();
  hint.stop();
  cancelSpeech();
  board.stop();
  alive.stop();
  hands.clear();
  curtain = 0;
  sparks = [];
  nameEl.classList.remove('is-shown');
}

function startTangram() {
  if (session.isSessionEnded()) return;
  stopTangram();
  dealPuzzle();
}

canvasEl.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onCancel);

initGamePage({
  session: session,
  stop: stopTangram,
  start: startTangram,
  onResume: startTangram
});
