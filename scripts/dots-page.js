const canvasEl = document.getElementById('puzzle-canvas');
const nameEl = document.getElementById('picture-name');

const DOTS_SESSION_KEY = 'ariaDotsSession';

// How near her finger has to come to the next dot, and how near a tap has to be
// to a dot to mean it.
const DRAW_REACH_PX = 34;
const TAP_REACH_PX = 46;
const TAP_SLACK_PX = 10;
const CURTAIN_SECONDS = 0.7;
// Once the last dot is reached: the line runs home, then the color floods in.
const HOME_SECONDS = 0.45;
const FLOOD_SECONDS = 0.95;
const FLOOD_REST_SECONDS = 0.25;

const LINE_COLORS = ['#ef5350', '#ff9800', '#ffca28', '#66bb6a', '#26c6da', '#42a5f5', '#7e57c2', '#ec407a'];
// A scale that keeps climbing, so a finished picture is a tune.
const DOT_NOTES = [0, 2, 4, 7, 9];

let mode = 'numbers';
let picture = null;
let view = { u: 6, x: 0, y: 0 };
let finger = null;
let sparks = [];
let curtain = 0;
let recent = [];
let roundSerial = 0;
let introTimer = null;

const letterFont = getComputedStyle(document.documentElement).getPropertyValue('--font-letters') || 'sans-serif';
const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

DOT_PICTURES.forEach(function(p) { p.points = pathPoints(p.line)[0].points; });

const ladders = {
  numbers: createLadderProgression({ storageKey: 'ariaDotsNumbersLadder', rungs: DOT_LEVELS.length, promoteAfter: 2, demoteAfter: 2 }),
  letters: createLadderProgression({ storageKey: 'ariaDotsLettersLadder', rungs: DOT_LEVELS.length, promoteAfter: 2, demoteAfter: 2 })
};

function addSummary(boardEl, kind, icon, title, done, mixedUp, used) {
  if (!used) {
    appendMutedSection(boardEl, { icon: icon, title: title, body: 'Not played this time.' });
    return;
  }
  const body = createIntroBody(done === 0
    ? 'Follow the dots to find the picture!'
    : 'You drew ' + done + ' picture' + (done === 1 ? '' : 's') + '!');
  // For the grown-up: how the rounds change, which she is never told.
  appendBodyNote(body, 'Now on ' + DOT_LEVELS[ladders[kind].getRung()].about + '. ' +
    'Two in a row without much trouble move her up; two hard ones move her back.');
  if (mixedUp.length) {
    appendBodyNote(body, 'These took some looking for:');
    body.appendChild(createPillWrap(mixedUp, function(pill, label) { pill.textContent = label; }));
  }
  appendScoreSection(boardEl, { icon: icon, title: title, body: body });
}

