const huntViewEl = document.getElementById('view-hunt');
const huntStageEl = document.getElementById('hunt-stage');
const huntReplayBtn = document.getElementById('hunt-replay-btn');
const huntRingsEl = document.getElementById('hunt-rings');

const HUNT_LADDER_KEY = 'ariaShapeHuntLadder';
const HUNT_LAST_SCENE_KEY = 'ariaShapeHuntLastScene';
const HUNT_SVG = 'http://www.w3.org/2000/svg';
const HUNT_FIRST_ASK_MS = 600;
const HUNT_NEXT_ASK_MS = 2400;
const HUNT_CHEER_MS = 2200;
const HUNT_NEXT_ROUND_MS = 3600;
const HUNT_GLOW_MS = 1100;
const HUNT_WAKE_MS = 650;
const HUNT_NIGHT_SKY = '#1b2a5c';
const HUNT_NIGHT_VEIL = '#140f33';
const HUNT_MOON = '#fff3c4';
const HUNT_HEAVEN = ['#6ccaf6', '#dff4ff'];
const HUNT_FAR_LAND = '#c5e1a5';
const HUNT_WINDOW_MOON = [0.36, -0.37, 0.075];
const HUNT_WINDOW_STARS = [[-0.4, -0.4], [-0.1, -0.42], [-0.36, -0.1], [0.1, -0.12], [0.42, -0.12], [0.14, -0.4]];
const HUNT_PARTY_STEP_MS = 140;
const HUNT_BUNNY_MS = 700;

let huntRound = null;
let huntLayout = null;
let huntSerial = 0;
let huntTimers = [];
let huntLocked = false;
let huntAliveSound = null;
const huntActTurns = {};
const huntNight = window.matchMedia('(prefers-color-scheme: dark)');

const huntLadder = createLadderProgression({
  storageKey: HUNT_LADDER_KEY,
  rungs: HUNT_LEVELS.length,
  promoteAfter: 2,
  demoteAfter: 2
});

const huntWrongPause = createWrongPause();

