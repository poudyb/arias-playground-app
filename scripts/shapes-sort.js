const sortViewEl = document.getElementById('view-sort');
const sortCanvasEl = document.getElementById('sort-canvas');
const sortPaintEl = document.getElementById('sort-paint');

const SORT_LADDER_KEY = 'ariaShapeSortLadder';
const SORT_PITCH_X = 1.62;
const SORT_PITCH_Y = 1.58;
const SORT_LID_MARGIN = 0.4;
const SORT_SLANT_X = 0.26;
const SORT_SLANT_Y = 0.9;
const SORT_TALL = 1.1;
const SORT_LID_THICK = 0.17;
const SORT_LID_LIP = 0.06;
const SORT_WALL = 0.13;
const SORT_DROP_DEPTH = 0.48;
const SORT_BLOCK_DEPTH = 0.13;
const SORT_DEEP = '#2b190d';
const SORT_TRAY_PITCH = 1.5;
const SORT_TRAY_APART = 0.6;
const SORT_GAP = 0.35;
const SORT_GAP_PX = 16;
const SORT_TAP_SLACK_PX = 9;
const SORT_TOUCH_LIFT_PX = 34;
const SORT_GRAB_PX = 22;
const SORT_SINK_SECONDS = 0.36;
const SORT_BUMP_SECONDS = 0.5;
const SORT_JUMP_SECONDS = 0.6;
const SORT_JUMP_GAP = 0.14;
const SORT_DANCE_GAP = 0.2;
const SORT_LEAP_SECONDS = 0.42;
const SORT_ALIVE_LINGER = 2.6;
const SORT_POKE_MORE = 2.5;
const SORT_ALIVE_MOST = 15;
const SORT_LID_SWING = 0.9;
const SORT_LID_OVERSHOOT = 1.06;
const SORT_LID_OPEN_SECONDS = 0.7;
const SORT_LID_CLOSE_SECONDS = 0.34;
const SORT_OUT_OF_BOX = 0.3;
const SORT_BACK_SECONDS = 0.5;
const SORT_BACK_GAP = 0.16;
const SORT_ARC_CEILING = 1.05;
const SORT_DEAL_AFTER_CLOSE_MS = 450;
const SORT_NIGHT_SHADE = '#1a1440';
const SORT_TOUCHED_GLOW = 0.6;
const SORT_KNOCKED_WIGGLE = 0.4;

let sortBoard = null;
let sortBlocks = [];
let sortUnit = 80;
let sortBox = null;
let sortTray = { x: 0, y: 0, w: 0, h: 0 };
let sortHeld = null;
let sortSerial = 0;
let sortTimers = [];
let sortWiggle = 0;
let sortLastTried = null;
let sortAlive = null;
let sortAliveSound = null;

const sortNight = window.matchMedia('(prefers-color-scheme: dark)');

const sortLadder = createLadderProgression({
  storageKey: SORT_LADDER_KEY,
  rungs: SORT_LEVELS.length,
  promoteAfter: 2,
  demoteAfter: 2
});

const sortStage = createPlayCanvas(sortCanvasEl, {
  onResize: layoutSort,
  onFrame: drawSortFrame
});

const sortHint = createHintNudge({
  idleMs: 20000,
  flashEveryMs: 8000,
  onFlash: showSortHint,
  isActive: function() {
    return sortBoard != null && !sortBoard.done && !sortHeld && !session.isSessionEnded();
  }
});

function sortRoundKey() {
  return MODE_SESSION_KEY + ':sort';
}

function sortSaveRound() {
  if (!sortBoard || sortBoard.done) {
    saveRoundState(sortRoundKey(), null);
    return;
  }
  saveRoundState(sortRoundKey(), {
    rung: sortBoard.rung,
    holes: sortBoard.holes.map(function(hole) { return { key: hole.key, kind: hole.kind, turn: hole.turn }; }),
    seated: sortBoard.holes.map(function(hole, i) { return hole.filled ? i : -1; }).filter(function(i) { return i >= 0; }),
    misses: sortBoard.misses,
    hinted: sortBoard.hinted
  });
}

function sortLater(ms, fn) {
  const serial = sortSerial;
  const id = window.setTimeout(function() {
    sortTimers = sortTimers.filter(function(t) { return t !== id; });
    if (serial === sortSerial && !session.isSessionEnded()) fn();
  }, ms);
  sortTimers.push(id);
}

function makeSortBlock(hole, index) {
  const item = shapeForKey(hole.key);
  return {
    item: item, kind: hole.kind, hole: index, color: item.color,
    x: 0, y: 0, home: { x: 0, y: 0 }, angle: 0, turnTo: 0,
    lift: 0, tilt: 0, shake: 0, hop: 0, hopping: 0, glow: 0, wait: 0, pace: 13,
    seated: false, sink: 0, sinking: false, bumpAt: null, bumpFor: 0, alive: null
  };
}

function setUpSortBoard(dealt, seated) {
  const level = SORT_LEVELS[dealt.rung];
  sortBoard = {
    rung: dealt.rung, level: level, misses: dealt.misses || 0, hinted: !!dealt.hinted, done: false,
    holes: dealt.holes.map(function(hole, i) {
      return { key: hole.key, kind: hole.kind, turn: hole.turn, x: 0, y: 0, filled: seated.indexOf(i) >= 0, glow: 0 };
    }),
    split: [dealt.holes.length]
  };
  sortBlocks = sortBoard.holes.map(makeSortBlock);
  sortBlocks.forEach(function(block) {
    if (!sortBoard.holes[block.hole].filled) return;
    block.seated = true;
    block.sink = 1;
    block.angle = fitTurn(block.kind, sortBoard.holes[block.hole].turn);
    block.turnTo = block.angle;
  });
  sortLastTried = null;
  sortWiggle = 0;
  sortAlive = null;
}

function dealSort() {
  sortSerial += 1;
  setUpSortBoard(dealSortBoard(sortLadder.getRung(), SHAPES), []);
  sortSaveRound();
  sortStage.start();
  const size = sortStage.size();
  layoutSort(size.w, size.h);
  sortBlocks.forEach(function(block, i) {
    block.wait = 0.25 + i * 0.08;
    block.x = block.home.x;
    block.y = size.h + 160;
  });
  sortLater(650, function() { speakText('Put the blocks in the box!', { rate: 0.9 }); });
  sortHint.reset(12000);
  sortStage.wake();
}

