const canvasEl = document.getElementById('puzzle-canvas');
const wishCardEl = document.getElementById('wish-card');
const wishPictureEl = document.getElementById('wish-picture');
const wishWordsEl = document.getElementById('wish-words');

const FISHING_SESSION_KEY = 'ariaFishingSession';

const ROPE_POINTS = 13;
const POND_FISH = 7;
const TOUCH_REACH_PX = 26;
// A fish swims over to a hook that has kept this still, while she is playing.
const CURIOUS_SPEED = 0.3;
const CURIOUS_FOR_MS = 9000;
// In Catch It the hook has to stay on a fish this long, so passing over one on
// the way to another is not an answer.
const LINGER_SECONDS = 0.4;
const REEL_NOTE_PX = 22;
const REEL_NOTE_SECONDS = 0.13;
const LEAP_SECONDS = 0.75;
const HOOK_EDGE_PX = 14;
const LOOK_SECONDS = 1.3;
const HURRY_SECONDS = 0.7;
const REEL_PACE = 0.55;
const WISH_COLORS_APART = 3;
const FINDS_APART = 3;
const AWAY_SECONDS = 0.6;

let mode = 'catch';
let sea = { w: 0, h: 0, top: 0, floor: 0, unit: 100 };
let clock = 0;
let swimmers = [];
let hook = null;
let boat = { x: 0, side: 1, bend: 0, hop: 0 };
let rope = [];
let finger = null;
let lastTouch = 0;
let catchShow = null;
let bits = [];
let wish = null;
let wishColors = [];
let lastFinds = [];
let roundSerial = 0;
let introTimer = null;
let nextTimer = null;
let swimmerId = 0;
let bucket = emptiedBucket();
let ripples = [];
const BUCKET_FISH = 5;
const BUCKET_WAIT_SECONDS = 14;
const BUCKET_NUDGE_SECONDS = 4;
const BUCKET_REST_SECONDS = 2.4;
const BUCKET_DEPTHS = [0.62, 0.2, 0.78, 0.4, 0.9];
const DIVE_SECONDS = 0.55;
const RIPPLE_SECONDS = 2.2;
const CROWN_SECONDS = 0.7;
const CROWN_TIPS = [[-1.25, 0.72], [-0.72, 1], [-0.2, 0.78], [0.3, 1.08], [0.8, 0.86], [1.3, 0.66]];

const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };
const letterFont = getComputedStyle(document.documentElement).getPropertyValue('--font-letters') || 'sans-serif';

const sailor = loadGardenAvatar() || AVATARS[0];
const SAILOR_SOUNDS = { cat: 'cat', girl: 'boing', pig: 'pig', hen: 'cluck' };
const sailorImg = new Image();
const sailorHat = SEASON.wearing(sailor.key);
sailorImg.src = GARDEN_PICTURES + sailor.img;

const ladder = createLadderProgression({
  storageKey: 'ariaFishingLadder',
  rungs: FISHING_LEVELS.length,
  promoteAfter: 3,
  demoteAfter: 3
});

function renderSummary(boardEl, stats) {
  if (stats.freeCaught) {
    appendScoreSection(boardEl, {
      icon: '🎣', title: 'Free Play',
      body: createIntroBody('You caught ' + stats.freeCaught + (stats.freeCaught === 1 ? ' thing!' : ' things!'))
    });
  }
  if (stats.wishesDone || stats.wishesHard.length) {
    const body = createIntroBody('You found the right fish ' + stats.wishesDone + (stats.wishesDone === 1 ? ' time!' : ' times!'));
    // For the grown-up: how the rounds change, which she is never told.
    appendBodyNote(body, 'Now on ' + FISHING_LEVELS[ladder.getRung()].about + '. ' +
      'Three right the first time move her up; three with a wrong fish move her back.');
    if (stats.wishesHard.length) {
      appendBodyNote(body, 'Took another try:');
      body.appendChild(createPillWrap(stats.wishesHard, function(pill, words) { pill.textContent = words; }));
    }
    appendScoreSection(boardEl, { icon: '👂', title: 'Catch It', body: body });
  }
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: FISHING_SESSION_KEY,
  statsKey: 'ariaFishingStats',
  defaultStats: createFishingStats,
  normalizeStats: normalizeFishingStats,
  stopGame: stopFishing,
  renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const sound = createAliveSounds(audio);
const thumbsDown = createThumbsDownController();
// The pond rests after a wrong fish (createWrongPause in feedback.js).
const wrongPause = createWrongPause();

const hint = createHintNudge({
  idleMs: 10000,
  onFlash: showHint,
  isActive: function() {
    return mode === 'catch' && wish != null && !wish.done && !catchShow && !hook.fish && !session.isSessionEnded();
  }
});

const board = createPlayCanvas(canvasEl, {
  onResize: layout,
  onFrame: drawFrame
});

function between(low, high) {
  return low + Math.random() * (high - low);
}

function toward(from, to, dt, pace) {
  return from + (to - from) * (1 - Math.exp(-dt * pace));
}

// ---- The sea ------------------------------------------------------------------------

function layout(w, h) {
  const was = sea;
  const short = Math.min(w, h);
  sea = {
    w: w, h: h,
    top: h * (w > h ? 0.33 : 0.27),
    floor: h * 0.93,
    unit: short * 0.17
  };
  if (was.w) {
    swimmers.forEach(function(s) {
      s.x *= w / was.w;
      s.y = sea.top + (s.y - was.top) / (was.floor - was.top) * (sea.floor - sea.top);
      s.homeY = laneY(s.lane);
    });
  }
  hook = { x: w * 0.55, y: sea.top + (sea.floor - sea.top) * 0.3, vx: 0, vy: 0, fish: null, rise: 0, sungAt: 0, sungY: 0, notes: 0 };
  boat.x = w * 0.45;
  rope = [];
}

function laneY(lane) {
  const pad = sea.unit * 0.5;
  return sea.top + pad * 1.3 + (sea.floor - sea.unit * 0.4 - sea.top - pad * 1.6) * lane;
}

function longOf(look) {
  return sea.unit * FISH_SIZES[look.size] * (look.kind === 'long' || look.kind === 'shark' ? 1.15 : 1);
}

function makeSwimmer(look, lane, options) {
  const from = options && options.here ? null : Math.random() < 0.5 ? -1 : 1;
  const face = from ? -from : Math.random() < 0.5 ? -1 : 1;
  const wait = options && options.wait || 0;
  swimmerId += 1;
  return {
    id: swimmerId, look: look, find: null, lane: lane, homeY: laneY(lane),
    x: from ? (from < 0 ? -sea.unit * (1.2 + wait) : sea.w + sea.unit * (1.2 + wait)) : between(sea.w * 0.15, sea.w * 0.85),
    y: laneY(lane), vx: 0, vy: 0, dir: face, face: face, tilt: 0,
    pace: between(0.28, 0.5) / Math.sqrt(FISH_SIZES[look.size]), clock: Math.random() * 9, wag: 1,
    // Until it gets here it hurries: she is waiting for it.
    arriving: from ? (options && options.stop) || between(0.15, 0.7) : null,
    state: 'swim', scared: 0, linger: 0, mouth: 0, blink: between(1, 4), glow: 0, spin: 0
  };
}

function makeFind(find, x) {
  swimmerId += 1;
  const low = find.lives === 'sand';
  return {
    id: swimmerId, look: null, find: find, lane: 1, homeY: low ? sea.floor : between(sea.top + sea.unit, sea.floor - sea.unit * 1.4),
    x: x, y: low ? sea.floor : sea.h + sea.unit, vx: 0, vy: 0, dir: 1, face: 1, tilt: low ? between(-0.16, 0.16) : 0,
    pace: 0.12, clock: Math.random() * 9, wag: 1, state: 'swim', scared: 0, linger: 0, mouth: 0, blink: 1, glow: 0, spin: 0
  };
}

function findSize(find) {
  return sea.unit * (find.key === 'jellyfish' ? 0.95 : find.key === 'chest' ? 0.9 : 0.72);
}

function centerOf(s) {
  return s.find && s.find.lives === 'sand' ? { x: s.x, y: s.homeY - findSize(s.find) * 0.36 } : { x: s.x, y: s.y };
}

function mouthOf(s) {
  if (s.find) return centerOf(s);
  const long = longOf(s.look);
  return { x: s.x + Math.cos(s.tilt) * s.face * long * 0.5, y: s.y + Math.sin(s.tilt) * s.face * long * 0.5 };
}

// The swimmer under a point: inside its body, or just beside it.
function swimmerAt(x, y, slack) {
  let best = null;
  swimmers.forEach(function(s) {
    if (s.state !== 'swim') return;
    const c = centerOf(s);
    const wide = s.find ? findSize(s.find) * 0.45 : longOf(s.look) * 0.62;
    const tall = s.find ? findSize(s.find) * 0.45 : longOf(s.look) * 0.36;
    const d = Math.hypot((x - c.x) / (wide + slack), (y - c.y) / (tall + slack));
    if (d >= 1) return;
    const depth = Math.hypot((x - c.x) / wide, (y - c.y) / tall) < 1 ? wide : Infinity;
    if (!best || depth < best.depth || depth === best.depth && d < best.d) best = { s: s, d: d, depth: depth };
  });
  return best && best.s;
}

// ---- Stocking it -------------------------------------------------------------------------

function lanes(count) {
  const list = [];
  for (let i = 0; i < count; i++) list.push((i + 0.5) / count);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = list[i];
    list[i] = list[j];
    list[j] = swap;
  }
  return list;
}

