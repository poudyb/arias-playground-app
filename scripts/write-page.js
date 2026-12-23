const canvasEl = document.getElementById('puzzle-canvas');
const barEl = document.getElementById('marker-bar');
const againBtnEl = document.getElementById('again-btn');
const showBtnEl = document.getElementById('show-btn');
const wipeBtnEl = document.getElementById('wipe-btn');

const WRITING_SESSION_KEY = 'ariaWritingSession';
const BOOK_KEY = 'ariaWritingBook';
const DRAWINGS_KEY = 'ariaWritingDrawings';
const WORD_TURN_KEY = 'ariaWritingWordTurn';
const LETTER_PICTURES = 'assets/spelling/';

// Lengths called "units" are the letter's own: every letter is 100 tall.
const INK_UNITS = 6.5;
const FILLED_UNITS = 27;
const WORD_GAP_UNITS = 38;
const FLIP_SECONDS = 0.75;
// A palm resting on the page is much wider than a fingertip.
const PALM_PX = 110;
const MOST_FINGERS = 3;
// With no lines to follow, this long after she stops is when she has finished.
const FINISHED_SECONDS = 3.2;
const FILL_SECONDS = 0.8;
const PARTY_SECONDS = { letter: 4.8, word: 5.6 };

const MARKERS = ['#e53935', '#fb8c00', '#43a047', '#1e88e5', '#8e24aa', 'rainbow'];
const RAINBOW_STOPS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];
const W_INK = '#263238';

let mode = 'letters';
let sheet = null;
let paper = { x: 0, y: 0, w: 0, h: 0 };
let view = { u: 5, x: 0, y: 0 };
let party = { u: 3, x: 0, y: 0 };
let lines = {};
let marker = 0;
let clock = 0;
let bits = [];
let bumps = [];
let flip = null;
let mine = null;
let serial = 0;
let timers = [];
let recentWords = [];
let lastBump = 0;

const letterFont = getComputedStyle(document.documentElement).getPropertyValue('--font-letters') || 'sans-serif';
const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

// The letters as points, for drawing, for tracing and for telling them apart.
const LETTERS = {};
Object.keys(LETTER_STROKES).forEach(function(key) {
  const letter = LETTER_STROKES[key];
  LETTERS[key] = Object.assign({ lines: letter.strokes.map(function(s) { return pathPoints(s.d, 40)[0].points; }) }, letter);
});

let book = readBook(recall(BOOK_KEY));
let drawings = readDrawings(recall(DRAWINGS_KEY));

function recall(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}

function keep(key, value) {
  try { localStorage.setItem(key, value); } catch (_) {}
}

// ---- For the grown-up ----------------------------------------------------------------

