const stageEl = document.getElementById('paint-stage');
const tableEl = document.getElementById('paint-table');
const bowlEl = document.getElementById('paint-bowl');
let paintCanvas = document.getElementById('paint-canvas');
const airCanvas = document.getElementById('paint-air');
const spoonEl = document.getElementById('paint-spoon');
const nameEl = document.getElementById('paint-name');
const shelfEl = document.getElementById('paint-shelf');
const boxEl = document.getElementById('paint-box');
const jarEl = document.getElementById('paint-jar');
const washBtn = document.getElementById('paint-wash');
const wishEl = document.getElementById('paint-wish');
const wishThingEl = document.getElementById('wish-thing');
const wishDropEl = document.getElementById('wish-drop');
const wishNameEl = document.getElementById('wish-name');
const wishRecipeEl = document.getElementById('wish-recipe');

const PAINT_SESSION_KEY = 'ariaPaintSession';
const PAINT_LADDER_KEY = 'ariaPaintLadder';
const PAINT_BOX_KEY = 'ariaPaintBox';
const PAINT_QUALITY_KEY = 'ariaPaintQuality';

const SCOOP_SECONDS = 0.8;
const POUR_FLY_SECONDS = 0.34;
const POUR_TILT_SECONDS = 0.16;
const POUR_BACK_SECONDS = 0.3;
const POUR_TILT_DEG = -118;
const STREAM_DROP_SECONDS = 0.13;
const WASH_SECONDS = 1.15;
const MAX_WAITING_POURS = 4;
const SPOON_WAITS_SECONDS = 0.5;
const SPOON_REACH = 0.55;
const MIXED_AT = 0.1;
const MIXES_BY_ITSELF = 0.1;
const MIXES_PER_STIR = 0.55;
const SETTLE_PER_SECOND = 0.4;
const NEXT_WISH_MS = 3800;
const SLOW_FRAME_MS = 26;

// Where things are on the bowl's 1000 by 800 drawing.
const BOWL_VIEW = { w: 1000, h: 800, x: 500, y: 314, rx: 436, ry: 260, sink: 44 };

let mode = 'make';
let geo = null;
let bowl = emptyBowl();
let shownTotal = 0;
let unmixed = 0;
let settling = false;
let stillFor = 0;
let poured = [];
let pour = null;
let waiting = [];
let washing = 0;
let spoon = { x: 0.5, y: -0.12, vx: 0, vy: 0, to: null, turn: 0, stirring: false, self: false, tip: null, grab: null };
let tip = { x: 0, y: 0, vx: 0, vy: 0 };
let drops = [];
let splats = [];
let loopFrame = null;
let lastFrame = 0;
let quietFor = 0;
let slowFrames = 0;
let goal = null;
let thing = null;
let wrongPots = 0;
let hinted = false;
let locked = false;
let goalsSeen = [];
let thingsSeen = [];
let roundSerial = 0;
let introTimer = null;
let nextTimer = null;
let cheerTimer = null;
let slosh = null;
let washFrom = 0;
let drawnFill = null;
let framesSeen = 0;
let owedToFluid = { dt: 0, keep: 1 };

const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

const ladder = createLadderProgression({
  storageKey: PAINT_LADDER_KEY,
  rungs: PAINT_LEVELS.length,
  promoteAfter: 2,
  demoteAfter: 2
});

function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

// ---- The paint box: every colour she has ever made, kept between visits ------

function loadPaintBox() {
  const found = {};
  PIGMENT_KEYS.forEach(function(key) { found[key] = true; });
  try {
    const saved = JSON.parse(localStorage.getItem(PAINT_BOX_KEY) || '[]');
    if (Array.isArray(saved)) {
      saved.forEach(function(key) { if (paintByKey(key)) found[key] = true; });
    }
  } catch (_) {}
  return found;
}

const paintBox = loadPaintBox();

function savePaintBox() {
  try {
    localStorage.setItem(PAINT_BOX_KEY, JSON.stringify(Object.keys(paintBox)));
  } catch (_) {}
}