// On the blue day most of what swims is blue, and most wishes are for blue.
function oftenBlue(look) {
  if (BLUE_FIFTEEN.on && look.color !== 'gold' && Math.random() < 0.65) look.color = 'blue';
  return look;
}

function stockFree() {
  swimmers = lanes(POND_FISH).map(function(lane, i) { return makeSwimmer(oftenBlue(randomFish()), lane, { here: i < 4, wait: i * 0.8 }); });
  addFind();
  addFind();
}

// Something else to find, never two the same and never two on one spot.
function addFind() {
  const here = swimmers.filter(function(s) { return s.find; });
  const choices = SEA_FINDS.filter(function(f) { return lastFinds.indexOf(f) < 0; });
  let x = 0;
  for (let tries = 0; tries < 20; tries++) {
    x = between(sea.w * 0.12, sea.w * 0.88);
    if (here.every(function(s) { return Math.abs(s.x - x) > sea.unit * 1.4; })) break;
  }
  const find = pickOne(choices);
  lastFinds = lastFinds.concat(find).slice(-FINDS_APART);
  swimmers.push(makeFind(find, x));
}

function replaceCaught(was) {
  if (was.find) addFind();
  else swimmers.push(makeSwimmer(oftenBlue(randomFish()), was.lane));
}

// ---- Catch It ---------------------------------------------------------------------------------

function nextWish() {
  roundSerial += 1;
  const rung = ladder.getRung();
  wish = oftenBlue(makeWish(rung, wishColors));
  wishColors = wishColors.concat(wish.color).slice(-WISH_COLORS_APART);
  wish.rung = rung;
  wish.level = FISHING_LEVELS[rung];
  wish.got = [];
  wish.misses = 0;
  wish.hinted = false;
  wish.done = false;
  // Whoever is left swims off as the next ones arrive.
  swimmers.forEach(function(s) { if (s.state === 'swim') s.state = 'leave'; });
  const looks = stockPond(wish, rung);
  const spots = lanes(looks.length);
  const stops = lanes(looks.length);
  looks.forEach(function(look, i) { swimmers.push(makeSwimmer(look, spots[i], { wait: Math.random() * 1.6, stop: 0.1 + stops[i] * 0.8 })); });
  showWish();
  hint.reset(14000);
  board.wake();
}

function sayWish() {
  if (!wish || session.isSessionEnded()) return;
  const words = wishWords(wish, true);
  speakText(wish.count > 1 ? 'Catch ' + words + '!' : 'Can you catch ' + words + '?', { rate: 0.88 });
}

function showWish() {
  wishCardEl.hidden = false;
  wishCardEl.classList.add('is-away');
  wishWordsEl.textContent = '';
  const parts = wishWords(wish).split(wish.color);
  wishWordsEl.appendChild(document.createTextNode(parts[0]));
  const color = document.createElement('span');
  color.textContent = wish.color;
  if (wish.level.picture) {
    color.className = 'wish-color';
    color.style.color = fishFill(wish);
  }
  wishWordsEl.appendChild(color);
  wishWordsEl.appendChild(document.createTextNode(parts[1]));
  drawWishPicture();
  const serial = roundSerial;
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (serial !== roundSerial || session.isSessionEnded()) return;
    wishCardEl.classList.remove('is-away');
    sayWish();
  }, 500);
}

// The fish she is after, and one place for each when there are several. With no
// picture to go by there is an ear instead.
function drawWishPicture() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const tall = parseFloat(getComputedStyle(wishCardEl).fontSize) * 2;
  const each = tall * 1.35;
  const places = wish.level.picture ? wish.count : Math.max(1, wish.got.length);
  wishPictureEl.width = Math.round(each * places * dpr);
  wishPictureEl.height = Math.round(tall * dpr);
  wishPictureEl.style.width = each * places + 'px';
  const ctx = wishPictureEl.getContext('2d');
  ctx.scale(dpr, dpr);
  if (!wish.level.picture && !wish.got.length) {
    ctx.font = tall * 0.7 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👂', each / 2, tall * 0.55);
    return;
  }
  for (let i = 0; i < places; i++) {
    const got = wish.got[i];
    const look = got || { kind: 'round', color: wish.color, pattern: wish.pattern || 'plain', size: wish.size || 'middle' };
    const x = each * (i + 0.5) + tall * 0.07;
    // A little fish is shown inside the ring a big one would fill.
    if (wish.size && !got) {
      ctx.strokeStyle = '#b0bec5';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x - tall * 0.09, tall / 2, tall * 0.62, tall * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = got || wish.count === 1 ? 1 : 0.42;
    drawFish(ctx, look, { x: x, y: tall / 2, long: tall * (wish.size === 'little' ? 0.44 : 0.85), face: 1, clock: 0.4, wag: 0.5, happy: got ? 1 : 0 });
    ctx.globalAlpha = 1;
    if (got) drawSpark(ctx, x + tall * 0.42, tall * 0.2, tall * 0.15, '#ffb300');
  }
}

function caughtRight(s) {
  wish.got.push(s.look);
  drawWishPicture();
  if (wish.count > 1) speakText(COUNT_WORDS[wish.got.length], { rate: 0.9 });
  if (wish.got.length < wish.count) {
    hint.reset();
    return;
  }
  wish.done = true;
  hook.chase = null;
  hint.stop();
  const words = wishText(wish);
  const outcome = fishingRoundOutcome(wish.misses, wish.hinted);
  ladder.recordRound(outcome);
  session.mutateStats(function(stats) {
    stats.wishesDone += 1;
    if (outcome === 'missed') pushUniqueStruggle(stats.wishesHard, words);
  });
  audio.playChime();
  spawnConfetti({ count: 70, originTop: '45vh', minDistance: 24, distanceJitter: 48 });
  if (wish.count > 1) cheerEachOnTheCard();
}

function cheerEachOnTheCard() {
  const card = wishPictureEl.getBoundingClientRect();
  wish.got.forEach(function(_, i) {
    spawnConfetti({
      count: 24,
      originLeft: card.left + card.width * (i + 0.5) / wish.count + 'px',
      originTop: card.top + card.height / 2 + 'px',
      minDistance: 8,
      distanceJitter: 16
    });
  });
}

function wrongFish(s) {
  wish.misses += 1;
  s.scared = 1;
  s.dir = s.x < hook.x ? -1 : 1;
  s.linger = 0;
  if (finger) finger.over = null;
  hook.chase = null;
  thumbsDown.show();
  audio.playBuzzer();
  const serial = roundSerial;
  wrongPause.start(null, function() {
    if (serial !== roundSerial) return;
    sayWish();
    hint.registerMiss();
  });
}

function showHint(speak) {
  wish.hinted = true;
  swimmers.forEach(function(s) {
    if (s.state === 'swim' && s.look && matchesWish(s.look, wish)) {
      s.glow = 1.8;
      s.spin = Math.max(s.spin, 0.9);
    }
  });
  if (speak) sayWish();
  board.wake();
}

// ---- The hook -------------------------------------------------------------------------------------

function bite(s) {
  if (mode === 'catch' && !matchesWish(s.look, wish)) {
    wrongFish(s);
    return;
  }
  s.state = 'hooked';
  s.linger = 0;
  s.glow = 0;
  hook.fish = s;
  hook.chase = null;
  hook.rise = 0;
  hook.sungY = hook.y;
  hook.sungAt = clock;
  hook.notes = 0;
  sound('boing');
  burst('bubble', hook.x, hook.y, 9);
  if (mode === 'catch') hint.stop();
}

