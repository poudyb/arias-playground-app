const canvasEl = document.getElementById('puzzle-canvas');
const nameEl = document.getElementById('picture-name');
const freeButtonsEl = document.getElementById('free-buttons');
const wakeBtn = document.getElementById('wake-btn');
const clearBtn = document.getElementById('clear-btn');

const TANGRAM_SESSION_KEY = 'ariaTangramSession';
const TANGRAM_LADDER_KEY = 'ariaTangramLadder';

// How near a piece has to be let go for the board to pull it in, in units.
const PULL_REACH = 1.05;
const CORNER_REACH = 0.55;
const FREE_REACH = 0.4;
const TAP_SLACK_PX = 9;
const TOUCH_LIFT_PX = 34;
const MOST_FREE_PIECES = 24;
const CURTAIN_SECONDS = 0.7;

const PIECE_COLORS = BLUE_FIFTEEN.on
  ? { L: ['#1565e0', '#64b5ff'], M: ['#0b3f99'], S: ['#2f8bff', '#8ccaff'], Q: ['#1b8fc9'], P: ['#4a5cff'] }
  : { L: ['#ef5350', '#42a5f5'], M: ['#ab47bc'], S: ['#ffca28', '#66bb6a'], Q: ['#ff7043'], P: ['#26c6da'] };
const FREE_COLORS = BLUE_FIFTEEN.on
  ? ['#1565e0', '#64b5ff', '#0b3f99', '#2f8bff', '#8ccaff', '#1b8fc9', '#4a5cff', '#0f4fb8']
  : ['#ef5350', '#ff9800', '#ffca28', '#66bb6a', '#26c6da', '#42a5f5', '#ab47bc', '#ec407a'];
const FREE_SHAPES = [['L', 1], ['M', 1], ['S', 1], ['Q', 0], ['P', 0]];
const FREE_ACTS = {
  wide: [['swim', 'sea'], ['hop', 'meadow'], ['walk', 'meadow'], ['fly', 'sky'], ['sail', 'water']],
  tall: [['launch', 'space'], ['hop', 'meadow'], ['walk', 'meadow'], ['flutter', 'flowers']]
};

let mode = 'freeplay';
let pieces = [];
let puzzle = null;
let view = { u: 80, x: 0, y: 0 };
let tray = { x: 0, y: 0, w: 0, h: 0 };
let held = null;
let sparks = [];
let curtain = 0;
let lastKey = null;
let roundSerial = 0;
let introTimer = null;
let finishTimer = null;
let toldToTurn = false;

const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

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
  appendScoreSection(boardEl, {
    icon: '🧩', title: 'Free Play',
    body: createIntroBody(stats.freeWoken === 0
      ? 'Build anything, then wake it up!'
      : 'You brought ' + plural(stats.freeWoken, 'thing') + ' to life!')
  });
  if (stats.usedPuzzle) {
    const body = createIntroBody(stats.puzzlesDone === 0 ? 'Fit the pieces to make a picture!' : 'You finished ' + plural(stats.puzzlesDone, 'picture') + '!');
    // For the grown-up: how the rounds change, which she is never told.
    appendBodyNote(body, 'Now on pictures with ' + TANGRAM_LEVELS[ladder.getRung()].about + '. ' +
      'Two in a row without much trouble move her up; two hard ones move her back.');
    if (stats.puzzlesHard.length) {
      appendBodyNote(body, 'Took some extra tries:');
      body.appendChild(createPillWrap(stats.puzzlesHard, function(pill, name) { pill.textContent = name; }));
    }
    appendScoreSection(boardEl, { icon: '⭐', title: 'Puzzles', body: body });
  } else {
    appendMutedSection(boardEl, { icon: '⭐', title: 'Puzzles', body: 'Not played this time.' });
  }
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
  idleMs: 9000,
  onFlash: showHint,
  isActive: function() {
    return mode === 'puzzle' && puzzle != null && !puzzle.done && !held && !session.isSessionEnded();
  }
});

const board = createPlayCanvas(canvasEl, {
  onResize: layout,
  onFrame: drawFrame
});

// ---- Pieces ---------------------------------------------------------------------