function renderSummary(boardEl, stats) {
  if (stats.mixes) {
    const free = createIntroBody('You mixed ' + plural(stats.mixes, 'color') + '!');
    if (stats.mixNew.length) {
      appendBodyNote(free, 'New in the paint box:');
      free.appendChild(createPillWrap(stats.mixNew, function(pill, name) { pill.textContent = name; }));
    }
    appendBodyNote(free, 'The paint box holds ' + Object.keys(paintBox).length + ' of ' + PAINTS.length + ' colors.');
    appendScoreSection(boardEl, { icon: '🎨', title: 'Free Play', body: free });
  }

  if (stats.makeCorrect || stats.makeStruggled.length) {
    const make = createIntroBody('You made ' + plural(stats.makeCorrect, 'color') + ' somebody asked for!');
    // For the grown-up: how the rounds change, which she is never told.
    appendBodyNote(make, 'Now on ' + PAINT_LEVELS[ladder.getRung()].about + '. ' +
      'Two rounds in a row with no paint that didn’t belong move her up; two with one move her back.');
    if (stats.makeStruggled.length) {
      appendBodyNote(make, 'Took some extra paints:');
      make.appendChild(createPillWrap(stats.makeStruggled, function(pill, name) { pill.textContent = name; }));
    }
    appendScoreSection(boardEl, { icon: '🖌️', title: 'Make It', body: make });
  }
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: PAINT_SESSION_KEY,
  statsKey: 'ariaPaintStats',
  defaultStats: createPaintStats,
  normalizeStats: normalizePaintStats,
  stopGame: stopPaintGame,
  renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const hint = createHintNudge({
  idleMs: 12000,
  flashEveryMs: 6000,
  onFlash: function(speak) {
    const next = paintHint(bowl, goal);
    hinted = true;
    flashHintEl(next === 'wash' ? washBtn : jarFor(next));
    if (speak) speakText(next === 'wash' ? 'Wash the bowl and try again!' : 'Pour some ' + next + '!', { rate: 0.9, queue: true });
  },
  isActive: function() {
    return mode === 'make' && goal != null && !locked && !pour && !waiting.length && !washing && unmixed === 0 && !session.isSessionEnded();
  }
});

// How fine the paint can be drawn on this device, remembered from last time.
function loadPaintQuality() {
  try {
    return Number(localStorage.getItem(PAINT_QUALITY_KEY)) || 0;
  } catch (_) {
    return 0;
  }
}

let fluid = createPaintFluid(paintCanvas, loadPaintQuality());
if (!fluid) {
  // A canvas that was asked for WebGL can't be drawn on any other way.
  const plain = paintCanvas.cloneNode();
  paintCanvas.replaceWith(plain);
  paintCanvas = plain;
  fluid = createFlatPaint(paintCanvas, function(share) { return mixHex(fromShader(share)); });
}
fluid.onRestored(function() {
  fluid.flood(toShader(bowl.parts));
  wake();
});

// The shader keeps four shares; black is what is left over.
function toShader(parts) {
  return bowlOrWhite(parts).slice(0, 4);
}

function bowlOrWhite(parts) {
  const share = partsShare(parts);
  return share.some(function(p) { return p > 0; }) ? share : [0, 0, 0, 1, 0];
}

function fromShader(share) {
  return share.concat(Math.max(0, 1 - share[0] - share[1] - share[2] - share[3]));
}

// ---- Layout -------------------------------------------------------------------

function layout() {
  const table = tableEl.getBoundingClientRect();
  const stage = stageEl.getBoundingClientRect();
  const width = Math.max(180, Math.min(table.width * 0.94, table.height * 1.06, 900));
  bowlEl.style.setProperty('--bowl', width + 'px');
  const rect = bowlEl.getBoundingClientRect();
  const unit = rect.width / BOWL_VIEW.w;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  const paintRect = paintCanvas.getBoundingClientRect();
  sizeCanvas(paintCanvas, paintRect.width, paintRect.height, Math.min(dpr, fluid.level().sharp));
  sizeCanvas(airCanvas, stage.width, stage.height, dpr);
  airCanvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);

  geo = {
    unit: unit,
    stage: stage,
    x: rect.left - stage.left + BOWL_VIEW.x * unit,
    y: rect.top - stage.top + BOWL_VIEW.y * unit,
    rx: BOWL_VIEW.rx * unit,
    ry: BOWL_VIEW.ry * unit,
    bowlLeft: rect.left - stage.left,
    bowlTop: rect.top - stage.top,
    paintLeft: paintRect.left - stage.left,
    paintTop: paintRect.top - stage.top,
    paintW: paintRect.width,
    paintH: paintRect.height
  };
}

function sizeCanvas(canvas, width, height, dpr) {
  const w = Math.max(1, Math.round(width * dpr));
  const h = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

// How far across the bowl the paint reaches, from 0 to about 1.
function fillFor(total) {
  if (total <= 0) return 0;
  return total < 1 ? 0.56 * Math.sqrt(total) : 0.56 + 0.41 * Math.sqrt((total - 1) / (BOWL_SCOOPS - 1));
}

// The middle of the paint's surface: a low bowl's paint lies deeper.
function surfaceY() {
  return geo.y + BOWL_VIEW.sink * geo.unit * (1 - fillFor(shownTotal));
}

// From a spot on the pool (one unit across, up is up) to a spot on the stage.
function poolToStage(p) {
  const fill = fillFor(shownTotal);
  return { x: geo.x + p.x * fill * geo.rx, y: surfaceY() - p.y * fill * geo.ry };
}

function stageToPool(x, y) {
  const fill = Math.max(SPOON_REACH, fillFor(shownTotal));
  const p = { x: (x - geo.x) / (geo.rx * fill), y: (surfaceY() - y) / (geo.ry * fill) };
  const far = Math.hypot(p.x, p.y);
  if (far > 0.88) {
    p.x *= 0.88 / far;
    p.y *= 0.88 / far;
  }
  return p;
}

function isOverBowl(x, y, slack) {
  return Math.hypot((x - geo.x) / geo.rx, (y - geo.y) / geo.ry) < slack;
}

function pointOnStage(event) {
  return { x: event.clientX - geo.stage.left, y: event.clientY - geo.stage.top };
}

// ---- Pots ---------------------------------------------------------------------

function jarSvg(hex) {
  return '<svg viewBox="0 0 100 124" aria-hidden="true">' +
    '<path d="M12 22 Q12 14 20 14 H80 Q88 14 88 22 L92 104 Q92 120 76 120 H24 Q8 120 8 104 Z" fill="rgba(255,255,255,0.55)" stroke="#90a4ae" stroke-width="3"/>' +
    '<path d="M16 26 H84 L88 103 Q88 116 75 116 H25 Q12 116 12 103 Z" fill="' + hex + '"/>' +
    '<ellipse cx="50" cy="26" rx="34" ry="7.5" fill="' + hex + '"/><ellipse cx="50" cy="26" rx="34" ry="7.5" fill="rgba(255,255,255,0.3)"/>' +
    '<path d="M74 40 Q79 74 78 104" fill="none" stroke="rgba(0,0,0,0.13)" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M24 42 Q21 72 23 98" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="8" stroke-linecap="round"/>' +
    '<ellipse cx="50" cy="15" rx="40" ry="9" fill="none" stroke="#b0bec5" stroke-width="6"/>' +
    '<ellipse cx="50" cy="14" rx="40" ry="9" fill="none" stroke="#fff" stroke-width="2.5"/>' +
    '</svg>';
}

function jarFor(key) {
  return shelfEl.querySelector('[data-paint="' + key + '"]');
}

function renderShelf() {
  const pots = mode === 'make' ? PAINT_LEVELS[ladder.getRung()].pots : PIGMENT_KEYS;
  shelfEl.innerHTML = '';
  pots.forEach(function(key) {
    const paint = paintByKey(key);
    const jar = document.createElement('button');
    jar.type = 'button';
    jar.className = 'paint-jar';
    jar.dataset.paint = key;
    jar.setAttribute('aria-label', 'Pour ' + paint.name);
    jar.innerHTML = jarSvg(mixHex(paint.parts));
    shelfEl.appendChild(jar);
  });
}

function renderBox() {
  boxEl.innerHTML = '';
  PAINTS.forEach(function(paint) {
    const well = document.createElement('button');
    well.type = 'button';
    well.className = 'paint-well' + (paintBox[paint.key] ? ' is-full' : '');
    well.dataset.paint = paint.key;
    well.style.setProperty('--paint', mixHex(paint.parts));
    well.setAttribute('aria-label', (paintBox[paint.key] ? 'Pour ' : 'What makes ') + paint.name);
    boxEl.appendChild(well);
  });
}

// ---- Sound --------------------------------------------------------------------

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// A thick glug: air bubbling up into the pot as the paint runs out of it.
function playGlug(seconds) {
  audio.whenRunning(function(ctx) {
    const start = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx);
    noise.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 520;
    const hush = ctx.createGain();
    hush.gain.setValueAtTime(0.0001, start);
    hush.gain.linearRampToValueAtTime(0.05, start + 0.08);
    hush.gain.setValueAtTime(0.05, start + seconds - 0.1);
    hush.gain.linearRampToValueAtTime(0.0001, start + seconds + 0.12);
    noise.connect(low);
    low.connect(hush);
    hush.connect(ctx.destination);
    noise.start(start);
    noise.stop(start + seconds + 0.15);
    const glugs = Math.max(2, Math.round(seconds / 0.17));
    for (let i = 0; i < glugs; i++) {
      const at = start + 0.05 + i * (seconds / glugs) + Math.random() * 0.03;
      bubble(ctx, at, 170 + Math.random() * 90 + i * 14, 0.12, 0.13);
    }
  });
}