function stepHook(dt) {
  const fast = sea.h * 1.7;
  let tx = hook.x;
  let ty = hook.y;
  if (hook.fish) {
    // Reeling: it comes up by itself, quicker while she pulls or taps.
    hook.rise = Math.max(0, hook.rise - dt * 1.6);
    if (finger && finger.y < hook.y - 10) hook.rise = 1;
    tx = finger ? finger.x : hook.x;
    if (hook.sungY - hook.y > REEL_NOTE_PX && clock - hook.sungAt > REEL_NOTE_SECONDS) {
      hook.sungY = hook.y;
      hook.sungAt = clock;
      audio.playPluck(hook.notes);
      hook.notes += 1;
    }
  } else if (hook.chase && hook.chase.state === 'swim') {
    const at = mouthOf(hook.chase);
    tx = at.x;
    ty = at.y;
  } else if (finger && !wrongPause.isResting()) {
    tx = finger.x;
    ty = finger.y;
  }
  if (bucket.full) {
    tx = sea.w * 0.22;
    ty = sea.top + sea.unit * 0.2;
  }
  ty = Math.max(sea.top - 6, Math.min(sea.floor - 4, ty));
  tx = Math.max(HOOK_EDGE_PX, Math.min(sea.w - HOOK_EDGE_PX, tx));
  const px = hook.x;
  const py = hook.y;
  const step = Math.min(1, fast * dt / (Math.hypot(tx - px, ty - py) || 1));
  hook.x += (tx - px) * Math.min(step, 1 - Math.exp(-dt * (hook.fish ? 6 : 9)));
  hook.y = hook.fish
    ? Math.max(sea.top - 6, py - sea.h * REEL_PACE * (1 + hook.rise) * dt)
    : py + (ty - py) * Math.min(step, 1 - Math.exp(-dt * 9));
  hook.vx = (hook.x - px) / dt;
  hook.vy = (hook.y - py) / dt;

  if (hook.fish) {
    if (hook.y < sea.top + sea.unit * 0.12) landFish();
    return;
  }
  if (catchShow || wrongPause.isResting() || wish && wish.done) return;
  if (hook.chase) {
    const at = mouthOf(hook.chase);
    if (hook.chase.state !== 'swim') hook.chase = null;
    else if (Math.hypot(at.x - hook.x, at.y - hook.y) < 12) bite(hook.chase);
    return;
  }
  const touching = swimmerAt(hook.x, hook.y, -4);
  swimmers.forEach(function(s) {
    if (s.state !== 'swim') return;
    if (s !== touching || !finger || mode === 'catch' && s !== finger.over) {
      s.linger = Math.max(0, s.linger - dt);
      return;
    }
    s.linger += dt;
    if (s.linger > (mode === 'catch' ? LINGER_SECONDS : 0.12) && !hook.fish && !wrongPause.isResting()) bite(s);
  });
}

// ---- Out of the water ----------------------------------------------------------------------------------

function landFish() {
  const s = hook.fish;
  hook.fish = null;
  s.state = 'landed';
  swimmers.splice(swimmers.indexOf(s), 1);
  sound('splash');
  splashAt(hook.x, 0.9);
  catchShow = {
    s: s, age: 0, x0: hook.x, y0: sea.top, a0: -Math.PI / 2 * s.face,
    said: false, hurry: false, flip: 0, away: false, awayAge: 0, open: false
  };
  if (mode === 'freeplay') {
    session.mutateStats(function(stats) { stats.freeCaught += 1; });
    replaceCaught(s);
  }
}

function sayCatch() {
  const s = catchShow.s;
  if (mode === 'catch') {
    caughtRight(s);
    return;
  }
  if (s.find) {
    sound(s.find.sound);
    speakText(s.find.say, { rate: 0.92 });
    return;
  }
  const gold = s.look.color === 'gold';
  if (gold) {
    audio.playFanfare();
    spawnConfetti({ count: 80, colors: ['#ffc107', '#fff59d', '#ff8f00', '#ffffff'], ownColors: true, originTop: '45vh', minDistance: 24, distanceJitter: 48 });
  } else {
    audio.playChime();
  }
  speakText(fishName(s.look), { rate: 0.92 });
}

function showSpot() {
  return { x: sea.w / 2, y: sea.h * 0.5, long: Math.min(sea.w, sea.h) * 0.42 };
}

function awaySpot() {
  if (mode !== 'catch') return { x: sea.w / 2, y: sea.top };
  return bucketSpot();
}

function stepShow(dt) {
  const c = catchShow;
  c.age += dt;
  c.flip = Math.max(0, c.flip - dt / 0.6);
  if (!c.said && c.age > LEAP_SECONDS * 0.85) {
    c.said = true;
    sayCatch();
  }
  if (c.s.find && c.s.find.opens && !c.open && c.age > LEAP_SECONDS + 0.45) {
    c.open = true;
    audio.playFanfare();
    const at = showSpot();
    burst('spark', at.x, at.y, 22);
  }
  const look = c.hurry ? HURRY_SECONDS : LOOK_SECONDS;
  if (c.age > LEAP_SECONDS + look + (c.s.find && c.s.find.opens ? 0.7 : 0)) c.away = true;
  if (!c.away) return;
  c.awayAge += dt;
  if (c.awayAge < AWAY_SECONDS) return;
  catchShow = null;
  if (mode === 'catch') {
    sound('pop');
    bucket.shake = 1;
    bucket.fish.push({ look: c.s.look, x: 0, y: 0, turn: 0, up: false, clock: Math.random() * 9 });
  } else {
    sound('splash');
    splashAt(sea.w / 2, 0.8);
    if (c.s.look) {
      Object.assign(c.s, { state: 'leave', x: sea.w / 2, y: sea.top + sea.unit * 0.4, vx: 0, vy: 0, tilt: 0 });
      swimmers.push(c.s);
    }
  }
  if (mode === 'catch' && wish.done) {
    const serial = roundSerial;
    nextTimer = window.setTimeout(function() {
      nextTimer = null;
      if (serial !== roundSerial) return;
      if (bucket.fish.length >= BUCKET_FISH) fillBucket();
      else if (!session.endsHere()) nextWish();
    }, 500);
  }
}

function emptiedBucket() {
  return { fish: [], out: false, tip: 0, shake: 0, idle: 0, full: false };
}

function bucketSpot() {
  return { x: sea.w - sea.unit * 0.95, y: sea.top - sea.unit * 0.62 };
}

function onBucket(at) {
  const spot = bucketSpot();
  return Math.abs(at.x - spot.x) < sea.unit * 0.95 && Math.abs(at.y - spot.y) < sea.unit * 1.05;
}

function fillBucket() {
  bucket.full = true;
  bucket.out = false;
  bucket.idle = 0;
  wishCardEl.classList.add('is-away');
  swimmers.forEach(function(s) { if (s.state === 'swim') s.state = 'leave'; });
  audio.playFanfare();
  speakText('Tip the bucket!', { rate: 0.9 });
}

function tapBucket() {
  bucket.shake = 1;
  if (!bucket.full) {
    sound(bucket.fish.length ? 'bubbles' : 'pop');
    bucket.fish.forEach(function(f, i) { leap(f, bucketSpot(), i * 0.06, 0.5); });
    return;
  }
  if (bucket.fish.some(function(f) { return f.up; })) return;
  bucket.idle = 0;
  bucket.out = !bucket.out;
  const spot = bucketSpot();
  bucket.fish.forEach(function(f, i) {
    if (bucket.out) f.deep = BUCKET_DEPTHS[i % BUCKET_DEPTHS.length];
    leap(f, bucket.out ? { x: sea.w * (0.1 + 0.66 * (i + 0.5) / bucket.fish.length), y: sea.top } : spot, i * 0.12, 1.05);
  });
  sound('whoosh');
}

function leap(f, to, wait, seconds) {
  const from = f.up ? f : f.floating ? { x: f.x, y: f.y } : bucketSpot();
  Object.assign(f, { up: true, wait: wait, age: 0, seconds: seconds, from: { x: from.x, y: from.y }, to: to, floating: false });
}

function depthOf(f) {
  return sea.top + sea.unit * 0.5 + (sea.floor - sea.top - sea.unit * 1.1) * f.deep;
}