const huntHint = createHintNudge({
  idleMs: 20000,
  flashEveryMs: 8000,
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
    woke: huntRound.woke,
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

function huntLastScene() {
  try { return localStorage.getItem(HUNT_LAST_SCENE_KEY); } catch (_) { return null; }
}

function rememberHuntScene(key) {
  try { localStorage.setItem(HUNT_LAST_SCENE_KEY, key); } catch (_) {}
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
  return huntLook(huntScene().things.find(function(thing) { return thing.key === key; }), huntNight.matches);
}

function huntViewSvg(thing, night) {
  if (!thing.view) return '';
  const w = thing.size[0];
  const h = thing.size[1];
  const heaven = (SEASON.heaven || HUNT_HEAVEN).map(function(color) { return night ? mixHexColors(color, HUNT_NIGHT_SKY, 0.85) : color; });
  const land = function(far) {
    const color = SEASON.land ? SEASON.land[far ? 0 : 1] : (far ? HUNT_FAR_LAND : HUNT_LAND);
    return night ? mixHexColors(color, HUNT_NIGHT_SKY, 0.55) : color;
  };
  const moon = [HUNT_WINDOW_MOON[0] * w, HUNT_WINDOW_MOON[1] * h, HUNT_WINDOW_MOON[2] * w];
  const lights = night
    ? '<path d="M' + moon[0] + ' ' + (moon[1] - moon[2]) + ' A' + moon[2] + ' ' + moon[2] + ' 0 0 0 ' + moon[0] + ' ' + (moon[1] + moon[2]) +
      ' A' + moon[2] * 1.3 + ' ' + moon[2] * 1.3 + ' 0 0 1 ' + moon[0] + ' ' + (moon[1] - moon[2]) + ' Z" fill="' + HUNT_MOON + '"/>' +
      '<g class="hunt-stars" fill="#ffffff">' + HUNT_WINDOW_STARS.map(function(star, i) {
        return '<circle cx="' + star[0] * w + '" cy="' + star[1] * h + '" r="' + (2 + (i % 2) * 0.8) + '"/>';
      }).join('') + '</g>'
    : '<path transform="translate(' + w * 0.2 + ' ' + -h * 0.3 + ') scale(' + w / 400 + ')" d="M-48 18 C-62 -2 -38 -22 -14 -14 C-4 -36 32 -34 40 -14 C62 -20 76 4 62 18 Z" fill="#ffffff" opacity="0.9"/>';
  const tree = '<g transform="translate(' + -w * 0.26 + ' ' + h * 0.16 + ') scale(' + w / 400 + ')">' +
    '<path d="M-8 0 V-60 H8 V0 Z" fill="' + (night ? '#4a3b4f' : '#8d6e63') + '"/>' +
    '<path d="M-44 -50 C-70 -66 -54 -110 -22 -104 C-16 -140 30 -138 34 -104 C64 -110 72 -66 46 -50 C40 -30 -38 -30 -44 -50 Z" fill="' + (night ? '#2f5146' : '#66bb6a') + '"/></g>';
  const hills = '<path d="M' + -w / 2 + ' ' + h * 0.12 + ' Q' + -w * 0.1 + ' ' + -h * 0.04 + ' ' + w * 0.25 + ' ' + h * 0.1 + ' T' + w / 2 + ' ' + h * 0.06 + ' V' + h / 2 + ' H' + -w / 2 + ' Z" fill="' + land(true) + '"/>' +
    tree +
    '<path d="M' + -w / 2 + ' ' + h * 0.3 + ' Q' + -w * 0.18 + ' ' + h * 0.14 + ' ' + w * 0.08 + ' ' + h * 0.28 + ' T' + w / 2 + ' ' + h * 0.22 + ' V' + h / 2 + ' H' + -w / 2 + ' Z" fill="' + land(false) + '"/>';
  return '<defs>' + huntGradient('hunt-view-sky-' + thing.key, [0, -h / 2], [0, h * 0.2], [[0, heaven[0]], [1, heaven[1]]]) + '</defs>' +
    '<clipPath id="hunt-view-' + thing.key + '"><path d="' + huntOutlinePath(thing) + '"/></clipPath>' +
    '<g clip-path="url(#hunt-view-' + thing.key + ')" stroke="none"><rect x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" fill="url(#hunt-view-sky-' + thing.key + ')"/>' +
    lights + hills + '</g>';
}

function huntOutlinePath(thing) {
  return outlinePath(shapeOutline(thing.shape, thing.size[0], thing.size[1]), 0, 0);
}

function huntIconSvg(shape, fill) {
  const size = HUNT_ICON_SIZES[shape];
  return '<svg viewBox="-55 -55 110 110" aria-hidden="true"><path d="' + outlinePath(shapeOutline(shape, size[0], size[1]), 0, 0) +
    '" fill="' + fill + '" stroke="#5d4037" stroke-width="6" stroke-linejoin="round"/></svg>';
}

function huntEyesSvg(thing, fresh) {
  if (thing.face === false) return '';
  const w = thing.size[0];
  const h = thing.size[1];
  const small = Math.min(w, h);
  const spot = thing.eyes || [0, HUNT_EYE_RISE[thing.shape] * h, small * 0.3];
  const r = Math.max(7, Math.min(12, small * 0.1));
  const eye = function(x) {
    return '<g transform="translate(' + x + ' ' + spot[1] + ')"><g class="hunt-eye-pop"><g class="hunt-eye">' +
      '<circle r="' + r + '" fill="#ffffff" stroke="' + ALIVE_EYE_INK + '" stroke-width="' + r * 0.22 + '"/>' +
      '<circle cx="' + r * 0.22 + '" cy="' + -r * 0.08 + '" r="' + r * 0.58 + '" fill="' + ALIVE_EYE_INK + '" stroke="none"/>' +
      '<circle cx="' + r * 0.02 + '" cy="' + -r * 0.32 + '" r="' + r * 0.21 + '" fill="#ffffff" stroke="none"/></g></g></g>';
  };
  return '<g class="hunt-eyes' + (fresh ? ' hunt-eyes--fresh' : '') + '" style="--hunt-blink-delay: ' + (-Math.random() * 4).toFixed(2) + 's">' +
    eye(spot[0] - spot[2] / 2) + eye(spot[0] + spot[2] / 2) + '</g>';
}

function huntActExtrasSvg(thing) {
  if (thing.act === 'shine') {
    return '<clipPath id="hunt-clip-' + thing.key + '"><path d="' + huntOutlinePath(thing) + '"/></clipPath>' +
      '<g clip-path="url(#hunt-clip-' + thing.key + ')"><rect class="hunt-glint" x="-24" y="' + -thing.size[1] + '" width="22" height="' + thing.size[1] * 2 +
      '" fill="#ffffff" stroke="none" transform="rotate(24)"/></g>';
  }
  if (thing.act === 'ripple') {
    return [0.5, 0.8].map(function(grow, i) {
      return '<ellipse class="hunt-ripple hunt-ripple--' + i + '" rx="' + thing.size[0] * grow / 2 + '" ry="' + thing.size[1] * grow / 2 + '" stroke="#e1f5fe" stroke-width="4"/>';
    }).join('');
  }
  return '';
}

function huntInk(thing) {
  return thing.ink || mixHexColors(thing.fill, HUNT_INK, 0.7);
}

function huntShadowSvg(thing) {
  if (!thing.shadow) return '';
  switch (thing.shadow[0]) {
    case 'wall':
      return '<path class="hunt-shadow" d="' + huntOutlinePath(thing) + '" transform="translate(6 9)" fill="' + HUNT_SHADE + '" opacity="0.22" stroke="none" filter="url(#hunt-soft)"/>';
    case 'ground':
      return '<ellipse class="hunt-shadow" cy="' + thing.shadow[1] + '" rx="' + thing.shadow[2] + '" ry="' + thing.shadow[2] * 0.2 + '" fill="' + HUNT_SHADE + '" opacity="0.3" stroke="none" filter="url(#hunt-soft)"/>';
    default:
      throw new Error('No shadow called ' + thing.shadow[0]);
  }
}

function huntThingSvg(thing, fresh) {
  const at = thing[huntLayout];
  const awake = huntRound.woke.indexOf(thing.key) >= 0;
  const found = huntRound.found.indexOf(thing.key) >= 0;
  const pivot = thing.pivot || [0, -thing.size[1] / 2];
  const outline = huntOutlinePath(thing);
  return '<g class="hunt-thing' + (awake ? ' hunt-thing--awake' : '') + '" data-thing="' + thing.key + '" data-act="' + thing.act +
    '" transform="translate(' + at[0] + ' ' + at[1] + ')" stroke="' + huntInk(thing) + '">' + huntShadowSvg(thing) + (thing.behind || '') +
    '<g class="hunt-body" style="--hunt-foot: ' + thing.size[1] / 2 + 'px; --hunt-hinge: ' + -thing.size[0] / 2 + 'px; --hunt-pivot-x: ' + pivot[0] + 'px; --hunt-pivot-y: ' + pivot[1] + 'px">' +
    (thing.under || '') + '<path class="hunt-thing__shape" d="' + outline + '" fill="' + thing.fill + '"/>' +
    huntViewSvg(thing, huntNight.matches) + (thing.over || '') + '<path d="' + outline + '" fill="url(#hunt-sheen)" stroke="none"/>' +
    huntActExtrasSvg(thing) + (awake ? huntEyesSvg(thing, fresh) : '') + (found ? huntTraceSvg(thing, fresh) : '') + '</g></g>';
}

function huntTraceSvg(thing, fresh) {
  const d = huntOutlinePath(thing);
  return '<g class="hunt-trace' + (fresh ? ' hunt-trace--fresh' : '') + '" data-trace="' + thing.key + '">' +
    '<path class="hunt-trace__halo" d="' + d + '" pathLength="1"/><path class="hunt-trace__line" d="' + d + '" pathLength="1"/></g>';
}

const HUNT_DEFS =
  '<filter id="hunt-glow-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>' +
  '<filter id="hunt-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>' +
  '<filter id="hunt-haze" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>' +
  '<linearGradient id="hunt-sheen" x1="0" y1="0" x2="0.7" y2="1">' +
  '<stop offset="0" stop-color="#ffffff" stop-opacity="0.42"/><stop offset="0.42" stop-color="#ffffff" stop-opacity="0"/>' +
  '<stop offset="0.62" stop-color="' + HUNT_SHADE + '" stop-opacity="0"/><stop offset="1" stop-color="' + HUNT_SHADE + '" stop-opacity="0.2"/></linearGradient>';

function renderHunt() {
  const scene = huntScene();
  const layout = scene[huntLayout];
  const view = HUNT_LAYOUTS[huntLayout];
  const night = huntNight.matches;
  huntStageEl.innerHTML = (layout.garden ? '<canvas class="hunt-paint" aria-hidden="true"></canvas>' : '') +
    '<svg class="hunt-scene" xmlns="' + HUNT_SVG + '" viewBox="0 0 ' + view.w + ' ' + view.h + '" preserveAspectRatio="xMidYMid meet">' +
    '<defs>' + HUNT_DEFS + '</defs>' + (layout.backdrop || '') +
    '<g fill="none" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' + (layout.decor || '') + '</g>' +
    (night && layout.backdrop ? '<rect class="hunt-night" x="-3000" y="-3000" width="7200" height="7000" fill="' + HUNT_NIGHT_VEIL + '" opacity="0.42"/>' + (layout.glow || '') : '') +
    '<g fill="none" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
    huntThingsOn(scene, huntRound.rung).map(function(thing) { return huntThingSvg(huntLook(thing, night), false); }).join('') + '</g>' +
    '</svg>';
  paintHuntBackdrop();
  renderHuntRings();
}

function paintHuntBackdrop() {
  const canvas = huntStageEl.querySelector('.hunt-paint');
  if (!canvas) return;
  const view = HUNT_LAYOUTS[huntLayout];
  const w = huntStageEl.clientWidth || 1;
  const h = huntStageEl.clientHeight || 1;
  const ratio = window.devicePixelRatio || 1;
  const scale = Math.min(w / view.w, h / view.h);
  const left = (w / scale - view.w) / 2;
  const top = (h / scale - view.h) / 2;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * scale * left, ratio * scale * top);
  paintGarden(ctx, { left: -left, top: -top, right: view.w + left, bottom: view.h + top }, huntNight.matches ? 1 : 0, huntScene()[huntLayout].garden);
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

function redressHunt() {
  if (huntRound && !huntViewEl.hidden) renderHunt();
}

function fitHuntLayout() {
  if (!huntRound || huntViewEl.hidden) return;
  const layout = huntLayoutFor(huntStageEl.clientWidth || 1, huntStageEl.clientHeight || 1);
  if (layout === huntLayout) {
    paintHuntBackdrop();
    return;
  }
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
  rememberHuntScene(round.scene);
  huntLocked = false;
  huntLayout = huntLayoutFor(huntStageEl.clientWidth || 1, huntStageEl.clientHeight || 1);
  renderHunt();
  huntSaveRound();
  huntLater(HUNT_FIRST_ASK_MS, askHunt);
  huntHint.reset();
}

function dealHunt() {
  beginHuntRound(dealHuntRound(huntLadder.getRung(), HUNT_SCENES, huntLastScene()));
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
  if (huntRound?.done) huntRound = null;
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
    speakText('Hooray! You did it!', { rate: 0.95 });
    huntRound.woke.forEach(function(key, i) {
      huntLater(i * HUNT_PARTY_STEP_MS, function() { actHuntThing(key, false); });
    });
    huntLater(HUNT_NEXT_ROUND_MS, function() {
      if (!session.endsHere()) dealHunt();
    });
  });
}