function enterSort() {
  if (session.isSessionEnded()) return;
  if (sortBoard && !sortBoard.done) {
    sortStage.start();
    const size = sortStage.size();
    layoutSort(size.w, size.h);
    sortHint.reset();
    sortStage.wake();
    return;
  }
  const saved = restoreSortBoard(loadRoundState(sortRoundKey()), SHAPES);
  if (!saved) {
    dealSort();
    return;
  }
  sortSerial += 1;
  setUpSortBoard(saved, saved.seated);
  sortStage.start();
  const size = sortStage.size();
  layoutSort(size.w, size.h);
  sortHint.reset();
  sortStage.wake();
}

function stopSort() {
  sortSerial += 1;
  sortTimers.forEach(function(id) { clearTimeout(id); });
  sortTimers = [];
  sortHint.stop();
  sortStage.stop();
  sortHeld = null;
  sortAlive = null;
  sortBlocks.forEach(function(block) {
    if (block.sinking) settleSortBlock(block);
    block.bumpAt = null;
    block.bumpFor = 0;
    block.wait = 0;
  });
  if (sortBoard?.done) sortBoard = null;
}

function sortLidRise(depth, thick) {
  const angle = SORT_LID_SWING * SORT_LID_OVERSHOOT;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return Math.max(0, depth * (SORT_SLANT_Y * s - c) + thick * (s + SORT_SLANT_Y * c - SORT_SLANT_Y));
}

function sortFit(w, h, split, trayRows, share) {
  const n = sortBoard.holes.length;
  const pad = 10;
  const boxH = (h - pad * 2) * share;
  const trayH = h - pad * 2 - boxH;
  const cols = Math.max.apply(null, split);
  const deep = split.length * SORT_PITCH_Y + SORT_LID_MARGIN;
  const across = cols * SORT_PITCH_X + SORT_LID_MARGIN * 2 + SORT_LID_LIP + SORT_SLANT_X * SORT_TALL;
  const tall = sortLidRise(deep + SORT_LID_LIP, SORT_LID_THICK) + deep + SORT_SLANT_Y * SORT_TALL;
  const uBox = Math.min((w - pad * 2) / across, boxH / tall);
  const trayCols = Math.ceil(n / trayRows);
  const uTray = Math.min(
    (w - pad * 2) / (trayCols * SORT_TRAY_PITCH + 0.3),
    (trayH - SORT_GAP_PX) / (trayRows * 1.42 + 0.2),
    trayH / (trayRows * 1.42 + 0.2 + SORT_GAP)
  );
  return { u: Math.min(uBox, uTray, Math.min(w, h) * 0.2), split: split, trayRows: trayRows, boxH: boxH, trayH: trayH, pad: pad };
}

function layoutSort(w, h) {
  if (!sortBoard || !w || !h) return;
  const n = sortBoard.holes.length;
  let best = null;
  SORT_ROW_SPLITS[n].forEach(function(split) {
    (n <= 3 ? [1] : [1, 2]).forEach(function(trayRows) {
      for (let share = 0.5; share <= 0.661; share += 0.02) {
        const fit = sortFit(w, h, split, trayRows, share);
        if (!best || fit.u > best.u + 0.5) best = fit;
      }
    });
  });
  const u = best.u;
  sortUnit = u;
  sortBoard.split = best.split;
  const cols = Math.max.apply(null, best.split);
  const wide = (cols * SORT_PITCH_X + SORT_LID_MARGIN * 2) * u;
  const deep = (best.split.length * SORT_PITCH_Y + SORT_LID_MARGIN) * u;
  const tall = SORT_TALL * u;
  const lip = SORT_LID_LIP * u;
  const rise = sortLidRise(deep + lip, SORT_LID_THICK * u);
  const gap = Math.max(SORT_GAP_PX, u * SORT_GAP);
  const trayH = Math.min(best.trayH - gap, (best.trayRows * 1.45 + 0.5) * u);
  const used = rise + deep + SORT_SLANT_Y * tall + gap + trayH;
  const boxTop = Math.max(best.pad, (h - used) / 2) + rise;
  const across = wide + lip + SORT_SLANT_X * tall;
  const left = w / 2 - across / 2 + lip;
  sortBox = {
    x: w / 2 - across / 2, y: boxTop, w: across, h: deep + SORT_SLANT_Y * tall, rise: rise,
    ox: left, oy: boxTop + deep, bottom: boxTop + deep + SORT_SLANT_Y * tall, wide: wide, deep: deep, tall: tall,
    lid: SORT_LID_THICK * u, lip: lip, wall: SORT_WALL * u, drop: SORT_DROP_DEPTH * u, floor: tall - (SORT_DROP_DEPTH + SORT_BLOCK_DEPTH) * u
  };
  let at = 0;
  best.split.forEach(function(count, row) {
    for (let i = 0; i < count; i++) {
      const hole = sortBoard.holes[at + i];
      hole.cx = wide / 2 + (i - (count - 1) / 2) * SORT_PITCH_X * u;
      hole.cz = deep - (SORT_LID_MARGIN / 2 + (row + 0.5) * SORT_PITCH_Y) * u;
      const spot = sortAt(hole.cx, tall, hole.cz);
      hole.x = spot[0];
      hole.y = spot[1];
    }
    at += count;
  });

  const trayTop = sortBox.bottom + gap;
  const trayCols = Math.ceil(n / best.trayRows);
  const trayW = Math.min(w - best.pad * 2, (trayCols * SORT_TRAY_PITCH + 0.6) * u);
  sortTray = { x: w / 2 - trayW / 2, y: trayTop, w: trayW, h: trayH };
  const slots = [];
  for (let row = 0; row < best.trayRows; row++) {
    const count = row < best.trayRows - 1 ? trayCols : n - trayCols * (best.trayRows - 1);
    const pitch = Math.min(SORT_TRAY_PITCH * 1.25, (trayW / u - 0.3) / count) * u;
    for (let i = 0; i < count; i++) {
      slots.push({ x: w / 2 + (i - (count - 1) / 2) * pitch, y: trayTop + (row + 0.5) * trayH / best.trayRows });
    }
  }
  const orderKey = best.split.join(',') + '/' + best.trayRows;
  if (sortBoard.orderKey !== orderKey) {
    sortBoard.orderKey = orderKey;
    sortBoard.trayOrder = trayOrder(
      sortBoard.holes.map(function(hole) { return hole.x / u; }),
      slots.map(function(slot) { return slot.x / u; }),
      SORT_TRAY_APART
    );
  }
  sortBoard.trayOrder.forEach(function(holeIndex, slot) {
    sortBlocks[holeIndex].home = slots[slot];
  });
  sortBlocks.forEach(function(block) {
    if (block === sortHeld?.block || block.wait > 0) return;
    const to = sortRestingSpot(block);
    block.x = to.x;
    block.y = to.y;
  });
  if (SEASON.restOn) SEASON.restOn(sortCanvasEl, { x: sortAt(0, tall, deep)[0], y: boxTop, w: wide, h: sortBox.h }, u * 0.22);
  paintSortBackdrop(w, h);
}