function swimAtDepth(f, dt) {
  f.dive = Math.min(1, f.dive + dt / DIVE_SECONDS);
  const down = 1 - Math.pow(1 - f.dive, 3);
  f.x = f.across * sea.w + Math.sin(f.clock * 0.9) * sea.unit * 0.12;
  f.y = sea.top + (depthOf(f) - sea.top) * down + Math.sin(f.clock * 1.7) * sea.unit * 0.08 * down;
  f.turn = (1 - down) * 1.2 + Math.sin(f.clock * 3) * 0.12 * down;
  if (f.dive < 1 && Math.random() < dt * 40) burst('bubble', f.x, f.y, 1);
}

function stepBucket(dt) {
  const spot = bucketSpot();
  bucket.shake = Math.max(0, bucket.shake - dt / 0.5);
  bucket.tip = toward(bucket.tip, bucket.full && bucket.out ? 1 : 0, dt, 12);
  bucket.fish.forEach(function(f, i) {
    f.clock += dt;
    if (!f.up) {
      if (f.floating) swimAtDepth(f, dt);
      return;
    }
    if (f.wait > 0) {
      f.wait -= dt;
      if (f.wait <= 0) {
        sound('boing', 0.8 + i * 0.15);
        audio.playPluck(i);
      }
      return;
    }
    f.age += dt;
    const t = Math.min(1, f.age / f.seconds);
    const high = f.seconds > 0.6 ? Math.max(sea.unit * 0.3, sea.top - sea.unit * 1.25) : sea.unit * 0.8;
    const wasUnder = f.y > sea.top;
    f.x = f.from.x + (f.to.x - f.from.x) * t;
    f.y = f.from.y + (f.to.y - f.from.y) * t - Math.sin(t * Math.PI) * high;
    f.turn = f.seconds > 0.6 ? t * Math.PI * 4 : Math.sin(t * Math.PI) * 0.6;
    if (wasUnder && f.y <= sea.top && f.seconds > 0.6) splashAt(f.x, 0.7);
    if (t < 1) return;
    f.up = false;
    f.turn = 0;
    f.floating = bucket.full && bucket.out;
    if (f.floating) {
      sound('bigsplash', 0.85 + i * 0.08);
      splashAt(f.x, 1);
      Object.assign(f, { dive: 0, across: f.x / sea.w });
    } else {
      sound('pop', 0.9 + i * 0.1);
      bucket.shake = 1;
    }
  });
  if (!bucket.full || bucket.fish.some(function(f) { return f.up; })) return;
  const before = bucket.idle;
  bucket.idle += dt;
  if (!bucket.out && Math.floor(before / BUCKET_NUDGE_SECONDS) < Math.floor(bucket.idle / BUCKET_NUDGE_SECONDS)) bucket.shake = 1;
  if (!bucket.out && bucket.idle > BUCKET_WAIT_SECONDS) tapBucket();
  else if (bucket.out && bucket.idle > BUCKET_REST_SECONDS && !session.endsHere()) emptyBucket();
}

function emptyBucket() {
  bucket.fish.forEach(function(f) {
    const s = makeSwimmer(f.look, 0.2, { here: true });
    Object.assign(s, { state: 'leave', x: f.x, y: f.y, homeY: f.y });
    swimmers.push(s);
  });
  bucket = emptiedBucket();
  nextWish();
}

function drawBucketFish(ctx, f, x, y, long, tilt) {
  drawFish(ctx, f.look, { x: x, y: y, long: long, face: 1, tilt: tilt, clock: f.clock * 1.3, wag: 0.9, happy: 1, blink: false, mouth: 0 });
}