function makePiece(kind, turn, flip, color) {
  return {
    piece: kind, turn: turn, flip: !!flip, taps: 0, color: color,
    x: 0, y: 0, angle: turn * 45, side: flip ? -1 : 1, lift: 0, tilt: 0,
    home: null, seat: null, slot: null, parked: false,
    shake: 0, glow: 0, hop: 0, wait: 0, pace: 13
  };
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
  const a = (p.angle + p.tilt + Math.sin(p.shake * 22) * p.shake * 9) * Math.PI / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return base.map(function(corner) {
    const x = (corner[0] - m[0]) * p.side * size;
    const y = (corner[1] - m[1]) * size;
    return [p.x + x * c - y * s, p.y - p.lift * 8 - p.hop * 12 + x * s + y * c];
  });
}

function distanceTo(points, x, y) {
  let inside = false;
  let nearest = Infinity;
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) inside = !inside;
    const long = Math.pow(q[0] - p[0], 2) + Math.pow(q[1] - p[1], 2);
    const t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / long));
    nearest = Math.min(nearest, Math.hypot(p[0] + (q[0] - p[0]) * t - x, p[1] + (q[1] - p[1]) * t - y));
  });
  return inside ? 0 : nearest;
}

// The piece under her finger, or just beside it: small fingers miss small corners.
function pieceAt(x, y) {
  let best = null;
  pieces.forEach(function(p, i) {
    if (p.seat && mode === 'puzzle' && puzzle.level.outline !== 'whole') return;
    const d = distanceTo(drawnCorners(p, view.u), x, y);
    if (d < 22 && (!best || d < best.d || (d === best.d && i > best.i))) best = { p: p, d: d, i: i };
  });
  return best && best.p;
}

// ---- Laying out the table --------------------------------------------------------

function layout(w, h) {
  const wide = w > h * 1.05;
  if (mode === 'puzzle' && puzzle) layoutPuzzle(w, h, wide);
  else layoutFree(w, h, wide);
  if (SEASON.restOn) SEASON.restOn(canvasEl, tray, 26);
}

// Rows of pieces across a tray, each at its real size. Null when they don't fit.
function packTray(list, rect, u, roomy) {
  const rows = [[]];
  let used = 0;
  const gap = u * 0.32;
  list.forEach(function(p) {
    const box = boxAround([tanCorners({ piece: p.piece, turn: p.turn, flip: p.flip, x: 0, y: 0 })]);
    // A piece she has to turn needs room to be turned in.
    const most = roomy ? Math.max(box.w, box.h) : 0;
    const w = Math.max(box.w, most) * u;
    const h = Math.max(box.h, most * 0.9) * u;
    let row = rows[rows.length - 1];
    if (row.length && row.w + gap + w > rect.w - gap * 2) {
      row = [];
      rows.push(row);
    }
    row.w = (row.w || 0) + (row.length ? gap : 0) + w;
    row.h = Math.max(row.h || 0, h);
    const m = middleOf(tanCorners({ piece: p.piece, turn: p.turn, flip: p.flip, x: 0, y: 0 }));
    row.push({ p: p, w: w, dx: (w - box.w * u) / 2 + (m[0] - box.x) * u, dy: (m[1] - box.y - box.h / 2) * u });
  });
  rows.forEach(function(row) { used += row.h + gap; });
  if (used + gap > rect.h || rows.some(function(row) { return row.w > rect.w - gap; })) return null;
  const spare = (rect.h - used - gap) / (rows.length + 1);
  let y = rect.y + gap + spare;
  const spots = [];
  rows.forEach(function(row) {
    const extra = (rect.w - row.w - gap * 2) / (row.length + 1);
    let x = rect.x + gap + extra;
    row.forEach(function(item) {
      spots.push({ p: item.p, x: x + item.dx, y: y + row.h / 2 + item.dy });
      x += item.w + gap + extra;
    });
    y += row.h + gap + spare;
  });
  return spots;
}

function layoutPuzzle(w, h, wide) {
  const area = wide ? { x: 0, y: 0, w: w * 0.58, h: h } : { x: 0, y: 0, w: w, h: h * 0.57 };
  tray = wide ? { x: w * 0.58, y: 10, w: w * 0.42 - 10, h: h - 20 } : { x: 10, y: h * 0.57, w: w - 20, h: h * 0.43 - 10 };
  const box = puzzle.box;
  let u = Math.min(area.w * 0.86 / box.w, area.h * 0.86 / box.h, Math.min(w, h) * 0.27);
  const roomy = puzzle.level.turned > 0;
  let spots = packTray(pieces, tray, u, roomy);
  while (!spots && u > 12) {
    u *= 0.97;
    spots = packTray(pieces, tray, u, roomy);
  }
  view = {
    u: u,
    x: area.x + area.w / 2 - (box.x + box.w / 2) * u,
    y: area.y + area.h / 2 - (box.y + box.h / 2) * u
  };
  spots.forEach(function(spot) { spot.p.home = { x: spot.x, y: spot.y }; });
  settleAll();
}