function sortAt(x, y, z) {
  const below = sortBox.tall - y;
  return [sortBox.ox + x + SORT_SLANT_X * below, sortBox.oy - z + SORT_SLANT_Y * below];
}

function sortRestingSpot(block) {
  if (block.seated || block.sinking) {
    const hole = sortBoard.holes[block.hole];
    return { x: hole.x, y: hole.y };
  }
  if (block.bumpFor > 0) return block.bumpAt;
  return block.home;
}

function sortBlockSize(kind) {
  return SORT_BLOCK_SIZES[kind];
}

function sortHoleOutline(hole, grow) {
  const size = sortBlockSize(hole.kind);
  const u = sortUnit * SORT_HOLE_GROWTH * (grow || 1);
  return shapeOutline(hole.kind, size[0] * u, size[1] * u, hole.turn).map(function(p) { return [hole.x + p[0], hole.y + p[1]]; });
}

function sortFall(sink) {
  const drop = sink / 0.85;
  return sink < 0.85 ? drop * drop : 1 - Math.sin((sink - 0.85) / 0.15 * Math.PI) * 0.08;
}

function sortBlockOutline(block) {
  const size = sortBlockSize(block.kind);
  const fall = sortFall(block.sink) * sortBox.drop;
  const scale = sortUnit * (1 + block.lift * 0.06 + block.hop * 0.05);
  const wobble = Math.sin(block.shake * 22) * block.shake * 9;
  const x = block.x + Math.sin(block.shake * 30) * block.shake * sortUnit * 0.06 + fall * SORT_SLANT_X;
  const leap = block.alive ? block.alive.leap * sortUnit * 0.5 : 0;
  const y = block.y - block.lift * 8 - block.hop * 12 - leap + fall * SORT_SLANT_Y;
  return shapeOutline(block.kind, size[0] * scale, size[1] * scale, block.angle + block.tilt + wobble).map(function(p) { return [x + p[0], y + p[1]]; });
}

function paintSortBackdrop(w, h) {
  const ratio = window.devicePixelRatio || 1;
  sortPaintEl.width = Math.round(w * ratio);
  sortPaintEl.height = Math.round(h * ratio);
  const ctx = sortPaintEl.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const u = sortUnit;
  const b = sortBox;
  const bottom = b.bottom;
  const horizon = b.y + Math.min(b.h - b.tall, b.tall) * 0.5;
  const side = b.x;
  const besideBox = [-1, 1].map(function(way) { return w / 2 + way * (b.w / 2 + side * 0.5); });
  const besideMat = [-1, 1].map(function(way) { return w / 2 + way * (sortTray.w / 2 + u * 0.75); });
  paintGarden(ctx, { left: 0, top: 0, right: w, bottom: h }, sortNight.matches ? 1 : 0, {
    horizon: horizon,
    front: bottom - u * 0.3,
    clouds: [[w * 0.1, horizon * 0.45, u * 0.34], [w * 0.88, horizon * 0.3, u * 0.28]],
    path: null,
    tufts: [[besideBox[0] + u * 0.3, bottom + u * 0.2], [besideBox[1] - u * 0.4, bottom + u * 0.1], [besideMat[0], h - u * 0.6], [besideMat[1], sortTray.y + u * 0.6]],
    flowers: [[besideBox[0] - u * 0.2, bottom + u * 0.35], [besideBox[1] + u * 0.25, bottom + u * 0.3], [besideMat[0] + u * 0.15, sortTray.y + u * 0.5], [besideMat[1] - u * 0.1, h - u * 0.4]],
    blanket: [sortTray.x - u * 0.1, sortTray.y, sortTray.x + sortTray.w + u * 0.1]
  });
}

function redressSort() {
  if (!sortBoard) return;
  const size = sortStage.size();
  paintSortBackdrop(size.w, size.h);
  sortStage.wake();
}

function sortWood(color) {
  return sortNight.matches ? mixHexColors(color, SORT_NIGHT_SHADE, 0.3) : color;
}

function sortLidAngle(lid) {
  const back = lid - 1;
  return SORT_LID_SWING * (1 + 2.2 * back * back * back + 1.2 * back * back);
}

function sortLidBehind(angle) {
  return SORT_SLANT_Y * Math.sin(angle) > Math.cos(angle);
}

function sortLidAt(x, up, back, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const y = sortBox.tall - sortBox.lid + up * c - back * s;
  return [sortBox.ox + x + SORT_SLANT_X * (sortBox.lid - up), sortBox.oy - (sortBox.deep + back * c + up * s) + SORT_SLANT_Y * (sortBox.tall - y)];
}

function traceSortRounded(ctx, points, radii) {
  const n = points.length;
  ctx.beginPath();
  const start = points[n - 1];
  const first = points[0];
  ctx.moveTo((start[0] + first[0]) / 2, (start[1] + first[1]) / 2);
  points.forEach(function(p, i) {
    const next = points[(i + 1) % n];
    ctx.arcTo(p[0], p[1], (p[0] + next[0]) / 2, (p[1] + next[1]) / 2, radii[i]);
  });
  ctx.closePath();
}

function sortSlope(ctx, from, to, stops) {
  const fill = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
  stops.forEach(function(color, i) { fill.addColorStop(i / (stops.length - 1), sortWood(color)); });
  return fill;
}