function bubble(ctx, at, freq, volume, length) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(freq * 2.1, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + length * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

function playDrain() {
  audio.whenRunning(function(ctx) {
    for (let i = 0; i < 9; i++) {
      bubble(ctx, ctx.currentTime + 0.1 + i * 0.1 + Math.random() * 0.04, 420 - i * 32, 0.09, 0.11);
    }
  });
}

// The slosh under her finger: one quiet noise that opens up as she stirs faster.
function setSlosh(speed) {
  if (!slosh) {
    if (speed <= 0) return;
    slosh = { gain: null };
    audio.whenRunning(function(ctx) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx);
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 380;
      band.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      noise.connect(band);
      band.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
      slosh.gain = gain;
      slosh.band = band;
      slosh.ctx = ctx;
    });
  }
  if (!slosh || !slosh.gain) return;
  slosh.gain.gain.setTargetAtTime(Math.min(0.09, speed * 0.022), slosh.ctx.currentTime, 0.08);
  slosh.band.frequency.setTargetAtTime(280 + Math.min(speed, 5) * 90, slosh.ctx.currentTime, 0.1);
}

// ---- Pouring ------------------------------------------------------------------

function canPour() {
  return !locked && !session.isSessionEnded();
}

// A tap sends the pot over by itself for one scoop. Several taps wait in line.
function askForPour(paint, fromEl) {
  if (!canPour()) return;
  speakText(paint.name, { rate: 0.95 });
  if (waiting.length >= MAX_WAITING_POURS) return;
  waiting.push({ paint: paint, from: jarStart(fromEl), fromEl: fromEl });
  hint.stop();
  wake();
}

// Where a pot starts from, as the spot its pouring lip is at.
function jarStart(el) {
  const rect = el.getBoundingClientRect();
  const width = jarWidth();
  const scale = rect.width / width;
  return { x: rect.left - geo.stage.left + rect.width * 0.14, y: rect.top - geo.stage.top + rect.height * 0.07, scale: scale };
}

function jarWidth() {
  const jar = shelfEl.querySelector('.paint-jar');
  return jar ? jar.getBoundingClientRect().width : 90;
}

function beginPour(next) {
  const side = Math.random() < 0.5 ? -1 : 1;
  const spot = { x: side * (0.2 + Math.random() * 0.25), y: -0.1 + Math.random() * 0.4 };
  pour = {
    paint: next.paint,
    hex: mixHex(next.paint.parts),
    from: next.from,
    fromEl: next.fromEl,
    held: next.held || null,
    phase: next.held ? 'held' : 'fly',
    t: 0,
    flow: 0,
    flowing: false,
    turn: 0,
    turnFrom: 0,
    tipped: false,
    owed: 0,
    spot: spot,
    curl: Math.random() * 6.28,
    lip: { x: next.from.x, y: next.from.y },
    scale: next.from.scale
  };
  jarEl.style.setProperty('--jar', jarWidth() + 'px');
  jarEl.innerHTML = jarSvg(pour.hex);
  jarEl.hidden = false;
  pour.fromEl.classList.add('is-out');
}

// One more scoop: the bowl's recipe changes at once, and the picture catches up.
function addScoop() {
  const before = bowl;
  if (before.total === 0) {
    fluid.flood(toShader(pour.paint.parts));
    poured = [];
  } else if (unmixed === 0) {
    const base = namePaint(before.parts).paint;
    poured = new Array(Math.min(BOWL_SCOOPS - 1, Math.round(before.total))).fill(base.key);
  }
  bowl = pourInto(bowl, pour.paint.parts, 1);
  if (poured.length > BOWL_SCOOPS) poured.pop();
  poured.push(pour.paint.key);
  if (before.total > 0 && mixDistance(before.parts, bowl.parts) > 1.5) {
    unmixed = 1;
    settling = false;
  }
  if (mode === 'make' && goal && !isPaintInRecipe(goal, pour.paint.key)) wrongPots += 1;
  hideName();
  playGlug(SCOOP_SECONDS);
  washBtn.disabled = false;
}