function layoutFree(w, h, wide) {
  const was = view;
  tray = wide ? { x: w * 0.79, y: 10, w: w * 0.21 - 10, h: h - 20 } : { x: 10, y: h * 0.8, w: w - 20, h: h * 0.2 - 10 };
  let u = Math.min(w, h) * 0.125;
  let spots = packTray(freeStock, tray, u, false);
  while (!spots && u > 12) {
    u *= 0.97;
    spots = packTray(freeStock, tray, u, false);
  }
  // The buttons sit on the table, clear of a tray along the bottom.
  freeButtonsEl.style.bottom = wide ? '' : h - tray.y + 12 + 'px';
  const room = wide ? { w: tray.x, h: h } : { w: w, h: tray.y };
  view = { u: u, x: room.w / 2, y: room.h / 2 };
  spots.forEach(function(spot) {
    spot.p.x = spot.x;
    spot.p.y = spot.y;
  });
  pieces.forEach(function(p) {
    if (!p.seat) p.seat = placeAt(p, [(p.x - was.x) / was.u, (p.y - was.y) / was.u]);
  });
  settleAll();
}

const freeStock = FREE_SHAPES.map(function(shape, i) {
  return makePiece(shape[0], shape[1], false, FREE_COLORS[(i * 2 + 1) % FREE_COLORS.length]);
});

// After the table changes size, everything goes straight to its new spot.
function settleAll() {
  pieces.forEach(function(p) {
    const to = restingSpot(p);
    if (!to || p.wait > 0 || p === (held && held.p)) return;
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

// A wooden click, a step higher for each piece that has gone in.
function playClick(step) {
  audio.whenRunning(function(ctx) {
    const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    const at = ctx.currentTime;
    [[190, 0.05, 0.22, 'triangle'], [notes[step % notes.length], 0.32, 0.1, 'sine'], [notes[step % notes.length] * 2, 0.2, 0.03, 'sine']].forEach(function(t) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = t[3];
      osc.frequency.value = t[0];
      gain.gain.setValueAtTime(t[2], at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + t[1]);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + t[1] + 0.02);
    });
  });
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

function tracePolygon(ctx, points) {
  ctx.beginPath();
  points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
  ctx.closePath();
}

// The same shape, every edge moved in by `by`.
function shrunk(points, by) {
  const turn = areaOf(points) < 0 ? -1 : 1;
  const n = points.length;
  const lines = points.map(function(p, i) {
    const q = points[(i + 1) % n];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / long * turn;
    const ny = (q[0] - p[0]) / long * turn;
    return { x: p[0] + nx * by, y: p[1] + ny * by, dx: q[0] - p[0], dy: q[1] - p[1], nx: nx, ny: ny };
  });
  return {
    normals: lines,
    points: lines.map(function(b, i) {
      const a = lines[(i + n - 1) % n];
      const cross = a.dx * b.dy - a.dy * b.dx;
      if (Math.abs(cross) < 1e-6) return [b.x, b.y];
      const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / cross;
      return [a.x + a.dx * t, a.y + a.dy * t];
    })
  };
}

// A chunky painted block, lit from the top left whichever way it is turned.
function drawPiece(ctx, p, u) {
  const points = drawnCorners(p, u);
  const drop = 3 + p.lift * 15 + p.hop * 10;
  ctx.fillStyle = 'rgba(20, 40, 60, ' + (0.24 - p.lift * 0.07) + ')';
  ctx.lineJoin = 'round';
  tracePolygon(ctx, points.map(function(q) { return [q[0] + drop * 0.45, q[1] + drop]; }));
  ctx.fill();

  if (p.glow > 0) {
    ctx.strokeStyle = 'rgba(255, 235, 59, ' + Math.min(1, p.glow) + ')';
    ctx.lineWidth = u * 0.2;
    tracePolygon(ctx, points);
    ctx.stroke();
  }

  tracePolygon(ctx, points);
  ctx.fillStyle = p.color;
  ctx.fill();
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(1.5, u * 0.03);
  ctx.stroke();
  const inner = shrunk(points, u * 0.085);
  points.forEach(function(a, i) {
    const b = points[(i + 1) % points.length];
    const light = (inner.normals[i].nx * 0.55 + inner.normals[i].ny * 0.83);
    ctx.fillStyle = light > 0 ? 'rgba(255, 255, 255, ' + light * 0.5 + ')' : 'rgba(0, 0, 0, ' + -light * 0.24 + ')';
    tracePolygon(ctx, [a, b, inner.points[(i + 1) % points.length], inner.points[i]]);
    ctx.fill();
  });
  const box = boxAround([points]);
  const shine = ctx.createLinearGradient(box.x, box.y, box.x + box.w * 0.7, box.y + box.h);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  shine.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
  shine.addColorStop(1, 'rgba(0, 0, 0, 0.06)');
  ctx.fillStyle = shine;
  tracePolygon(ctx, inner.points);
  ctx.fill();

  if (p.parked && needsTurning(p)) drawTurnArrow(ctx, p.x, p.y, u * 0.2);
}

function needsTurning(p) {
  return mode === 'puzzle' && puzzle.level.turned > 0 && !p.seat;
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

function drawRounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTable(ctx, w, h) {
  const night = nightQuery.matches;
  const cloth = SEASON.table;
  if (cloth) {
    SEASON.cover(ctx, w, h);
  } else {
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
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2.5, u * 0.04);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = night ? '#4d6b70' : '#90a4ae';
      ctx.fill();
      ctx.strokeStyle = outline === 'plain' ? (night ? '#a7bfc3' : '#ffffff') : ctx.fillStyle;
      ctx.lineWidth = outline === 'plain' ? Math.max(2.5, u * 0.045) : 1.5;
      ctx.stroke();
    }
  });
  shapes.forEach(function(shape, i) {
    const glow = puzzle.glow[i];
    if (glow <= 0) return;
    tracePolygon(ctx, shape);
    ctx.fillStyle = 'rgba(255, 241, 118, ' + Math.min(0.75, glow * 0.75) + ')';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 179, 0, ' + Math.min(1, glow) + ')';
    ctx.lineWidth = u * 0.07;
    ctx.stroke();
  });
  ctx.restore();
}