function drawSortShadow(ctx) {
  const u = sortUnit;
  const b = sortBox;
  const foot = sortAt(b.wide / 2, 0, b.deep / 2);
  ctx.save();
  ctx.translate(foot[0] + u * 0.3, foot[1] + u * 0.14);
  ctx.scale(b.wide * 0.6 + u * 0.2, b.deep * 0.5 + u * 0.3);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, 'rgba(30, 50, 20, 0.4)');
  shade.addColorStop(0.7, 'rgba(30, 50, 20, 0.22)');
  shade.addColorStop(1, 'rgba(30, 50, 20, 0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSortBody(ctx) {
  const u = sortUnit;
  const b = sortBox;
  const top = b.tall - b.lid;
  const round = u * 0.12;
  const line = Math.max(2, u * 0.03);
  drawSortShadow(ctx);
  ctx.lineJoin = 'round';

  const side = [sortAt(b.wide, 0, 0), sortAt(b.wide, 0, b.deep), sortAt(b.wide, top, b.deep), sortAt(b.wide, top, 0)];
  traceSortRounded(ctx, side, [0, round * 0.6, 0, 0]);
  ctx.fillStyle = sortSlope(ctx, side[3], side[0], ['#b8763a', '#93552a']);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(80, 38, 10, 0.3)';
  ctx.lineWidth = Math.max(1.5, u * 0.025);
  ctx.beginPath();
  [1, 2].forEach(function(i) {
    const a = sortAt(b.wide, top * i / 3, 0);
    const z = sortAt(b.wide, top * i / 3, b.deep);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(z[0], z[1]);
  });
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = sortWood('#7a4419');
  ctx.lineWidth = line;
  traceSortRounded(ctx, side, [0, round * 0.6, 0, 0]);
  ctx.stroke();

  const front = [sortAt(0, 0, 0), sortAt(b.wide, 0, 0), sortAt(b.wide, top, 0), sortAt(0, top, 0)];
  traceSortRounded(ctx, front, [round, round, 0, 0]);
  ctx.fillStyle = sortSlope(ctx, front[3], front[0], ['#d08a45', '#a8652c']);
  ctx.fill();
  ctx.save();
  ctx.clip();
  const ends = ctx.createLinearGradient(front[0][0], 0, front[1][0], 0);
  ends.addColorStop(0, 'rgba(60, 25, 5, 0.3)');
  ends.addColorStop(0.07, 'rgba(60, 25, 5, 0)');
  ends.addColorStop(0.95, 'rgba(255, 230, 190, 0)');
  ends.addColorStop(1, 'rgba(255, 230, 190, 0.22)');
  ctx.fillStyle = ends;
  ctx.fillRect(front[0][0], front[3][1], front[1][0] - front[0][0], front[0][1] - front[3][1]);
  ctx.strokeStyle = 'rgba(110, 55, 15, 0.32)';
  ctx.lineWidth = Math.max(1.5, u * 0.025);
  ctx.beginPath();
  [1, 2].forEach(function(i) {
    const y = front[3][1] + (front[0][1] - front[3][1]) * i / 3;
    ctx.moveTo(front[0][0], y);
    ctx.lineTo(front[1][0], y);
  });
  ctx.stroke();
  const under = ctx.createLinearGradient(0, front[3][1], 0, front[3][1] + u * 0.2);
  under.addColorStop(0, 'rgba(50, 20, 0, 0.42)');
  under.addColorStop(1, 'rgba(50, 20, 0, 0)');
  ctx.fillStyle = under;
  ctx.fillRect(front[0][0], front[3][1], front[1][0] - front[0][0], u * 0.2);
  ctx.restore();
  ctx.strokeStyle = sortWood('#7a4419');
  ctx.lineWidth = line;
  traceSortRounded(ctx, front, [round, round, 0, 0]);
  ctx.stroke();
}

function sortLidHoles(angle, up) {
  const g = sortUnit * SORT_HOLE_GROWTH;
  return sortBoard.holes.map(function(hole) {
    const size = sortBlockSize(hole.kind);
    return shapeOutline(hole.kind, size[0] * g, size[1] * g, hole.turn).map(function(p) {
      return sortLidAt(hole.cx + p[0], up, hole.cz - p[1] - sortBox.deep, angle);
    });
  });
}

function drawSortLid(ctx, angle) {
  const u = sortUnit;
  const b = sortBox;
  const t = b.lid;
  const left = -b.lip;
  const right = b.wide + b.lip;
  const front = -(b.deep + b.lip);
  const under = sortLidBehind(angle);
  const up = under ? 0 : t;
  const at = function(x, rise, back) { return sortLidAt(x, rise, back, angle); };
  const line = Math.max(2, u * 0.03);
  const round = u * 0.1;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = sortWood('#8a4f1e');
  ctx.lineWidth = line;

  const end = [at(right, 0, front), at(right, 0, 0), at(right, t, 0), at(right, t, front)];
  tracePolygon(ctx, end);
  ctx.fillStyle = sortWood('#b5733a');
  ctx.fill();
  ctx.stroke();

  const edge = [at(left, 0, front), at(right, 0, front), at(right, t, front), at(left, t, front)];
  traceSortRounded(ctx, edge, [round * 0.5, 0, 0, round * 0.5]);
  ctx.fillStyle = sortSlope(ctx, edge[3], edge[0], ['#e7aa62', '#c27c3a']);
  ctx.fill();
  ctx.stroke();

  const corners = [at(left, up, front), at(right, up, front), at(right, up, 0), at(left, up, 0)];
  const holes = sortLidHoles(angle, up);
  const trace = function() {
    traceSortRounded(ctx, corners, [round, 0, 0, round]);
    holes.forEach(function(points) {
      points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
      ctx.closePath();
    });
  };
  const nearMid = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2];
  const farMid = [(corners[2][0] + corners[3][0]) / 2, (corners[2][1] + corners[3][1]) / 2];
  trace();
  ctx.fillStyle = under ? sortSlope(ctx, farMid, nearMid, ['#a8692f', '#c88b4c']) : sortSlope(ctx, farMid, nearMid, ['#f9d391', '#eab062']);
  ctx.fill('evenodd');
  ctx.save();
  trace();
  ctx.clip('evenodd');
  ctx.strokeStyle = under ? 'rgba(90, 45, 12, 0.18)' : 'rgba(150, 84, 30, 0.16)';
  ctx.lineWidth = Math.max(1.2, u * 0.018);
  for (let i = 1; i < 7; i++) {
    const back = front * i / 7;
    const swing = u * 0.06 * (i % 2 ? 1 : -1);
    const p0 = at(left, up, back);
    const p1 = at(left + (right - left) * 0.3, up, back - swing);
    const p2 = at(left + (right - left) * 0.65, up, back + swing);
    const p3 = at(right, up, back);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    ctx.stroke();
  }
  ctx.restore();
  if (!under) {
    const shine = [at(left + round, up, front + u * 0.05), at(right - u * 0.05, up, front + u * 0.05)];
    ctx.strokeStyle = 'rgba(255, 248, 225, 0.75)';
    ctx.lineWidth = Math.max(2, u * 0.035);
    ctx.beginPath();
    ctx.moveTo(shine[0][0], shine[0][1]);
    ctx.lineTo(shine[1][0], shine[1][1]);
    ctx.stroke();
  }
  ctx.strokeStyle = sortWood('#8a4f1e');
  ctx.lineWidth = line;
  traceSortRounded(ctx, corners, [round, 0, 0, round]);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 35, 10, 0.75)';
  ctx.lineWidth = Math.max(1.5, u * 0.022);
  holes.forEach(function(points) {
    tracePolygon(ctx, points);
    ctx.stroke();
  });
  ctx.restore();
}