function renderSummary(boardEl, stats) {
  if (stats.usedLetters) {
    const body = createIntroBody(stats.lettersDone === 0
      ? 'Pick a marker and write a letter!'
      : 'You wrote ' + stats.lettersDone + ' letter' + (stats.lettersDone === 1 ? '' : 's') + '!');
    // How much help each letter comes with, which she is never told.
    const own = Object.keys(book).filter(function(key) { return book[key].own; });
    if (own.length) {
      appendBodyNote(body, 'Writes these on her own:');
      body.appendChild(createPillWrap(own, function(pill, key) { pill.textContent = key; }));
    }
    WRITING_STEPS.slice().reverse().forEach(function(step, back) {
      const at = WRITING_STEPS.length - 1 - back;
      const here = Object.keys(book).filter(function(key) { return book[key].step === at && !book[key].own && book[key].last > 0; });
      if (here.length) appendBodyNote(body, step.about + ': ' + here.join(', ') + '.');
    });
    appendBodyNote(body, 'One tidy try gives a letter less help; two hard ones in a row give some back.');
    if (stats.lettersHard.length) {
      appendBodyNote(body, 'Tricky today:');
      body.appendChild(createPillWrap(stats.lettersHard, function(pill, key) { pill.textContent = key; }));
    }
    appendScoreSection(boardEl, { icon: '✏️', title: 'Letters', body: body });
  } else {
    appendMutedSection(boardEl, { icon: '✏️', title: 'Letters', body: 'Not played this time.' });
  }
  if (stats.usedWords) {
    const body = createIntroBody(stats.wordsWritten.length === 0 ? 'Trace every letter to write a word!' : 'You wrote these words!');
    if (stats.wordsWritten.length) body.appendChild(createPillWrap(stats.wordsWritten, function(pill, word) { pill.textContent = word; }));
    appendScoreSection(boardEl, { icon: '📖', title: 'Words', body: body });
  } else {
    appendMutedSection(boardEl, { icon: '📖', title: 'Words', body: 'Not played this time.' });
  }
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: WRITING_SESSION_KEY,
  statsKey: 'ariaWritingStats',
  defaultStats: createWritingStats,
  normalizeStats: normalizeWritingStats,
  stopGame: stopWriting,
  renderSummary: renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const sound = createAliveSounds(audio);
const scratch = createScratch();

const hint = createHintNudge({
  idleMs: 10000,
  flashEveryMs: 6000,
  onFlash: showHint,
  isActive: function() {
    return sheet != null && sheet.stage === 'write' && !sheet.demo && !isDrawing() && !flip && !session.isSessionEnded();
  }
});

const board = createPlayCanvas(canvasEl, {
  onResize: layout,
  onFrame: drawFrame
});

if (document.fonts && document.fonts.load) {
  document.fonts.load('700 40px ' + letterFont).then(function() { board.wake(); }, function() {});
}

const pictures = {};
function pictureOf(img) {
  if (!img) return null;
  if (!pictures[img]) {
    pictures[img] = new Image();
    pictures[img].src = LETTER_PICTURES + img;
  }
  return pictures[img];
}

function later(ms, run) {
  const now = serial;
  timers.push(window.setTimeout(function() {
    if (now === serial && !session.isSessionEnded()) run();
  }, ms));
}

// The felt tip on the paper: a soft hiss that follows how fast she draws.
function createScratch() {
  let hiss = null;
  return {
    start: function() {
      audio.whenRunning(function(ctx) {
        if (hiss || !isDrawing()) return;
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        filter.type = 'bandpass';
        filter.frequency.value = 2100;
        filter.Q.value = 0.9;
        gain.gain.value = 0;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start();
        hiss = { source: source, gain: gain, ctx: ctx };
      });
    },
    move: function(speed) {
      if (hiss) hiss.gain.gain.setTargetAtTime(Math.min(0.05, speed * 0.00006), hiss.ctx.currentTime, 0.03);
    },
    rest: function() {
      if (hiss) hiss.gain.gain.setTargetAtTime(0, hiss.ctx.currentTime, 0.04);
    },
    stop: function() {
      if (!hiss) return;
      hiss.gain.gain.setTargetAtTime(0, hiss.ctx.currentTime, 0.03);
      hiss.source.stop(hiss.ctx.currentTime + 0.2);
      hiss = null;
    }
  };
}

// ---- The sheet --------------------------------------------------------------------------

function makeGlyph(key, step, x) {
  const letter = LETTERS[key];
  return {
    key: key, letter: letter, step: step, help: WRITING_STEPS[step], x: x,
    traces: tracesAt(letter, x), done: false, age: 0, poked: 0, move: Math.floor(Math.random() * 3), color: marker, blink: 1 + Math.random() * 2
  };
}

function tracesAt(letter, x) {
  return letter.lines.map(function(points, i) {
    const trace = makeTrace(points.map(function(p) { return [p[0] + x, p[1]]; }));
    trace.say = letter.strokes[i].say;
    return trace;
  });
}

function makeSheet(kind, glyphs, picture, word) {
  const last = glyphs[glyphs.length - 1];
  return {
    kind: kind, glyphs: glyphs, w: last.x + last.letter.w, picture: picture, word: word,
    ink: [], leaving: null, stage: 'write', clock: 0, demo: null, peek: 0, nudged: 0,
    on: 0, off: 0, helped: false, missed: false, judgeIn: null, doneFor: 0, taken: 0, said: false, shown: false
  };
}

function layout(w, h) {
  const bar = barEl.hidden ? 0 : barEl.offsetHeight;
  paper = { x: 10, y: 20, w: w - 20, h: h - 20 - Math.max(12, bar) };
  if (!sheet) return;
  const air = FILLED_UNITS + 14;
  const u = Math.min(paper.w / (sheet.w + air), (paper.h - 24) / (100 + air));
  view = { u: u, x: paper.x + paper.w / 2 - sheet.w / 2 * u, y: paper.y + 24 + (paper.h - 24) / 2 - 50 * u };
  // Once it's written it stands back to make room for the picture.
  const beside = sheet.kind === 'letter' && paper.w > paper.h;
  const small = beside
    ? Math.min(paper.w * 0.44 / (sheet.w + air), paper.h * 0.66 / (100 + air))
    : Math.min(paper.w * 0.94 / (sheet.w + air), paper.h * 0.42 / (100 + air));
  const at = beside ? [paper.x + paper.w * 0.29, paper.y + paper.h * 0.58] : [paper.x + paper.w / 2, paper.y + paper.h * 0.73];
  party = { u: small, x: at[0] - sheet.w / 2 * small, y: at[1] - 50 * small };
  sheet.pictureAt = beside
    ? { x: paper.x + paper.w * 0.71, y: paper.y + paper.h * 0.55, size: Math.min(paper.w * 0.4, paper.h * 0.62) }
    : { x: paper.x + paper.w / 2, y: paper.y + paper.h * 0.29, size: Math.min(paper.w * 0.7, paper.h * 0.42) };
}

// Where a point of the sheet is on the canvas, before any dancing.
function toPx(x, y) {
  const k = sheet.stage === 'party' ? aliveEase((sheet.clock - 0.35) / 0.7) : 0;
  const u = view.u + (party.u - view.u) * k;
  return [view.x + (party.x - view.x) * k + x * u, view.y + (party.y - view.y) * k + y * u, u];
}

function toUnits(x, y) {
  return [(x - view.x) / view.u, (y - view.y) / view.u];
}

// How a finished letter is moving: about its feet, in units.
function poseOf(glyph) {
  const pose = { jump: 0, sx: 1, sy: 1, turn: 0, bend: 0 };
  if (!glyph.done) return pose;
  const partying = sheet.stage === 'party';
  const wait = partying ? sheet.glyphs.indexOf(glyph) * 0.13 : 0;
  const t = (partying ? sheet.clock : glyph.age) - FILL_SECONDS * 0.8 - wait;
  if (t > 0) {
    if (!partying) {
      if (t < 0.5) hop(pose, t / 0.5, 13);
    } else if (glyph.move === 0 || t > 2.2) {
      hop(pose, t % 0.62 / 0.62, 17);
    } else if (glyph.move === 1) {
      pose.bend = 8 * Math.min(1, t * 2);
    } else {
      pose.turn = Math.sin(t * 7) * 0.2 * Math.min(1, t * 2);
      pose.sy = 1 + Math.sin(t * 14) * 0.05;
    }
  }
  if (glyph.poked > 0) hop(pose, 1 - glyph.poked, 30);
  return pose;
}

function hop(pose, f, high) {
  pose.jump += Math.sin(f * Math.PI) * high;
  const land = Math.max(0, Math.cos(f * Math.PI * 2));
  pose.sy = 1 - land * 0.13;
  pose.sx = 1 + land * 0.11;
}

function posed(glyph, pose, x, y) {
  const middle = glyph.x + glyph.letter.w / 2;
  let px = (x - middle + pose.bend * Math.sin(clock * 7 + y * 0.055)) * pose.sx;
  let py = (y - 114) * pose.sy;
  if (pose.turn) {
    const c = Math.cos(pose.turn);
    const s = Math.sin(pose.turn);
    const turned = px * c - py * s;
    py = px * s + py * c;
    px = turned;
  }
  return toPx(middle + px, 114 + py - pose.jump);
}

// ---- Drawing: the paper --------------------------------------------------------------------------

function roundedBox(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPaper(ctx, w, h) {
  const night = nightQuery.matches;
  ctx.fillStyle = night ? '#2b2118' : '#ffcc80';
  ctx.fillRect(0, 0, w, h);
  // The pages underneath.
  [6, 3, 0].forEach(function(down) {
    ctx.fillStyle = night ? (down ? '#1f262c' : '#2e3840') : (down ? '#eee3d2' : '#ffffff');
    ctx.strokeStyle = night ? '#141a1f' : 'rgba(120, 80, 30, 0.25)';
    ctx.lineWidth = 1.5;
    roundedBox(ctx, paper.x, paper.y, paper.w, paper.h - 8 + down, 14);
    ctx.fill();
    ctx.stroke();
  });
}

// The blue wire her coloring book is bound with.
function drawCoil(ctx) {
  const night = nightQuery.matches;
  const count = Math.max(8, Math.round(paper.w / 44));
  for (let i = 0; i < count; i++) {
    const x = paper.x + paper.w * (i + 0.5) / count;
    ctx.fillStyle = night ? '#11161a' : '#8d6e4f';
    ctx.beginPath();
    ctx.arc(x, paper.y + 13, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'round';
    [['#1a3fb0', 6], ['#5c86f2', 2]].forEach(function(wire) {
      ctx.strokeStyle = wire[0];
      ctx.lineWidth = wire[1];
      ctx.beginPath();
      ctx.moveTo(x, paper.y + 13);
      ctx.bezierCurveTo(x - 10, paper.y + 2, x - 6, paper.y - 15, x + 3, paper.y - 13);
      ctx.stroke();
    });
  }
}

// The lines a page for writing has.
function drawRules(ctx) {
  const night = nightQuery.matches;
  const top = toPx(0, -INK_UNITS / 2)[1];
  const middle = toPx(0, 50)[1];
  const base = toPx(0, 100 + INK_UNITS / 2)[1];
  ctx.lineCap = 'butt';
  [[top, night ? '#4b6a86' : '#90caf9', []], [middle, night ? '#4b6a86' : '#bbdefb', [14, 12]], [base, night ? '#8a5560' : '#ef9a9a', []]].forEach(function(rule) {
    ctx.strokeStyle = rule[1];
    ctx.lineWidth = 3;
    ctx.setLineDash(rule[2]);
    ctx.beginPath();
    ctx.moveTo(paper.x + 14, rule[0]);
    ctx.lineTo(paper.x + paper.w - 14, rule[0]);
    ctx.stroke();
  });
  ctx.setLineDash([]);
}

// ---- Drawing: a letter -------------------------------------------------------------------------------

function pathOf(ctx, points) {
  ctx.beginPath();
  points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
}

function strokeAll(ctx, paths, color, width) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  paths.forEach(function(points) {
    pathOf(ctx, points);
    ctx.stroke();
  });
}

function pathsOf(glyph, pose) {
  return glyph.traces.map(function(trace) {
    return trace.samples.map(function(p) { return posed(glyph, pose, p[0], p[1]); });
  });
}

function currentTrace() {
  for (let g = 0; g < sheet.glyphs.length; g++) {
    const glyph = sheet.glyphs[g];
    if (glyph.done || !glyph.help.road) continue;
    const i = glyph.traces.findIndex(function(trace) { return !trace.done; });
    if (i >= 0) return { glyph: glyph, trace: glyph.traces[i], number: i + 1 };
  }
  return null;
}

// The hollow letter, with the stroke to draw now lit up.
function drawRoad(ctx, glyph, current) {
  const night = nightQuery.matches;
  const paths = pathsOf(glyph, poseOf(glyph));
  const u = view.u;
  const width = glyph.help.road * u;
  strokeAll(ctx, paths, night ? '#dfe6ea' : W_INK, width + Math.max(6, u * 2.6));
  strokeAll(ctx, paths, night ? '#3c4a54' : '#ffffff', width);
  if (current && current.glyph === glyph) {
    const lit = paths[glyph.traces.indexOf(current.trace)];
    strokeAll(ctx, [lit], night ? '#5a5638' : '#fff3c4', width - 2);
  }
}

function drawDashes(ctx, glyph, current, alpha) {
  const u = view.u;
  const night = nightQuery.matches;
  ctx.globalAlpha = alpha;
  ctx.setLineDash([0.1, u * 6.2]);
  pathsOf(glyph, poseOf(glyph)).forEach(function(points, i) {
    const on = current && current.trace === glyph.traces[i];
    strokeAll(ctx, [points], on ? (night ? '#ffe082' : '#ff8f00') : (night ? '#78909c' : '#b0bec5'), u * (on ? 3.6 : 3));
  });
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

// Little stars along the road, taken as she passes them.
function drawPips(ctx, glyph, current) {
  glyph.traces.forEach(function(trace) {
    if (trace.done) return;
    const on = current && current.trace === trace;
    trace.pips.forEach(function(at, i) {
      if (trace.taken[i]) return;
      const p = toPx(trace.samples[at][0], trace.samples[at][1]);
      const beat = on ? 1 + 0.16 * Math.sin(clock * 5 - i * 0.7) : 0.62;
      drawSpark(ctx, p[0], p[1], view.u * 4.4 * beat, on ? '#ffb300' : (nightQuery.matches ? '#6b7a84' : '#cfd8dc'));
    });
  });
}

function drawStart(ctx, x, y, number, size) {
  const r = Math.max(13, view.u * 6) * size;
  ctx.fillStyle = '#2e7d32';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!number) return;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 ' + r * 1.35 + 'px ' + letterFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), x, y + r * 0.05);
}

// Where to begin, and three little arrows running the way the hand goes.
function drawWay(ctx, current) {
  const trace = current.trace;
  const green = nightQuery.matches ? '#a5d6a7' : '#2e7d32';
  const first = trace.taken.indexOf(false);
  const from = trace.pips[Math.max(0, first)];
  const last = trace.samples.length - 1;
  const lap = 1.1 + last / 45;
  const at = from + (last - from) * aliveEase(Math.min(1, clock % (lap + 0.5) / lap));
  if (clock % (lap + 0.5) < lap) {
    [0, 5, 10].forEach(function(back, i) {
      const k = Math.round(at - back);
      if (k <= from + 2 || k >= last) return;
      const a = trace.samples[k - 1];
      const b = trace.samples[k + 1];
      const p = toPx(trace.samples[k][0], trace.samples[k][1]);
      const r = view.u * 3.6;
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      ctx.globalAlpha = 1 - i * 0.28;
      ctx.strokeStyle = green;
      ctx.lineWidth = r * 0.62;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      pathOf(ctx, [[-r * 0.5, -r], [r * 0.5, 0], [-r * 0.5, r]]);
      ctx.stroke();
      ctx.restore();
    });
  }
  const p = toPx(trace.samples[from][0], trace.samples[from][1]);
  const many = current.glyph.traces.length > 1;
  drawStart(ctx, p[0], p[1], first === 0 && many ? current.number : 0, (first === 0 ? 1 : 0.7) + 0.1 * Math.sin(clock * 5));
}

// Only where each stroke begins. Two that begin together stand side by side.
function drawStarts(ctx, glyph) {
  const spots = [];
  glyph.traces.forEach(function(trace, i) {
    let k = 0;
    while (k < trace.samples.length - 1 && spots.some(function(s) { return Math.hypot(s[0] - trace.samples[k][0], s[1] - trace.samples[k][1]) < 13; })) k += 1;
    spots.push(trace.samples[k]);
    const p = toPx(trace.samples[k][0], trace.samples[k][1]);
    drawStart(ctx, p[0], p[1], glyph.traces.length > 1 ? i + 1 : 0, 0.92);
  });
}

function fillOf(ctx, color, from, to) {
  if (MARKERS[color] !== 'rainbow') return MARKERS[color];
  const g = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
  RAINBOW_STOPS.forEach(function(stop, i) { g.addColorStop(i / (RAINBOW_STOPS.length - 1), stop); });
  return g;
}

// A finished letter: the color spreads from her line to the walls, then it
// opens its eyes.
function drawFilled(ctx, glyph) {
  const pose = poseOf(glyph);
  const paths = pathsOf(glyph, pose);
  const u = toPx(0, 0)[2];
  const f = aliveEase(glyph.age / FILL_SECONDS);
  const width = (INK_UNITS + (FILLED_UNITS - INK_UNITS) * f) * u;
  const box = [posed(glyph, pose, glyph.x, 0), posed(glyph, pose, glyph.x + glyph.letter.w, 100)];
  strokeAll(ctx, paths, nightQuery.matches ? '#eceff1' : W_INK, width + Math.max(6, u * 2.6));
  strokeAll(ctx, paths, fillOf(ctx, glyph.color, box[0], box[1]), width);
  ctx.globalAlpha = 0.28 * f;
  strokeAll(ctx, paths.map(function(points) {
    return points.map(function(p) { return [p[0] - u * 4.5, p[1] - u * 5]; });
  }), '#ffffff', u * 3.4);
  ctx.globalAlpha = 1;
}

function drawFace(ctx, glyph) {
  const open = alivePop((glyph.age - FILL_SECONDS * 0.8) / 0.4);
  if (open <= 0) return;
  const pose = poseOf(glyph);
  const face = glyph.letter.face;
  const at = posed(glyph, pose, glyph.x + face[0], face[1]);
  const u = at[2] * open;
  const shut = glyph.blink < 0;
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.rotate(pose.turn);
  [-1, 1].forEach(function(side) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = W_INK;
    ctx.lineWidth = u * 1.3;
    ctx.beginPath();
    ctx.arc(side * u * 8, -u * 3, u * 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = W_INK;
    if (shut) {
      ctx.fillRect(side * u * 8 - u * 5, -u * 3.6, u * 10, u * 1.6);
    } else {
      ctx.beginPath();
      ctx.arc(side * u * 8 + u * 1.6 * Math.sin(clock * 1.7), -u * 2.4, u * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(side * u * 8 + u * 1.6 * Math.sin(clock * 1.7) - u * 1.1, -u * 3.7, u * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 138, 128, 0.75)';
    ctx.beginPath();
    ctx.arc(side * u * 13.5, u * 6.5, u * 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#7b1f2b';
  ctx.strokeStyle = W_INK;
  ctx.lineWidth = u * 1.1;
  ctx.beginPath();
  ctx.arc(0, u * 6, u * 4.6, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ---- Drawing: ink ---------------------------------------------------------------------------------------

// Where a point of her ink is. On an empty page it slides over to where the
// letter stands once it's right.
function inkAt(p) {
  const glyph = sheet.glyphs[p.g];
  if (sheet.stage !== 'party' && !glyph.done) return toPx(p.x, p.y);
  if (p.tx == null) return posed(glyph, poseOf(glyph), p.x, p.y);
  const k = aliveEase(sheet.clock / 0.5);
  return posed(glyph, poseOf(glyph), p.x + (p.tx - p.x) * k, p.y + (p.ty - p.y) * k);
}

function inkColor(line, p, long) {
  const glyph = sheet.glyphs[p.g];
  const white = glyph.done ? aliveEase(glyph.age / FILL_SECONDS) : 0;
  const color = MARKERS[line.color];
  if (color === 'rainbow') {
    if (white > 0.5) return '#ffffff';
    const at = long / 34 % RAINBOW_STOPS.length;
    return mixHexColors(RAINBOW_STOPS[Math.floor(at)], RAINBOW_STOPS[(Math.floor(at) + 1) % RAINBOW_STOPS.length], at % 1);
  }
  return white > 0 ? mixHexColors(color, '#ffffff', white) : color;
}

function drawInk(ctx, ink, away) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ink.forEach(function(line) {
    const width = Math.max(8, INK_UNITS * toPx(0, 0)[2]) * (1 - away);
    const wavy = MARKERS[line.color] === 'rainbow';
    let run = [];
    let long = 0;
    let runColor = null;
    const finish = function() {
      if (!run.length) return;
      if (run.length === 1) run.push([run[0][0] + 0.1, run[0][1]]);
      ctx.strokeStyle = runColor;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(run[0][0], run[0][1]);
      for (let i = 1; i < run.length - 1; i++) {
        ctx.quadraticCurveTo(run[i][0], run[i][1], (run[i][0] + run[i + 1][0]) / 2, (run[i][1] + run[i + 1][1]) / 2);
      }
      ctx.lineTo(run[run.length - 1][0], run[run.length - 1][1]);
      ctx.stroke();
    };
    line.points.forEach(function(p, i) {
      const before = line.points[i - 1];
      if (before) long += Math.hypot(p.x - before.x, p.y - before.y);
      const at = inkAt(p);
      if (away) at[1] += away * away * 60 * Math.sin(i);
      if (p.out) {
        // Ink that went over the wall dries up.
        finish();
        run = [];
        const left = 1 - Math.max(0, (clock - p.at - 0.3) / 0.45);
        if (left <= 0) return;
        const from = before ? inkAt(before) : at;
        ctx.strokeStyle = inkColor(line, p, long);
        ctx.lineWidth = width * Math.min(1, left);
        pathOf(ctx, [from, [at[0] + 0.1, at[1]]]);
        ctx.stroke();
        return;
      }
      const color = inkColor(line, p, long);
      if (run.length && (wavy ? run.length > 2 : color !== runColor)) {
        const tail = run[run.length - 1];
        finish();
        run = [tail];
      }
      if (run.length < 2 || !wavy) runColor = color;
      run.push(at);
    });
    finish();
  });
}

// ---- Showing how ------------------------------------------------------------------------------------------

function startDemo(traces, isWhole) {
  let at = 0;
  const parts = traces.map(function(trace) {
    const part = { trace: trace, from: at, long: 0.45 + trace.samples.length / 46, said: false };
    at += part.long + 0.45;
    return part;
  });
  sheet.demo = { parts: parts, clock: 0, over: at - 0.45, whole: isWhole };
  board.wake();
}

function stepDemo(dt) {
  const demo = sheet.demo;
  demo.clock += dt;
  demo.parts.forEach(function(part) {
    if (part.said || demo.clock < part.from) return;
    part.said = true;
    if (part.trace.say) speakText(part.trace.say + '.', { rate: 0.9, queue: true });
  });
  if (demo.clock > demo.over + 0.7) {
    sheet.demo = null;
    if (demo.whole) {
      speakText('Your turn!', { rate: 0.95, queue: true });
      hint.reset();
    }
  }
}

function drawDemo(ctx) {
  const demo = sheet.demo;
  const fade = 1 - Math.max(0, (demo.clock - demo.over - 0.15) / 0.55);
  const color = MARKERS[marker] === 'rainbow' ? '#8e24aa' : MARKERS[marker];
  let tip = null;
  ctx.globalAlpha = 0.55 * Math.max(0, Math.min(1, fade));
  demo.parts.forEach(function(part, i) {
    const f = Math.min(1, (demo.clock - part.from) / part.long);
    if (f <= 0) return;
    const upTo = Math.max(1, aliveEase(f) * (part.trace.samples.length - 1));
    const points = part.trace.samples.slice(0, Math.floor(upTo) + 1).map(function(p) { return toPx(p[0], p[1]); });
    strokeAll(ctx, [points], color, Math.max(8, INK_UNITS * view.u));
    tip = points[points.length - 1];
    // Between two strokes the marker lifts and carries over.
    const next = demo.parts[i + 1];
    if (f === 1 && next && demo.clock < next.from) {
      const over = aliveEase((demo.clock - part.from - part.long) / 0.45);
      const to = toPx(next.trace.samples[0][0], next.trace.samples[0][1]);
      tip = [tip[0] + (to[0] - tip[0]) * over, tip[1] + (to[1] - tip[1]) * over - Math.sin(over * Math.PI) * 26];
    }
  });
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  if (tip) drawPen(ctx, tip[0], tip[1], color);
  ctx.globalAlpha = 1;
}

function drawPen(ctx, x, y, color) {
  const r = Math.max(15, Math.min(28, view.u * 4.6));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.6 + Math.sin(clock * 9) * 0.03);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = W_INK;
  ctx.lineWidth = 3;
  [[color, [[-r * 0.3, -r * 0.9], [0, 0], [r * 0.3, -r * 0.9]]],
    ['#ffffff', [[-r * 0.78, -r * 1.7], [-r * 0.36, -r * 0.8], [r * 0.36, -r * 0.8], [r * 0.78, -r * 1.7]]],
    [color, [[-r * 0.78, -r * 1.7], [-r * 0.78, -r * 7], [r * 0.78, -r * 7], [r * 0.78, -r * 1.7]]]
  ].forEach(function(part) {
    pathOf(ctx, part[1]);
    ctx.closePath();
    ctx.fillStyle = part[0];
    ctx.fill();
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillRect(-r * 0.45, -r * 6.7, r * 0.3, r * 4.7);
  ctx.restore();
}

// ---- Drawing it all ----------------------------------------------------------------------------------------

function drawPicture(ctx) {
  const grow = alivePop((sheet.clock - 1.15) / 0.45);
  const at = sheet.pictureAt;
  if (grow <= 0 || !at) return;
  const size = at.size * grow;
  const y = at.y - Math.abs(Math.sin(sheet.clock * 3.4)) * at.size * 0.05;
  ctx.save();
  ctx.translate(at.x, y);
  ctx.rotate(Math.sin(sheet.clock * 2.4) * 0.05);
  const image = pictureOf(sheet.picture.img);
  if (image && image.complete && image.naturalWidth) {
    // The drawings have black lines, so in the dark they get a pale card.
    if (nightQuery.matches) {
      ctx.fillStyle = '#e8eaf0';
      roundedBox(ctx, -size * 0.54, -size * 0.54, size * 1.08, size * 1.08, size * 0.12);
      ctx.fill();
    }
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
  } else if (sheet.picture.emoji) {
    ctx.font = size * 0.78 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000000';
    ctx.fillText(sheet.picture.emoji, 0, size * 0.04);
  }
  ctx.restore();
}

function drawBits(ctx) {
  bits.forEach(function(b) {
    const f = Math.sin(Math.min(1, b.age / b.life) * Math.PI);
    if (b.heart) drawHeart(ctx, b.x, b.y, b.r * f, b.color);
    else drawSpark(ctx, b.x, b.y, b.r * f * 1.5, b.color);
  });
  bumps.forEach(function(b) {
    ctx.strokeStyle = 'rgba(255, 143, 0, ' + (1 - b.age / 0.5) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 12 + b.age * 60, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawSheet(ctx) {
  const current = sheet.stage === 'write' ? currentTrace() : null;
  const free = sheet.glyphs[0].help.free;
  if (free && sheet.stage === 'write') drawRules(ctx);
  sheet.glyphs.forEach(function(glyph) {
    if (glyph.done) drawFilled(ctx, glyph);
    else if (glyph.help.walls) drawRoad(ctx, glyph, current);
    else if (glyph.help.dashes) drawDashes(ctx, glyph, current, 1);
    else if (sheet.peek > 0) drawDashes(ctx, glyph, null, Math.min(1, sheet.peek));
    if (glyph.help.starts && sheet.stage === 'write') drawStarts(ctx, glyph);
  });
  if (sheet.leaving) drawInk(ctx, sheet.leaving.ink, Math.min(1, sheet.leaving.age / 0.45));
  drawInk(ctx, sheet.ink, 0);
  sheet.glyphs.forEach(function(glyph) {
    if (!glyph.done && (glyph.help.pips || sheet.nudged > 0)) drawPips(ctx, glyph, current);
  });
  if (current && !isDrawing() && !sheet.demo && !flip) drawWay(ctx, current);
  if (sheet.stage === 'party') drawPicture(ctx);
  sheet.glyphs.forEach(function(glyph) { if (glyph.done) drawFace(ctx, glyph); });
  if (sheet.demo) drawDemo(ctx);
}

function drawFrame(ctx, w, h, dt) {
  clock += dt;
  if (mode === 'mine') stepMine(dt);
  else if (sheet) stepSheet(dt);
  stepBits(dt);
  drawPaper(ctx, w, h);
  if (mode === 'mine') drawMine(ctx, w, h);
  else if (sheet) drawSheet(ctx);
  drawBits(ctx);
  if (flip) drawFlip(ctx, dt);
  drawCoil(ctx);
  // The cards lie still once they're out.
  return mode !== 'mine' || mine.clock < 1.6 || mine.open != null && mine.age < 2.2;
}

function stepBits(dt) {
  bits = bits.filter(function(b) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    return b.age < b.life;
  });
  bumps = bumps.filter(function(b) {
    b.age += dt;
    return b.age < 0.5;
  });
}

function sparkle(x, y, n, reach, options) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = reach * (0.4 + Math.random());
    bits.push({
      x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: 0.6 + Math.random() * 0.3,
      r: 6 + Math.random() * 9, heart: options && options.heart, color: options && options.heart ? '#f06292' : (i % 2 ? '#ffca28' : '#ffffff')
    });
  }
}

// ---- Turning the page --------------------------------------------------------------------------------------------

// The old page is kept as a picture and folds up over the wire.
function turnPage() {
  const old = document.createElement('canvas');
  old.width = canvasEl.width;
  old.height = canvasEl.height;
  old.getContext('2d').drawImage(canvasEl, 0, 0);
  flip = { page: old, box: paper, scale: canvasEl.width / board.size().w, age: 0 };
  sound('whoosh');
}

function drawFlip(ctx, dt) {
  flip.age += dt;
  const f = aliveEase(flip.age / FLIP_SECONDS);
  if (f >= 1) {
    flip = null;
    return;
  }
  const b = flip.box;
  const k = flip.scale;
  const tall = b.h * Math.cos(f * Math.PI / 2);
  ctx.drawImage(flip.page, b.x * k, b.y * k, b.w * k, b.h * k, b.x, b.y, b.w, tall);
  ctx.fillStyle = 'rgba(120, 85, 30, ' + 0.22 * f + ')';
  ctx.fillRect(b.x, b.y, b.w, tall);
}

// ---- Each moment ---------------------------------------------------------------------------------------------------

function stepSheet(dt) {
  sheet.clock += dt;
  sheet.peek = Math.max(0, sheet.peek - dt);
  sheet.nudged = Math.max(0, sheet.nudged - dt);
  if (sheet.leaving) {
    sheet.leaving.age += dt;
    if (sheet.leaving.age > 0.45) sheet.leaving = null;
  }
  if (sheet.demo && !flip) stepDemo(dt);
  sheet.glyphs.forEach(function(glyph) {
    if (glyph.done) glyph.age += dt;
    glyph.poked = Math.max(0, glyph.poked - dt / 0.55);
    glyph.blink -= dt;
    if (glyph.blink < -0.13) glyph.blink = 1.5 + Math.random() * 2.5;
  });
  if (sheet.stage === 'write') {
    if (sheet.glyphs.every(function(glyph) { return glyph.done; })) {
      // She may still be on her way to the end of the last stroke.
      sheet.doneFor += dt;
      if (!isDrawing() || sheet.doneFor > 0.7) startParty();
    } else if (sheet.judgeIn != null && !isDrawing()) {
      sheet.judgeIn -= dt;
      if (sheet.judgeIn <= 0) notYet();
    }
    return;
  }
  if (sheet.word && sheet.word.hers && Math.random() < dt * 5) {
    sparkle(paper.x + Math.random() * paper.w, paper.y + paper.h * (0.2 + Math.random() * 0.6), 1, 40, { heart: true });
  }
  if (sheet.clock > PARTY_SECONDS[sheet.kind] && !flip) {
    turnPage();
    if (sheet.kind === 'letter') dealLetter();
    else dealWord();
  }
}

// ---- Rounds -----------------------------------------------------------------------------------------------------------

function newRound() {
  serial += 1;
  timers.forEach(clearTimeout);
  timers = [];
  lines = {};
  bits = [];
  scratch.stop();
  hint.stop();
}

function dealLetter(wanted) {
  newRound();
  const key = wanted || chooseLetter(book);
  const step = book[key].step;
  const letter = LETTERS[key];
  sheet = makeSheet('letter', [makeGlyph(key, step, 0)], letter, null);
  pictureOf(letter.img);
  showSheet();
  later(FLIP_SECONDS * 1000, function() {
    if (sheet.stage !== 'write') return;
    // The letter's name goes by itself, or "a" is read as a word.
    if (sheet.glyphs[0].help.free) {
      speakText('Can you write', { rate: 0.9 });
      speakText(key.toLowerCase(), { rate: 0.9, queue: true });
      speakText(sheet.glyphs[0].help.starts ? 'Start at the dots!' : 'All by yourself!', { rate: 0.9, queue: true });
      if (sheet.glyphs[0].help.starts) sheet.peek = 2.4;
      hint.reset(14000);
      return;
    }
    speakText('Let\'s write', { rate: 0.9 });
    speakText(key.toLowerCase(), { rate: 0.9, queue: true });
    if (!sheet.glyphs[0].help.demo) {
      sayStroke(true);
      hint.reset();
      return;
    }
    later(1500, function() {
      if (sheet.stage === 'write' && !sheet.ink.length && !isDrawing()) startDemo(sheet.glyphs[0].traces, true);
    });
  });
}

function dealWord() {
  newRound();
  const turn = Math.max(0, Math.floor(Number(recall(WORD_TURN_KEY)) || 0));
  const word = chooseWord(book, WRITING_WORDS, SPELLING_WORDS, turn, recentWords);
  recentWords = recentWords.concat(word.word).slice(-8);
  let x = 0;
  const glyphs = word.word.toUpperCase().split('').map(function(key) {
    // A word always has something to follow.
    const glyph = makeGlyph(key, Math.min(LAST_GUIDED_STEP, book[key].step), x);
    x += glyph.letter.w + WORD_GAP_UNITS;
    return glyph;
  });
  sheet = makeSheet('word', glyphs, word, word);
  pictureOf(word.img);
  showSheet();
  later(FLIP_SECONDS * 1000, function() {
    if (sheet.stage !== 'write') return;
    speakText(word.hers ? 'Let\'s write your name!' : 'Let\'s write ' + word.word + '!', { rate: 0.9 });
    speakText(glyphs[0].key.toLowerCase(), { rate: 0.9, queue: true });
    hint.reset();
  });
}

function showSheet() {
  const size = board.size();
  layout(size.w, size.h);
  board.wake();
}

// What to do next. While she draws it takes the place of the last one, so the
// words never fall behind her hand.
function sayStroke(waits) {
  const current = currentTrace();
  if (current && sheet.kind === 'letter') speakText(current.trace.say + '!', { rate: 0.92, queue: waits === true });
}

function finishGlyph(glyph) {
  glyph.done = true;
  glyph.age = 0;
  glyph.color = marker;
  hint.reset();
  if (sheet.kind === 'letter') return;
  sound('pop');
  const p = toPx(glyph.x + glyph.letter.w / 2, 50);
  sparkle(p[0], p[1], 14, view.u * 60);
  // The last letter is said along with the word.
  if (sheet.glyphs.some(function(g) { return !g.done; })) speakText(glyph.key.toLowerCase(), { rate: 0.95 });
}

function startParty() {
  const glyph = sheet.glyphs[0];
  sheet.stage = 'party';
  sheet.clock = 0;
  sheet.demo = null;
  lines = {};
  scratch.stop();
  hint.stop();
  let big = sheet.kind === 'word';
  if (sheet.kind === 'letter') {
    const long = LETTERS[glyph.key].lines.reduce(function(sum, points) { return sum + inkLength(points); }, 0);
    const outcome = sheet.missed ? 'missed'
      : glyph.help.free ? (sheet.helped ? 'assisted' : 'clean')
        : tracedOutcome(long, sheet.on, sheet.off, sheet.helped);
    big = glyph.help.free === true;
    keepDrawing(glyph);
    recordLetter(book, glyph.key, outcome);
    keep(BOOK_KEY, JSON.stringify(book));
    session.mutateStats(function(stats) {
      stats.lettersDone += 1;
      if (outcome === 'missed') pushUniqueStruggle(stats.lettersHard, glyph.key);
    });
    // Said after the cheer, so she hears the sound the letter makes.
    speakSequence(sheet.picture.atEnd
      ? [glyph.key.toLowerCase(), 'is at the end of ' + sheet.picture.word + '!']
      : [glyph.key.toLowerCase(), 'is for ' + sheet.picture.word + '!'], { rates: [0.85, 0.9] });
  } else {
    const word = sheet.word;
    keep(WORD_TURN_KEY, String((Math.floor(Number(recall(WORD_TURN_KEY)) || 0)) + 1));
    session.mutateStats(function(stats) { pushUniqueStruggle(stats.wordsWritten, word.hers ? 'Aria' : word.word); });
    const end = sheet.glyphs[sheet.glyphs.length - 1].key.toLowerCase();
    speakSequence(word.hers ? [end, 'Aria!', 'That\'s you!'] : [end, word.word + '!', 'You wrote ' + word.word + '!'], { rates: [0.95, 0.85, 0.92] });
  }
  if (big) audio.playFanfare();
  else audio.playChime();
  const rect = canvasEl.getBoundingClientRect();
  spawnConfetti({
    count: big ? 90 : 45,
    originLeft: ((rect.left + paper.x + paper.w / 2) / window.innerWidth) * 100 + 'vw',
    originTop: ((rect.top + paper.y + paper.h * 0.45) / window.innerHeight) * 100 + 'vh',
    minDistance: 24,
    distanceJitter: 48
  });
}

// Her own drawing of the letter is kept for My Letters. One done with less help
// takes the place of one done with more.
function keepDrawing(glyph) {
  const had = drawings[glyph.key];
  if (had && had.step > glyph.step) return;
  const strokes = [];
  sheet.ink.forEach(function(line) {
    let run = [];
    line.points.forEach(function(p) {
      if (p.out) {
        strokes.push(run);
        run = [];
      } else {
        run.push([(p.tx == null ? p.x : p.tx) - glyph.x, p.ty == null ? p.y : p.ty]);
      }
    });
    strokes.push(run);
  });
  const packed = packInk(strokes);
  if (!packed.length) return;
  drawings[glyph.key] = { step: glyph.step, color: marker, lines: packed };
  keep(DRAWINGS_KEY, JSON.stringify(drawings));
}

// ---- An empty page ------------------------------------------------------------------------------------------------------

function inkPoints() {
  return sheet.ink.map(function(line) { return line.points.map(function(p) { return [p.x, p.y]; }); });
}

function judge() {
  const glyph = sheet.glyphs[0];
  const ink = inkPoints();
  if (isLetter(ink, glyph.key, LETTERS)) {
    const fit = fitInk(ink, glyph.letter.w);
    sheet.ink.forEach(function(line, i) {
      line.points.forEach(function(p, k) {
        p.tx = fit.strokes[i][k][0];
        p.ty = fit.strokes[i][k][1];
      });
    });
    sheet.judgeIn = null;
    finishGlyph(glyph);
    return;
  }
  // A mark or two isn't a try yet.
  const long = ink.reduce(function(sum, points) { return sum + inkLength(points); }, 0);
  sheet.judgeIn = long > 60 ? FINISHED_SECONDS : null;
}

// Not that letter yet. It's a step she is working on, so there is no X: the
// dotted line comes back and she goes over that.
function notYet() {
  const glyph = sheet.glyphs[0];
  sheet.missed = true;
  audio.playBump();
  wipeInk();
  glyph.help = WRITING_STEPS[LAST_GUIDED_STEP];
  glyph.traces = tracesAt(glyph.letter, glyph.x);
  speakText('Good try! Now follow the dots.', { rate: 0.92 });
  sayStroke(true);
  hint.reset();
}

function wipeInk() {
  sheet.leaving = { ink: sheet.ink, age: 0 };
  sheet.ink = [];
  sheet.judgeIn = null;
  sheet.on = 0;
  sheet.off = 0;
  sheet.taken = 0;
  lines = {};
  scratch.rest();
}

// ---- Help ------------------------------------------------------------------------------------------------------------------

function showHint(speak) {
  const glyph = sheet.glyphs[0];
  if (glyph.help.free) {
    sheet.helped = true;
    startDemo(glyph.traces, false);
    return;
  }
  const current = currentTrace();
  if (!current) return;
  // The first step shows how anyway, so seeing it again there is no extra help.
  if (!current.glyph.help.demo) sheet.helped = true;
  sheet.nudged = 6;
  startDemo([speak ? current.trace : Object.assign({}, current.trace, { say: '' })], false);
}

function showHow() {
  if (!sheet || sheet.stage !== 'write' || flip) return;
  lines = {};
  const current = currentTrace();
  const glyph = current ? current.glyph : sheet.glyphs[0];
  if (glyph.done) return;
  if (!glyph.help.demo) sheet.helped = true;
  cancelSpeech();
  startDemo(glyph.traces, true);
}

function wipe() {
  if (!sheet || sheet.stage !== 'write' || flip) return;
  wipeInk();
  sheet.demo = null;
  sheet.glyphs.forEach(function(glyph) {
    glyph.done = false;
    glyph.age = 0;
    glyph.traces = tracesAt(glyph.letter, glyph.x);
  });
  sound('whoosh');
  hint.reset();
  board.wake();
}

function pickMarker(which) {
  marker = which;
  document.querySelectorAll('.marker').forEach(function(btn) {
    btn.classList.toggle('active', Number(btn.dataset.marker) === marker);
  });
}

// ---- Her finger ------------------------------------------------------------------------------------------------------------------

function isDrawing() {
  return Object.keys(lines).length > 0;
}

function glyphAt(x) {
  let best = 0;
  sheet.glyphs.forEach(function(glyph, i) {
    const off = function(g) { return Math.max(0, g.x - x, x - g.x - g.letter.w); };
    if (off(glyph) < off(sheet.glyphs[best])) best = i;
  });
  return best;
}

// One more point of ink, and what it passes on the way.
function addInk(line, x, y) {
  const last = line.points[line.points.length - 1];
  const far = last ? Math.hypot(x - last.x, y - last.y) : 0;
  if (last && far < 0.6) return;
  const steps = Math.max(1, Math.ceil(far / 2.5));
  for (let k = 1; k <= steps; k++) {
    const px = last ? last.x + (x - last.x) * k / steps : x;
    const py = last ? last.y + (y - last.y) * k / steps : y;
    const g = glyphAt(px);
    const glyph = sheet.glyphs[g];
    const point = { x: px, y: py, g: g, out: false, at: clock };
    line.points.push(point);
    if (!glyph.help.road) continue;
    const reach = glyph.help.road / 2 + 1;
    const before = currentTrace();
    const met = inkTraces(glyph.traces, px, py, reach);
    point.out = !met.on;
    if (met.on) sheet.on += far / steps;
    else sheet.off += far / steps;
    if (point.out && !line.out && glyph.help.walls) hitWall(px, py);
    line.out = point.out;
    met.taken.forEach(function(hit) {
      const p = glyph.traces[hit.trace].samples[glyph.traces[hit.trace].pips[hit.pip]];
      const at = toPx(p[0], p[1]);
      audio.playPluck(sheet.taken);
      sheet.taken += 1;
      if (glyph.help.pips) sparkle(at[0], at[1], 4, view.u * 24);
    });
    if (met.taken.length) sheet.nudged = 0;
    if (!glyph.done && glyph.traces.every(function(trace) { return trace.done; })) {
      finishGlyph(glyph);
    } else if (before && before.trace.done) {
      const end = before.trace.samples[before.trace.samples.length - 1];
      const at = toPx(end[0], end[1]);
      sparkle(at[0], at[1], 10, view.u * 34);
      sayStroke();
    }
  }
}

function hitWall(x, y) {
  const at = toPx(x, y);
  bumps.push({ x: at[0], y: at[1], age: 0 });
  if (clock - lastBump < 0.8) return;
  lastBump = clock;
  audio.playBump();
}

function onDown(event) {
  if (session.isSessionEnded()) return;
  event.preventDefault();
  const at = board.at(event);
  if (mode === 'mine') {
    tapMine(at.x, at.y);
    return;
  }
  if (!sheet || flip) return;
  if (sheet.stage === 'party') {
    pokeLetter(at.x);
    return;
  }
  if (event.pointerType === 'touch' && Math.max(event.width || 0, event.height || 0) > PALM_PX) return;
  if (Object.keys(lines).length >= MOST_FINGERS) return;
  if (sheet.demo) {
    sheet.demo = null;
    cancelSpeech();
  }
  sheet.judgeIn = null;
  sheet.peek = Math.min(sheet.peek, 0.4);
  const line = { points: [], color: marker, out: false, px: at.x, py: at.y, when: performance.now() };
  lines[event.pointerId] = line;
  sheet.ink.push(line);
  const p = toUnits(at.x, at.y);
  addInk(line, p[0], p[1]);
  scratch.start();
  hint.poke();
  board.wake();
}

function onMove(event) {
  const line = lines[event.pointerId];
  if (!line || !sheet || sheet.stage !== 'write') return;
  // Between two frames a quick hand passes through more places than one.
  const passed = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
  (passed.length ? passed : [event]).forEach(function(e) {
    if (lines[event.pointerId] !== line) return;
    const at = board.at(e);
    const p = toUnits(at.x, at.y);
    addInk(line, p[0], p[1]);
  });
  const now = performance.now();
  const at = board.at(event);
  scratch.move(Math.hypot(at.x - line.px, at.y - line.py) / Math.max(4, now - line.when) * 1000);
  line.px = at.x;
  line.py = at.y;
  line.when = now;
}

function onUp(event) {
  const line = lines[event.pointerId];
  if (!line) return;
  delete lines[event.pointerId];
  if (!isDrawing()) scratch.rest();
  if (!sheet || sheet.stage !== 'write') return;
  hint.poke();
  if (!sheet.glyphs[0].help.free || sheet.glyphs[0].done) return;
  // A hand that only rested there wrote nothing.
  if (inkLength(line.points.map(function(p) { return [p.x, p.y]; })) < 4) {
    sheet.ink = sheet.ink.filter(function(other) { return other !== line; });
  }
  if (!isDrawing() && sheet.ink.length) judge();
}

function pokeLetter(x) {
  const u = toPx(0, 0);
  const glyph = sheet.glyphs[glyphAt((x - u[0]) / u[2])];
  glyph.poked = 1;
  sound('boing');
}

// ---- My Letters -----------------------------------------------------------------------------------------------------------------------

function openMine() {
  newRound();
  sheet = null;
  mine = { open: null, age: 0, was: 0, cards: [], clock: 0 };
  later(400, function() {
    speakText(Object.keys(drawings).length ? 'These are your letters! Tap one.' : 'Your letters will go here. Tap one to write it!', { rate: 0.9 });
  });
  board.wake();
}

function stepMine(dt) {
  mine.clock += dt;
  if (mine.open) mine.age += dt;
}

// Her name along the top, and all the letters under it.
function placeCards() {
  const cards = [];
  const pad = 12;
  const top = paper.y + 34;
  const box = { x: paper.x + pad, w: paper.w - pad * 2, h: paper.h - 34 - pad * 2 };
  const nameTall = Math.min(box.h * 0.24, box.w / 4 * 1.2);
  const name = WRITING_WORDS[0].word.toUpperCase().split('');
  const nameWide = Math.min(nameTall / 1.2, box.w / name.length);
  name.forEach(function(key, i) {
    cards.push({ key: key, x: paper.x + paper.w / 2 + (i - (name.length - 1) / 2) * nameWide, y: top + nameTall / 2, w: nameWide * 0.92, h: nameTall * 0.94, tilt: 0 });
  });
  const keys = Object.keys(LETTERS).sort();
  const gridTop = top + nameTall + pad;
  const gridTall = paper.y + paper.h - pad - 8 - gridTop;
  let best = null;
  for (let columns = 4; columns <= 13; columns++) {
    const rows = Math.ceil(keys.length / columns);
    const size = Math.min(box.w / columns, gridTall / rows / 1.12);
    if (!best || size > best.size) best = { size: size, columns: columns, rows: rows };
  }
  const wide = Math.min(box.w / best.columns, best.size * 1.25);
  const tall = Math.min(gridTall / best.rows, best.size * 1.3);
  keys.forEach(function(key, i) {
    const row = Math.floor(i / best.columns);
    const inRow = Math.min(best.columns, keys.length - row * best.columns);
    cards.push({
      key: key, x: paper.x + paper.w / 2 + (i % best.columns - (inRow - 1) / 2) * wide, y: gridTop + (row + 0.5) * tall,
      w: wide * 0.9, h: tall * 0.9, tilt: Math.sin(i * 7.3) * 0.035
    });
  });
  return cards;
}

// A card with the letter as she wrote it, up to `f` of the way through. One she
// hasn't written is an empty road.
function drawCard(ctx, card, f) {
  const letter = LETTERS[card.key];
  const drawing = drawings[card.key];
  const night = nightQuery.matches;
  const u = Math.min(card.w * 0.84 / (Math.max(70, letter.w) + 16), card.h * 0.84 / 118);
  const at = function(p) { return [(p[0] - letter.w / 2) * u, (p[1] - 50) * u]; };
  ctx.save();
  ctx.translate(card.x, card.y);
  ctx.rotate(card.tilt);
  ctx.fillStyle = drawing ? (night ? '#e8eaf0' : '#fffdf5') : (night ? '#38444d' : '#f5f1ea');
  ctx.strokeStyle = drawing ? '#ffb74d' : (night ? '#4c5a64' : '#e0d8ca');
  ctx.lineWidth = Math.max(2, card.w * 0.025);
  roundedBox(ctx, -card.w / 2, -card.h / 2, card.w, card.h, card.w * 0.1);
  ctx.fill();
  ctx.stroke();
  if (!drawing) {
    const paths = letter.lines.map(function(points) { return points.map(at); });
    strokeAll(ctx, paths, night ? '#7d8d98' : '#c9c1b4', u * 19);
    strokeAll(ctx, paths, night ? '#38444d' : '#ffffff', u * 14);
  } else {
    const strokes = unpackInk(drawing.lines);
    const all = strokes.reduce(function(sum, points) { return sum + points.length; }, 0);
    let left = Math.ceil(all * f);
    ctx.lineCap = 'round';
    strokes.forEach(function(points) {
      const some = points.slice(0, Math.max(0, left)).map(at);
      left -= points.length;
      if (some.length < 2) return;
      strokeAll(ctx, [some], fillOf(ctx, drawing.color % MARKERS.length, at([0, 0]), at([letter.w, 100])), Math.max(3, u * 8));
    });
  }
  ctx.restore();
}

function openCard() {
  const from = mine.from;
  const k = aliveEase(mine.age / 0.35);
  const size = Math.min(paper.w * 0.86, paper.h * 0.78);
  const to = { x: paper.x + paper.w / 2, y: paper.y + paper.h * 0.45, w: size * 0.9, h: size };
  return {
    key: mine.open, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k,
    w: from.w + (to.w - from.w) * k, h: from.h + (to.h - from.h) * k, tilt: from.tilt * (1 - k)
  };
}

function drawMine(ctx, w, h) {
  mine.cards = placeCards();
  mine.cards.forEach(function(card, i) {
    const grow = alivePop((mine.clock - i * 0.018) / 0.3);
    if (grow <= 0) return;
    drawCard(ctx, Object.assign({}, card, { w: card.w * grow, h: card.h * grow }), 1);
  });
  if (!mine.open) return;
  ctx.fillStyle = 'rgba(30, 20, 5, ' + 0.45 * Math.min(1, mine.age / 0.3) + ')';
  ctx.fillRect(0, 0, w, h);
  drawCard(ctx, openCard(), Math.max(0, Math.min(1, (mine.age - 0.4) / 1.5)));
}

function tapMine(x, y) {
  board.wake();
  if (mine.open) {
    const big = openCard();
    if (Math.abs(x - big.x) < big.w / 2 && Math.abs(y - big.y) < big.h / 2) {
      // Again: it writes itself once more.
      mine.age = 0.36;
      sayMine();
      return;
    }
    mine.open = null;
    againBtnEl.hidden = true;
    sound('pop');
    return;
  }
  const card = mine.cards.find(function(c) { return Math.abs(x - c.x) < c.w / 2 && Math.abs(y - c.y) < c.h / 2; });
  if (!card) return;
  if (!drawings[card.key]) {
    setMode('letters', card.key);
    return;
  }
  mine.open = card.key;
  mine.from = card;
  mine.age = 0;
  againBtnEl.hidden = false;
  sound('pop');
  sayMine();
}

function sayMine() {
  speakSequence([mine.open.toLowerCase(), 'You wrote this!'], { rates: [0.85, 0.95] });
}

// ---- Coming and going --------------------------------------------------------------------------------------------------------------------

function stopWriting() {
  newRound();
  serial += 1;
  cancelSpeech();
  flip = null;
  againBtnEl.hidden = true;
  board.stop();
}

function setMode(next, key) {
  stopWriting();
  mode = next;
  rememberSessionMode(WRITING_SESSION_KEY, mode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) {
    if (mode === 'mine') stats.usedMine = true;
    else if (mode === 'words') stats.usedWords = true;
    else stats.usedLetters = true;
  });
  barEl.hidden = mode === 'mine';
  bumps = [];
  board.start();
  if (mode === 'mine') {
    openMine();
    const size = board.size();
    layout(size.w, size.h);
  } else if (mode === 'words') {
    dealWord();
  } else {
    dealLetter(key);
  }
}

function startWriting() {
  if (session.isSessionEnded()) return;
  const was = readSessionMode(WRITING_SESSION_KEY, 'letters');
  setMode(was === 'words' || was === 'mine' ? was : 'letters');
}

canvasEl.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
document.querySelectorAll('.mode-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.dataset.mode !== mode) setMode(btn.dataset.mode);
    btn.blur();
  });
});
document.querySelectorAll('.marker').forEach(function(btn) {
  btn.addEventListener('click', function() {
    pickMarker(Number(btn.dataset.marker));
    sound('pop');
    btn.blur();
  });
});
showBtnEl.addEventListener('click', function() {
  showHow();
  showBtnEl.blur();
});
wipeBtnEl.addEventListener('click', function() {
  wipe();
  wipeBtnEl.blur();
});
againBtnEl.addEventListener('click', function() {
  if (mine && mine.open) setMode('letters', mine.open);
  againBtnEl.blur();
});

pickMarker(0);

initGamePage({
  session: session,
  stop: stopWriting,
  start: startWriting,
  onResume: startWriting
});
