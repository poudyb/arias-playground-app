const huntViewEl = document.getElementById('view-hunt');
const huntStageEl = document.getElementById('hunt-stage');
const huntReplayBtn = document.getElementById('hunt-replay-btn');
const huntRingsEl = document.getElementById('hunt-rings');

const HUNT_LADDER_KEY = 'ariaShapeHuntLadder';
const HUNT_SVG = 'http://www.w3.org/2000/svg';
const HUNT_FIRST_ASK_MS = 600;
const HUNT_NEXT_ASK_MS = 2400;
const HUNT_CHEER_MS = 2200;
const HUNT_NEXT_ROUND_MS = 3600;
const HUNT_GLOW_MS = 1100;

let huntRound = null;
let huntLayout = null;
let huntLastScene = null;
let huntSerial = 0;
let huntTimers = [];
let huntLocked = false;

const huntLadder = createLadderProgression({
  storageKey: HUNT_LADDER_KEY,
  rungs: HUNT_LEVELS.length,
  promoteAfter: 2,
  demoteAfter: 2
});

const huntWrongPause = createWrongPause();

const huntHint = createHintNudge({
  idleMs: 12000,
  onFlash: showHuntHint,
  isActive: function() {
    return huntRound != null && !huntRound.done && !huntLocked && !session.isSessionEnded();
  }
});

function huntRoundKey() {
  return MODE_SESSION_KEY + ':hunt';
}

function huntSaveRound() {
  if (!huntRound || huntRound.done) {
    saveRoundState(huntRoundKey(), null);
    return;
  }
  saveRoundState(huntRoundKey(), {
    rung: huntRound.rung,
    scene: huntRound.scene,
    asks: huntRound.asks,
    at: huntRound.at,
    found: huntRound.found,
    misses: huntRound.misses,
    hinted: huntRound.hinted
  });
}

function huntLater(ms, fn) {
  const serial = huntSerial;
  const id = window.setTimeout(function() {
    huntTimers = huntTimers.filter(function(t) { return t !== id; });
    if (serial === huntSerial && !session.isSessionEnded()) fn();
  }, ms);
  huntTimers.push(id);
}

function huntScene() {
  return HUNT_SCENES.find(function(scene) { return scene.key === huntRound.scene; });
}

function huntShape() {
  return huntRound.asks[huntRound.at];
}

function huntFindsAll() {
  return HUNT_LEVELS[huntRound.rung].findAll;
}

function huntThing(key) {
  return huntScene().things.find(function(thing) { return thing.key === key; });
}

function huntOutlinePath(thing) {
  return outlinePath(shapeOutline(thing.shape, thing.size[0], thing.size[1]), 0, 0);
}

function huntIconSvg(shape, fill) {
  const size = HUNT_ICON_SIZES[shape];
  return '<svg viewBox="-55 -55 110 110" aria-hidden="true"><path d="' + outlinePath(shapeOutline(shape, size[0], size[1]), 0, 0) +
    '" fill="' + fill + '" stroke="#5d4037" stroke-width="6" stroke-linejoin="round"/></svg>';
}

function huntThingSvg(thing) {
  const at = thing[huntLayout];
  return '<g class="hunt-thing" data-thing="' + thing.key + '" transform="translate(' + at[0] + ' ' + at[1] + ')">' +
    (thing.under || '') + '<path class="hunt-thing__shape" d="' + huntOutlinePath(thing) + '" fill="' + thing.fill + '"/>' + (thing.over || '') + '</g>';
}

function huntTraceSvg(thing, fresh) {
  const at = thing[huntLayout];
  const d = huntOutlinePath(thing);
  return '<g class="hunt-trace' + (fresh ? ' hunt-trace--fresh' : '') + '" data-trace="' + thing.key + '" transform="translate(' + at[0] + ' ' + at[1] + ')">' +
    '<path class="hunt-trace__halo" d="' + d + '" pathLength="1"/><path class="hunt-trace__line" d="' + d + '" pathLength="1"/></g>';
}

function renderHunt() {
  const scene = huntScene();
  const view = HUNT_LAYOUTS[huntLayout];
  const things = huntThingsOn(scene, huntRound.rung);
  huntStageEl.innerHTML =
    '<svg class="hunt-scene" xmlns="' + HUNT_SVG + '" viewBox="0 0 ' + view.w + ' ' + view.h + '" preserveAspectRatio="xMidYMid meet">' +
    '<defs><filter id="hunt-glow-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter></defs>' +
    scene[huntLayout].backdrop +
    '<g fill="none" stroke="#5d4037" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">' +
    scene[huntLayout].decor + things.map(huntThingSvg).join('') + '</g>' +
    '<g class="hunt-traces">' + huntRound.found.map(function(key) { return huntTraceSvg(huntThing(key), false); }).join('') + '</g>' +
    '</svg>';
  renderHuntRings();
}

function renderHuntRings() {
  if (!huntFindsAll()) {
    huntRingsEl.innerHTML = '';
    return;
  }
  const needed = huntNeeded(huntScene(), huntRound.rung, huntShape());
  let markup = '';
  for (let i = 0; i < needed; i++) {
    const key = huntRound.found[i];
    markup += key
      ? '<span class="hunt-ring hunt-ring--found">' + huntIconSvg(huntShape(), huntThing(key).fill) + '</span>'
      : '<span class="hunt-ring"></span>';
  }
  huntRingsEl.innerHTML = markup;
}

function fitHuntLayout() {
  if (!huntRound || huntViewEl.hidden) return;
  const layout = huntLayoutFor(huntStageEl.clientWidth || 1, huntStageEl.clientHeight || 1);
  if (layout === huntLayout) return;
  huntLayout = layout;
  renderHunt();
}