function sortOpening() {
  const b = sortBox;
  const top = b.tall - b.lid;
  return [sortAt(b.wall, top, b.wall), sortAt(b.wide - b.wall, top, b.wall), sortAt(b.wide - b.wall, top, b.deep - b.wall), sortAt(b.wall, top, b.deep - b.wall)];
}

function clipSortInside(ctx) {
  const mouth = sortOpening();
  ctx.beginPath();
  ctx.moveTo(mouth[0][0], mouth[0][1]);
  ctx.lineTo(mouth[1][0], mouth[1][1]);
  ctx.lineTo(mouth[2][0], mouth[2][1]);
  ctx.lineTo(mouth[2][0], -sortBox.h * 4);
  ctx.lineTo(mouth[0][0], -sortBox.h * 4);
  ctx.closePath();
  ctx.clip();
}

function drawSortInside(ctx) {
  const u = sortUnit;
  const b = sortBox;
  const top = b.tall - b.lid;
  const low = b.floor;
  const near = b.wall;
  const far = b.deep - b.wall;
  const left = b.wall;
  const right = b.wide - b.wall;
  const mouth = sortOpening();
  ctx.save();
  tracePolygon(ctx, mouth);
  ctx.clip();
  const ground = [sortAt(left, low, near), sortAt(right, low, near), sortAt(right, low, far), sortAt(left, low, far)];
  tracePolygon(ctx, ground);
  ctx.fillStyle = sortSlope(ctx, ground[3], ground[0], ['#6f3f1c', '#93582a']);
  ctx.fill();
  const back = [sortAt(left, low, far), sortAt(right, low, far), sortAt(right, top, far), sortAt(left, top, far)];
  tracePolygon(ctx, back);
  ctx.fillStyle = sortSlope(ctx, back[3], back[0], ['#dca565', '#b1713a']);
  ctx.fill();
  const wall = [sortAt(left, low, near), sortAt(left, low, far), sortAt(left, top, far), sortAt(left, top, near)];
  tracePolygon(ctx, wall);
  ctx.fillStyle = sortSlope(ctx, wall[3], wall[0], ['#a6672f', '#83491f']);
  ctx.fill();
  const shade = ctx.createLinearGradient(ground[0][0], 0, ground[0][0] + u * 0.7, 0);
  shade.addColorStop(0, 'rgba(40, 18, 4, 0.35)');
  shade.addColorStop(1, 'rgba(40, 18, 4, 0)');
  ctx.fillStyle = shade;
  tracePolygon(ctx, ground);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 28, 8, 0.4)';
  ctx.lineWidth = Math.max(1.5, u * 0.022);
  ctx.beginPath();
  ctx.moveTo(ground[0][0], ground[0][1]);
  ctx.lineTo(ground[3][0], ground[3][1]);
  ctx.lineTo(ground[2][0], ground[2][1]);
  ctx.moveTo(ground[3][0], ground[3][1]);
  ctx.lineTo(back[3][0], back[3][1]);
  ctx.stroke();
  ctx.restore();

  const rim = [sortAt(0, top, 0), sortAt(b.wide, top, 0), sortAt(b.wide, top, b.deep), sortAt(0, top, b.deep)];
  ctx.beginPath();
  [rim, mouth].forEach(function(points) {
    points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
    ctx.closePath();
  });
  ctx.fillStyle = sortWood('#f2c681');
  ctx.fill('evenodd');
  ctx.lineJoin = 'round';
  ctx.strokeStyle = sortWood('#8a4f1e');
  ctx.lineWidth = Math.max(2, u * 0.03);
  tracePolygon(ctx, rim);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 35, 10, 0.6)';
  tracePolygon(ctx, mouth);
  ctx.stroke();
  sortBlocks.forEach(function(block) { if (block.sink > 0 && block.wait <= 0) drawSortBlock(ctx, block); });
}

function paintSortBlockSide(ctx, points, color) {
  const d = SORT_BLOCK_DEPTH * sortUnit;
  ctx.fillStyle = color;
  points.forEach(function(a, i) {
    const b = points[(i + 1) % points.length];
    tracePolygon(ctx, [a, b, [b[0] + d * SORT_SLANT_X, b[1] + d * SORT_SLANT_Y], [a[0] + d * SORT_SLANT_X, a[1] + d * SORT_SLANT_Y]]);
    ctx.fill();
  });
}

function drawSortBlock(ctx, block) {
  const u = sortUnit;
  const points = sortBlockOutline(block);
  if (block.sink > 0) {
    const fall = sortFall(block.sink);
    ctx.save();
    if (sortAlive && sortAlive.lid > 0) clipSortInside(ctx);
    else {
      const hole = sortHoleOutline(sortBoard.holes[block.hole]);
      const reach = Math.min(fall * sortBox.drop, sortBox.lid);
      tracePolygon(ctx, hole);
      ctx.clip();
      tracePolygon(ctx, hole.map(function(p) { return [p[0] + reach * SORT_SLANT_X, p[1] + reach * SORT_SLANT_Y]; }));
      ctx.clip();
    }
    paintSortBlockSide(ctx, points, mixHexColors(block.color, SORT_DEEP, 0.38 + fall * 0.3));
    paintBlock(ctx, points, mixHexColors(block.color, SORT_DEEP, fall * 0.4), u);
    ctx.restore();
    return;
  }
  const drop = SORT_BLOCK_DEPTH * u + 3 + block.lift * 15 + block.hop * 10;
  ctx.fillStyle = 'rgba(40, 30, 20, ' + (0.22 - block.lift * 0.07) + ')';
  ctx.lineJoin = 'round';
  tracePolygon(ctx, points.map(function(q) { return [q[0] + drop * 0.35, q[1] + drop]; }));
  ctx.fill();
  if (block.glow > 0) {
    ctx.strokeStyle = 'rgba(255, 235, 59, ' + Math.min(1, block.glow) + ')';
    ctx.lineWidth = u * 0.2;
    tracePolygon(ctx, points);
    ctx.stroke();
  }
  paintSortBlockSide(ctx, points, mixHexColors(block.color, SORT_DEEP, 0.38));
  paintBlock(ctx, points, block.color, u);
  drawSortEyes(ctx, block, points);
  drawSortHat(ctx, block, points);
}