function drawFrame(ctx, w, h, dt) {
  const watching = alive.isOn();
  const busy = stepTable(dt);
  if (watching && curtain === 0) {
    if (!alive.isOpen()) {
      drawTable(ctx, w, h);
      if (mode === 'freeplay') freeStock.forEach(function(p) { drawPiece(ctx, p, view.u); });
    }
  } else {
    drawTable(ctx, w, h);
    if (mode === 'puzzle') drawSlots(ctx);
    else freeStock.forEach(function(p) { drawPiece(ctx, p, view.u); });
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
  let busy = sparks.length > 0 || held != null;
  if (puzzle && mode === 'puzzle') {
    puzzle.age += dt;
    if (puzzle.age < 1) busy = true;
    puzzle.glow = puzzle.glow.map(function(g, i) {
      const near = held && held.near === i ? 1 : 0;
      if (g > 0 || near) busy = true;
      return near ? toward(g, 1, dt, 16) : Math.max(0, g - dt * 0.8);
    });
  }
  pieces.concat(mode === 'freeplay' ? freeStock : []).forEach(function(p) {
    if (p.wait > 0) {
      p.wait -= dt;
      busy = true;
      return;
    }
    const mine = held && held.p === p;
    const to = mine ? { x: held.x + held.dx, y: held.y + held.dy - held.lift * p.lift } : (freeStock.indexOf(p) >= 0 ? null : restingSpot(p));
    if (to) {
      const x = toward(p.x, to.x, dt, mine ? 30 : p.pace);
      const lean = mine ? Math.max(-9, Math.min(9, (x - p.x) / dt * 0.012)) : 0;
      if (Math.hypot(to.x - p.x, to.y - p.y) > 0.3) busy = true;
      p.x = x;
      p.y = toward(p.y, to.y, dt, mine ? 30 : p.pace);
      p.tilt = toward(p.tilt, lean, dt, 12);
    }
    p.lift = toward(p.lift, mine ? 1 : p.parked ? 0.25 : 0, dt, 16);
    // Turning is a spring, so a turn overshoots a little and clicks back.
    const want = p.turn * 45;
    p.spin = ((p.spin || 0) + (want - p.angle) * dt * 420) * Math.exp(-dt * 19);
    p.angle += p.spin * dt;
    p.side = toward(p.side, p.flip ? -1 : 1, dt, 13);
    p.shake = Math.max(0, p.shake - dt * 2.2);
    p.glow = Math.max(0, p.glow - dt * 0.8);
    if (p.hopping > 0) {
      p.hopping = Math.max(0, p.hopping - dt / 0.38);
      p.hop = Math.sin(p.hopping * Math.PI);
    }
    if (p.lift > 0.01 && !p.parked || p.shake > 0 || p.glow > 0 || p.hop > 0.01 || Math.abs(want - p.angle) > 0.2 || Math.abs(Math.abs(p.side) - 1) > 0.01) busy = true;
  });
  sparks = sparks.filter(function(s) {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    return s.age < 0.6;
  });
  return busy;
}

// ---- Puzzles --------------------------------------------------------------------------------

function dealPuzzle() {
  roundSerial += 1;
  const rung = ladder.getRung();
  const level = TANGRAM_LEVELS[rung];
  const key = pickTangram(rung, lastKey);
  lastKey = key;
  const figure = TANGRAM_FIGURES.find(function(f) { return f.key === key; });
  const places = figurePlaces(figure);
  const shapes = places.map(tanCorners);
  const used = {};
  puzzle = {
    figure: figure, level: level, places: places, shapes: shapes, box: boxAround(shapes),
    glow: places.map(function() { return 0; }), age: 0, misses: 0, hinted: false, done: false, seated: 0
  };
  pieces = places.map(function(place) {
    used[place.piece] = (used[place.piece] || 0) + 1;
    return makePiece(place.piece, place.turn, place.flip, PIECE_COLORS[place.piece][used[place.piece] - 1]);
  });
  // Some start turned away from every place of their shape.
  shuffled(pieces).slice(0, level.turned).forEach(function(p) {
    const taps = 1 + Math.floor(Math.random() * (p.piece === 'Q' ? 1 : 3));
    for (let i = 0; i < taps; i++) turnPiece(p);
    p.taps = 0;
    while (level.outline === 'plain' && places.some(function(place) { return liesLike(p, place); }) && p.piece !== 'Q') turnPiece(p);
    p.taps = 0;
    p.angle = p.turn * 45;
    p.side = p.flip ? -1 : 1;
  });
  const slots = pieces.slice();
  // The tray is dealt in any order; the places keep theirs.
  pieces = shuffled(slots);
  board.start();
  const size = board.size();
  layout(size.w, size.h);
  pieces = slots;
  pieces.forEach(function(p, i) {
    p.wait = 0.25 + i * 0.07;
    p.x = p.home.x;
    p.y = size.h + 160;
  });
  nameEl.classList.remove('is-shown');
  const serial = roundSerial;
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (serial === roundSerial && !session.isSessionEnded()) speakText('Can you make a ' + figure.name + '?', { rate: 0.9 });
  }, 650);
  hint.reset(12000);
  board.wake();
}