function actHuntThing(key, withSound) {
  const el = huntStageEl.querySelector('.hunt-thing[data-thing="' + key + '"]');
  const act = HUNT_ACTS[huntThing(key).act];
  const turn = (huntActTurns[key] || 0) + 1;
  huntActTurns[key] = turn;
  el.classList.remove('hunt-thing--acting');
  el.getBoundingClientRect();
  el.classList.add('hunt-thing--acting');
  if (withSound) huntActSound(act.sound);
  huntLater(act.ms, function() {
    if (huntActTurns[key] === turn) el.classList.remove('hunt-thing--acting');
  });
}

function huntActSound(name) {
  huntAliveSound = huntAliveSound || createAliveSounds(audio);
  huntAliveSound(name);
}

function wakeHuntThing(thing) {
  if (huntRound.woke.indexOf(thing.key) < 0) huntRound.woke.push(thing.key);
  huntStageEl.querySelector('.hunt-thing[data-thing="' + thing.key + '"]').outerHTML = huntThingSvg(thing, true);
  huntLater(HUNT_WAKE_MS, function() { actHuntThing(thing.key, true); });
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
  huntConfettiAt(el);
  wakeHuntThing(thing);
  renderHuntRings();
  speakText(thing.name, { rate: 0.9 });
  audio.playChime();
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

function pokeHuntThing(thing) {
  speakText(thing.name, { rate: 0.9 });
  actHuntThing(thing.key, true);
  huntHint.poke();
}

function pokeHuntBunny(el) {
  huntActSound('squeak');
  el.classList.remove('hunt-bunny--hopping');
  el.getBoundingClientRect();
  el.classList.add('hunt-bunny--hopping');
  huntLater(HUNT_BUNNY_MS, function() { el.classList.remove('hunt-bunny--hopping'); });
  huntHint.poke();
}

function onHuntTap(event) {
  if (!huntRound || huntWrongPause.isResting() || session.isSessionEnded()) return;
  const bunny = event.target.closest('.hunt-bunny');
  if (bunny) {
    pokeHuntBunny(bunny);
    return;
  }
  const el = event.target.closest('.hunt-thing');
  if (!el) return;
  const thing = huntThing(el.dataset.thing);
  if (huntLocked || huntRound.woke.indexOf(thing.key) >= 0) {
    pokeHuntThing(thing);
    return;
  }
  if (thing.shape !== huntShape()) {
    missHuntThing();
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

function repeatHuntAsk() {
  if (session.isSessionEnded() || !huntRound || huntRound.done) return;
  askHunt();
  huntHint.poke();
}

huntStageEl.addEventListener('pointerdown', onHuntTap);
huntRingsEl.addEventListener('pointerdown', repeatHuntAsk);
huntReplayBtn.addEventListener('click', function() {
  huntReplayBtn.blur();
  repeatHuntAsk();
});

new ResizeObserver(fitHuntLayout).observe(huntStageEl);
if (huntNight.addEventListener) huntNight.addEventListener('change', redressHunt);
else huntNight.addListener(redressHunt);