function askHunt() {
  if (!huntRound || huntRound.done) return;
  speakText(huntPrompt(huntShape(), huntFindsAll()), { rate: 0.9 });
}

function beginHuntRound(round) {
  huntSerial += 1;
  huntRound = round;
  huntRound.done = false;
  huntLastScene = round.scene;
  huntLocked = false;
  huntLayout = huntLayoutFor(huntStageEl.clientWidth || 1, huntStageEl.clientHeight || 1);
  renderHunt();
  huntSaveRound();
  huntLater(HUNT_FIRST_ASK_MS, askHunt);
  huntHint.reset();
}

function dealHunt() {
  beginHuntRound(dealHuntRound(huntLadder.getRung(), HUNT_SCENES, huntLastScene));
}

function enterHunt() {
  if (huntRound && !huntRound.done) {
    beginHuntRound(huntRound);
    return;
  }
  const saved = restoreHuntRound(loadRoundState(huntRoundKey()), HUNT_SCENES);
  if (saved) beginHuntRound(saved);
  else dealHunt();
}

function stopHunt() {
  huntSerial += 1;
  huntTimers.forEach(function(id) { window.clearTimeout(id); });
  huntTimers = [];
  huntHint.stop();
  huntWrongPause.stop();
  if (huntRound && huntRound.done) huntRound = null;
}

function nextHuntAsk() {
  huntRound.at += 1;
  huntRound.found = [];
  huntLocked = false;
  huntSaveRound();
  huntStageEl.querySelectorAll('.hunt-trace').forEach(function(trace) { trace.classList.add('hunt-trace--leaving'); });
  huntLater(400, function() {
    huntStageEl.querySelectorAll('.hunt-trace--leaving').forEach(function(trace) { trace.remove(); });
  });
  renderHuntRings();
  askHunt();
  huntHint.reset();
}

function finishHuntRound() {
  huntRound.done = true;
  huntHint.stop();
  huntLadder.recordRound(huntRoundOutcome(huntRound.misses, huntRound.hinted));
  huntSaveRound();
  huntLater(HUNT_CHEER_MS, function() {
    audio.playFanfare();
    spawnConfetti({ count: 90, colors: RAINBOW_PALETTE, minDistance: 120, distanceJitter: 160 });
    speakText('What a great shape finder!', { rate: 0.9 });
    huntLater(HUNT_NEXT_ROUND_MS, dealHunt);
  });
}

function huntConfettiAt(el) {
  const box = el.getBoundingClientRect();
  spawnConfetti({
    colors: RAINBOW_PALETTE,
    originLeft: (box.left + box.width / 2) + 'px',
    originTop: (box.top + box.height / 2) + 'px'
  });
}

function findHuntThing(thing, el) {
  huntRound.found.push(thing.key);
  huntStageEl.querySelector('.hunt-traces').insertAdjacentHTML('beforeend', huntTraceSvg(thing, true));
  renderHuntRings();
  speakText(huntFoundLine(thing), { rate: 0.9 });
  audio.playChime();
  huntConfettiAt(el);
  session.mutateStats(function(stats) { stats.huntFinds += 1; });
  if (huntRound.found.length < huntNeeded(huntScene(), huntRound.rung, huntShape())) {
    huntSaveRound();
    huntHint.reset();
    return;
  }
  huntLocked = true;
  huntHint.stop();
  if (huntRound.at + 1 < huntRound.asks.length) {
    huntSaveRound();
    huntLater(HUNT_NEXT_ASK_MS, nextHuntAsk);
  } else {
    finishHuntRound();
  }
}

function missHuntThing() {
  huntRound.misses += 1;
  huntSaveRound();
  const shape = huntShape();
  session.mutateStats(function(stats) { pushUniqueStruggle(stats.huntStruggled, shape); });
  thumbsDown.show();
  audio.playBuzzer();
  huntHint.registerMiss();
  huntWrongPause.start(huntStageEl);
}

function onHuntTap(event) {
  if (!huntRound || huntRound.done || huntLocked || huntWrongPause.isResting() || session.isSessionEnded()) return;
  const el = event.target.closest('.hunt-thing');
  if (!el) return;
  const thing = huntThing(el.dataset.thing);
  if (thing.shape !== huntShape()) {
    missHuntThing();
    return;
  }
  if (huntRound.found.indexOf(thing.key) >= 0) {
    speakText(huntFoundLine(thing), { rate: 0.9 });
    huntHint.poke();
    return;
  }
  findHuntThing(thing, el);
}

function showHuntHint(speak) {
  const waiting = huntThingsOn(huntScene(), huntRound.rung).filter(function(thing) {
    return thing.shape === huntShape() && huntRound.found.indexOf(thing.key) < 0;
  });
  if (!waiting.length) return;
  huntRound.hinted = true;
  huntSaveRound();
  const thing = waiting[0];
  huntStageEl.querySelectorAll('.hunt-glow').forEach(function(glow) { glow.remove(); });
  huntStageEl.querySelector('.hunt-thing[data-thing="' + thing.key + '"]').insertAdjacentHTML('afterbegin',
    '<path class="hunt-glow" d="' + huntOutlinePath(thing) + '" filter="url(#hunt-glow-blur)"/>');
  huntLater(HUNT_GLOW_MS, function() {
    huntStageEl.querySelectorAll('.hunt-glow').forEach(function(glow) { glow.remove(); });
  });
  if (speak) askHunt();
}

huntStageEl.addEventListener('click', onHuntTap);

huntReplayBtn.addEventListener('click', function() {
  huntReplayBtn.blur();
  if (session.isSessionEnded() || !huntRound || huntRound.done) return;
  askHunt();
  huntHint.poke();
});

new ResizeObserver(fitHuntLayout).observe(huntStageEl);