function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}

function turnPiece(p) {
  const next = turnedOnce(p, p.taps);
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
  return puzzle.shapes.some(function(shape) { return distanceTo(shape.map(toPx), view.x + middle[0] * u, view.y + middle[1] * u) < u * 0.3; });
}

// Tries to settle a piece where it is. Returns 'in', 'turn' (right spot, wrong
// way round), 'no' (over the picture, and it doesn't fit) or 'away'.
function trySeat(p, middle) {
  if (puzzle.level.outline === 'whole') {
    const place = seatInWhole(p, middle, puzzle.places, seatedShapes(p), CORNER_REACH);
    if (place) {
      p.seat = place;
      p.slot = null;
      return 'in';
    }
    return isOverPicture(middle) ? 'turn' : 'away';
  }
  const near = nearestPlace(p, middle, freePlaces(), PULL_REACH);
  if (!near) return isOverPicture(middle) ? 'no' : 'away';
  const place = puzzle.places[near.index];
  if (puzzle.level.turned > 0 && !liesLike(p, place)) return 'turn';
  if (!liesLike(p, place)) lieLike(p, place);
  p.seat = place;
  p.slot = near.index;
  return 'in';
}

// Early on the board turns a piece for her as it pulls it in, the short way round.
function lieLike(p, place) {
  const now = p.turn;
  let best = null;
  for (let turn = now - 7; turn <= now + 7; turn++) {
    [false, true].forEach(function(flip) {
      if (!liesLike({ piece: p.piece, turn: turn, flip: flip }, place)) return;
      const cost = Math.abs(turn - now) + (flip === p.flip ? 0 : 4);
      if (!best || cost < best.cost) best = { turn: turn, flip: flip, cost: cost };
    });
  }
  p.turn = best.turn;
  p.flip = best.flip;
}