function drawSortFrame(ctx, w, h, dt) {
  if (!sortBoard) return false;
  const busy = stepSort(dt);
  const lifted = sortBlocks.filter(function(block) { return block.sink === 0; });
  lifted.sort(function(a, b) { return a.lift - b.lift; });
  const lid = sortAlive ? sortAlive.lid : 0;
  const angle = sortLidAngle(lid);
  const behind = sortLidBehind(angle);
  ctx.save();
  if (sortWiggle > 0) {
    const cx = sortBox.x + sortBox.w / 2;
    const cy = sortBox.bottom;
    ctx.translate(cx, cy - Math.abs(Math.sin(sortWiggle * 9)) * sortWiggle * sortUnit * 0.18);
    ctx.rotate(Math.sin(sortWiggle * 24) * sortWiggle * 0.05);
    ctx.translate(-cx, -cy);
  }
  if (behind) drawSortLid(ctx, angle);
  drawSortBody(ctx);
  if (lid > 0) drawSortInside(ctx);
  if (!behind) drawSortLid(ctx, angle);
  if (lid === 0) {
    sortBoard.holes.forEach(function(hole, i) { drawSortHole(ctx, hole, sortBlocks[i]); });
    sortBlocks.forEach(function(block) { if (block.sink > 0 && block.wait <= 0) drawSortBlock(ctx, block); });
    sortBoard.holes.forEach(function(hole) { drawSortHoleGlow(ctx, hole); });
  }
  ctx.restore();
  lifted.forEach(function(block) { if (block.wait <= 0) drawSortBlock(ctx, block); });
  return busy;
}

function stepSortAlive(dt) {
  const alive = sortAlive;
  alive.age += dt;
  if (alive.closing) {
    alive.lid = Math.max(0, alive.lid - dt / SORT_LID_CLOSE_SECONDS);
    if (alive.lid === 0 && !alive.gone) {
      alive.gone = true;
      audio.playClunk();
      sortWiggle = 0.6;
      sortLater(SORT_DEAL_AFTER_CLOSE_MS, function() {
        if (!session.endsHere()) dealSort();
      });
    }
  } else {
    alive.lid = Math.min(1, alive.lid + dt / SORT_LID_OPEN_SECONDS);
  }
  if (!alive.leaving && alive.age >= Math.min(alive.until, SORT_ALIVE_MOST)) {
    alive.leaving = true;
    sortBlocks.forEach(function(block) { block.alive.backIn = block.alive.slot * SORT_BACK_GAP + 0.001; });
  }
  sortBlocks.forEach(function(block) { stepSortAliveBlock(block, dt); });
  if (alive.leaving && !alive.closing && sortBlocks.every(function(block) { return block.seated; })) alive.closing = true;
}

function sortArc(block, from, to, p) {
  const peak = Math.max(SORT_ARC_CEILING * sortUnit, Math.min(from.y, to.y) - sortUnit * 1.1);
  const bend = 2 * peak - (from.y + to.y) / 2;
  block.x = from.x + (to.x - from.x) * p;
  block.y = (1 - p) * (1 - p) * from.y + 2 * p * (1 - p) * bend + p * p * to.y;
}

function stepSortAliveBlock(block, dt) {
  const a = block.alive;
  const hole = sortBoard.holes[block.hole];
  a.age += dt;
  if (a.jumpIn > 0) {
    a.jumpIn -= dt;
    if (a.jumpIn > 0) return;
    block.seated = false;
    a.from = { x: block.x, y: block.y };
    sortAliveSay('pop');
  }
  if (a.jump < 1) {
    a.jump = Math.min(1, a.jump + dt / SORT_JUMP_SECONDS);
    const p = a.jump;
    sortArc(block, a.from, block.home, p);
    block.sink = Math.max(0, 1 - p / SORT_OUT_OF_BOX);
    block.angle = block.turnTo * (1 - p);
    if (p === 1) block.hopping = 1;
    return;
  }
  if (block.seated) return;
  a.eyes = Math.min(1, a.eyes + dt / 0.35);
  a.happy = Math.max(0, a.happy - dt);
  a.blink = Math.max(0, a.blink - dt);
  a.blinkIn -= dt;
  if (a.blinkIn <= 0) {
    a.blink = 0.16;
    a.blinkIn = 1.4 + Math.random() * 2.4;
  }
  if (a.leapT > 0) {
    a.leapT = Math.max(0, a.leapT - dt / SORT_LEAP_SECONDS);
    a.leap = Math.sin(a.leapT * Math.PI);
  }
  if (!a.danced && sortAlive.age >= a.danceAt) {
    a.danced = true;
    a.leapT = 1;
    audio.playPluck(a.slot);
  }
  if (block.hopping > 0) {
    block.hopping = Math.max(0, block.hopping - dt / 0.38);
    block.hop = Math.sin(block.hopping * Math.PI);
  }
  if (!sortAlive.leaving) return;
  if (a.backIn > 0) {
    a.backIn -= dt;
    if (a.backIn > 0) return;
    a.from = { x: block.x, y: block.y };
    a.happy = 2;
    sortAliveSay('pop');
  }
  a.back = Math.min(1, a.back + dt / SORT_BACK_SECONDS);
  const p = a.back;
  sortArc(block, a.from, hole, p);
  block.sink = Math.max(0, (p - (1 - SORT_OUT_OF_BOX)) / SORT_OUT_OF_BOX);
  block.angle = block.turnTo * p;
  if (p === 1) block.seated = true;
}

function wakeSortBlocks() {
  const n = sortBlocks.length;
  const out = SORT_LID_OPEN_SECONDS * 0.7;
  const landed = out + (n - 1) * SORT_JUMP_GAP + SORT_JUMP_SECONDS + 0.45;
  sortAlive = { age: 0, lid: 0, closing: false, until: landed + n * SORT_DANCE_GAP + SORT_ALIVE_LINGER, leaving: false, gone: false };
  sortAliveSay('boing');
  sortBoard.trayOrder.forEach(function(holeIndex, slot) {
    sortBlocks[holeIndex].alive = {
      slot: slot, age: 0, phase: Math.random() * 6, jumpIn: out + slot * SORT_JUMP_GAP + 0.001, jump: 0, from: null,
      eyes: 0, happy: 0, blink: 0, blinkIn: 1 + Math.random() * 2.4, leap: 0, leapT: 0,
      danceAt: landed + slot * SORT_DANCE_GAP, danced: false, backIn: 0, back: 0
    };
  });
  sortStage.wake();
}