function drawBucket(ctx) {
  const u = sea.unit;
  const spot = bucketSpot();
  const night = nightQuery.matches;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = SEA_INK;
  ctx.lineWidth = Math.max(2, u * 0.03);
  ctx.fillStyle = night ? '#6d4c33' : '#a1703f';
  [sea.w - u * 1.65, sea.w - u * 0.5].forEach(function(x) {
    ctx.fillRect(x, sea.top - u * 0.05, u * 0.17, u * 0.75);
    ctx.strokeRect(x, sea.top - u * 0.05, u * 0.17, u * 0.75);
  });
  ctx.fillStyle = night ? '#8a6240' : '#c58a4d';
  ctx.fillRect(sea.w - u * 1.9, sea.top - u * 0.16, u * 2, u * 0.18);
  ctx.strokeRect(sea.w - u * 1.9, sea.top - u * 0.16, u * 2, u * 0.18);
  const calling = bucket.full && !bucket.out ? Math.sin(clock * 9) * 0.07 : 0;
  if (bucket.full && !bucket.out) {
    ctx.fillStyle = 'rgba(255, 241, 118, ' + (0.45 + Math.sin(clock * 5) * 0.15) + ')';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, u * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
  const tall = u * 0.86;
  ctx.translate(spot.x - u * 0.42 * bucket.tip, sea.top - u * 0.16);
  ctx.rotate(-bucket.tip * 1.15 + calling + Math.sin(bucket.shake * 20) * bucket.shake * 0.1);
  ctx.translate(u * 0.42 * bucket.tip, 0);
  const inside = bucket.fish.filter(function(f) { return !f.up && !f.floating || f.up && f.wait > 0; });
  ctx.fillStyle = night ? '#1d4a5c' : '#0b6684';
  ctx.beginPath();
  ctx.ellipse(0, -tall, u * 0.56, u * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  inside.forEach(function(f, i) {
    drawBucketFish(ctx, f, (i - (inside.length - 1) / 2) * u * 0.2, -tall - u * (0.06 + (i % 2) * 0.13) + Math.sin(f.clock * 5) * u * 0.03, u * 0.5, -1.25 + (i % 3 - 1) * 0.25);
  });
  ctx.fillStyle = night ? '#b0413c' : '#ef5350';
  ctx.beginPath();
  ctx.moveTo(-u * 0.56, -tall);
  ctx.quadraticCurveTo(0, -tall + u * 0.28, u * 0.56, -tall);
  ctx.lineTo(u * 0.42, -u * 0.03);
  ctx.quadraticCurveTo(0, u * 0.08, -u * 0.42, -u * 0.03);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawLeapers(ctx) {
  bucket.fish.forEach(function(f) {
    if (f.up && f.wait <= 0) drawBucketFish(ctx, f, f.x, f.y, sea.unit * 0.8, f.turn);
    else if (f.floating) drawBucketFish(ctx, f, f.x, f.y, Math.min(sea.unit * 0.9, sea.w * 0.14), f.turn);
  });
}

// ---- The swimmers -----------------------------------------------------------------------------------------

function isCurious(s) {
  return mode === 'freeplay' && s.look && !hook.chase && !hook.fish && !catchShow && s.scared === 0 &&
    Date.now() - lastTouch < CURIOUS_FOR_MS && Math.hypot(hook.vx, hook.vy) < sea.h * CURIOUS_SPEED &&
    Math.hypot(hook.x - s.x, hook.y - s.y) < sea.unit * 2.6;
}

function stepSwimmers(dt) {
  // One fish at a time makes up its mind.
  const keen = swimmers.filter(function(s) { return s.state === 'swim' && isCurious(s); }).sort(function(a, b) {
    return Math.hypot(hook.x - a.x, hook.y - a.y) - Math.hypot(hook.x - b.x, hook.y - b.y);
  })[0];
  swimmers = swimmers.filter(function(s) {
    if (s.state === 'hooked') stepHooked(s, dt);
    else if (s.find) stepFind(s, dt);
    else stepFish(s, dt, s === keen);
    s.glow = Math.max(0, s.glow - dt * 0.8);
    s.spin = Math.max(0, s.spin - dt / 0.9);
    s.blink -= dt;
    if (s.blink < -0.14) s.blink = between(1.5, 5);
    return s.state !== 'leave' || (s.x > -sea.unit * 2 && s.x < sea.w + sea.unit * 2);
  });
}

// How much a fish has to give way so that two never swim along as one.
function crowding(s) {
  const push = { x: 0, y: 0 };
  swimmers.forEach(function(o) {
    if (o === s || !o.look || o.state !== 'swim') return;
    const dx = (s.x - o.x) / 1.7;
    const dy = s.y - o.y;
    const room = (longOf(s.look) + longOf(o.look)) * 0.36;
    const d = Math.hypot(dx, dy);
    if (d >= room) return;
    const hard = (1 - d / room) * sea.unit;
    push.x += (dx >= 0 ? 1 : -1) * hard * 0.9;
    push.y += (Math.abs(dy) < 1 ? (s.id > o.id ? 1 : -1) : dy > 0 ? 1 : -1) * hard * 0.8;
  });
  return push;
}

function stepHooked(s, dt) {
  // It hangs from the hook by its mouth and wriggles all the way up.
  s.clock += dt * 2.6;
  s.wag = toward(s.wag, 1.5, dt, 10);
  s.mouth = 1;
  if (s.find) {
    s.x = hook.x;
    s.homeY = s.y = hook.y + findSize(s.find) * (s.find.lives === 'sand' ? 0.72 : 0.4);
    s.tilt = Math.sin(clock * 9) * 0.12;
    return;
  }
  const lean = Math.max(-0.5, Math.min(0.5, -hook.vx / sea.h * 0.8));
  const up = -Math.PI / 2 * s.dir + (Math.sin(clock * 17) * 0.13 + lean) * s.dir;
  s.face = toward(s.face, s.dir, dt, 20);
  s.tilt = toward(s.tilt, up, dt, 9);
  const long = longOf(s.look);
  s.x = hook.x - Math.cos(s.tilt) * s.face * long * 0.5;
  s.y = hook.y - Math.sin(s.tilt) * s.face * long * 0.5;
  if (Math.random() < dt * 9) burst('bubble', s.x, s.y, 1);
}

function stepFind(s, dt) {
  s.clock += dt;
  if (s.state === 'leave' || s.find.lives === 'sand') return;
  s.x += Math.sin(s.clock * 0.35 + s.id) * sea.unit * 0.13 * dt;
  s.y = toward(s.y, s.homeY + Math.sin(s.clock * 0.9) * sea.unit * 0.25, dt, 1);
}

function stepFish(s, dt, keen) {
  const long = longOf(s.look);
  const margin = long * 0.8;
  let speed = s.pace * sea.unit;
  let ty = s.homeY + Math.sin(s.clock * 0.55 + s.id) * sea.unit * 0.22;
  let still = false;
  if (s.state === 'leave') {
    s.dir = s.x < sea.w / 2 ? -1 : 1;
    speed = sea.unit * 4.5;
  } else if (s.scared > 0) {
    s.scared = Math.max(0, s.scared - dt / 1.1);
    speed = sea.unit * (0.6 + s.scared * 4);
  } else if (hook && hook.chase === s) {
    // The hook she sent is on its way: it stops and looks.
    const mouth = mouthOf(s).x;
    still = mouth > HOOK_EDGE_PX && mouth < sea.w - HOOK_EDGE_PX;
    if (!still) {
      s.dir = s.x < sea.w / 2 ? 1 : -1;
      speed = sea.unit * 3;
    }
  } else if (s.arriving != null) {
    speed = sea.unit * 3.4;
    if ((s.dir > 0 ? s.x : sea.w - s.x) > sea.w * s.arriving) s.arriving = null;
  } else if (keen) {
    const m = mouthOf(s);
    s.dir = Math.abs(hook.x - s.x) < 8 ? s.dir : hook.x > s.x ? 1 : -1;
    ty = hook.y;
    const gap = Math.hypot(hook.x - m.x, hook.y - m.y);
    speed = sea.unit * (0.45 + Math.min(1, gap / sea.unit) * 0.7);
    s.mouth = toward(s.mouth, gap < sea.unit * 0.7 ? 1 : 0, dt, 8);
    if (gap < Math.max(12, sea.unit * 0.12)) {
      bite(s);
      return;
    }
    if (Math.abs(hook.x - m.x) < sea.unit * 0.12) speed *= 0.3;
  } else if (s.x < margin && s.dir < 0 || s.x > sea.w - margin && s.dir > 0) {
    s.dir = -s.dir;
  }
  if (!keen) s.mouth = toward(s.mouth, still ? 0.7 : 0, dt, 6);
  const push = still || s.state === 'leave' ? { x: 0, y: 0 } : crowding(s);
  if (s.x < margin) push.x = Math.max(0, push.x);
  if (s.x > sea.w - margin) push.x = Math.min(0, push.x);
  s.vx = toward(s.vx, still ? 0 : s.dir * speed + push.x, dt, s.scared > 0 ? 9 : 2.6);
  s.vy = toward(s.vy, (ty - s.y) * (keen ? 2.6 : 0.9) + push.y, dt, 3);
  s.x += s.vx * dt;
  s.y = Math.max(sea.top + long * 0.3, Math.min(sea.floor - long * 0.25, s.y + s.vy * dt));
  // It turns round on its middle rather than flipping over.
  s.face += Math.max(-dt * 5, Math.min(dt * 5, s.dir - s.face));
  s.tilt = toward(s.tilt, Math.max(-0.5, Math.min(0.5, s.vy / (sea.unit * 1.6))) * s.dir, dt, 6);
  const effort = Math.min(2.2, Math.hypot(s.vx, s.vy) / (sea.unit * 0.6));
  s.wag = toward(s.wag, 0.55 + effort * 0.45, dt, 6);
  s.clock += dt * (0.55 + effort * 0.75);
}

// ---- Bits: bubbles, drops and sparkles -----------------------------------------------------------------------

function burst(kind, x, y, n) {
  const u = sea.unit;
  for (let i = 0; i < n; i++) {
    const bit = { kind: kind, x: x + between(-0.12, 0.12) * u, y: y, vx: 0, vy: 0, age: 0, life: 1, r: u * 0.05 };
    if (kind === 'bubble') Object.assign(bit, { vx: between(-0.3, 0.3) * u, vy: -between(0.5, 1.3) * u, life: 3.5, r: u * between(0.03, 0.09) });
    if (kind === 'drop') Object.assign(bit, { x: x + between(-0.4, 0.4) * u, vx: between(-1.5, 1.5) * u, vy: -between(1.6, 4.4) * u, life: 1.5, r: u * between(0.03, 0.08) });
    if (kind === 'spark') Object.assign(bit, { vx: between(-3, 3) * u, vy: between(-3, 2) * u, life: 0.9, r: u * between(0.08, 0.16) });
    bits.push(bit);
  }
  bits = bits.slice(-320);
}

function splashAt(x, size) {
  ripples = ripples.concat({ x: x, size: size, age: 0 }).slice(-8);
  burst('drop', x, sea.top, Math.round(30 * size));
  burst('bubble', x, sea.top + sea.unit * 0.5, Math.round(10 * size));
  for (let i = 0; i < 18 * size; i++) {
    const u = sea.unit;
    const out = between(-1, 1);
    bits.push({
      kind: 'drop', x: x + out * u * 0.3, y: sea.top - u * 0.1, age: 0, life: 1.6,
      vx: out * u * 1.9 * size, vy: -u * between(2.6, 5.4) * size, r: u * between(0.05, 0.12) * size
    });
  }
}

function stepBits(dt) {
  ripples = ripples.filter(function(ripple) { return (ripple.age += dt) < RIPPLE_SECONDS; });
  if (Math.random() < dt * 0.9) burst('bubble', between(0, sea.w), sea.floor, 1);
  bits = bits.filter(function(b) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.kind === 'drop') b.vy += sea.unit * 9 * dt;
    else b.vx *= 1 - Math.min(1, dt * 1.6);
    if (b.kind === 'drop' && b.vy > 0 && b.y > sea.top + 4) return false;
    if (b.kind === 'bubble' && b.y < sea.top + b.r) return false;
    return b.age < b.life;
  });
}

// ---- The boat and its line -----------------------------------------------------------------------------------------------

function waveAt(x) {
  const s = sea.unit;
  return Math.sin(x / s * 1.1 + clock * 1.7) * s * 0.07 + Math.sin(x / s * 0.47 - clock) * s * 0.045 + rippleAt(x);
}

function rippleAt(x) {
  return ripples.reduce(function(sum, ripple) {
    const far = Math.abs(x - ripple.x) / sea.unit;
    const front = ripple.age * 3.2;
    const near = Math.exp(-Math.pow((far - front) / 0.8, 2));
    const well = Math.exp(-far * far * 2.5) * Math.cos(ripple.age * 11) * Math.exp(-ripple.age * 3.5);
    const fade = 1 - ripple.age / RIPPLE_SECONDS;
    return sum + (well * 0.42 - near * Math.cos((far - front) * 3.2) * 0.2 * fade) * ripple.size * sea.unit;
  }, 0);
}

function boatPose() {
  const s = sea.unit;
  const y = sea.top + waveAt(boat.x) + s * 0.05;
  const roll = (waveAt(boat.x + s * 0.5) - waveAt(boat.x - s * 0.5)) / s * 0.7 + boat.bend * 0.05 * boat.side;
  const hand = { x: boat.x + boat.side * s * 0.32, y: y - s * 0.42 };
  const tip = { x: boat.x + boat.side * s * (1.15 - boat.bend * 0.12), y: y - s * (0.95 - boat.bend * 0.42) };
  return { y: y, roll: roll, hand: hand, tip: tip };
}

function stepBoat(dt) {
  const s = sea.unit;
  const reach = s * 1.15;
  const want = hook.x - reach < s * 0.9 ? -1 : hook.x + reach > sea.w - s * (mode === 'catch' ? 2.75 : 0.9) ? 1 : boat.wants || 1;
  boat.wants = want;
  boat.side += Math.max(-dt * 4, Math.min(dt * 4, want - boat.side));
  const to = Math.max(s * 0.8, Math.min(sea.w - s * (mode === 'catch' ? 2.75 : 0.8), hook.x - want * reach));
  boat.x = toward(boat.x, to, dt, 2.6);
  const pull = hook.fish ? 0.75 + Math.sin(clock * 15) * 0.13 : Math.min(0.2, Math.max(0, hook.vy) / sea.h * 0.2);
  boat.bend = toward(boat.bend, pull, dt, 8);
  boat.hop = Math.max(0, boat.hop - dt / 0.5);
  stepRope(dt);
}

// A rope of little weights: slack when the hook hangs, tight with a fish on.
function stepRope(dt) {
  const tip = boatPose().tip;
  if (rope.length !== ROPE_POINTS) {
    rope = [];
    for (let i = 0; i < ROPE_POINTS; i++) {
      const u = i / (ROPE_POINTS - 1);
      const x = tip.x + (hook.x - tip.x) * u;
      const y = tip.y + (hook.y - tip.y) * u;
      rope.push({ x: x, y: y, px: x, py: y });
    }
  }
  const last = rope.length - 1;
  const long = Math.hypot(hook.x - tip.x, hook.y - tip.y) * (hook.fish ? 1 : 1.05) / last;
  const drag = Math.exp(-dt * 3.2);
  rope.forEach(function(p) {
    const vx = (p.x - p.px) * drag;
    const vy = (p.y - p.py) * drag;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + sea.unit * 3 * dt * dt;
  });
  for (let k = 0; k < 9; k++) {
    rope[0].x = tip.x;
    rope[0].y = tip.y;
    rope[last].x = hook.x;
    rope[last].y = hook.y;
    for (let i = 0; i < last; i++) {
      const a = rope[i];
      const b = rope[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const off = (d - long) / d / 2;
      a.x += dx * off;
      a.y += dy * off;
      b.x -= dx * off;
      b.y -= dy * off;
    }
  }
  rope[0].x = tip.x;
  rope[0].y = tip.y;
  rope[last].x = hook.x;
  rope[last].y = hook.y;
}

// ---- Drawing -------------------------------------------------------------------------------------------------------------

function drawSky(ctx) {
  const night = nightQuery.matches;
  const w = sea.w;
  const h = sea.top + 30;
  ctx.fillStyle = sceneGradient(ctx, h, night ? ['#0d1440', '#3b3f8f', '#7e57a2'] : SEASON.heaven || ['#4fc3f7', '#b3e5fc', '#fff3e0']);
  ctx.fillRect(0, 0, w, h);
  if (night) {
    drawStars(ctx, w, h * 0.8, clock, 1);
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.4, h * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawSun(ctx, w * 0.9, h * 0.44, h * 0.13, clock);
  }
  for (let i = 0; i < 4; i++) {
    const r = h * (0.07 + (i % 3) * 0.025);
    const span = w + r * 5;
    drawCloud(ctx, ((i * 0.31 * span + clock * 7 * (0.6 + (i % 3) * 0.3)) % span) - r * 2.5, h * (0.2 + (i * 0.37 % 1) * 0.42), r, night ? 'rgba(170, 180, 230, 0.3)' : null);
  }
  SEASON.passBy(ctx, w, h * 0.42, sea.unit * 0.5, clock);
  board.drawStill('shore', { top: sea.top - sea.unit * 1.5, bottom: sea.top + sea.unit * 0.6 }, night, drawShore);
  if (SEASON.afloat) SEASON.afloat(ctx, w, sea.top, sea.unit, clock, night, waveAt);
}

function drawShore(ctx) {
  const night = nightQuery.matches;
  const w = sea.w;
  if (SEASON.shore) {
    SEASON.shore(ctx, w, sea.top, sea.unit, night);
    return;
  }
  // A far island.
  ctx.fillStyle = night ? '#2c3a63' : '#9ccc65';
  ctx.beginPath();
  ctx.ellipse(w * 0.16, sea.top + 4, sea.unit * 1.1, sea.unit * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.27, sea.top + 4, sea.unit * 0.7, sea.unit * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}

const SURFACE_STEPS = 90;
let surface = [];

function stepSurface() {
  surface = Array.from({ length: SURFACE_STEPS + 1 }, function(_, i) {
    const x = i / SURFACE_STEPS * sea.w;
    return [x, sea.top + waveAt(x)];
  });
}

function traceSurface(ctx, lift) {
  ctx.beginPath();
  surface.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1] + lift); });
}