function settlePiece(p, middle) {
  const result = trySeat(p, middle);
  p.parked = false;
  if (result === 'in') {
    p.pace = 24;
    const count = pieces.filter(function(q) { return q.seat; }).length;
    playClick(count - 1);
    sparkleAround(tanCorners(p.seat).map(toPx), p.color);
    pieces.forEach(function(q) {
      if (q !== p && q.seat) q.hopping = 0.6;
    });
    hint.reset();
    if (count === pieces.length) finishPuzzle();
    return;
  }
  p.pace = 9;
  if (result === 'turn') {
    // Close: it waits there for her to turn it.
    p.parked = middle;
    p.shake = 0.5;
    audio.playSoftTone();
    puzzle.misses += puzzle.level.outline === 'whole' ? 0.5 : 0;
    if (!toldToTurn) {
      toldToTurn = true;
      speakText('Tap it to turn it!', { rate: 0.9 });
    }
    hint.poke();
    return;
  }
  if (result === 'no') {
    p.shake = 1;
    puzzle.misses += 1;
    audio.playBump();
    hint.registerMiss();
    return;
  }
  hint.poke();
}

function finishPuzzle() {
  puzzle.done = true;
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
    speakText('You made a ' + figure.name + '!', { rate: 0.9 });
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
    const mine = pieces.find(function(p) { return p.seat && distanceTo(tanCorners(p.seat), m[0], m[1]) === 0; }) || pieces[i];
    return { points: shape, fill: mine.color, coat: figure.pieces[i][6], on: i };
  });
  const details = (figure.details || []).map(function(part) { return Object.assign({ detail: true }, part); });
  return Object.assign({}, figure, { box: puzzle.box, parts: parts.concat(details) });
}

function endShow() {
  curtain = 1;
  nameEl.classList.remove('is-shown');
  if (mode === 'puzzle') dealPuzzle();
  else updateFreeButtons();
}

function pieceName(p) {
  return TANS[p.piece].name;
}

function showHint(speak) {
  puzzle.hinted = true;
  const waiting = pieces.filter(function(p) { return !p.seat; });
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
        stuck.glow = 1.6;
        stuck.shake = 0.8;
        if (speak) speakText('Try moving this one!', { rate: 0.9 });
        board.wake();
      }
      return;
    }
  } else {
    p = waiting.find(function(q) { return q.parked; }) || waiting[0];
    const free = freePlaces().filter(function(f) { return f.place.piece === p.piece; });
    const lying = free.find(function(f) { return liesLike(p, f.place); }) || free[0];
    slot = lying.index;
  }
  p.glow = 1.6;
  p.hopping = 1;
  puzzle.glow[slot] = 1.4;
  if (speak) {
    const turn = puzzle.level.turned > 0 && !liesLike(p, puzzle.places[slot]);
    speakText(turn ? 'Tap the ' + pieceName(p) + ' to turn it!' : 'Put the ' + pieceName(p) + ' here!', { rate: 0.9 });
  }
  board.wake();
}

// ---- Free Play ----------------------------------------------------------------------------------

function settleFree(p, middle) {
  const others = seatedShapes(p);
  const corners = [].concat.apply([], others);
  const place = snapToCorners(p, middle, corners, FREE_REACH, function(shape) { return isClearOf(shape, others); });
  p.seat = place || placeAt(p, middle);
  p.pace = 22;
  if (place) {
    playClick(pieces.length % 8);
    sparkleAround(tanCorners(place).map(toPx), p.color);
  } else {
    audio.playStep();
  }
  updateFreeButtons();
}

function updateFreeButtons() {
  freeButtonsEl.hidden = mode !== 'freeplay' || isShowing();
  wakeBtn.disabled = pieces.length < 2;
  clearBtn.disabled = pieces.length === 0;
  wakeBtn.classList.toggle('is-ready', pieces.length > 2);
}

// True while a picture is up and about. Once its scene is closing, the table
// behind it is already hers again.
function isShowing() {
  return alive.isOn() && curtain === 0;
}

function smilePath(x, y, half) {
  const at = function(px, py) { return px.toFixed(3) + ' ' + py.toFixed(3); };
  return 'M' + at(x - half, y) + ' Q' + at(x, y + half) + ' ' + at(x + half, y);
}