function drawSortHole(ctx, hole, block) {
  const u = sortUnit;
  const points = sortHoleOutline(hole);
  if (sortBoard.level.rims === 'color') {
    tracePolygon(ctx, sortHoleOutline(hole, 1.11));
    ctx.fillStyle = block.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = Math.max(1.5, u * 0.02);
    ctx.stroke();
  } else {
    tracePolygon(ctx, sortHoleOutline(hole, 1.07));
    ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
    ctx.fill();
  }
  const box = boundsOf(points);
  ctx.save();
  tracePolygon(ctx, points);
  ctx.clip();
  ctx.fillStyle = sortSlope(ctx, [0, box.top], [0, box.top + sortBox.lid], ['#b07440', '#6e4325']);
  ctx.fill();
  tracePolygon(ctx, points.map(function(p) { return [p[0] + sortBox.lid * SORT_SLANT_X, p[1] + sortBox.lid * SORT_SLANT_Y]; }));
  ctx.fillStyle = SORT_DEEP;
  ctx.fill();
  const dusk = ctx.createLinearGradient(0, box.top + sortBox.lid, 0, box.top + sortBox.lid + u * 0.25);
  dusk.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  dusk.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = dusk;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(70, 35, 10, 0.75)';
  ctx.lineWidth = Math.max(1.5, u * 0.022);
  tracePolygon(ctx, points);
  ctx.stroke();
}

function drawSortHoleGlow(ctx, hole) {
  if (hole.glow <= 0) return;
  tracePolygon(ctx, sortHoleOutline(hole, 1.04));
  ctx.fillStyle = 'rgba(255, 241, 118, ' + Math.min(0.7, hole.glow * 0.7) + ')';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 179, 0, ' + Math.min(1, hole.glow) + ')';
  ctx.lineWidth = sortUnit * 0.08;
  ctx.stroke();
}

function drawSortHat(ctx, block, points) {
  if (!SEASON.hat || !block.alive || block.alive.eyes <= 0) return;
  const box = boundsOf(points);
  const s = sortUnit * 0.52 * block.alive.eyes;
  ctx.save();
  ctx.translate(box.left + box.w * 0.56, box.top + sortUnit * 0.07);
  ctx.rotate(0.22);
  ctx.scale(s, s);
  SEASON.hat(ctx);
  ctx.restore();
}

function drawSortEyes(ctx, block, points) {
  const a = block.alive;
  if (!a || a.eyes <= 0) return;
  const u = sortUnit;
  const size = sortBlockSize(block.kind);
  const small = Math.min(size[0], size[1]) * u;
  const middle = centroidOf(points);
  const pop = a.eyes < 1 ? 1 + Math.sin(a.eyes * Math.PI) * 0.35 : 1;
  const r = Math.min(u * 0.1, small * 0.12) * a.eyes * pop;
  const open = a.happy > 0 ? 0 : a.blink > 0 ? 0.12 : 1;
  const look = [Math.sin(a.age * 1.1 + a.phase) * r * 0.24, Math.sin(a.age * 0.7 + a.phase) * r * 0.14];
  [-1, 1].forEach(function(side) {
    ctx.save();
    ctx.translate(middle[0] + side * small * 0.17, middle[1] - u * 0.05);
    paintAliveEye(ctx, r, open, look);
    ctx.restore();
  });
}

function stepSort(dt) {
  let busy = sortHeld != null || sortWiggle > 0;
  sortWiggle = Math.max(0, sortWiggle - dt / 0.8);
  if (sortAlive) {
    stepSortAlive(dt);
    return true;
  }
  sortBoard.holes.forEach(function(hole) {
    if (hole.glow > 0) busy = true;
    hole.glow = Math.max(0, hole.glow - dt * 0.8);
  });
  sortBlocks.forEach(function(block) {
    if (block.wait > 0) {
      block.wait -= dt;
      busy = true;
      return;
    }
    const mine = sortHeld && sortHeld.block === block;
    const to = mine ? { x: sortHeld.x + sortHeld.dx, y: sortHeld.y + sortHeld.dy - sortHeld.lift * block.lift } : sortRestingSpot(block);
    const x = sortToward(block.x, to.x, dt, mine ? 30 : block.pace);
    const lean = mine ? Math.max(-9, Math.min(9, (x - block.x) / dt * 0.012)) : 0;
    if (Math.hypot(to.x - block.x, to.y - block.y) > 0.3) busy = true;
    block.x = x;
    block.y = sortToward(block.y, to.y, dt, mine ? 30 : block.pace);
    block.tilt = sortToward(block.tilt, lean, dt, 12);
    const liftTo = mine ? 1 : block.bumpFor > 0 ? 0.45 : block.sinking && block.sink === 0 ? 0.35 : 0;
    block.lift = sortToward(block.lift, liftTo, dt, 16);
    block.shake = Math.max(0, block.shake - dt * 2.2);
    block.glow = Math.max(0, block.glow - dt * 0.8);
    if (block.hopping > 0) {
      block.hopping = Math.max(0, block.hopping - dt / 0.38);
      block.hop = Math.sin(block.hopping * Math.PI);
    }
    if (block.bumpFor > 0) {
      block.bumpFor = Math.max(0, block.bumpFor - dt);
      if (block.bumpFor === 0) block.pace = 9;
      busy = true;
    }
    if (block.sinking) {
      busy = true;
      const over = Math.hypot(to.x - block.x, to.y - block.y) < Math.max(2, sortUnit * 0.04);
      if (over || block.sink > 0) {
        block.sink = Math.min(1, block.sink + dt / SORT_SINK_SECONDS);
        block.angle = block.turnTo * block.sink + block.angle * (1 - block.sink);
        if (block.sink === 1) landSortBlock(block);
      }
    }
    if ((block.lift > 0.01 && !block.seated) || block.shake > 0 || block.glow > 0 || block.hop > 0.01) busy = true;
  });
  return busy;
}

function sortAliveSay(name) {
  sortAliveSound = sortAliveSound || createAliveSounds(audio);
  sortAliveSound(name);
}

function sortAliveBlockAt(x, y) {
  let best = null;
  sortBlocks.forEach(function(block) {
    if (!block.alive || block.alive.jump < 1) return;
    const d = distanceToOutline(sortBlockOutline(block), x, y);
    if (d < SORT_GRAB_PX && (!best || d < best.d)) best = { block: block, d: d };
  });
  return best?.block;
}

function pokeSortBlock(block) {
  block.alive.leapT = 1;
  block.alive.happy = 0.7;
  speakText(block.item.say, { rate: 0.95 });
  sortAlive.until = Math.max(sortAlive.until, sortAlive.age + SORT_POKE_MORE);
}

function sortToward(from, to, dt, pace) {
  return from + (to - from) * (1 - Math.exp(-dt * pace));
}

function sortBlockAt(x, y) {
  let best = null;
  sortBlocks.forEach(function(block) {
    if (block.seated || block.sinking || block.wait > 0) return;
    const d = distanceToOutline(sortBlockOutline(block), x, y);
    if (d < SORT_GRAB_PX && (!best || d < best.d)) best = { block: block, d: d };
  });
  return best?.block;
}