const session = createTimedSession({
  sessionKey: DOTS_SESSION_KEY,
  statsKey: 'ariaDotsStats',
  defaultStats: createDotsStats,
  normalizeStats: normalizeDotsStats,
  stopGame: stopDots,
  renderSummary: function(boardEl, stats) {
    addSummary(boardEl, 'numbers', '🔢', 'Numbers', stats.numbersDone, stats.numbersMixedUp, stats.usedNumbers);
    addSummary(boardEl, 'letters', '🔤', 'ABC', stats.lettersDone, stats.lettersMixedUp, stats.usedLetters);
    cancelSpeech();
  }
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const alive = createComeAlive(audio);

const hint = createHintNudge({
  idleMs: 9000,
  voiceOnMiss: true,
  onFlash: showHint,
  isActive: function() {
    return picture != null && picture.stage === 'draw' && !(finger && finger.moved) && !session.isSessionEnded();
  }
});

const board = createPlayCanvas(canvasEl, {
  onResize: layout,
  onFrame: drawFrame
});

// Canvas text doesn't load a page's font by itself.
if (document.fonts && document.fonts.load) {
  document.fonts.load('700 40px ' + letterFont).then(function() { board.wake(); }, function() {});
}

// ---- The board --------------------------------------------------------------------

function toPx(p) {
  return [view.x + p[0] * view.u, view.y + p[1] * view.u];
}

function layout(w, h) {
  if (!picture) return;
  // Fewer dots leave room for bigger ones.
  const roomy = Math.max(0, Math.min(1, (20 - picture.dots.length) / 13));
  const r = Math.max(8, Math.min(22, Math.min(w, h) * (0.015 + roomy * 0.011)));
  picture.r = r;
  picture.letter = Math.max(17, Math.min(58, Math.min(w, h) * (0.042 + roomy * 0.028)));
  const xs = picture.points.map(function(p) { return p[0]; });
  const ys = picture.points.map(function(p) { return p[1]; });
  const left = Math.min.apply(null, xs);
  const top = Math.min.apply(null, ys);
  const wide = Math.max.apply(null, xs) - left;
  const tall = Math.max.apply(null, ys) - top;
  // Room all round for the labels, which sit outside the picture.
  const half = mode === 'letters' ? 0.88 : picture.dots.length > 9 ? 0.72 : 0.5;
  const across = r * 1.3 + picture.letter * half;
  const u = Math.min((w - (across + picture.letter) * 2) / wide, (h - (r + picture.letter * 1.4) * 2) / tall);
  view = { u: u, x: w / 2 - (left + wide / 2) * u, y: h / 2 - (top + tall / 2) * u };
  picture.box = { x: left, y: top, w: wide, h: tall };
  picture.labels = placeLabels(picture.points, picture.dots, (r + picture.letter * 0.62) / u, across / u);
}

// ---- Sounds and sparkles --------------------------------------------------------------

// A plucked string, a step up the scale for each dot.
function playPluck(step) {
  audio.whenRunning(function(ctx) {
    const at = ctx.currentTime;
    const note = 262 * Math.pow(2, (DOT_NOTES[step % 5] + 12 * Math.floor(step / 5) * (step < 15 ? 1 : 0) + (step < 15 ? 0 : 24)) / 12);
    [[1, 0.5, 0.17, 'triangle'], [2, 0.3, 0.06, 'sine'], [3, 0.12, 0.04, 'sine']].forEach(function(t) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = t[3];
      osc.frequency.value = note * t[0];
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(t[2], at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + t[1]);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + t[1] + 0.02);
    });
  });
}

function sparkle(at, n, color, reach) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = reach * (0.5 + Math.random());
    sparks.push({
      x: at[0], y: at[1], vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0,
      r: picture.r * (0.35 + Math.random() * 0.5), color: i % 3 ? color : '#ffffff'
    });
  }
}

function lineColor(i) {
  return LINE_COLORS[i % LINE_COLORS.length];
}

// ---- Drawing ------------------------------------------------------------------------------