function ease(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function airScale(lipY) {
  return Math.min(1.12, lipY / (jarWidth() * 1.4));
}

function updatePour(dt) {
  if (!pour) {
    if (washing || !waiting.length) return;
    beginPour(waiting.shift());
  }
  const p = pour;
  p.t += dt;
  const land = poolToStage(p.spot);
  const above = { x: land.x + geo.rx * 0.02, y: Math.max(jarWidth() * 0.82, land.y - geo.ry * 1.12) };

  if (p.phase === 'fly') {
    const t = ease(p.t / POUR_FLY_SECONDS);
    p.lip.x = p.from.x + (above.x - p.from.x) * t;
    p.lip.y = p.from.y + (above.y - p.from.y) * t - Math.sin(t * Math.PI) * 30;
    p.scale = p.from.scale + (airScale(above.y) - p.from.scale) * t;
    p.turn = p.turnFrom * (1 - t) - 10 * t;
    if (p.t >= POUR_FLY_SECONDS) nextPhase('tilt');
  } else if (p.phase === 'tilt') {
    p.turn = -10 + (POUR_TILT_DEG + 10) * ease(p.t / POUR_TILT_SECONDS);
    if (p.t >= POUR_TILT_SECONDS) {
      addScoop();
      p.owed += 1;
      p.flowing = true;
      nextPhase('flow');
    }
  } else if (p.phase === 'flow') {
    // The pot wanders a little as it pours, so the paint goes down in a ribbon.
    p.spot.x += Math.cos(p.curl + p.t * 5) * dt * 0.5;
    p.spot.y += Math.sin(p.curl + p.t * 5) * dt * 0.4;
    p.lip.x += (above.x - p.lip.x) * Math.min(1, dt * 14);
    p.lip.y += (above.y - p.lip.y) * Math.min(1, dt * 14);
    p.turn = POUR_TILT_DEG + Math.sin(p.t * 22) * 2.5;
    if (p.owed <= 0) {
      p.flowing = false;
      nextPhase('back');
    }
  } else if (p.phase === 'held') {
    heldPour(p, dt);
  } else if (p.phase === 'back') {
    const t = ease(p.t / POUR_BACK_SECONDS);
    if (p.t <= dt) p.leave = { x: p.lip.x, y: p.lip.y, scale: p.scale, turn: p.turn };
    const home = p.fromEl.isConnected ? jarStart(p.fromEl) : p.from;
    p.lip.x = p.leave.x + (home.x - p.leave.x) * t;
    p.lip.y = p.leave.y + (home.y - p.leave.y) * t;
    p.scale = p.leave.scale + (home.scale - p.leave.scale) * t;
    p.turn = p.leave.turn * (1 - t);
    if (p.t >= POUR_BACK_SECONDS) {
      endPour();
      return;
    }
  }

  p.flow = p.flowing ? Math.min(1, p.flow + dt / STREAM_DROP_SECONDS) : p.flow;
  if (!p.flowing && p.flow > 0) p.tail = (p.tail || 0) + dt / STREAM_DROP_SECONDS;
  if (p.owed > 0 && p.flow >= 1) {
    const amount = Math.min(p.owed, dt / SCOOP_SECONDS);
    p.owed -= amount;
    p.rate = amount / dt;
    shownTotal = Math.min(BOWL_SCOOPS, shownTotal + amount);
    if (Math.random() < dt * 16) splash(land, p.hex, 1);
  } else {
    p.rate = 0;
  }
  jarEl.style.transform = 'translate(' + (p.lip.x - jarWidth() * 0.14) + 'px,' + (p.lip.y - jarWidth() * 0.087) + 'px) rotate(' + p.turn + 'deg) scale(' + p.scale + ')';
}

function nextPhase(phase) {
  pour.phase = phase;
  pour.t = 0;
}

// She has the pot in her hand: the paint lands under her finger, for as long as
// she holds it over the bowl.
function heldPour(p, dt) {
  const at = p.held;
  const over = isOverBowl(at.x, at.y, 1.02) && !washing;
  const spot = stageToPool(at.x, at.y);
  const land = over ? poolToStage(spot) : at;
  const wantX = over ? land.x + geo.rx * 0.02 : at.x - jarWidth() * 0.36;
  const wantY = over ? Math.max(jarWidth() * 0.82, land.y - geo.ry * 1.05) : at.y - jarWidth() * 0.6;
  p.lip.x += (wantX - p.lip.x) * Math.min(1, dt * 20);
  p.lip.y += (wantY - p.lip.y) * Math.min(1, dt * 20);
  p.scale += ((over ? airScale(wantY) : 1.12) - p.scale) * Math.min(1, dt * 14);
  p.turn += ((over || p.owed > 0 ? POUR_TILT_DEG : -8) - p.turn) * Math.min(1, dt * 15);
  if (over) p.spot = spot;
  if (over && p.owed <= 0 && p.turn < POUR_TILT_DEG * 0.8 && !at.done) {
    addScoop();
    p.tipped = true;
    p.owed += 1;
    p.flowing = true;
    p.tail = 0;
  }
  if (p.owed <= 0) {
    p.flowing = false;
    if (!at.done) return;
    if (p.tipped || at.canceled || locked) nextPhase('back');
    else if (!washing) pourAnyway(p);
  }
}

function pourAnyway(p) {
  p.from = { x: p.lip.x, y: p.lip.y, scale: p.scale };
  p.turnFrom = p.turn;
  p.held = null;
  nextPhase('fly');
}

function endPour() {
  pour.fromEl.classList.remove('is-out');
  jarEl.hidden = true;
  pour = null;
  if (mode === 'make' && !locked) hint.reset(unmixed > 0 ? 14000 : undefined);
  if (unmixed === 0 && mode === 'make') checkGoal();
}

function dropPours() {
  waiting = [];
  if (pour) pour.fromEl.classList.remove('is-out');
  pour = null;
  jarEl.hidden = true;
}

// ---- Stirring -----------------------------------------------------------------

function updateSpoon(dt) {
  const canStir = shownTotal > 0.3 && !washing;
  let to;
  stillFor += dt;
  if (canStir && unmixed > 0 && !settling && (!spoon.to || stillFor > SPOON_WAITS_SECONDS)) {
    spoon.self = true;
    spoon.turn += dt * 5.4;
    const reach = 0.5 + 0.16 * Math.sin(spoon.turn * 0.37);
    to = { x: Math.cos(spoon.turn) * reach, y: Math.sin(spoon.turn) * reach };
  } else if (spoon.to) {
    to = spoon.to;
    spoon.self = false;
  } else {
    spoon.self = false;
    to = { x: 0.66, y: 0.05 };
  }
  spoon.stirring = !!(canStir && (spoon.to || spoon.self));
  const pull = spoon.to && !spoon.self ? 24 : 9;
  const nx = spoon.x + (to.x - spoon.x) * Math.min(1, dt * pull);
  const ny = spoon.y + (to.y - spoon.y) * Math.min(1, dt * pull);
  const vx = (nx - spoon.x) / dt;
  const vy = (ny - spoon.y) / dt;
  const speed = Math.hypot(vx, vy);
  const most = speed > 5 ? 5 / speed : 1;
  spoon.vx = vx * most;
  spoon.vy = vy * most;
  spoon.x = nx;
  spoon.y = ny;

  const across = Math.max(SPOON_REACH, fillFor(shownTotal));
  const at = { x: geo.x + spoon.x * across * geo.rx, y: surfaceY() - spoon.y * across * geo.ry };
  spoon.tip = at;
  const lean = Math.max(-16, Math.min(16, spoon.vx * 5));
  const size = geo.unit * 340;
  spoonEl.style.transform = 'translate(' + (at.x - geo.bowlLeft - size * 0.205) + 'px,' + (at.y - geo.bowlTop - size * 1.365) + 'px) rotate(' + lean + 'deg)';
  setSlosh(spoon.stirring ? Math.hypot(spoon.vx, spoon.vy) : 0);
}

function updateMixing(dt) {
  if (unmixed === 0) return 0;
  if (settling) {
    unmixed = Math.max(0, unmixed - dt * SETTLE_PER_SECOND);
    if (unmixed === 0) onMixed();
    return 1 - Math.exp(-dt * 7);
  }
  const speed = spoon.stirring ? Math.hypot(spoon.vx, spoon.vy) : 0;
  const rate = MIXES_BY_ITSELF + Math.min(speed, 4) * MIXES_PER_STIR;
  unmixed *= Math.exp(-dt * rate);
  if (unmixed < MIXED_AT && !pour && !waiting.length) {
    settling = true;
    unmixed = MIXED_AT;
  }
  return 1 - Math.exp(-dt * rate * 0.5);
}

function drawSum(scoops) {
  const sum = document.createElement('span');
  sum.className = 'paint-sum';
  paintGroups(scoops).forEach(function(group) {
    for (let i = 0; i < group.count; i++) {
      const dot = document.createElement('span');
      dot.className = 'paint-sum__drop' + (i === 0 ? ' is-first' : '');
      dot.style.setProperty('--drop', mixHex(group.paint.parts));
      sum.appendChild(dot);
    }
  });
  return sum;
}

function showName(paint, recipe, preview = false) {
  nameEl.classList.toggle('is-recipe', preview);
  nameEl.textContent = '';
  const colors = new Set(recipe).size;
  if (recipe.length <= BOWL_SCOOPS && colors > 1) nameEl.appendChild(drawSum(recipe));
  nameEl.classList.toggle('is-long', recipe.length > 4 || colors > 2);
  nameEl.appendChild(document.createTextNode(paint.name));
  nameEl.style.setProperty('--ink', mixHex(paint.parts));
  nameEl.classList.add('is-shown');
}

function sayMix(paint, recipe) {
  speakText(paintMixWords(recipe, paint), { rate: 0.9 });
}

function hideName() {
  nameEl.classList.remove('is-shown');
}

// Smooth all through: this is the colour she made.
function onMixed() {
  settling = false;
  const paint = namePaint(bowl.parts).paint;
  spoonEl.style.setProperty('--tip', mixHex(bowl.parts));
  showName(paint, poured);
  session.mutateStats(function(stats) { stats.mixes += 1; });
  const isNew = keepPaint(paint);
  if (mode === 'make') {
    checkGoal(true);
    return;
  }
  sayMix(paint, poured);
  if (isNew) {
    audio.playFanfare();
    burst(bowlEl, paint);
  } else {
    audio.playChime();
  }
}

function burst(el, paint) {
  const rect = el.getBoundingClientRect();
  spawnConfetti({
    colors: [mixHex(paint.parts), mixHex(paint.parts), '#ffffff', '#ffd54f'],
    ownColors: true,
    count: 60,
    originLeft: ((rect.left + rect.width / 2) / window.innerWidth) * 100 + 'vw',
    originTop: ((rect.top + rect.height * 0.4) / window.innerHeight) * 100 + 'vh',
    minDistance: 24,
    distanceJitter: 44
  });
}

// A colour she hasn't made before goes in the box: a drop of it flies there.
function keepPaint(paint) {
  if (paintBox[paint.key]) return false;
  paintBox[paint.key] = true;
  savePaintBox();
  session.mutateStats(function(stats) { stats.mixNew.push(paint.name); });
  const well = boxEl.querySelector('[data-paint="' + paint.key + '"]');
  if (!well || mode !== 'freeplay') return true;
  const from = poolToStage({ x: 0, y: 0 });
  const to = well.getBoundingClientRect();
  const drop = document.createElement('div');
  drop.className = 'paint-drop';
  drop.style.background = mixHex(paint.parts);
  document.body.appendChild(drop);
  const start = { x: from.x + geo.stage.left, y: from.y + geo.stage.top };
  const end = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
  const top = Math.min(start.y, end.y) - 120;
  function land() {
    drop.remove();
    well.classList.add('is-full', 'is-new');
    well.setAttribute('aria-label', 'Pour ' + paint.name);
  }
  if (!drop.animate) {
    land();
    return true;
  }
  const flight = drop.animate([
    { transform: 'translate(' + start.x + 'px,' + start.y + 'px) rotate(45deg) scale(0.3)' },
    { transform: 'translate(' + (start.x + end.x) / 2 + 'px,' + top + 'px) rotate(45deg) scale(1.5)', offset: 0.45 },
    { transform: 'translate(' + end.x + 'px,' + end.y + 'px) rotate(45deg) scale(0.7)' }
  ], { duration: 900, easing: 'ease-in-out' });
  flight.onfinish = land;
  return true;
}

// ---- Washing the bowl -----------------------------------------------------------

function washBowl() {
  if (washing || bowl.total === 0 || locked || session.isSessionEnded()) return;
  if (pour && pour.phase === 'held') return;
  dropPours();
  shownTotal = Math.max(shownTotal, 0.6);
  washing = WASH_SECONDS;
  washFrom = shownTotal;
  unmixed = 0;
  settling = false;
  hideName();
  cancelSpeech();
  playDrain();
  washBtn.disabled = true;
  hint.stop();
  wake();
}

function updateWash(dt) {
  if (!washing) return;
  washing = Math.max(0, washing - dt);
  const left = washing / WASH_SECONDS;
  shownTotal = washFrom * Math.pow(left, 1.6);
  if (washing > 0) return;
  bowl = emptyBowl();
  poured = [];
  shownTotal = 0;
  spoonEl.style.removeProperty('--tip');
  for (let i = 0; i < 14; i++) {
    splash({ x: geo.x + (Math.random() - 0.5) * geo.rx, y: geo.y + (Math.random() - 0.3) * geo.ry }, 'rgba(129, 212, 250, 0.9)', 1);
  }
  if (mode === 'make' && !locked) hint.reset();
}

// ---- Drops in the air, and the stream ---------------------------------------------

function splash(at, hex, count) {
  for (let i = 0; i < count; i++) {
    const away = Math.random() * Math.PI * 2;
    drops.push({
      x: at.x, y: at.y, floor: at.y + (Math.random() - 0.3) * geo.ry * 0.5,
      vx: Math.cos(away) * geo.rx * (0.3 + Math.random() * 0.6),
      vy: -geo.ry * (1 + Math.random() * 1.3),
      r: geo.rx * (0.012 + Math.random() * 0.018),
      hex: hex
    });
  }
}

function updateDrops(dt) {
  const gravity = geo.ry * 7;
  drops = drops.filter(function(d) {
    d.vy += gravity * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.vy < 0 || d.y < d.floor) return true;
    if (!isOverBowl(d.x, d.y, 1.12)) splats.push({ x: d.x, y: d.y, r: d.r * 1.8, hex: d.hex, age: 0 });
    return false;
  });
  splats = splats.filter(function(s) {
    s.age += dt;
    return s.age < 5;
  }).slice(-30);
}