// Whatever she built gets a face, joints that waggle, and something to do.
function wakeFree() {
  if (isShowing() || pieces.length < 2 || session.isSessionEnded()) return;
  curtain = 0;
  const shapes = pieces.map(function(p) { return tanCorners(p.seat); });
  const box = boxAround(shapes);
  const middle = [box.x + box.w / 2, box.y + box.h / 2];
  const middles = shapes.map(middleOf);
  // The face goes on the highest piece with room for it.
  let face = 0;
  shapes.forEach(function(shape, i) {
    const score = function(k) { return middles[k][1] - Math.sqrt(Math.abs(areaOf(shapes[k]))) * 0.7; };
    if (score(i) < score(face)) face = i;
  });
  const roomForEyes = Math.sqrt(Math.abs(areaOf(shapes[face])));
  const r = Math.min(0.26, roomForEyes * 0.19);
  const at = middles[face];
  const bones = shapes.map(function(shape, i) {
    if (i === face || Math.abs(areaOf(shape)) > 1.5) return null;
    const joint = shape.slice().sort(function(a, b) {
      return Math.hypot(a[0] - middle[0], a[1] - middle[1]) - Math.hypot(b[0] - middle[0], b[1] - middle[1]);
    })[0];
    return { at: joint, on: [i], swing: 9 + Math.random() * 7, hz: 1 + Math.random() * 0.6, phase: i };
  }).filter(Boolean);
  const choices = FREE_ACTS[box.w > box.h * 1.15 ? 'wide' : 'tall'];
  const pick = choices[Math.floor(Math.random() * choices.length)];
  session.mutateStats(function(stats) { stats.freeWoken += 1; });
  audio.playFanfare();
  speakText('Wow! It woke up!', { rate: 0.95 });
  alive.start({
    name: 'friend', act: pick[0], place: pick[1], faces: at[0] >= middle[0] ? 1 : -1, sound: 'tweet', box: box, bones: bones,
    parts: shapes.map(function(shape, i) { return { points: shape, fill: pieces[i].color, coat: pieces[i].color, on: i }; }).concat([
      { detail: true, on: face, d: smilePath(at[0], at[1] + r * 1.15, r * 0.7), line: '#263238', w: 1.1 }
    ]),
    eyes: [{ at: [at[0] - r * 1.05, at[1] - r * 0.3], r: r, on: face }, { at: [at[0] + r * 1.05, at[1] - r * 0.3], r: r, on: face }]
  }, { x: view.x, y: view.y, scale: view.u });
  updateFreeButtons();
  board.wake();
}

function clearFree() {
  if (isShowing()) return;
  pieces = [];
  alive.sound('whoosh');
  updateFreeButtons();
  board.wake();
}

function isOverTray(x, y) {
  return x > tray.x && y > tray.y && x < tray.x + tray.w && y < tray.y + tray.h;
}

// ---- Her hands -------------------------------------------------------------------------------------

function onDown(event) {
  if (session.isSessionEnded() || held) return;
  event.preventDefault();
  const at = board.at(event);
  if (isShowing()) {
    alive.poke(at.x, at.y);
    return;
  }
  if (mode === 'puzzle' && (!puzzle || puzzle.done)) return;
  let p = pieceAt(at.x, at.y);
  let isNew = false;
  if (!p && mode === 'freeplay') {
    const stock = freeStock.slice().sort(function(a, b) {
      return distanceTo(drawnCorners(a, view.u), at.x, at.y) - distanceTo(drawnCorners(b, view.u), at.x, at.y);
    })[0];
    if (distanceTo(drawnCorners(stock, view.u), at.x, at.y) > 24 || pieces.length >= MOST_FREE_PIECES) return;
    p = makePiece(stock.piece, stock.turn, stock.flip, stock.color);
    p.x = stock.x;
    p.y = stock.y;
    pieces.push(p);
    isNew = true;
    stock.color = FREE_COLORS[(FREE_COLORS.indexOf(stock.color) + 3) % FREE_COLORS.length];
    stock.hopping = 1;
  }
  if (!p) {
    hint.poke();
    return;
  }
  if (p.wait > 0) return;
  held = {
    id: event.pointerId, p: p, x: at.x, y: at.y, x0: at.x, y0: at.y, dx: p.x - at.x, dy: p.y - at.y,
    lift: event.pointerType === 'touch' ? TOUCH_LIFT_PX : 0, moved: false, isNew: isNew, near: -1, was: p.seat, wasParked: p.parked
  };
  dropIntro();
  board.wake();
}