function drawPaper(ctx, w, h) {
  const night = nightQuery.matches;
  ctx.fillStyle = night ? '#241f3a' : '#d1c4e9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = night ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.5)';
  const gap = 34;
  for (let y = gap / 2; y < h; y += gap) {
    for (let x = gap / 2; x < w; x += gap) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
}

// One stretch of the line. It is pulled straight between its dots, then let go:
// it springs out into the picture's real shape, and a straight one twangs.
function stretchPoints(i) {
  const stretch = picture.stretches[i];
  const line = stretch.points;
  const age = picture.lines[i].age;
  const calm = Math.exp(-age * 6);
  const out = 1 - calm * Math.cos(age * 19);
  const twang = calm * Math.sin(age * 34) * 1.5 * (stretch.bend < 1 ? 1 : 0);
  const a = line[0];
  const b = line[line.length - 1];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return line.map(function(p, k) {
    const f = stretch.at[k];
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    const side = twang * Math.sin(f * Math.PI);
    return toPx([
      x + (p[0] - x) * out - (b[1] - a[1]) / long * side,
      y + (p[1] - y) * out + (b[0] - a[0]) / long * side
    ]);
  });
}

// The pale edge that lifts the line off the board.
function edgeColor() {
  return nightQuery.matches ? '#15112a' : '#f8f5ff';
}

function strokeLine(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function lineWidth() {
  return Math.max(7, view.u * Math.max(picture.box.w, picture.box.h) * 0.024);
}

function drawLines(ctx) {
  const inked = picture.stage === 'flood' || picture.stage === 'wake' ? aliveEase(picture.clock / (FLOOD_SECONDS * 0.7)) : 0;
  const width = lineWidth();
  picture.lines.forEach(function(line, i) {
    let points = stretchPoints(i);
    if (line.grow < 1) {
      // The last stretch runs home by itself.
      const upTo = Math.max(1, Math.round((points.length - 1) * line.grow));
      points = points.slice(0, upTo + 1);
    }
    if (inked < 1) strokeLine(ctx, points, edgeColor(), width * 1.9);
  });
  picture.lines.forEach(function(line, i) {
    let points = stretchPoints(i);
    if (line.grow < 1) points = points.slice(0, Math.max(1, Math.round((points.length - 1) * line.grow)) + 1);
    strokeLine(ctx, points, mixHexColors(lineColor(i), D_INK, inked), width * (1 + Math.max(0, 0.5 - line.age) * 0.9));
  });
}

// The line that follows her finger, slack when it moves fast.
function drawPull(ctx) {
  if (!finger || !finger.pulling || picture.at < 1) return;
  const from = toPx(picture.points[picture.dots[picture.at - 1]]);
  const to = [finger.x, finger.y];
  const bendX = (from[0] + to[0]) / 2 - finger.vx * 0.05;
  const bendY = (from[1] + to[1]) / 2 - finger.vy * 0.05;
  const points = [];
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    points.push([
      (1 - t) * (1 - t) * from[0] + 2 * t * (1 - t) * bendX + t * t * to[0],
      (1 - t) * (1 - t) * from[1] + 2 * t * (1 - t) * bendY + t * t * to[1]
    ]);
  }
  strokeLine(ctx, points, edgeColor(), lineWidth() * 1.8);
  strokeLine(ctx, points, lineColor(picture.at - 1), lineWidth());
  ctx.fillStyle = lineColor(picture.at - 1);
  ctx.beginPath();
  ctx.arc(to[0], to[1], picture.r * 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawDots(ctx) {
  const night = nightQuery.matches;
  const gone = picture.stage === 'flood' || picture.stage === 'wake' ? aliveEase(picture.clock / 0.4) : 0;
  if (gone >= 1) return;
  picture.dots.forEach(function(d, i) {
    const dot = picture.marks[i];
    const grow = alivePop((picture.age - 0.12 - i * 0.045) / 0.4) * (1 - gone);
    if (grow <= 0) return;
    const at = toPx(picture.points[d]);
    const done = i < picture.at;
    const x = at[0] + Math.sin(dot.shake * 24) * dot.shake * 9;
    const r = picture.r * grow * (1 + dot.pop * 0.7);
    if (dot.glow > 0.01) {
      const beat = 0.5 + 0.5 * Math.sin(picture.age * 5.2);
      ctx.fillStyle = 'rgba(255, 193, 7, ' + dot.glow * 0.38 + ')';
      ctx.beginPath();
      ctx.arc(x, at[1], r * (2 + beat * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 235, 59, ' + dot.glow * 0.8 + ')';
      ctx.beginPath();
      ctx.arc(x, at[1], r * (1.5 + beat * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = done ? lineColor(i) : night ? '#ede7f6' : '#4527a0';
    ctx.strokeStyle = done ? '#ffffff' : night ? '#4a4170' : '#ffffff';
    ctx.lineWidth = r * 0.36;
    ctx.beginPath();
    ctx.arc(x, at[1], r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, at[1] - r * 0.34, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    drawLabel(ctx, i, dot, grow, done);
  });
}

function drawLabel(ctx, i, dot, grow, done) {
  const at = toPx(picture.labels[i]);
  const size = picture.letter * grow * (1 + dot.pop * 0.9);
  const label = dotLabel(mode, i);
  const night = nightQuery.matches;
  const x = at[0] + Math.sin(dot.shake * 24) * dot.shake * 9;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.font = '700 ' + size + 'px ' + letterFont;
  ctx.globalAlpha = done ? 0.42 + dot.pop * 0.58 : 1;
  const ink = done ? (night ? '#b39ddb' : '#4527a0') : (night ? '#ffffff' : '#263238');
  function write(text, tx, alpha) {
    const base = ctx.globalAlpha;
    ctx.strokeStyle = night ? '#241f3a' : '#d1c4e9';
    ctx.lineWidth = size * 0.28;
    ctx.strokeText(text, tx, at[1]);
    ctx.globalAlpha = base * alpha;
    ctx.fillStyle = ink;
    ctx.fillText(text, tx, at[1]);
    ctx.globalAlpha = base;
  }
  if (mode === 'letters') {
    // The capital leads, with its small twin faded beside it.
    const big = ctx.measureText(label).width;
    const small = ctx.measureText(label.toLowerCase()).width;
    write(label.toLowerCase(), x + big / 2, 0.5);
    write(label, x - small / 2, 1);
  } else {
    write(label, x, 1);
  }
  ctx.globalAlpha = 1;
}

// The color pours out from where the line closed until the picture is full.
function drawFlood(ctx) {
  if (picture.stage !== 'flood' && picture.stage !== 'wake') return;
  const t = Math.min(1, picture.clock / FLOOD_SECONDS);
  const from = toPx(picture.points[0]);
  const far = Math.hypot(picture.box.w, picture.box.h) * view.u * 1.1;
  const reach = far * aliveEase(t);
  ctx.save();
  ctx.beginPath();
  picture.points.forEach(function(p, i) {
    const q = toPx(p);
    ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]);
  });
  ctx.closePath();
  ctx.clip();
  [[1, 0.35], [0.9, 0.6], [0.8, 1]].forEach(function(ring) {
    ctx.globalAlpha = t >= 1 ? 1 : ring[1];
    ctx.fillStyle = picture.figure.color;
    ctx.beginPath();
    for (let k = 0; k <= 48; k++) {
      const a = k / 48 * Math.PI * 2;
      const wave = 1 + Math.sin(a * 7 + picture.clock * 9) * 0.045 + Math.sin(a * 4 - picture.clock * 6) * 0.04;
      const d = t >= 1 ? far * 2 : reach * ring[0] * wave;
      ctx.lineTo(from[0] + Math.cos(a) * d, from[1] + Math.sin(a) * d);
    }
    ctx.fill();
  });
  ctx.restore();
}

function drawBoard(ctx, w, h) {
  drawPaper(ctx, w, h);
  if (!picture) return;
  drawFlood(ctx);
  drawLines(ctx);
  drawPull(ctx);
  drawDots(ctx);
  sparks.forEach(function(s) { drawSpark(ctx, s.x, s.y, s.r * Math.sin(Math.min(1, s.age / s.life) * Math.PI) * 1.6, s.color); });
}

function drawFrame(ctx, w, h, dt) {
  const watching = alive.isOn();
  const busy = stepBoard(dt);
  if (watching && curtain === 0) {
    if (!alive.isOpen()) drawPaper(ctx, w, h);
  } else {
    drawBoard(ctx, w, h);
  }
  if (watching) {
    alive.step(dt, w, h);
    ctx.save();
    if (curtain > 0) {
      // The scene closes back down to a dot, with the next picture behind it.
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
  return busy || alive.isOn();
}

function stepBoard(dt) {
  if (!picture) return false;
  let busy = sparks.length > 0 || finger != null || picture.stage !== 'draw';
  picture.age += dt;
  picture.clock += dt;
  picture.waited += dt;
  if (picture.age < 2.2) busy = true;
  picture.lines.forEach(function(line) {
    line.age += dt;
    if (line.age < 1) busy = true;
  });
  const level = picture.level;
  const lit = picture.stage === 'draw' && (picture.at === 0 || picture.nudged ||
    (level.glow != null && picture.waited * 1000 >= level.glow));
  picture.marks.forEach(function(dot, i) {
    const want = lit && i === picture.at ? 1 : 0;
    dot.glow += (want - dot.glow) * (1 - Math.exp(-dt * 9));
    dot.pop = Math.max(0, dot.pop - dt * 1.9);
    dot.shake = Math.max(0, dot.shake - dt * 2.2);
    if (dot.pop > 0 || dot.shake > 0 || dot.glow > 0.01) busy = true;
  });
  // Until the next dot lights up there is something still to wait for.
  if (picture.stage === 'draw' && level.glow != null && !lit) busy = true;
  if (finger) {
    finger.vx *= Math.exp(-dt * 9);
    finger.vy *= Math.exp(-dt * 9);
  }
  sparks = sparks.filter(function(s) {
    s.life = s.life || 0.6;
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    return s.age < s.life;
  });
  if (picture.stage === 'home') {
    const last = picture.lines[picture.lines.length - 1];
    last.grow = Math.min(1, picture.clock / HOME_SECONDS);
    last.age = 0;
    const line = stretchPoints(picture.lines.length - 1);
    sparkle(line[Math.round((line.length - 1) * last.grow)], 1, '#ffd54f', 40);
    if (last.grow === 1) {
      picture.stage = 'flood';
      picture.clock = 0;
      alive.sound('splash');
    }
  } else if (picture.stage === 'flood' && picture.clock > FLOOD_SECONDS + FLOOD_REST_SECONDS) {
    wakePicture();
  }
  return busy;
}

// ---- Rounds --------------------------------------------------------------------------------

function dealPicture() {
  roundSerial += 1;
  const rung = ladders[mode].getRung();
  const level = DOT_LEVELS[rung];
  let choices = picturesFor(rung, mode, DOT_PICTURES);
  const fresh = choices.filter(function(p) { return recent.indexOf(p.key) < 0; });
  if (fresh.length) choices = fresh;
  const figure = choices[Math.floor(Math.random() * choices.length)];
  // The last few don't come round again straight away.
  recent = recent.concat(figure.key).slice(-5);
  const dots = chooseDots(figure.points, level.dots[mode]);
  picture = {
    figure: figure, level: level, points: figure.points, dots: dots,
    stretches: lineStretches(figure.points, dots).map(measureStretch),
    marks: dots.map(function() { return { glow: 0, pop: 0, shake: 0 }; }),
    lines: [], at: 0, stage: 'draw', age: 0, clock: 0, waited: 0,
    misses: 0, hinted: false, nudged: false, labels: [], box: null, r: 10, letter: 20
  };
  finger = null;
  sparks = [];
  board.start();
  const size = board.size();
  layout(size.w, size.h);
  nameEl.classList.remove('is-shown');
  const serial = roundSerial;
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (serial !== roundSerial || session.isSessionEnded()) return;
    speakText('What could it be? Start at ' + spoken(0) + '!', { rate: 0.9 });
  }, 650);
  hint.reset(12000);
  board.wake();
}

// How far along each point is, and how far the stretch leaves the straight.
function measureStretch(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const long = at[at.length - 1] || 1;
  const a = points[0];
  const b = points[points.length - 1];
  let bend = 0;
  points.forEach(function(p, i) {
    const f = at[i] / long;
    bend = Math.max(bend, Math.hypot(a[0] + (b[0] - a[0]) * f - p[0], a[1] + (b[1] - a[1]) * f - p[1]));
  });
  return { points: points, at: at.map(function(d) { return d / long; }), bend: bend };
}

function spoken(i) {
  const label = dotLabel(mode, i);
  // A capital by itself is read out as "capital B" by some voices.
  return mode === 'letters' ? label.toLowerCase() : label;
}

// The next dot is reached.
function reachDot() {
  const i = picture.at;
  const at = toPx(picture.points[picture.dots[i]]);
  picture.at += 1;
  picture.waited = 0;
  picture.nudged = false;
  picture.marks[i].pop = 1;
  if (i > 0) picture.lines.push({ age: 0, grow: 1 });
  playPluck(i);
  sparkle(at, 9, lineColor(i), picture.r * 9);
  dropIntro();
  speakText(spoken(i), { rate: 0.95 });
  hint.reset();
  if (picture.at === picture.dots.length) finishLine();
}

function finishLine() {
  hint.stop();
  finger = null;
  picture.lines.push({ age: 0, grow: 0 });
  picture.stage = 'home';
  picture.clock = 0;
  const outcome = dotsRoundOutcome(picture.misses, picture.hinted);
  ladders[mode].recordRound(outcome);
  session.mutateStats(function(stats) {
    if (mode === 'letters') stats.lettersDone += 1;
    else stats.numbersDone += 1;
  });
}

function wakePicture() {
  const figure = picture.figure;
  picture.stage = 'wake';
  audio.playFanfare();
  celebrate();
  speakText('It\'s a ' + figure.name + '!', { rate: 0.9 });
  nameEl.textContent = figure.name;
  nameEl.classList.add('is-shown');
  alive.start(dotFigure(figure, picture.box), { x: view.x, y: view.y, scale: view.u });
}

function celebrate() {
  const rect = canvasEl.getBoundingClientRect();
  spawnConfetti({
    count: 70,
    originLeft: ((rect.left + rect.width / 2) / window.innerWidth) * 100 + 'vw',
    originTop: ((rect.top + rect.height / 2) / window.innerHeight) * 100 + 'vh',
    minDistance: 24,
    distanceJitter: 48
  });
}

function endShow() {
  curtain = 1;
  dealPicture();
}

// A dot she took for the next one: a step, not an answer, so there is no X.
function wrongDot(i) {
  picture.marks[i].shake = 1;
  picture.misses += 1;
  audio.playBump();
  const label = dotLabel(mode, picture.at);
  session.mutateStats(function(stats) {
    pushUniqueStruggle(mode === 'letters' ? stats.lettersMixedUp : stats.numbersMixedUp, label);
  });
  speakText('That\'s ' + spoken(i) + '. Find ' + spoken(picture.at) + '!', { rate: 0.95 });
  hint.registerMiss();
}

function showHint(speak) {
  // The first dot is always lit, so waiting there is no sign she's stuck.
  if (picture.at > 0) picture.hinted = true;
  picture.nudged = true;
  if (speak) speakText((picture.at === 0 ? 'Start at ' : 'Find ') + spoken(picture.at) + '!', { rate: 0.9 });
  board.wake();
}

// ---- Her finger -------------------------------------------------------------------------------------

function distanceToDot(i, x, y) {
  const at = toPx(picture.points[picture.dots[i]]);
  return Math.hypot(at[0] - x, at[1] - y);
}

function nearestDot(x, y) {
  let best = -1;
  picture.dots.forEach(function(d, i) {
    if (best < 0 || distanceToDot(i, x, y) < distanceToDot(best, x, y)) best = i;
  });
  return best;
}

// Between two dots that are close together, the next one wins.
function isOnNext(x, y, reach) {
  if (picture.at >= picture.dots.length) return false;
  const d = distanceToDot(picture.at, x, y);
  return d < reach && d <= distanceToDot(nearestDot(x, y), x, y) + 12;
}

function onDown(event) {
  if (session.isSessionEnded() || finger) return;
  event.preventDefault();
  const at = board.at(event);
  if (alive.isOn() && curtain === 0) {
    alive.poke(at.x, at.y);
    return;
  }
  if (!picture || picture.stage !== 'draw') return;
  finger = { id: event.pointerId, x: at.x, y: at.y, x0: at.x, y0: at.y, vx: 0, vy: 0, moved: false, pulling: false, reached: 0 };
  if (isOnNext(at.x, at.y, TAP_REACH_PX)) {
    finger.reached += 1;
    finger.pulling = true;
    reachDot();
  } else if (picture.at > 0) {
    finger.pulling = distanceToDot(picture.at - 1, at.x, at.y) < TAP_REACH_PX * 1.3;
  }
  board.wake();
}

function onMove(event) {
  if (!finger || event.pointerId !== finger.id || picture.stage !== 'draw') return;
  const at = board.at(event);
  finger.vx += (at.x - finger.x) * 6;
  finger.vy += (at.y - finger.y) * 6;
  // A quick stroke jumps between two events, so look all along it.
  const steps = Math.max(1, Math.ceil(Math.hypot(at.x - finger.x, at.y - finger.y) / 12));
  const from = [finger.x, finger.y];
  if (Math.hypot(at.x - finger.x0, at.y - finger.y0) > TAP_SLACK_PX) finger.moved = true;
  // Wherever the stroke began, it pulls the line along.
  if (finger.moved && picture.at > 0) finger.pulling = true;
  for (let k = 1; k <= steps; k++) {
    const x = from[0] + (at.x - from[0]) * k / steps;
    const y = from[1] + (at.y - from[1]) * k / steps;
    if (finger.moved && isOnNext(x, y, DRAW_REACH_PX)) {
      finger.reached += 1;
      finger.pulling = true;
      reachDot();
      if (!finger) return;
    }
  }
  finger.x = at.x;
  finger.y = at.y;
  board.wake();
}

function onUp(event) {
  if (!finger || event.pointerId !== finger.id) return;
  const was = finger;
  finger = null;
  if (picture.stage !== 'draw') return;
  // Passing over other dots is fine. Stopping on one says "this is next".
  const i = nearestDot(was.x, was.y);
  if (event.type === 'pointerup' && i >= picture.at && distanceToDot(i, was.x, was.y) < TAP_REACH_PX && !(was.reached && !was.moved)) {
    if (i === picture.at) reachDot();
    else wrongDot(i);
  } else if (!was.reached) {
    hint.poke();
  }
  board.wake();
}

// ---- Coming and going ----------------------------------------------------------------------------------

function dropIntro() {
  if (introTimer == null) return;
  clearTimeout(introTimer);
  introTimer = null;
}

function stopDots() {
  roundSerial += 1;
  dropIntro();
  hint.stop();
  cancelSpeech();
  finger = null;
  curtain = 0;
  alive.stop();
  board.stop();
  nameEl.classList.remove('is-shown');
}

function setMode(next) {
  stopDots();
  mode = next;
  rememberSessionMode(DOTS_SESSION_KEY, mode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) {
    if (mode === 'letters') stats.usedLetters = true;
    else stats.usedNumbers = true;
  });
  dealPicture();
}

function startDots() {
  if (session.isSessionEnded()) return;
  setMode(readSessionMode(DOTS_SESSION_KEY, 'numbers') === 'letters' ? 'letters' : 'numbers');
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

initGamePage({
  session: session,
  stop: stopDots,
  start: startDots,
  onResume: startDots
});