function drawWater(ctx) {
  const night = nightQuery.matches;
  traceSurface(ctx, 0);
  ctx.lineTo(sea.w, sea.h);
  ctx.lineTo(0, sea.h);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, sea.top, 0, sea.h);
  (night ? ['#2b7a9e', '#1a5a86', '#123f69', '#0c2a4c'] : ['#6fdcee', '#38b6ec', '#1690d3', '#0b6cb0']).forEach(function(color, i) { g.addColorStop(i / 3, color); });
  ctx.fillStyle = g;
  ctx.fill();
  // Light slanting down, wandering a little.
  for (let i = 0; i < 6; i++) {
    const x = sea.w * (0.06 + i * 0.19) + Math.sin(clock * 0.4 + i) * sea.w * 0.03;
    const deep = sea.h;
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (night ? 0.035 : 0.075 + 0.035 * Math.sin(clock * 0.8 + i * 2)) + ')';
    ctx.beginPath();
    ctx.moveTo(x, sea.top + waveAt(x));
    ctx.lineTo(x + sea.unit * 0.6, sea.top + waveAt(x + sea.unit * 0.6));
    ctx.lineTo(x - sea.unit * 0.1, deep);
    ctx.lineTo(x - sea.unit * 1.5, deep);
    ctx.fill();
  }
}

function drawFloor(ctx) {
  const night = nightQuery.matches;
  const w = sea.w;
  const h = sea.h;
  const u = sea.unit;
  board.drawStill('seabed', { top: sea.floor - u * 2.4, bottom: h }, night, drawSeabed);
  const weeds = night ? ['#1d5a45', '#1b6058', '#2f6b4a'] : ['#2e9e5b', '#00a08a', '#66bb6a'];
  drawWeed(ctx, w * 0.05, sea.floor + u * 0.1, u * 1.9, clock, weeds[0]);
  drawWeed(ctx, w * 0.95, sea.floor + u * 0.1, u * 2.3, clock, weeds[1]);
  drawWeed(ctx, w * 0.87, sea.floor + u * 0.1, u * 1.2, clock, weeds[2]);
  drawWeed(ctx, w * 0.42, sea.floor + u * 0.05, u * 1, clock, weeds[2]);
  if (SEASON.seabedInMotion) SEASON.seabedInMotion(ctx, w, sea.floor, u, clock);
  drawHill(ctx, w, h, sea.floor + u * 0.06, u * 0.08, 3.4, night ? '#6d7c8c' : '#ffe0a6');
}