function drawAir() {
  const ctx = airCanvas.getContext('2d');
  ctx.clearRect(0, 0, geo.stage.width, geo.stage.height);
  splats.forEach(function(s) {
    ctx.globalAlpha = Math.min(1, (5 - s.age) / 1.5);
    ctx.fillStyle = s.hex;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r * 1.4, s.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  if (pour && pour.flow > 0 && !(pour.tail >= 1)) drawStream(ctx);
  drops.forEach(function(d) {
    ctx.fillStyle = d.hex;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.4, d.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  });
}

// A rope of paint from the pot's lip to the bowl: thinner as it falls, wavering
// a little, round because it is lit from the side.
function drawStream(ctx) {
  const land = poolToStage(pour.spot);
  const x0 = pour.lip.x;
  const y0 = pour.lip.y;
  const from = Math.min(1, pour.tail || 0);
  const to = pour.flow;
  const wide = geo.rx * 0.05;
  const now = lastFrame / 1000;
  const steps = 22;
  const left = [];
  const right = [];
  for (let i = 0; i <= steps; i++) {
    const s = from + (to - from) * (i / steps);
    const sway = Math.sin(s * 7 - now * 13) * wide * 0.2 * s;
    const x = x0 + (land.x - x0) * Math.sqrt(s) + sway;
    const y = y0 + (land.y - y0) * s;
    let w = wide * (1.12 - 0.42 * s) * (1 + 0.09 * Math.sin(s * 19 - now * 24));
    if (from > 0 && i === 0) w *= 0.3;
    if (to < 1 && i === steps) w *= 1.25;
    left.push([x - w, y]);
    right.push([x + w, y]);
  }
  ctx.beginPath();
  left.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
  const end = left[steps];
  const across = right[steps];
  ctx.quadraticCurveTo((end[0] + across[0]) / 2, end[1] + wide * (to < 1 ? 1.6 : 0.7), across[0], across[1]);
  right.reverse().forEach(function(p) { ctx.lineTo(p[0], p[1]); });
  ctx.closePath();
  ctx.fillStyle = pour.hex;
  ctx.fill();
  const round = ctx.createLinearGradient(land.x - wide, 0, land.x + wide * 1.4, 0);
  round.addColorStop(0, 'rgba(0, 0, 0, 0.16)');
  round.addColorStop(0.32, 'rgba(255, 255, 255, 0.5)');
  round.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  round.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
  ctx.fillStyle = round;
  ctx.fill();

  if (to >= 1 && from < 1) {
    // The soft mound where it lands.
    const swell = 1 + 0.08 * Math.sin(now * 20);
    ctx.fillStyle = pour.hex;
    ctx.beginPath();
    ctx.ellipse(land.x, land.y + wide * 0.2, wide * 2 * swell, wide * 0.85 * swell, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = Math.max(1.5, wide * 0.16);
    ctx.beginPath();
    ctx.ellipse(land.x, land.y + wide * 0.1, wide * 1.6 * swell, wide * 0.6 * swell, 0, Math.PI * 1.05, Math.PI * 1.7);
    ctx.stroke();
  }
}

// ---- Every frame ---------------------------------------------------------------

function updateTip(dt) {
  let pushX = -tip.x * 70 - tip.vx * 3.6;
  let pushY = -tip.y * 70 - tip.vy * 3.6;
  if (pour && pour.rate > 0) {
    pushX += pour.spot.x * 5 + Math.sin(lastFrame / 90) * 2.4;
    pushY += pour.spot.y * 3;
  }
  if (spoon.stirring) {
    pushX += spoon.vx * 1.9;
    pushY += spoon.vy * 0.9;
  }
  if (washing) pushX += Math.sin(lastFrame / 70) * 5;
  tip.vx += pushX * dt;
  tip.vy += pushY * dt;
  tip.x += tip.vx * dt;
  tip.y += tip.vy * dt;
}

function onFrame(now) {
  loopFrame = null;
  const gap = now - lastFrame;
  const dt = Math.max(0.004, Math.min(0.05, gap / 1000));
  lastFrame = now;
  watchSpeed(gap);

  updatePour(dt);
  updateWash(dt);
  updateSpoon(dt);
  const blend = updateMixing(dt);
  updateTip(dt);
  updateDrops(dt);

  owedToFluid.dt += dt;
  owedToFluid.keep *= 1 - blend;
  if (framesSeen % fluid.level().every === 0) {
    drawPaint(owedToFluid.dt, 1 - owedToFluid.keep);
    owedToFluid = { dt: 0, keep: 1 };
  }
  drawAir();

  const busy = pour || waiting.length || washing || unmixed > 0 || drops.length || splats.length || spoon.to || spoon.stirring;
  quietFor = busy ? 0 : quietFor + dt;
  if (quietFor < 2.5) loopFrame = requestAnimationFrame(onFrame);
  else setSlosh(0);
}

function drawPaint(dt, blend) {
  const fill = fillFor(shownTotal);
  const pouring = pour && pour.rate > 0;
  const landing = pouring ? 0.11 / Math.max(fill, 0.3) : 1;
  const steps = fill === 0 ? 0 : Math.min(3, Math.ceil(dt / 0.024));
  for (let i = 0; i < steps; i++) {
    fluid.step(dt / steps, {
      drag: washing ? 0.1 : 0.55,
      drain: washing ? 9 : 0,
      spoon: [spoon.x, spoon.y, 0.17, spoon.stirring ? 1 : 0],
      spoonSpeed: [spoon.vx, spoon.vy],
      pour: pouring ? [pour.spot.x, pour.spot.y, landing, shownTotal > 0.95 ? pour.rate / shownTotal : 0] : [0, 0, 1, 0],
      drop: pouring && i === 0 && Math.random() < 0.5 ? [pour.spot.x, pour.spot.y, landing * 0.8, -1.1 - Math.random()] : [0, 0, 1, 0],
      paint: pouring ? toShader(pour.paint.parts) : [0, 0, 0, 0],
      average: toShader(bowl.parts),
      blend: 1 - Math.pow(1 - blend, 1 / steps)
    });
  }
  if (fill > 0 || drawnFill !== 0) drawSurface(fill);
  drawnFill = fill;
}

function drawSurface(fill) {
  fluid.show({
    middle: [(geo.x - geo.paintLeft) / geo.paintW, 1 - (surfaceY() - geo.paintTop) / geo.paintH],
    radius: [geo.rx / geo.paintW, geo.ry / geo.paintH],
    tip: [tip.x, tip.y],
    fill: fill,
    dim: nightQuery.matches ? 0.84 : 1
  });
}

// An older iPad that can't keep up gets coarser paint, not slower paint. The
// first second doesn't count: every page is slow while it is still loading.
function watchSpeed(gap) {
  framesSeen += 1;
  if (framesSeen < 60 || gap > 200) return;
  slowFrames = gap > SLOW_FRAME_MS ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
  if (slowFrames < 24) return;
  slowFrames = 0;
  const quality = fluid.ease();
  if (quality == null) return;
  layout();
  try {
    localStorage.setItem(PAINT_QUALITY_KEY, String(quality));
  } catch (_) {}
}

function wake() {
  quietFor = 0;
  if (loopFrame != null || session.isSessionEnded()) return;
  lastFrame = performance.now();
  loopFrame = requestAnimationFrame(onFrame);
}

// ---- Make It --------------------------------------------------------------------

function sayWish(queue = false) {
  speakText('Make ' + goal.name + '!', { rate: 0.9, queue });
}

function dealWish() {
  roundSerial += 1;
  locked = false;
  wrongPots = 0;
  hinted = false;
  goal = pickPaintGoal(ladder.getRung(), goalsSeen, Math.random, BLUE_FIFTEEN.on ? 'blue' : null);
  goalsSeen.push(goal.key);
  const thingKey = pickNotSeenLately(PAINT_THINGS.map(function(t) { return t.key; }), thingsSeen);
  thing = PAINT_THINGS.find(function(t) { return t.key === thingKey; });
  thingsSeen.push(thing.key);
  const hex = mixHex(goal.parts);
  wishThingEl.className = 'paint-wish__thing';
  wishThingEl.innerHTML = paintThingSvg(thing);
  wishThingEl.style.setProperty('--thing-paint', hex);
  wishDropEl.style.setProperty('--goal', hex);
  wishNameEl.textContent = goal.name;
  wishRecipeEl.textContent = '';
  if (PAINT_LEVELS[ladder.getRung()].showsRecipe) wishRecipeEl.appendChild(drawSum(paintRecipe(goal)));
  bowlEl.style.setProperty('--rim', hex);
  renderShelf();
  emptyNow();
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (!session.isSessionEnded()) sayWish(true);
  }, 420);
  hint.reset();
  wake();
}

function emptyNow() {
  dropPours();
  bowl = emptyBowl();
  shownTotal = 0;
  unmixed = 0;
  settling = false;
  washing = 0;
  poured = [];
  drops = [];
  splats = [];
  spoonEl.style.removeProperty('--tip');
  washBtn.disabled = true;
  hideName();
}

// The bowl has come to rest on a colour. If it isn't the one yet, she hears what
// it is and carries on: every scoop is a step, so there is no X here.
function checkGoal(justMixed) {
  if (!goal || locked || waiting.length || bowl.total === 0) return;
  if (hasMadePaint(bowl, goal)) {
    finishWish();
    return;
  }
  const onlyWashingHelps = paintHint(bowl, goal) === 'wash';
  if (justMixed) {
    sayMix(namePaint(bowl.parts).paint, poured);
    audio.playSoftTone();
    if (!onlyWashingHelps) hint.registerMiss();
  }
  if (onlyWashingHelps) hint.showNow();
}

function finishWish() {
  locked = true;
  hint.stop();
  const outcome = paintRoundOutcome(wrongPots, hinted);
  ladder.recordRound(outcome);
  session.mutateStats(function(stats) {
    stats.makeCorrect += 1;
    if (outcome === 'missed') pushUniqueStruggle(stats.makeStruggled, goal.name);
  });
  audio.playChime();
  sayMix(goal, poured);
  wishThingEl.classList.add('is-painted');
  const serial = roundSerial;
  cheerTimer = window.setTimeout(function() {
    cheerTimer = null;
    if (serial !== roundSerial || session.isSessionEnded()) return;
    wishThingEl.classList.add('is-happy');
    audio.playFanfare();
    burst(wishThingEl, goal);
  }, 1500);
  nextTimer = window.setTimeout(function() {
    nextTimer = null;
    if (serial === roundSerial && !session.endsHere()) dealWish();
  }, NEXT_WISH_MS);
}

// ---- Her hands --------------------------------------------------------------------

let holds = {};

function onPotDown(event) {
  const pot = event.target.closest('.paint-jar, .paint-well');
  if (!pot || !canPour() || holds[event.pointerId]) return;
  const paint = paintByKey(pot.dataset.paint);
  if (pot.classList.contains('paint-well') && !paintBox[paint.key]) return;
  event.preventDefault();
  dropIntro();
  holds[event.pointerId] = { pot: pot, paint: paint, x: event.clientX, y: event.clientY, at: null };
}

function onPointerMove(event) {
  const hold = holds[event.pointerId];
  if (hold) {
    if (!hold.at) {
      if (Math.hypot(event.clientX - hold.x, event.clientY - hold.y) < 12 || pour || waiting.length) return;
      // It has left the shelf: now it goes where her finger goes.
      hold.at = pointOnStage(event);
      speakText(hold.paint.name, { rate: 0.95 });
      hint.stop();
      beginPour({ paint: hold.paint, from: jarStart(hold.pot), fromEl: hold.pot, held: hold.at });
      wake();
    }
    const at = pointOnStage(event);
    hold.at.x = at.x;
    hold.at.y = at.y;
    return;
  }
  if (spoon.to && event.pointerId === spoon.id) {
    const at = pointOnStage(event);
    spoon.to = stageToPool(at.x - spoon.grab.x, at.y - spoon.grab.y);
    stillFor = 0;
  }
}

function onPointerUp(event) {
  const hold = holds[event.pointerId];
  if (hold) {
    if (hold.at) Object.assign(hold.at, { done: true, canceled: event.type !== 'pointerup' });
    else if (event.type === 'pointerup') askForPour(hold.paint, hold.pot);
    delete holds[event.pointerId];
    return;
  }
  if (spoon.to && event.pointerId === spoon.id) spoon.to = null;
}

function isOnSpoonHandle(at) {
  if (!spoon.tip) return false;
  const size = geo.unit * 340;
  const top = { x: size * 0.66, y: -size * 1.285 };
  const from = { x: at.x - spoon.tip.x, y: at.y - spoon.tip.y };
  const along = Math.max(0, Math.min(1, (from.x * top.x + from.y * top.y) / (top.x * top.x + top.y * top.y)));
  return Math.hypot(from.x - top.x * along, from.y - top.y * along) < Math.max(30, size * 0.16);
}

function onTableDown(event) {
  if (event.target.closest('.paint-wash') || session.isSessionEnded()) return;
  const at = pointOnStage(event);
  const byHandle = isOnSpoonHandle(at);
  if (!byHandle && !isOverBowl(at.x, at.y, 1.08)) return;
  event.preventDefault();
  spoon.id = event.pointerId;
  spoon.grab = byHandle ? { x: at.x - spoon.tip.x, y: at.y - spoon.tip.y } : { x: 0, y: 0 };
  spoon.to = stageToPool(at.x - spoon.grab.x, at.y - spoon.grab.y);
  stillFor = 0;
  wake();
}

function showWhatMakes(paint) {
  const recipe = paintRecipe(paint, paintBox);
  sayMix(paint, recipe);
  showName(paint, recipe, true);
  for (const key of new Set(recipe)) {
    flashHintEl(jarFor(key) || boxEl.querySelector('[data-paint="' + key + '"]'));
  }
}

function onWishTap(event) {
  if (!goal || session.isSessionEnded()) return;
  dropIntro();
  if (wishThingEl.contains(event.target)) {
    wishThingEl.classList.remove('is-poked');
    void wishThingEl.offsetWidth;
    wishThingEl.classList.add('is-poked');
  }
  if (locked) sayMix(goal, poured);
  else sayWish();
}

// ---- Coming and going ----------------------------------------------------------------

function dropIntro() {
  if (introTimer == null) return;
  clearTimeout(introTimer);
  introTimer = null;
}

function stopPaintGame() {
  roundSerial += 1;
  [introTimer, nextTimer, cheerTimer].forEach(function(timer) {
    if (timer != null) clearTimeout(timer);
  });
  introTimer = null;
  nextTimer = null;
  cheerTimer = null;
  if (loopFrame != null) cancelAnimationFrame(loopFrame);
  loopFrame = null;
  setSlosh(0);
  hint.stop();
  cancelSpeech();
  dropPours();
  holds = {};
  spoon.to = null;
  locked = false;
}

function setMode(next) {
  if (session.isSessionEnded()) return;
  stopPaintGame();
  mode = next;
  rememberSessionMode(PAINT_SESSION_KEY, mode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  stageEl.dataset.mode = mode;
  drawnFill = null;
  boxEl.hidden = mode !== 'freeplay';
  wishEl.hidden = mode !== 'make';
  session.mutateStats(function(stats) {
    if (mode === 'make') stats.usedMake = true;
    else stats.usedFreeplay = true;
  });
  renderShelf();
  if (mode === 'make') {
    layout();
    dealWish();
    return;
  }
  goal = null;
  bowlEl.style.removeProperty('--rim');
  renderBox();
  emptyNow();
  layout();
  wake();
}

function startPaint() {
  if (session.isSessionEnded()) return;
  setMode(readSessionMode(PAINT_SESSION_KEY, 'freeplay') === 'make' ? 'make' : 'freeplay');
}

shelfEl.addEventListener('pointerdown', onPotDown);
boxEl.addEventListener('pointerdown', onPotDown);
tableEl.addEventListener('pointerdown', onTableDown);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerUp);
[shelfEl, boxEl].forEach(function(el) {
  // Enter or Space on a pot (a tap has already poured by the time it clicks).
  el.addEventListener('click', function(event) {
    const pot = event.target.closest('.paint-jar, .paint-well');
    if (!pot || !canPour()) return;
    if (pot.classList.contains('paint-well') && !paintBox[pot.dataset.paint]) {
      showWhatMakes(paintByKey(pot.dataset.paint));
      return;
    }
    if (event.detail === 0) askForPour(paintByKey(pot.dataset.paint), pot);
  });
});
washBtn.addEventListener('click', function() {
  washBowl();
  washBtn.blur();
});
wishEl.addEventListener('click', onWishTap);
document.querySelectorAll('.mode-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.dataset.mode !== mode) setMode(btn.dataset.mode);
    btn.blur();
  });
});
const tableWatcher = new ResizeObserver(function() {
  layout();
  drawnFill = null;
  wake();
});
tableWatcher.observe(stageEl);
tableWatcher.observe(tableEl);

initGamePage({
  session: session,
  stop: stopPaintGame,
  start: startPaint,
  onResume: startPaint
});