function onMove(event) {
  if (!held || event.pointerId !== held.id) return;
  const at = board.at(event);
  held.x = at.x;
  held.y = at.y;
  if (!held.moved && Math.hypot(at.x - held.x0, at.y - held.y0) < TAP_SLACK_PX) return;
  const p = held.p;
  if (!held.moved) {
    held.moved = true;
    p.seat = null;
    p.slot = null;
    p.parked = false;
    alive.sound('pop');
    // Last in the list is drawn on top.
    if (mode === 'freeplay') pieces.push(pieces.splice(pieces.indexOf(p), 1)[0]);
  }
  if (mode === 'puzzle' && puzzle.level.outline !== 'whole') {
    const near = nearestPlace(p, toUnits(at.x + held.dx, at.y + held.dy - held.lift), freePlaces(), PULL_REACH);
    held.near = near ? near.index : -1;
  }
}

function onUp(event) {
  if (!held || event.pointerId !== held.id) return;
  const was = held;
  const p = held.p;
  held = null;
  const spot = { x: was.x + was.dx, y: was.y + was.dy - was.lift };
  const middle = toUnits(spot.x, spot.y);
  if (!was.moved) {
    tapPiece(p, was);
  } else if (mode === 'puzzle') {
    settlePiece(p, middle);
  } else if (isOverTray(spot.x, spot.y)) {
    pieces.splice(pieces.indexOf(p), 1);
    alive.sound('pop');
    updateFreeButtons();
  } else {
    settleFree(p, middle);
  }
  board.wake();
}

function tapPiece(p, was) {
  if (mode === 'freeplay') {
    if (was.isNew) {
      // A tap on the tray puts one out on the table.
      settleFree(p, [(Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2]);
      speakText(pieceName(p), { rate: 0.95 });
      return;
    }
    const middle = placeMiddle(p.seat);
    turnPiece(p);
    p.seat = placeAt(p, middle);
    p.hopping = 1;
    audio.playStep();
    return;
  }
  p.hopping = 1;
  if (puzzle.level.turned === 0) {
    speakText(pieceName(p), { rate: 0.95 });
    freePlaces().forEach(function(f) { if (f.place.piece === p.piece) puzzle.glow[f.index] = 0.9; });
    hint.poke();
    return;
  }
  const middle = p.seat ? placeMiddle(p.seat) : p.parked;
  p.seat = null;
  p.slot = null;
  turnPiece(p);
  audio.playStep();
  hint.poke();
  if (!middle) return;
  // It was waiting over the picture: maybe now it fits.
  const result = trySeat(p, middle);
  if (result === 'in') settlePiece(p, middle);
  else p.parked = middle;
}

// ---- Coming and going ----------------------------------------------------------------------------------

function dropIntro() {
  if (introTimer == null) return;
  clearTimeout(introTimer);
  introTimer = null;
}

function dropTimers() {
  dropIntro();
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
  held = null;
  curtain = 0;
  sparks = [];
  nameEl.classList.remove('is-shown');
}

function setMode(next) {
  if (session.isSessionEnded()) return;
  stopTangram();
  mode = next;
  rememberSessionMode(TANGRAM_SESSION_KEY, mode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) {
    if (mode === 'puzzle') stats.usedPuzzle = true;
    else stats.usedFreeplay = true;
  });
  pieces = [];
  updateFreeButtons();
  if (mode === 'puzzle') {
    dealPuzzle();
    return;
  }
  puzzle = null;
  board.start();
  const size = board.size();
  layout(size.w, size.h);
  updateFreeButtons();
  board.wake();
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (!session.isSessionEnded()) speakText('Build something, then wake it up!', { rate: 0.9 });
  }, 420);
}

function startTangram() {
  if (session.isSessionEnded()) return;
  setMode(readSessionMode(TANGRAM_SESSION_KEY, 'freeplay') === 'puzzle' ? 'puzzle' : 'freeplay');
}

canvasEl.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
wakeBtn.addEventListener('click', function() {
  wakeFree();
  wakeBtn.blur();
});
clearBtn.addEventListener('click', function() {
  clearFree();
  clearBtn.blur();
});
document.querySelectorAll('.mode-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.dataset.mode !== mode) setMode(btn.dataset.mode);
    btn.blur();
  });
});

initGamePage({
  session: session,
  stop: stopTangram,
  start: startTangram,
  onResume: startTangram
});