function drawSeabed(ctx) {
  const night = nightQuery.matches;
  const w = sea.w;
  const h = sea.h;
  const u = sea.unit;
  drawHill(ctx, w, h, sea.floor - u * 0.22, u * 0.13, 1, night ? '#5c6b7d' : '#f0c27b');
  // Rocks and coral.
  [[0.13, 0.42, '#78909c'], [0.2, 0.26, '#90a4ae'], [0.68, 0.34, '#78909c']].forEach(function(rock) {
    ctx.fillStyle = night ? '#3e4f60' : rock[2];
    ctx.beginPath();
    ctx.ellipse(w * rock[0], sea.floor, u * rock[1], u * rock[1] * 0.72, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  });
  [[0.31, 0.42, '#ff8a80'], [0.79, 0.52, '#f48fb1'], [0.55, 0.3, '#ffb74d']].forEach(function(coral) {
    ctx.strokeStyle = night ? mixHexColors(coral[2], '#1b3a5c', 0.5) : coral[2];
    ctx.lineCap = 'round';
    ctx.lineWidth = u * coral[1] * 0.17;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (1.18 + k * 0.16);
      const long = u * coral[1] * (k % 2 ? 0.75 : 1);
      const tip = [w * coral[0] + Math.cos(a) * long, sea.floor + Math.sin(a) * long];
      ctx.moveTo(w * coral[0], sea.floor + 4);
      ctx.quadraticCurveTo(w * coral[0] + Math.cos(a) * long * 0.2, sea.floor + Math.sin(a) * long * 0.6, tip[0], tip[1]);
      ctx.moveTo((tip[0] + w * coral[0]) / 2, (tip[1] + sea.floor) / 2);
      ctx.lineTo((tip[0] + w * coral[0]) / 2 + (k < 2 ? -1 : 1) * long * 0.2, (tip[1] + sea.floor) / 2 - long * 0.24);
    }
    ctx.stroke();
  });
  if (SEASON.seabed) SEASON.seabed(ctx, w, sea.floor, u, night);
}