function sortHoleAt(x, y) {
  return sortBoard.holes.find(function(hole) { return distanceToOutline(sortHoleOutline(hole), x, y) < SORT_GRAB_PX; });
}

function touchSortBox(x, y) {
  const hole = sortHoleAt(x, y);
  if (hole) {
    if (!hole.filled) hole.glow = SORT_TOUCHED_GLOW;
    speakText(sortBlocks.find(function(block) { return sortBoard.holes[block.hole] === hole; }).item.say, { rate: 0.95 });
  } else if (x > sortBox.x && x < sortBox.x + sortBox.w && y > sortBox.y && y < sortBox.bottom) {
    audio.playKnock();
    sortWiggle = SORT_KNOCKED_WIGGLE;
  }
  sortStage.wake();
}

function onSortDown(event) {
  if (session.isSessionEnded() || !sortBoard) return;
  if (sortBoard.done) {
    if (!sortAlive || sortAlive.leaving) return;
    event.preventDefault();
    const at = sortStage.at(event);
    const block = sortAliveBlockAt(at.x, at.y);
    if (block) pokeSortBlock(block);
    return;
  }
  event.preventDefault();
  if (sortHeld) {
    sortHeld.block.pace = 9;
    sortHeld = null;
  }
  const at = sortStage.at(event);
  const block = sortBlockAt(at.x, at.y);
  if (!block) {
    touchSortBox(at.x, at.y);
    sortHint.poke();
    return;
  }
  sortHeld = {
    id: event.pointerId, block: block, x: at.x, y: at.y, x0: at.x, y0: at.y,
    dx: block.x - at.x, dy: block.y - at.y,
    lift: event.pointerType === 'touch' ? SORT_TOUCH_LIFT_PX : 0, moved: false
  };
  block.bumpAt = null;
  block.bumpFor = 0;
  sortStage.wake();
}

function onSortMove(event) {
  if (!sortHeld || event.pointerId !== sortHeld.id) return;
  const at = sortStage.at(event);
  sortHeld.x = at.x;
  sortHeld.y = at.y;
  if (!sortHeld.moved && Math.hypot(at.x - sortHeld.x0, at.y - sortHeld.y0) >= SORT_TAP_SLACK_PX) sortHeld.moved = true;
}

function onSortUp(event) {
  if (!sortHeld || event.pointerId !== sortHeld.id) return;
  const was = sortHeld;
  const block = was.block;
  sortHeld = null;
  if (!was.moved || event.type === 'pointercancel') {
    if (!was.moved) tapSortBlock(block);
    sortStage.wake();
    return;
  }
  dropSortBlock(block, { x: was.x + was.dx, y: was.y + was.dy - was.lift });
  sortStage.wake();
}

function tapSortBlock(block) {
  block.hopping = 1;
  speakText(block.item.say, { rate: 0.95 });
  sortHint.poke();
}

function dropSortBlock(block, spot) {
  sortLastTried = block;
  const target = sortDropTarget(sortBoard.holes, block.kind, spot, sortUnit);
  if (!target) {
    block.pace = 9;
    sortHint.poke();
    return;
  }
  const hole = sortBoard.holes[target.index];
  if (target.fits) {
    seatSortBlock(block, target.index);
    return;
  }
  block.bumpAt = { x: hole.x, y: hole.y };
  block.bumpFor = SORT_BUMP_SECONDS;
  block.pace = 18;
  block.shake = 1;
  audio.playKnock();
  sortBoard.misses += 1;
  sortSaveRound();
  session.mutateStats(function(stats) { pushUniqueStruggle(stats.sortHard, block.item.key); });
  sortHint.registerMiss();
}

function seatSortBlock(block, holeIndex) {
  const hole = sortBoard.holes[holeIndex];
  hole.filled = true;
  hole.glow = 0;
  block.sinking = true;
  block.pace = 22;
  block.turnTo = fitTurn(block.kind, hole.turn);
  if (sortBoard.holes.every(function(h) { return h.filled; })) {
    recordSortBoard();
    return;
  }
  sortSaveRound();
  sortHint.reset();
}

function recordSortBoard() {
  sortBoard.done = true;
  sortHint.stop();
  sortLadder.recordRound(sortBoardOutcome(sortBoard.misses, sortBoard.hinted));
  saveRoundState(sortRoundKey(), null);
  session.mutateStats(function(stats) { stats.sortBoards += 1; });
}

function settleSortBlock(block) {
  block.sinking = false;
  block.seated = true;
  block.sink = 1;
  block.angle = block.turnTo;
}

function landSortBlock(block) {
  settleSortBlock(block);
  audio.playClunk();
  speakText(block.item.say, { rate: 0.95 });
  BLUE_FIFTEEN.met(block.item.key);
  if (sortBoard.done && sortBlocks.every(function(b) { return b.seated; })) celebrateSortBoard();
}

function celebrateSortBoard() {
  sortLater(700, function() {
    sortWiggle = 1;
    sortStage.wake();
  });
  sortLater(1500, function() {
    audio.playFanfare();
    sortCelebrate();
    speakText('Hooray! You did it!', { rate: 0.95 });
    wakeSortBlocks();
  });
}

function sortCelebrate() {
  const rect = sortCanvasEl.getBoundingClientRect();
  spawnConfetti({
    count: 70,
    originLeft: ((rect.left + sortBox.x + sortBox.w / 2) / window.innerWidth) * 100 + 'vw',
    originTop: ((rect.top + sortBox.y + sortBox.h / 2) / window.innerHeight) * 100 + 'vh',
    minDistance: 24,
    distanceJitter: 48
  });
}

function showSortHint(speak) {
  if (!sortBoard || sortBoard.done) return;
  sortBoard.hinted = true;
  const waiting = sortBlocks.filter(function(b) { return !b.seated && !b.sinking; });
  const block = waiting.indexOf(sortLastTried) >= 0 ? sortLastTried : waiting[0];
  if (!block) return;
  sortBoard.holes[block.hole].glow = 1.4;
  block.glow = 1.6;
  block.hopping = 1;
  if (speak) speakText('Put the ' + block.item.say.toLowerCase() + ' here!', { rate: 0.9 });
  sortSaveRound();
  sortStage.wake();
}

sortCanvasEl.addEventListener('pointerdown', onSortDown);
window.addEventListener('pointermove', onSortMove);
window.addEventListener('pointerup', onSortUp);
window.addEventListener('pointercancel', onSortUp);
if (sortNight.addEventListener) sortNight.addEventListener('change', redressSort);
else sortNight.addListener(redressSort);