function drawBoat(ctx) {
  const s = sea.unit;
  const pose = boatPose();
  const night = nightQuery.matches;
  ctx.save();
  ctx.translate(boat.x, pose.y);
  ctx.rotate(pose.roll);
  // Whoever she is in the garden games is out in the boat.
  if (sailorImg.complete && sailorImg.naturalWidth) {
    const tall = s * 1.02;
    const wide = tall * sailorImg.naturalWidth / sailorImg.naturalHeight;
    ctx.save();
    ctx.scale(boat.side < 0 ? -1 : 1, 1);
    ctx.translate(0, -Math.sin(boat.hop * Math.PI) * s * 0.35);
    ctx.drawImage(sailorImg, -wide / 2, -tall * (1 - sailor.feet) - s * 0.02, wide, tall);
    if (sailorHat) ctx.drawImage(sailorHat, -wide * 0.75, -tall * (1.25 - sailor.feet) - s * 0.02, wide * 1.5, tall * 1.5);
    ctx.restore();
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = SEA_INK;
  ctx.lineWidth = Math.max(2, s * 0.025);
  ctx.fillStyle = night ? '#a03d3a' : '#e8504a';
  ctx.beginPath();
  ctx.moveTo(-s * 0.82, -s * 0.24);
  ctx.quadraticCurveTo(0, -s * 0.06, s * 0.82, -s * 0.24);
  ctx.quadraticCurveTo(s * 0.72, s * 0.24, s * 0.4, s * 0.28);
  ctx.lineTo(-s * 0.4, s * 0.28);
  ctx.quadraticCurveTo(-s * 0.72, s * 0.24, -s * 0.82, -s * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = night ? '#cfc6b8' : '#fff8e1';
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.moveTo(-s * 0.76, -s * 0.13);
  ctx.quadraticCurveTo(0, s * 0.05, s * 0.76, -s * 0.13);
  ctx.stroke();
  if (SEASON.boat) SEASON.boat(ctx, s, clock, night);
  ctx.restore();
  // The rod bends down toward whatever is on the line.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = Math.max(3, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(pose.hand.x - boat.side * s * 0.14, pose.hand.y + s * 0.12);
  ctx.quadraticCurveTo(pose.hand.x + boat.side * s * 0.45, pose.hand.y - s * 0.62, pose.tip.x, pose.tip.y);
  ctx.stroke();
  if (night) {
    const glow = ctx.createRadialGradient(boat.x, pose.y, 0, boat.x, pose.y, s * 2.4);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.42)');
    glow.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(boat.x - s * 2.4, pose.y - s * 2.4, s * 4.8, s * 4.8);
  }
}

function drawLine(ctx) {
  ctx.beginPath();
  rope.forEach(function(p, i) {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else if (i === rope.length - 1) ctx.lineTo(p.x, p.y);
    else ctx.quadraticCurveTo(p.x, p.y, (p.x + rope[i + 1].x) / 2, (p.y + rope[i + 1].y) / 2);
  });
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawHook(ctx) {
  const r = Math.max(9, sea.unit * 0.1);
  ctx.save();
  ctx.translate(hook.x, hook.y);
  ctx.rotate(Math.max(-0.6, Math.min(0.6, hook.vx / sea.h * 0.5)) + Math.sin(clock * 1.6) * 0.07);
  // A red and white float sits just above it, so it is easy to see.
  ctx.lineWidth = 2;
  ctx.strokeStyle = SEA_INK;
  [['#e53935', Math.PI, 0], ['#ffffff', 0, Math.PI]].forEach(function(half) {
    ctx.fillStyle = half[0];
    ctx.beginPath();
    ctx.arc(0, -r * 1.5, r * 0.78, half[1], half[2]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  ctx.lineCap = 'round';
  [[SEA_INK, r * 0.62], ['#eceff1', r * 0.3]].forEach(function(line) {
    ctx.strokeStyle = line[0];
    ctx.lineWidth = line[1];
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.6);
    ctx.lineTo(0, r * 0.4);
    ctx.arc(-r * 0.6, r * 0.4, r * 0.6, 0, Math.PI * 0.95);
    ctx.stroke();
  });
  ctx.restore();
}

// On a holiday some of the fish have dressed up too.
function hatFor(s) {
  if (s.dressed === undefined) s.dressed = Math.random() < 0.4;
  return s.dressed && SEASON.hat;
}

function drawSwimmer(ctx, s) {
  const c = centerOf(s);
  if (s.glow > 0) {
    const long = s.look ? longOf(s.look) : findSize(s.find);
    ctx.fillStyle = 'rgba(255, 241, 118, ' + Math.min(0.6, s.glow * 0.6) + ')';
    ctx.beginPath();
    ctx.arc(c.x, c.y, long * (0.72 + 0.06 * Math.sin(clock * 9)), 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.find) {
    drawFind(ctx, s.find, { x: c.x, y: c.y, size: findSize(s.find), turn: s.tilt, clock: s.clock });
    return;
  }
  if (s.look.color === 'gold') {
    for (let i = 0; i < 4; i++) {
      const a = clock * 1.4 + i * 1.57;
      drawSpark(ctx, s.x + Math.cos(a) * sea.unit * 0.66, s.y + Math.sin(a * 1.3) * sea.unit * 0.36, sea.unit * 0.075 * (1 + Math.sin(clock * 6 + i * 2)), '#fff59d');
    }
  }
  drawFish(ctx, s.look, {
    x: s.x, y: s.y, long: longOf(s.look), face: s.face,
    tilt: s.tilt + aliveEase(1 - s.spin) * (s.spin > 0 ? Math.PI * 2 * s.dir : 0),
    clock: s.clock, wag: s.wag, mouth: s.mouth, blink: s.blink < 0, hat: hatFor(s)
  });
}

function drawCrown(ctx, ripple) {
  const t = ripple.age / CROWN_SECONDS;
  if (t >= 1) return;
  const u = sea.unit * ripple.size;
  const wide = u * (0.35 + t * 0.4);
  const tall = Math.sin(Math.PI * Math.pow(t, 0.7)) * u * 1.15;
  const base = sea.top + waveAt(ripple.x) + u * 0.3;
  const step = 2 / CROWN_TIPS.length;
  ctx.beginPath();
  ctx.moveTo(ripple.x - wide, base);
  CROWN_TIPS.forEach(function(tip, i) {
    const left = ripple.x + (-1 + i * step) * wide;
    const right = left + step * wide;
    const x = ripple.x + tip[0] * wide * (1 + t * 0.35);
    const y = base - tall * tip[1];
    const dip = i === CROWN_TIPS.length - 1 ? base : base - tall * 0.42;
    const round = step * wide * 0.22;
    ctx.quadraticCurveTo(left + (x - left) * 0.55, base - tall * 0.55, x - round, y);
    ctx.quadraticCurveTo(x, y - round * 1.6, x + round, y);
    ctx.quadraticCurveTo(right + (x - right) * 0.55, base - tall * 0.55, right, dip);
  });
  ctx.closePath();
  const g = ctx.createLinearGradient(0, base - tall, 0, base);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(1, 'rgba(129, 212, 250, 0.75)');
  ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBits(ctx) {
  bits.forEach(function(b) {
    const u = b.age / b.life;
    if (b.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = Math.max(1.4, b.r * 0.2);
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(b.age * 5 + b.r) * b.r * 0.5, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (b.kind === 'drop') {
      ctx.fillStyle = 'rgba(225, 245, 254, 0.95)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawSpark(ctx, b.x, b.y, b.r * Math.sin(u * Math.PI) * 1.5, '#fff59d');
    }
  });
}

// The catch, up close: it leaps out of the water, shows off, and goes home.
function drawShow(ctx) {
  const c = catchShow;
  const s = c.s;
  const spot = showSpot();
  const up = Math.min(1, c.age / LEAP_SECONDS);
  const off = Math.min(1, c.awayAge / AWAY_SECONDS);
  const ease = aliveEase(up);
  const small = s.look ? longOf(s.look) : findSize(s.find);
  // A big catch looks big up close too, and a little one little.
  const large = spot.long * (s.look ? { little: 0.72, middle: 1, big: 1.25 }[s.look.size] : 0.8);
  let x = c.x0 + (spot.x - c.x0) * ease;
  let y = c.y0 + (spot.y - c.y0) * ease - Math.sin(up * Math.PI) * sea.h * 0.22;
  let long = small + (large - small) * ease;
  let turn = c.a0 * (1 - ease) + (up < 1 ? 0 : Math.sin(clock * 3) * 0.05) + aliveEase(1 - c.flip) * (c.flip > 0 ? Math.PI * 2 : 0);
  const glow = Math.min(1, Math.max(0, (c.age - LEAP_SECONDS * 0.6) / 0.35)) * (1 - off);
  if (off > 0) {
    const pull = off * off;
    const to = awaySpot();
    x += (to.x - x) * pull;
    y += (to.y - y) * pull - Math.sin(off * Math.PI) * sea.h * 0.06;
    long += ((mode === 'catch' ? long * 0.14 : small) - long) * pull;
    turn += pull * 1.2;
  }
  if (glow > 0) {
    ctx.save();
    ctx.translate(spot.x, spot.y);
    const reach = spot.long * 1.15 * alivePop(glow);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    g.addColorStop(0, 'rgba(255, 253, 231, 0.95)');
    g.addColorStop(0.55, 'rgba(255, 245, 157, 0.55)');
    g.addColorStop(1, 'rgba(255, 245, 157, 0)');
    ctx.globalAlpha = glow;
    ctx.fillStyle = g;
    ctx.rotate(clock * 0.3);
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      ctx.lineTo(Math.cos(a) * reach * (i % 2 ? 0.66 : 1), Math.sin(a) * reach * (i % 2 ? 0.66 : 1));
    }
    ctx.fill();
    ctx.restore();
  }
  if (s.find) {
    drawFind(ctx, s.find, { x: x, y: y, size: long, turn: turn * 0.6, clock: clock, open: c.open });
  } else {
    drawFish(ctx, s.look, { x: x, y: y, long: long, face: s.dir, tilt: turn, clock: clock * 1.3, wag: 0.9, happy: c.said && c.age < LEAP_SECONDS + 1 ? 1 : 0, blink: false, mouth: 0, hat: hatFor(s) });
    if (s.look.color === 'gold' && Math.random() < 0.3) burst('spark', x + between(-0.5, 0.5) * long, y, 1);
  }
}

function drawFrame(ctx, w, h, dt) {
  clock += dt;
  stepHook(dt);
  stepBoat(dt);
  stepSwimmers(dt);
  stepBits(dt);
  if (catchShow) stepShow(dt);
  if (mode === 'catch') stepBucket(dt);
  stepSurface();

  drawSky(ctx);
  drawBoat(ctx);
  ripples.forEach(function(ripple) { drawCrown(ctx, ripple); });
  if (mode === 'catch') drawBucket(ctx);
  drawWater(ctx);
  drawFloor(ctx);
  // Little ones swim in front, so a big one never hides them.
  swimmers.slice().sort(function(a, b) {
    return (a.state === 'hooked' ? 1 : 0) - (b.state === 'hooked' ? 1 : 0) ||
      (b.look ? FISH_SIZES[b.look.size] : 9) - (a.look ? FISH_SIZES[a.look.size] : 9);
  }).forEach(function(s) { drawSwimmer(ctx, s); });
  drawLine(ctx);
  if (!hook.fish) drawHook(ctx);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 4;
  traceSurface(ctx, 1);
  ctx.stroke();
  if (mode === 'catch') drawLeapers(ctx);
  drawBits(ctx);
  if (catchShow) drawShow(ctx);
  return true;
}

// ---- Her finger ---------------------------------------------------------------------------------------------------------------

function onSailor(at) {
  const y = boatPose().y;
  return at.y < y && Math.hypot(at.x - boat.x, at.y - (y - sea.unit * 0.55)) < sea.unit * 0.8;
}

function onDown(event) {
  if (session.isSessionEnded()) return;
  event.preventDefault();
  const at = board.at(event);
  lastTouch = Date.now();
  if (catchShow) {
    catchShow.hurry = true;
    const spot = showSpot();
    if (catchShow.said && Math.hypot(at.x - spot.x, at.y - spot.y) < spot.long * 0.6) {
      catchShow.flip = 1;
      sound('boing');
      return;
    }
  }
  if (!hook.fish && onSailor(at)) {
    boat.hop = 1;
    sound(SAILOR_SOUNDS[sailor.key]);
    return;
  }
  if (mode === 'catch' && (bucket.full || onBucket(at))) {
    tapBucket();
    return;
  }
  if (wrongPause.isResting() || wish && wish.done) return;
  finger = { id: event.pointerId, x: at.x, y: Math.max(sea.top, at.y), over: null };
  hint.poke();
  if (hook.fish) {
    hook.rise = 1;
    burst('bubble', hook.x, hook.y, 3);
    return;
  }
  hook.chase = swimmerAt(at.x, at.y, TOUCH_REACH_PX);
  if (hook.chase) sound('pop');
}

function onMove(event) {
  if (!finger || event.pointerId !== finger.id) return;
  const at = board.at(event);
  // Dragging away from the fish she touched takes the hook back in hand.
  if (hook.chase && Math.hypot(at.x - finger.x, at.y - finger.y) > 14) hook.chase = null;
  if (hook.chase) return;
  finger.x = at.x;
  finger.y = Math.max(sea.top, at.y);
  finger.over = swimmerAt(finger.x, finger.y, 0);
  lastTouch = Date.now();
  hint.poke();
}

function onUp(event) {
  if (!finger || event.pointerId !== finger.id) return;
  finger = null;
  lastTouch = Date.now();
}

// ---- Coming and going -------------------------------------------------------------------------------------------------------------

function stopFishing() {
  roundSerial += 1;
  if (introTimer != null) clearTimeout(introTimer);
  if (nextTimer != null) clearTimeout(nextTimer);
  introTimer = null;
  nextTimer = null;
  hint.stop();
  wrongPause.stop();
  thumbsDown.hide();
  cancelSpeech();
  finger = null;
  catchShow = null;
  if (hook) {
    hook.fish = null;
    hook.chase = null;
  }
  wishCardEl.hidden = true;
  board.stop();
}

function setMode(next) {
  stopFishing();
  mode = next;
  rememberSessionMode(FISHING_SESSION_KEY, mode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) {
    if (mode === 'catch') stats.usedCatch = true;
    else stats.usedFreeplay = true;
  });
  swimmers = [];
  bits = [];
  ripples = [];
  bucket = emptiedBucket();
  wish = null;
  board.start();
  const size = board.size();
  layout(size.w, size.h);
  if (mode === 'catch') nextWish();
  else stockFree();
}

function startFishing() {
  if (session.isSessionEnded()) return;
  setMode(readSessionMode(FISHING_SESSION_KEY, 'catch') === 'freeplay' ? 'freeplay' : 'catch');
}

canvasEl.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
wishCardEl.addEventListener('click', function() {
  sayWish();
  wishCardEl.blur();
});
document.querySelectorAll('.mode-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.dataset.mode !== mode) setMode(btn.dataset.mode);
    btn.blur();
  });
});

initGamePage({
  session: session,
  stop: stopFishing,
  start: startFishing,
  onResume: startFishing
});
