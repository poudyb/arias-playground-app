// Animal Friends: one animal at a time comes up to the front, and she finds its
// home, its food or its baby. She can drag, or just tap the answer.
const canvasEl = document.getElementById('puzzle-canvas');
const nameEl = document.getElementById('picture-name');
const enoughBtn = document.getElementById('friends-enough');

const FRIENDS_SESSION_KEY = 'ariaFriendsSession';
const LAST_KEY = 'ariaFriendsLast';
// A finger that moved less than this was a tap.
const TAP_PX = 14;
const HOP_SECONDS = 0.4;
const HOME_CHEER_SECONDS = 1.5;
const FED_CHEER_SECONDS = 1.7;
const HUG_SECONDS = 2;
const NIGHT = '#16224f';
const GAMES = ['homes', 'food', 'babies'];
// They come in a bubble, having no legs to walk on.
const SWIMMERS = ['whale', 'fish', 'octopus'];

const letterFont = getComputedStyle(document.documentElement).getPropertyValue('--font-letters') || 'sans-serif';
const nightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

let mode = 'homes';
let land = { w: 0, h: 0, homes: {} };
let round = null;
let subject = null;
let choices = [];
let flung = [];
let settled = [];
let leaving = [];
let stage = 'idle';
let drag = null;
let bits = [];
let timers = [];
let clock = 0;
let night = 0;
let nightWanted = 0;

const ladders = {};
GAMES.forEach(function(game) {
  ladders[game] = createLadderProgression({
    storageKey: 'ariaFriends_' + game,
    rungs: FRIEND_LEVELS[game].length,
    // A round is five or six questions, so two good ones say enough.
    promoteAfter: 2,
    demoteAfter: 2
  });
});

// ---- For the grown-up ----------------------------------------------------------------

function renderSummary(boardEl, stats) {
  [
    { game: 'homes', icon: '🏡', title: 'Homes', used: stats.usedHomes, n: stats.homesFound, hard: stats.homesHard, none: 'Take the animals home!', did: 'You took ', done: [' animal home!', ' animals home!'] },
    { game: 'food', icon: '🥕', title: 'Food', used: stats.usedFood, n: stats.friendsFed, hard: stats.foodHard, none: 'Find what the animals like to eat!', did: 'You fed ', done: [' animal!', ' animals!'] },
    { game: 'babies', icon: '🐣', title: 'Babies', used: stats.usedBabies, n: stats.babiesFound, hard: stats.babiesHard, none: 'Help the babies find their mommies!', did: 'You helped ', done: [' baby find its mommy!', ' babies find their mommies!'] }
  ].forEach(function(part) {
    if (!part.used) {
      appendMutedSection(boardEl, { icon: part.icon, title: part.title, body: 'Not played this time.' });
      return;
    }
    const body = createIntroBody(part.n === 0 ? part.none : part.did + part.n + part.done[part.n === 1 ? 0 : 1]);
    // How the rounds change, which she is never told.
    appendBodyNote(body, 'Now on ' + FRIEND_LEVELS[part.game][ladders[part.game].getRung()].about + '. ' +
      'Two rounds with no slips move her up; two with several move her back.' +
      (part.game === 'food' ? ' Feeding an animal too much on purpose never moves her back.' : ''));
    if (part.hard.length) {
      appendBodyNote(body, 'Took another try:');
      body.appendChild(createPillWrap(part.hard, function(pill, key) { pill.textContent = key; }));
    }
    appendScoreSection(boardEl, { icon: part.icon, title: part.title, body: body });
  });
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: FRIENDS_SESSION_KEY,
  statsKey: 'ariaFriendsStats',
  defaultStats: createFriendsStats,
  normalizeStats: normalizeFriendsStats,
  stopGame: stopFriends,
  renderSummary: renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const sound = createAliveSounds(audio);
const thumbsDown = createThumbsDownController();
const wrongPause = createWrongPause();

const hint = createHintNudge({
  idleMs: 12000,
  flashEveryMs: 6000,
  onFlash: showHint,
  isActive: function() { return stage === 'ask' && !drag && !wrongPause.isResting() && !session.isSessionEnded(); }
});

const board = createPlayCanvas(canvasEl, { onResize: layout, onFrame: drawFrame });

function after(seconds, then) {
  timers.push(setTimeout(then, seconds * 1000));
}

function say(text, queue) {
  if (!session.isSessionEnded()) speakText(text, { rate: 0.9, queue: !!queue });
}

function between(low, high) {
  return low + Math.random() * (high - low);
}

function toward(from, to, dt, pace) {
  return from + (to - from) * (1 - Math.exp(-dt * pace));
}

function babyWord(key) {
  return ANIMAL_FRIENDS[key].baby || 'baby ' + ANIMAL_FRIENDS[key].name;
}

// ---- Where everything stands ------------------------------------------------------------

function layout(w, h) {
  const wide = w > h;
  const homes = {};
  const strip = h * (wide ? 0.27 : 0.23);
  const rows = wide
    ? [['ice', 'tree', 'jungle', 'barn'], ['burrow', 'house', 'pond', 'sea']]
    : [['ice', 'tree', 'jungle'], ['barn', 'house'], ['burrow', 'pond', 'sea']];
  const top = h * 0.045;
  const rowH = (h - strip - top) / rows.length;
  rows.forEach(function(row, r) {
    row.forEach(function(key, i) {
      const was = land.homes[key];
      const cell = w / row.length;
      // The far ones are a little smaller.
      const u = Math.min(w / (wide ? 4 : 3) / 113, rowH / 101) * (rows.length > 1 && r === 0 ? 0.95 : 1);
      homes[key] = {
        key: key, x: cell * (i + 0.5), y: top + rowH * (r + 1) - rowH * 0.03, u: u,
        open: was ? was.open : 0, want: was ? was.want : 0, glow: was ? was.glow : 0, shake: 0, here: was ? was.here : []
      };
    });
  });
  const front = h * (wide ? 0.27 : 0.32);
  land = {
    w: w, h: h, wide: wide, homes: homes, strip: strip, front: front,
    big: Math.min(h * (wide ? 0.42 : 0.3), w * 0.42) / 118,
    small: Math.min(h * (wide ? 0.17 : 0.125), w * 0.17) / 112
  };
}

function sizeOf(key) {
  return CRITTERS[key].small ? 0.86 : 1;
}

function frontSpot() {
  if (mode === 'homes') return { x: land.w / 2, y: land.h - land.strip * 0.1, size: Math.min(land.strip * 0.86 / 122, land.w * 0.3 / 110) * sizeOf(subject.key) };
  return { x: land.w / 2, y: land.h - land.front - land.h * 0.025, size: land.big * sizeOf(subject.key) };
}

// Where a family or a well-fed animal goes to stand, so that the picture fills up.
function settledSpot(i) {
  const side = i % 2 ? 1 : -1;
  const back = Math.floor(i / 2);
  if (land.wide) return { x: land.w * (0.5 + side * [0.24, 0.41, 0.325][back]), y: land.h * [0.66, 0.6, 0.45][back], size: land.small };
  return { x: land.w * (0.5 + side * [0.36, 0.33, 0.13][back]), y: land.h * [0.5, 0.335, 0.27][back], size: land.small };
}

// The food in a row, or the babies; two rows when the page is tall.
function choiceSpot(i, n) {
  const rows = land.wide || n <= 3 ? 1 : 2;
  const perRow = Math.ceil(n / rows);
  const row = Math.floor(i / perRow);
  const inRow = row === rows - 1 ? n - perRow * (rows - 1) : perRow;
  const cell = Math.min(land.w * 0.96 / perRow, land.w * 0.3);
  const rowH = land.front / rows;
  const middle = land.h - land.front + rowH * (row + 0.5);
  const x = land.w / 2 + (i - row * perRow - (inRow - 1) / 2) * cell;
  if (mode === 'food') return { x: x, y: middle, size: Math.min(cell * 0.8, rowH * 0.7) / 100 };
  return { x: x, y: middle + rowH * 0.36, size: Math.min(cell * 0.8 / 100, rowH * 0.8 / 95, land.big * 0.8) };
}

function slotSpot(home, slot) {
  const at = FRIEND_SLOTS[home.key][slot];
  return { x: home.x + at[0] * home.u, y: home.y + at[1] * home.u, size: home.u * at[2] };
}

// ---- One animal, alive ---------------------------------------------------------------------

function swims(key, baby) {
  return SWIMMERS.indexOf(key) >= 0 || (baby && key === 'frog');
}

function makeActor(key, baby, spot) {
  const at = spot();
  return {
    key: key, baby: !!baby, spot: spot, x: at.x, y: at.y, size: at.size, trip: null, clock: Math.random() * 9,
    step: 0, walk: 0, look: [0, 0], glance: [0, 0], glanceIn: 1, mouth: 0, mouthWanted: 0, mood: null, moodLeft: 0,
    blinkIn: between(1, 4), arms: 0, armsWanted: 0, tilt: 0, tiltWanted: 0, belly: 0, bellyWanted: 0, held: 0, hops: 0, hopAge: 0,
    puff: 0, puffWanted: 0, lickLeft: 0, shake: 0, glow: 0, shadow: 0, shadowWanted: 0, bubble: swims(key, baby) ? 1 : 0, scale: 1
  };
}

// Off to its spot, from wherever it is now. Its spot may move on the way, if the
// iPad is turned.
function send(actor, spot, options) {
  actor.spot = spot;
  actor.trip = Object.assign({ x: actor.x, y: actor.y, size: actor.size, age: 0, time: 0.8, arc: 0, walk: false, wait: 0 }, options);
}

function feel(actor, mood, seconds) {
  actor.mood = mood;
  actor.moodLeft = seconds;
}

function voiceOf(actor) {
  const friend = ANIMAL_FRIENDS[actor.key];
  sound(actor.baby && actor.key === 'butterfly' ? 'squeak' : friend.voice, actor.baby ? 1.5 : 1);
}

function stepActor(a, dt) {
  a.clock += dt;
  a.walk = toward(a.walk, 0, dt, 12);
  if (drag && drag.actor === a && drag.moved) {
    a.held = toward(a.held, 1, dt, 14);
    a.x = toward(a.x, drag.x, dt, 26);
    a.y = toward(a.y, drag.y + a.size * 34, dt, 26);
  } else if (a.trip) {
    const trip = a.trip;
    const to = a.spot();
    a.held = toward(a.held, 0, dt, 10);
    if (trip.wait > 0) trip.wait -= dt;
    else {
      trip.age += dt;
      const u = Math.min(1, trip.age / trip.time);
      const e = trip.walk ? u : aliveEase(u);
      a.x = trip.x + (to.x - trip.x) * e;
      a.y = trip.y + (to.y - trip.y) * e - Math.sin(u * Math.PI) * trip.arc;
      a.size = trip.size + (to.size - trip.size) * e;
      if (trip.walk) {
        a.walk = 1;
        const was = Math.floor(a.step / Math.PI);
        a.step += dt * 12;
        if (trip.steps && Math.floor(a.step / Math.PI) !== was && !a.bubble) sound('step');
      }
      if (u >= 1) {
        a.trip = null;
        if (trip.then) trip.then();
      }
    }
  } else {
    const at = a.spot();
    a.held = toward(a.held, 0, dt, 10);
    a.x = at.x;
    a.y = at.y;
    a.size = at.size;
  }
  if (a.hops > 0) {
    a.hopAge += dt;
    if (a.hopAge >= HOP_SECONDS) {
      a.hopAge = 0;
      a.hops -= 1;
    }
  }
  a.shake = Math.max(0, a.shake - dt);
  a.glow = Math.max(0, a.glow - dt);
  if (a.moodLeft > 0) {
    a.moodLeft -= dt;
    if (a.moodLeft <= 0) a.mood = null;
  }
  a.blinkIn -= dt;
  if (a.blinkIn < -0.13) a.blinkIn = between(1.6, 5);
  a.glanceIn -= dt;
  if (a.glanceIn < 0) {
    a.glanceIn = between(0.8, 3);
    a.glance = [between(-1, 1), between(-0.5, 0.6)];
  }
  // It follows whatever she is holding with its eyes.
  let look = a.glance;
  if (drag && drag.moved && drag.actor !== a) {
    const dx = drag.x - a.x;
    const dy = drag.y - (a.y - a.size * 65);
    const far = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    look = [dx / far, dy / far];
  }
  a.look = [toward(a.look[0], look[0], dt, 9), toward(a.look[1], look[1], dt, 9)];
  a.mouth = toward(a.mouth, a.mouthWanted, dt, 16);
  a.arms = toward(a.arms, a.mood === 'happy' ? 0.85 : a.armsWanted, dt, 9);
  a.tilt = toward(a.tilt, a.tiltWanted, dt, 6);
  a.belly = toward(a.belly, a.bellyWanted, dt, 4);
  a.puff = toward(a.puff, a.puffWanted, dt, 12);
  a.lickLeft = Math.max(0, a.lickLeft - dt);
  a.shadow = toward(a.shadow, a.shadowWanted, dt, 5);
}

function poseOf(a) {
  const asleep = night > 0.55 && stage === 'party' && mode === 'homes';
  return {
    t: a.clock, step: a.step, walk: a.walk, look: a.look, mouth: a.mouth,
    eyes: asleep ? 'sleep' : a.mood || 'open', blink: a.blinkIn < 0, arms: asleep ? 0 : a.arms,
    tilt: asleep ? 0.16 + Math.sin(clock * 1.6 + a.step) * 0.03 : a.tilt, belly: a.belly, held: a.held, hat: SEASON.hat,
    puff: a.puff, lick: a.lickLeft > 0 ? 1 - a.lickLeft / LICK_SECONDS : 0
  };
}

function liftOf(a) {
  return a.hops > 0 ? Math.sin(a.hopAge / HOP_SECONDS * Math.PI) * 17 : a.walk * Math.abs(Math.sin(a.step)) * 5;
}

const shade = document.createElement('canvas');
shade.width = shade.height = 360;

// All one dark color, for guessing who it is.
function drawShadowOf(ctx, a, pose, dark) {
  const side = shade.getContext('2d');
  side.globalCompositeOperation = 'source-over';
  side.setTransform(1, 0, 0, 1, 0, 0);
  side.clearRect(0, 0, 360, 360);
  side.setTransform(2, 0, 0, 2, 180, 320);
  drawCritter(side, a.key, Object.assign({}, pose, { hat: null }), a.baby);
  side.setTransform(1, 0, 0, 1, 0, 0);
  side.globalCompositeOperation = 'source-in';
  side.fillStyle = '#4a3f78';
  side.fillRect(0, 0, 360, 360);
  ctx.globalAlpha = dark;
  ctx.drawImage(shade, -90, -160, 180, 180);
  ctx.globalAlpha = 1;
}

// In its own units, standing on (0, 0).
function drawInPlace(ctx, a) {
  const pose = poseOf(a);
  const lift = liftOf(a);
  const squash = a.hops > 0 ? Math.max(0, Math.cos(a.hopAge / HOP_SECONDS * Math.PI * 2)) * 0.07 : 0;
  ctx.save();
  if (a.shake > 0) ctx.translate(Math.sin(a.shake * 42) * 7 * Math.min(1, a.shake * 2), 0);
  ctx.translate(0, -lift - a.bubble * (13 + Math.sin(a.clock * 1.8) * 4));
  ctx.scale(a.scale * (1 + squash), a.scale * (1 - squash));
  if (a.bubble > 0.02) drawBubble(ctx, a.bubble, a.clock, true);
  if (a.shadow < 0.99) drawCritter(ctx, a.key, pose, a.baby);
  if (a.shadow > 0.01) drawShadowOf(ctx, a, pose, a.shadow);
  if (a.bubble > 0.02) drawBubble(ctx, a.bubble, a.clock, false);
  ctx.restore();
}

function drawBubble(ctx, strength, t, behind) {
  const r = 66;
  ctx.save();
  ctx.globalAlpha = Math.min(1, strength);
  ctx.translate(0, -46);
  ctx.scale(1 + Math.sin(t * 2.3) * 0.02, 1 - Math.sin(t * 2.3) * 0.02);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  if (behind) {
    ctx.fillStyle = 'rgba(129, 212, 250, 0.5)';
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(179, 229, 252, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r - 9, Math.PI * 1.08, Math.PI * 1.38);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r - 9, Math.PI * 1.46, Math.PI * 1.49);
    ctx.stroke();
  }
  ctx.restore();
}

function drawActor(ctx, a) {
  const up = liftOf(a);
  ctx.fillStyle = 'rgba(30, 50, 30, ' + 0.2 * (1 - a.held * 0.6) + ')';
  ctx.beginPath();
  ctx.ellipse(a.x, a.y + (a.held > 0.05 ? a.size * 16 * a.held : 0), a.size * (32 - up * 0.5) * a.scale, a.size * 6.5 * a.scale, 0, 0, Math.PI * 2);
  ctx.fill();
  if (a.glow > 0) drawGlow(ctx, a.x, a.y - a.size * 40, a.size * 62, a.glow);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.size, a.size);
  drawInPlace(ctx, a);
  ctx.restore();
}

function drawGlow(ctx, x, y, r, left) {
  const beat = 0.55 + 0.45 * Math.sin(clock * 7);
  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.25);
  glow.addColorStop(0, 'rgba(255, 249, 196, ' + 0.95 * Math.min(1, left * 2) * beat + ')');
  glow.addColorStop(1, 'rgba(255, 235, 59, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
  ctx.fill();
}

// ---- Bits that fly about ------------------------------------------------------------------------

function throwBits(kind, x, y, n, reach, color) {
  for (let i = 0; i < n; i++) {
    const a = between(-Math.PI, 0);
    const v = between(0.4, 1) * reach;
    const heart = kind === 'heart';
    bits.push({
      kind: kind, x: x + between(-0.12, 0.12) * reach, y: y, vx: heart ? between(-0.3, 0.3) * reach : Math.cos(a) * v, vy: heart ? -between(0.4, 0.9) * reach : Math.sin(a) * v * 1.4,
      g: heart || kind === 'zzz' ? 0 : reach * 3.4, r: reach * (heart ? 0.13 : kind === 'dust' ? 0.13 : 0.055) * between(0.7, 1.25), age: 0, life: between(0.6, 1) * (heart ? 1.7 : 1), color: color, spin: between(-5, 5)
    });
  }
}

const LANDINGS = {
  water: function(x, y, reach) { sound('splash'); throwBits('drop', x, y, 22, reach * 1.2, '#81d4fa'); },
  leaf: function(x, y, reach) { sound('pop'); throwBits('leaf', x, y, 14, reach, '#66bb6a'); },
  snow: function(x, y, reach) { sound('thud'); throwBits('drop', x, y, 20, reach, '#ffffff'); },
  straw: function(x, y, reach) { sound('thud'); throwBits('leaf', x, y, 16, reach, '#ffd54f'); },
  dust: function(x, y, reach) { sound('thud'); throwBits('dust', x, y, 10, reach * 0.8, '#e6cfae'); }
};

function drawBits(ctx, dt) {
  bits = bits.filter(function(b) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += b.g * dt;
    return b.age < b.life;
  });
  bits.forEach(function(b) {
    const u = b.age / b.life;
    ctx.globalAlpha = Math.min(1, (1 - u) * 2.4);
    if (b.kind === 'heart') drawHeart(ctx, b.x + Math.sin(b.age * 5 + b.spin) * b.r * 0.6, b.y, b.r * (0.5 + alivePop(u * 4) * 0.6), b.color || '#f06292');
    else if (b.kind === 'leaf') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 1.7, b.r * 0.75, b.spin * b.age * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'zzz') {
      ctx.fillStyle = '#e8eaf6';
      ctx.font = '700 ' + b.r * (1 + u) + 'px ' + letterFont;
      ctx.textAlign = 'center';
      ctx.fillText('z', b.x + Math.sin(b.age * 3) * b.r * 0.4, b.y);
    } else {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (b.kind === 'dust' ? 0.6 + u : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

// ---- The land -----------------------------------------------------------------------------------

function darkness() {
  return Math.max(nightQuery.matches ? 0.42 : 0, night);
}

function atNight(color, dark) {
  return dark > 0 ? mixHexColors(color, NIGHT, dark * 0.66) : color;
}

const HEAVEN = SEASON.heaven || ['#5ec6f5', '#d9f3ff'];

function drawSky(ctx, low, dark) {
  ctx.fillStyle = sceneGradient(ctx, low, [mixHexColors(HEAVEN[0], '#0d1440', dark), mixHexColors(HEAVEN[1], '#3c4a8c', dark)]);
  ctx.fillRect(0, 0, land.w, low);
  if (dark > 0.05) drawStars(ctx, land.w, low, clock, dark);
  SEASON.passBy(ctx, land.w, low * 0.5, Math.min(land.w, land.h) * 0.075, clock);
  const r = Math.min(land.w, land.h) * 0.05;
  if (dark < 0.4) {
    ctx.globalAlpha = 1 - dark / 0.4;
    drawSun(ctx, land.w * 0.93, land.h * 0.075, r, clock);
  } else {
    ctx.globalAlpha = (dark - 0.4) / 0.6 + 0.3 > 1 ? 1 : (dark - 0.4) / 0.6 + 0.3;
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath();
    ctx.arc(land.w * 0.93, land.h * 0.075, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(214, 200, 160, 0.6)';
    [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.26], [0.2, -0.4, 0.12]].forEach(function(p) {
      ctx.beginPath();
      ctx.arc(land.w * 0.93 + p[0] * r, land.h * 0.075 + p[1] * r, p[2] * r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    const size = land.h * (0.02 + (i % 3) * 0.008);
    const span = land.w + size * 6;
    drawCloud(ctx, (i * 0.29 * span + clock * 6 * (0.6 + (i % 3) * 0.3)) % span - size * 3, low * (0.2 + (i * 0.37 % 1) * 0.4), size, 'rgba(255, 255, 255, ' + (0.9 - dark * 0.7) + ')');
  }
}

const YARD_HOP_SECONDS = 0.55;
let yardTop = 0;
let yardHops = [];

function yardHop(i) {
  const left = (yardHops[i] || 0) - clock;
  return left > 0 ? Math.sin(left / YARD_HOP_SECONDS * Math.PI) * 0.6 : 0;
}

function yardThingAt(x, y) {
  const u = Math.min(land.w, land.h) * 0.075;
  let best = -1;
  let near = u;
  (SEASON.yardSpots || []).forEach(function(p, i) {
    const far = Math.hypot(x - land.w * p[0], y - land.h * (yardTop + (1 - yardTop) * p[1]));
    if (far < near) {
      near = far;
      best = i;
    }
  });
  return best;
}

function touchYard(x, y) {
  if (mode === 'food') return;
  const i = yardThingAt(x, y);
  if (i < 0) return;
  sound('boing');
  yardHops[i] = clock + YARD_HOP_SECONDS;
  board.wake();
}

function drawDimFlowers(ctx, top, dark) {
  yardTop = top;
  if (SEASON.yard) {
    SEASON.yard(ctx, land.w, land.h, clock, top, yardHop);
    return;
  }
  ctx.globalAlpha = 1 - dark * 0.6;
  drawFlowers(ctx, land.w, land.h, clock, top);
  ctx.globalAlpha = 1;
}

// The hills from far to near, and the paths over them.
const LAND = SEASON.land || ['#a5dc86', '#96d478', '#8acb6a', '#7cc25c'];
const FIELD = SEASON.land || ['#b2e293', '#a0d980', '#8fce70'];
const PATH = SEASON.path || '#eadfb0';

function drawHomeland(ctx, dark) {
  const w = land.w;
  const h = land.h;
  const low = h * 0.2;
  drawSky(ctx, low + h * 0.05, dark);
  if (SEASON.woods) SEASON.woods(ctx, w, low + h * 0.005, h * 0.09, dark > 0.4);
  drawHill(ctx, w, h, low, h * 0.02, 0.6, atNight(LAND[0], dark));
  drawHill(ctx, w, h, low + h * 0.09, h * 0.018, 2.4, atNight(LAND[1], dark));
  drawHill(ctx, w, h, h * 0.52, h * 0.012, 4.2, atNight(LAND[2], dark));
  // A path from the front to every door.
  ctx.lineCap = 'round';
  ctx.strokeStyle = atNight(PATH, dark);
  ctx.lineWidth = land.strip * 0.13;
  Object.keys(land.homes).forEach(function(key) {
    const home = land.homes[key];
    ctx.beginPath();
    ctx.moveTo(w / 2, h - land.strip * 0.2);
    ctx.bezierCurveTo(w / 2 + (home.x - w / 2) * 0.25, h - land.strip * 0.95, home.x + (w / 2 - home.x) * 0.2, home.y + home.u * 26, home.x, home.y - home.u * 2);
    ctx.stroke();
  });
  drawHill(ctx, w, h, h - land.strip * 0.72, h * 0.008, 1.2, atNight(LAND[3], dark));
  drawDimFlowers(ctx, 1 - land.strip * 0.7 / h, dark);
  // The round spot where they come and stand.
  ctx.fillStyle = atNight(PATH, dark);
  ctx.beginPath();
  ctx.ellipse(w / 2, h - land.strip * 0.1, land.strip * 0.75, land.strip * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

const BLANKET = { plain: '#fff5ee', stripe: '#f7c0bb', crossing: '#f19c99' };

function drawMeadow(ctx, dark) {
  const w = land.w;
  const h = land.h;
  drawSky(ctx, h * (land.wide ? 0.42 : 0.26), dark);
  const top = h * (land.wide ? 0.33 : 0.2);
  if (SEASON.woods) SEASON.woods(ctx, w, top + h * 0.005, h * 0.12, dark > 0.4);
  drawHill(ctx, w, h, top, h * 0.03, 0.6, atNight(FIELD[0], dark));
  drawHill(ctx, w, h, top + h * 0.12, h * 0.022, 2.7, atNight(FIELD[1], dark));
  drawHill(ctx, w, h, h - land.front - h * 0.09, h * 0.014, 4.4, atNight(FIELD[2], dark));
  if (mode === 'babies') {
    drawDimFlowers(ctx, 1 - (land.front + h * 0.03) / h, dark);
    return;
  }
  // A picnic blanket.
  const y = h - land.front;
  const lean = w * 0.02;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lean, y);
  ctx.lineTo(w - lean, y);
  ctx.lineTo(w + lean, h + 4);
  ctx.lineTo(-lean, h + 4);
  ctx.closePath();
  ctx.fillStyle = atNight(BLANKET.plain, dark);
  ctx.fill();
  ctx.clip();
  const check = Math.min(w, h) / 11;
  ctx.fillStyle = atNight(BLANKET.stripe, dark);
  for (let x = 0; x < w; x += check * 2) ctx.fillRect(x, y, check, land.front + 4);
  for (let down = 0; down < land.front; down += check * 2) ctx.fillRect(0, y + down, w, check);
  ctx.fillStyle = atNight(BLANKET.crossing, dark);
  for (let down = 0; down < land.front; down += check * 2) {
    for (let x = 0; x < w; x += check * 2) ctx.fillRect(x, y + down, check, check);
  }
  ctx.fillStyle = atNight('#e05252', dark);
  ctx.fillRect(0, y, w, Math.max(4, h * 0.008));
  ctx.restore();
}

// Snow along the top of a home, over the home itself.
const frosts = {};

function drawFrost(ctx, key, dark) {
  if (!SEASON.frost || key === 'ice' || key === 'pond' || key === 'sea') return;
  if (!frosts[key]) {
    frosts[key] = SEASON_ART.frost(140, SEASON.frost, function(c) { drawFriendHome(c, key, { t: 0, open: 0, night: 0 }, function() {}); });
  }
  ctx.globalAlpha = 1 - dark * 0.35;
  ctx.drawImage(frosts[key], -70, -140, 140, 140);
  ctx.globalAlpha = 1;
}

function drawHome(ctx, home, dark) {
  if (home.glow > 0) drawGlow(ctx, home.x, home.y - home.u * 34, home.u * 58, home.glow);
  ctx.save();
  ctx.translate(home.x + (home.shake > 0 ? Math.sin(home.shake * 40) * home.u * 2 : 0), home.y);
  const swell = 1 + (home.glow > 0 ? 0.03 * Math.sin(clock * 7) : 0) + home.open * 0.03;
  ctx.scale(home.u * swell, home.u * swell);
  drawFriendHome(ctx, home.key, { t: clock, open: home.open, night: dark }, function(slot) {
    const at = FRIEND_SLOTS[home.key][slot];
    home.here.forEach(function(a) {
      if (a.slot !== slot) return;
      ctx.save();
      if (at[3] !== undefined) {
        ctx.beginPath();
        ctx.rect(-90, -190, 180, 190 + at[3]);
        ctx.clip();
      }
      ctx.translate(at[0] + (a.crowd || 0), at[1]);
      ctx.scale(at[2], at[2]);
      drawInPlace(ctx, a);
      ctx.restore();
    });
  });
  drawFrost(ctx, home.key, dark);
  ctx.restore();
}

// ---- The food --------------------------------------------------------------------------------------

function mouthOf(a) {
  return { x: a.x, y: a.y - a.size * 46 };
}

function stepFood(f, dt) {
  f.clock += dt;
  f.glow = Math.max(0, f.glow - dt);
  f.pop = Math.min(1, f.pop + dt * 2.6);
  const at = f.spot();
  if (drag && drag.food === f && drag.moved) {
    f.x = toward(f.x, drag.x, dt, 26);
    f.y = toward(f.y, drag.y, dt, 26);
    f.size = toward(f.size, at.size * 1.18, dt, 12);
  } else if (f.trip) {
    f.trip.age += dt;
    const u = Math.min(1, f.trip.age / f.trip.time);
    const to = f.trip.to ? f.trip.to() : at;
    const e = aliveEase(u);
    f.x = f.trip.x + (to.x - f.trip.x) * e;
    f.y = f.trip.y + (to.y - f.trip.y) * e - Math.sin(u * Math.PI) * f.trip.arc;
    f.size = f.trip.size + (to.size - f.trip.size) * e;
    if (u >= 1) {
      const then = f.trip.then;
      if (!f.trip.stay) f.trip = null;
      if (then) {
        if (f.trip) f.trip.then = null;
        then();
      }
    }
  } else {
    f.x = at.x;
    f.y = at.y;
    f.size = at.size;
  }
}

function sendFood(f, to, options) {
  f.trip = Object.assign({ x: f.x, y: f.y, size: f.size, to: to, age: 0, time: 0.45, arc: land.h * 0.06 }, options);
}

function drawPlate(ctx, f, dark) {
  const at = f.spot();
  ctx.fillStyle = 'rgba(120, 60, 60, 0.18)';
  ctx.beginPath();
  ctx.ellipse(at.x, at.y + at.size * 33, at.size * 60, at.size * 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = atNight('#ffffff', dark);
  ctx.beginPath();
  ctx.ellipse(at.x, at.y + at.size * 28, at.size * 60, at.size * 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = atNight('#b3d4e8', dark);
  ctx.lineWidth = at.size * 3;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y + at.size * 28, at.size * 47, at.size * 15, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFood(ctx, f) {
  if (f.gone) return;
  if (f.glow > 0) drawGlow(ctx, f.x, f.y, f.size * 56, f.glow);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.trip && f.trip.tumble ? f.trip.tumble * f.trip.age / f.trip.time : f.glow > 0 ? Math.sin(clock * 9) * 0.1 : 0);
  ctx.scale(f.size * alivePop(f.pop), f.size * alivePop(f.pop));
  drawFriendFood(ctx, f.key, f.bites, f.clock);
  ctx.restore();
}

function drawCount(ctx) {
  const number = round.level.number && round.counted == null;
  const full = round.counted == null ? round.eaten : round.counted;
  const r = subject.size * 7.5;
  const frames = number ? 0 : friendFrames(Math.max(round.wants, round.eaten));
  ctx.fillStyle = '#ffffff';
  if (frames) drawFrames(ctx, frames, full, r);
  else drawDots(ctx, number, full, r);
}

function aboveHead(w, h) {
  const margin = land.w * 0.02;
  return {
    x: Math.max(margin + w / 2, Math.min(land.w - margin - w / 2, subject.x + subject.size * 16)),
    y: subject.y - subject.size * 138 - h / 2
  };
}

function drawPuffs(ctx, from, to, r) {
  [[0.3, 0.75], [0.72, 0.45]].forEach(function(p) {
    ctx.beginPath();
    ctx.arc(from.x + (to.x - from.x) * p[0], from.y + (to.y - from.y) * p[0], r * p[1], 0, Math.PI * 2);
    ctx.fill();
  });
}

function puffsAboveHead(ctx, middle, h, r) {
  drawPuffs(ctx, { x: middle.x + r * 1.5, y: middle.y + h / 2 }, { x: subject.x + subject.size * 30, y: subject.y - subject.size * 112 }, r);
}

function drawDots(ctx, number, full, r) {
  const n = number ? 2 : Math.max(round.wants, round.eaten);
  const wide = r * (n * 2.6 + 1.6);
  const middle = land.wide ? { x: subject.x + subject.size * 62 + wide * 0.32, y: subject.y - subject.size * 92 } : aboveHead(wide * 1.24, r * 5.4);
  ctx.beginPath();
  ctx.ellipse(middle.x, middle.y, wide * 0.62, r * 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (land.wide) {
    [[-0.38, 2.5, 0.75], [-0.52, 3.9, 0.45]].forEach(function(p) {
      ctx.beginPath();
      ctx.arc(middle.x - wide * 0.32 + p[0] * wide * 0.7, middle.y + p[1] * r, r * p[2], 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    puffsAboveHead(ctx, middle, r * 5.4, r);
  }
  if (number) {
    ctx.fillStyle = '#2e7d32';
    ctx.font = '700 ' + r * 4.4 + 'px ' + letterFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(round.wants, middle.x, middle.y + r * 0.2);
    return;
  }
  for (let i = 0; i < n; i++) {
    const x = middle.x + (i - (n - 1) / 2) * r * 2.5;
    if (i < full) {
      drawFoodIn(ctx, round.ate[i].key, x, middle.y, r * DOT_FOOD);
      continue;
    }
    ctx.beginPath();
    ctx.arc(x, middle.y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#e3ebe4';
    ctx.fill();
    ctx.strokeStyle = '#43a047';
    ctx.lineWidth = r * 0.24;
    ctx.stroke();
  }
}

function drawFoodIn(ctx, key, x, y, across) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(across / 100, across / 100);
  drawFriendFood(ctx, key, 0, clock);
  ctx.restore();
}

let framePopAt = [];
let framesFull = 0;

const FRAME_EDGE = 0.25;
const FRAME_DOT_STEP = 1.22;
const FRAME_ACROSS = FRAME_EDGE * 2 + FRAME_DOT_STEP * 4 + 1;
const FRAME_DOWN = FRAME_EDGE * 2 + FRAME_DOT_STEP + 1;
const FRAME_GAP = 0.45;
const FRAME_BUBBLE_EDGE = 0.35;
const FRAMES_TOP = { beside: 0.11, belowPictureName: 0.15 };
const FRAME_FOOD = 1.15;
const DOT_FOOD = 2.6;
const FRAME_RIPPLE = 0.035;
const FRAME_FLASH = 0.8;

function drawFrames(ctx, frames, full, r) {
  const s = subject.size;
  const margin = land.w * 0.02;
  const across = FRAME_ACROSS + FRAME_BUBBLE_EDGE * 2;
  const down = frames * FRAME_DOWN + (frames - 1) * FRAME_GAP + FRAME_BUBBLE_EDGE * 2;
  const left = subject.x + s * 58;
  const bottom = land.wide ? subject.y - s * 72 : subject.y - s * 138;
  const roomAcross = land.wide ? land.w - margin - left : land.w - margin * 2;
  const top = land.h * (land.wide ? FRAMES_TOP.beside : FRAMES_TOP.belowPictureName);
  const d = Math.min(r * 2, roomAcross / across, (bottom - top) / down);
  const w = across * d;
  const h = down * d;
  const middle = land.wide ? { x: left + w / 2, y: bottom - h / 2 } : aboveHead(w, h);
  ctx.beginPath();
  ctx.roundRect(middle.x - w / 2, middle.y - h / 2, w, h, d * 1.1);
  ctx.fill();
  if (land.wide) drawPuffs(ctx, { x: middle.x - w / 2 + d * 0.4, y: middle.y + h / 2 }, { x: subject.x + s * 30, y: subject.y - s * 60 }, r);
  else puffsAboveHead(ctx, middle, h, r);

  if (full < framesFull) framePopAt = framePopAt.slice(0, full);
  for (let i = framesFull; i < full; i++) framePopAt[i] = clock + (i - framesFull) * FRAME_RIPPLE;
  framesFull = full;
  const x0 = middle.x - w / 2 + FRAME_BUBBLE_EDGE * d;
  const y0 = middle.y - h / 2 + FRAME_BUBBLE_EDGE * d;
  for (let f = 0; f < frames; f++) {
    const last = (f + 1) * FRIEND_FRAME_SIZE - 1;
    const since = clock - framePopAt[last];
    const flash = last < full && since >= 0 ? Math.max(0, 1 - since / FRAME_FLASH) : 0;
    ctx.fillStyle = 'rgba(76, 175, 80, ' + (0.12 + flash * 0.4) + ')';
    ctx.beginPath();
    ctx.roundRect(x0, y0 + f * (FRAME_DOWN + FRAME_GAP) * d, FRAME_ACROSS * d, FRAME_DOWN * d, d * 0.5);
    ctx.fill();
  }
  for (let i = 0; i < frames * 10; i++) {
    const at = friendFrameSlot(i);
    const x = x0 + d * (FRAME_EDGE + 0.5 + at.col * FRAME_DOT_STEP);
    const y = y0 + d * (at.frame * (FRAME_DOWN + FRAME_GAP) + FRAME_EDGE + 0.5 + at.row * FRAME_DOT_STEP);
    if (i < full) {
      drawFoodIn(ctx, round.ate[i].key, x, y, d * FRAME_FOOD * Math.max(0, alivePop((clock - framePopAt[i]) * 2.8)));
      continue;
    }
    ctx.beginPath();
    if (i < round.wants) {
      ctx.arc(x, y, d * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = '#e3ebe4';
      ctx.fill();
      ctx.strokeStyle = '#43a047';
      ctx.lineWidth = d * 0.12;
      ctx.stroke();
    } else {
      ctx.arc(x, y, d * 0.46, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(69, 90, 100, 0.25)';
      ctx.lineWidth = d * 0.08;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
}

// ---- A frame ------------------------------------------------------------------------------------------

function drawFrame(ctx, w, h, dt) {
  clock += dt;
  night = toward(night, nightWanted, dt, 1.7);
  const dark = darkness();
  const actors = settled.concat(leaving, mode === 'babies' ? choices : [], subject ? [subject] : []);
  actors.forEach(function(a) { stepActor(a, dt); });
  leaving = leaving.filter(function(a) { return a.trip; });
  stepHover();

  if (mode === 'homes') {
    drawHomeland(ctx, dark);
    Object.keys(land.homes).forEach(function(key) {
      const home = land.homes[key];
      home.open = toward(home.open, home.want, dt, 9);
      home.glow = Math.max(0, home.glow - dt);
      home.shake = Math.max(0, home.shake - dt);
      home.here.forEach(function(a) { stepActor(a, dt); });
      drawHome(ctx, home, dark);
    });
    leaving.forEach(function(a) { drawActor(ctx, a); });
    if (subject) drawActor(ctx, subject);
  } else {
    drawMeadow(ctx, dark);
    const hugged = subject && settled.filter(function(a) { return a.baby && a.key === subject.key; })[0];
    settled.concat(leaving).sort(function(a, b) { return a.y - b.y; }).forEach(function(a) { if (a !== hugged) drawActor(ctx, a); });
    if (mode === 'food') choices.forEach(function(f) {
      stepFood(f, dt);
      drawPlate(ctx, f, dark);
    });
    if (subject) drawActor(ctx, subject);
    flung.forEach(function(f) {
      stepFood(f, dt);
      drawFood(ctx, f);
    });
    if (mode === 'food' && round && Math.max(round.wants, round.eaten) > 1 && stage !== 'arrive' && subject) drawCount(ctx);
    if (hugged) drawActor(ctx, hugged);
    const held = drag && (drag.food || drag.actor);
    choices.slice().sort(function(a, b) { return (a === held || a.trip ? 1 : 0) - (b === held || b.trip ? 1 : 0); }).forEach(function(c) {
      if (mode === 'food') drawFood(ctx, c);
      else drawActor(ctx, c);
    });
  }
  drawBits(ctx, dt);
  placeEnough();
  return true;
}

// ---- A round --------------------------------------------------------------------------------------------

function lastTime() {
  try { return JSON.parse(localStorage.getItem(LAST_KEY + mode)) || []; } catch (_) { return []; }
}

function newRound() {
  const rung = ladders[mode].getRung();
  const level = FRIEND_LEVELS[mode][rung];
  const last = lastTime();
  const queue = dealFriends(ANIMAL_FRIENDS, mode, rung, Array.isArray(last) ? last : []);
  try { localStorage.setItem(LAST_KEY + mode, JSON.stringify(queue)); } catch (_) {}
  round = { level: level, queue: queue, at: -1, misses: 0, slips: 0, hinted: false, overfed: false, wants: 1, eaten: 0 };
  nightWanted = 0;
  // Off they go, to make room.
  settled.forEach(function(a, i) {
    const side = a.x < land.w / 2 ? -1 : 1;
    send(a, function() { return { x: side < 0 ? -land.w * 0.15 : land.w * 1.15, y: a.trip ? a.trip.y : a.y, size: land.small }; }, { time: 1.5, walk: true, wait: i * 0.07 });
  });
  leaving = leaving.concat(settled);
  settled = [];
  Object.keys(land.homes).forEach(function(key) {
    const home = land.homes[key];
    home.here.forEach(function(a) {
      const at = slotSpot(home, a.slot);
      throwBits('dust', at.x, at.y - at.size * 40, 5, home.u * 24, '#ffffff');
    });
    home.here = [];
  });
  if (mode === 'food') {
    const foods = Object.keys(FRIEND_FOODS);
    choices = foods.map(function(key, i) {
      const spot = function() { return choiceSpot(i, foods.length); };
      const at = spot();
      return { key: key, first: key, gone: false, spot: spot, x: at.x, y: at.y, size: at.size, bites: 0, glow: 0, pop: 0, clock: i, trip: null };
    });
  } else if (mode === 'babies') {
    // Not in the order their mothers come.
    choices = shuffleFriends(queue).map(function(key, i) {
      const a = makeActor(key, true, function() {
        const at = choiceSpot(i, queue.length);
        // A bubble takes more room.
        return swims(key, true) ? { x: at.x, y: at.y, size: at.size * 0.82 } : at;
      });
      a.y = land.h + a.size * 120;
      send(a, a.spot, { time: 0.7, wait: i * 0.12, arc: land.h * 0.12 });
      return a;
    });
  } else {
    choices = [];
  }
  nextFriend(mode === 'babies' ? 0.8 : 0.2);
}

function nextRound() {
  if (!session.endsHere()) newRound();
}

function nextFriend(wait) {
  round.at += 1;
  if (round.at >= round.queue.length) {
    finishRound();
    return;
  }
  stage = 'arrive';
  round.slips = 0;
  round.eaten = 0;
  round.ate = [];
  round.waiting = [];
  round.eating = false;
  round.saidEnough = false;
  round.counted = null;
  if (mode === 'food') layFoods(function(f) { return f.first; });
  round.allDone = false;
  round.wants = round.level.counts ? round.level.counts[Math.floor(Math.random() * round.level.counts.length)] : 1;
  const key = round.queue[round.at];
  subject = { key: key };
  const side = round.at % 2 ? 1 : -1;
  const actor = makeActor(key, false, frontSpot);
  actor.x = land.w / 2 + side * land.w * 0.65;
  actor.shadow = actor.shadowWanted = round.level.shadow ? 1 : 0;
  subject = actor;
  send(actor, frontSpot, {
    time: 1.25, walk: true, steps: true, wait: wait || 0,
    then: function() {
      actor.hops = 1;
      voiceOf(actor);
      if (session.isSessionEnded()) return;
      stage = 'ask';
      hint.reset();
      after(0.6, function() { if (stage === 'ask' && subject === actor && !wrongPause.isResting()) sayQuestion(); });
    }
  });
}

function layFoods(keyOf) {
  choices.forEach(function(f) {
    const key = keyOf(f);
    if (f.key === key && !f.gone) return;
    f.key = key;
    f.gone = false;
    f.pop = 0;
  });
}

function isOnPlate(f) {
  return !f.gone && !f.trip && round.waiting.indexOf(f) < 0;
}

function sayQuestion() {
  const name = ANIMAL_FRIENDS[subject.key].name;
  if (mode === 'homes') say(round.level.shadow ? 'Where does this one live?' : 'Where does the ' + name + ' live?');
  else if (mode === 'food') say(round.wants > 1 ? 'Feed the ' + name + ' ' + FRIEND_NUMBER_WORDS[round.wants] + '!' : 'What does the ' + name + ' eat?');
  else say('Where is the ' + name + '\'s baby?');
}

function showName(word) {
  nameEl.textContent = word;
  nameEl.classList.add('is-shown');
  after(2.1, function() { nameEl.classList.remove('is-shown'); });
}

function cheer(big) {
  if (big) audio.playFanfare();
  else audio.playChime();
  spawnConfetti({ count: big ? 80 : 26, originTop: '45vh', minDistance: big ? 24 : 14, distanceJitter: big ? 48 : 26 });
}

function answer(choice, food) {
  if (stage !== 'ask' || wrongPause.isResting()) return;
  if (!isFriendsAnswer(ANIMAL_FRIENDS, mode, subject.key, choice)) wrong(choice);
  else if (mode === 'food' && round.eaten >= mostBites()) tooFull(food);
  else right(choice, food);
}

function right(choice, food) {
  stage = 'show';
  hint.stop();
  const friend = ANIMAL_FRIENDS[subject.key];
  if (mode === 'homes') goHome(land.homes[choice], friend);
  else if (mode === 'food') eat(food);
  else findBaby(choices.filter(function(a) { return a.key === choice; })[0], friend);
}

function countRight(found, hard) {
  const name = ANIMAL_FRIENDS[subject.key].name;
  const slips = round.slips;
  session.mutateStats(function(stats) {
    stats[found] += 1;
    if (slips) pushUniqueStruggle(stats[hard], name);
  });
}

function goHome(home, friend) {
  const actor = subject;
  const taken = home.here.map(function(a) { return a.slot; });
  actor.slot = friendSlot(taken, friend.home[0] === home.key ? friend.at : null, FRIEND_SLOTS[home.key].length);
  actor.crowd = taken.indexOf(actor.slot) >= 0 ? 9 : 0;
  home.want = 1;
  actor.shadowWanted = 0;
  feel(actor, 'happy', 3.4);
  sound('whoosh');
  send(actor, function() { return slotSpot(home, actor.slot); }, {
    time: 0.95, arc: land.h * 0.13,
    then: function() {
      const about = FRIEND_HOMES[home.key];
      home.here.push(actor);
      subject = null;
      home.want = 0;
      actor.bubble = 0;
      actor.hops = 3;
      LANDINGS[about.lands](actor.x, actor.y - actor.size * 10, home.u * 42);
      throwBits('heart', actor.x, actor.y - actor.size * 90, 4, home.u * 34);
      cheer(false);
      showName(about.word);
      say(round.level.shadow ? friend.name : about.word);
      after(HOME_CHEER_SECONDS, nextFriend);
    }
  });
  countRight('homesFound', 'homesHard');
}

const BITE = { flight: 0.45, munches: 3, munchGap: 0.27, swallowed: 0.85 };
const GULP = { flight: 0.32, munches: 1, munchGap: 0, swallowed: 0.48 };
const LICK_SECONDS = 0.9;
const BURP_SWELL = 0.5;
const FULLER_EACH = 0.6;
const CHEEKS_EACH = 0.18;
const DEEPER_EACH = 0.07;
const TOO_MANY_HOLD = 0.12;
const TOO_MANY_CRY = 0.5;
const TOO_MANY_BEAT = 0.16;
const STUFFED_SECONDS = 60;
const ALL_DONE_SECONDS = 0.9;
const PARTY_BURP_HOLD = 0.3;
const PARTY_BURP_GAP = 0.45;

function eat(food) {
  const actor = subject;
  const about = FRIEND_FOODS[food.key];
  const bite = round.wants > FRIEND_DOTS_MOST || round.eaten >= round.wants || round.waiting.length ? GULP : BITE;
  round.eating = true;
  if (round.eaten === 0) layFoods(function() { return food.key; });
  actor.mouthWanted = 1;
  sendFood(food, function() {
    const m = mouthOf(actor);
    return { x: m.x, y: m.y + actor.size * 6, size: actor.size * 0.42 };
  }, {
    stay: true,
    time: bite.flight,
    then: function() {
      for (let i = 0; i < bite.munches; i++) {
        after(i * bite.munchGap, function() {
          food.bites = (i + 1) / bite.munches * 0.96;
          sound('munch');
          actor.mouthWanted = 0.15;
          after(0.12, function() { actor.mouthWanted = i < bite.munches - 1 ? 0.8 : 0; });
          const m = mouthOf(actor);
          throwBits('drop', m.x, m.y + actor.size * 8, 6, actor.size * 34, about.crumb);
        });
      }
      after(bite.swallowed, function() {
        food.trip = null;
        food.bites = 0;
        food.gone = true;
        if (choices.every(function(f) { return f.gone; })) layFoods(function(f) { return f.key; });
        round.eating = false;
        round.eaten += 1;
        round.ate.push(food);
        fill(actor);
        stage = 'ask';
        audio.playMatchTone();
        say(round.wants === 1 && round.eaten === 1 ? about.word : FRIEND_NUMBER_WORDS[round.eaten] + '!');
        if (round.eaten > round.wants) feel(actor, 'stuffed', STUFFED_SECONDS);
        else feel(actor, 'happy', 0.6);
        hint.reset();
        if (round.eaten === mostBites() || !round.level.number && round.eaten === round.wants) after(0.4, flashEnough);
        eatWaiting();
      });
    }
  });
}

function tooFull(food) {
  sound('pop');
  sendFood(food, null, { time: 0.35, arc: food.size * 30 });
  subject.shake = 0.5;
  flashEnough();
}

function mostBites() {
  return round.wants + FRIEND_TOO_MANY;
}

function fill(actor) {
  const over = Math.max(0, round.eaten - round.wants);
  actor.bellyWanted = Math.min(1, round.eaten / round.wants) + over * FULLER_EACH;
  actor.puffWanted = over * CHEEKS_EACH;
}

function eatWaiting() {
  const food = round.waiting.shift();
  if (!food) {
    if (round.saidEnough) onEnough();
    return;
  }
  const at = food.spot();
  food.x = at.x;
  food.y = at.y;
  food.size = at.size;
  food.pop = 1;
  right(food.key, food);
}

function placeEnough() {
  // It stays through every bite, so that it doesn't blink at her.
  const shown = mode === 'food' && !!subject && round.eaten >= (round.level.number ? 1 : round.wants) && !round.allDone;
  enoughBtn.classList.toggle('is-shown', shown);
  enoughBtn.disabled = !shown || (stage !== 'ask' && !round.eating);
  if (stage === 'burp' || !shown) enoughBtn.classList.remove('is-calling');
  if (!shown) return;
  enoughBtn.style.left = subject.x - subject.size * 92 + 'px';
  enoughBtn.style.top = subject.y - subject.size * (land.wide ? 80 : 30) + 'px';
}

function onEnough() {
  round.saidEnough = round.eating;
  if (stage !== 'ask' || wrongPause.isResting()) return;
  hint.poke();
  if (round.eaten < round.wants) {
    stillHungry();
    return;
  }
  if (round.eaten > round.wants) {
    tooMany();
    return;
  }
  say('All done!');
  round.allDone = true;
  if (round.level.number) countOver();
  else {
    stage = 'show';
    hint.stop();
    fed(subject);
  }
}

// Right: they count it over together before the cheer.
function countOver() {
  const actor = subject;
  stage = 'show';
  hint.stop();
  round.counted = 0;
  const times = countOverSteps(round.wants);
  times.steps.forEach(function(step) {
    after(ALL_DONE_SECONDS + step.at, function() {
      round.counted = step.count;
      audio.playMatchTone();
      say(FRIEND_NUMBER_WORDS[step.count] + '!');
      actor.hops = 1;
    });
  });
  after(ALL_DONE_SECONDS + times.done, function() { fed(actor); });
}

function stillHungry() {
  round.misses += 1;
  round.slips += 1;
  sound('munch');
  subject.shake = 0.5;
  subject.mouthWanted = 1;
  sayQuestion();
}

function burpPitch(key) {
  return key === 'elephant' ? 0.7 : CRITTERS[key].small ? 1.7 : 1.1;
}

function burp(actor, hold, over) {
  const belly = actor.bellyWanted;
  feel(actor, 'stuffed', hold);
  actor.puffWanted = 1;
  actor.mouthWanted = 0;
  actor.bellyWanted += BURP_SWELL;
  after(hold, function() {
    actor.puffWanted = 0;
    actor.mouthWanted = 1;
    actor.bellyWanted = belly;
    feel(actor, 'happy', 1.2);
    sound('burp', burpPitch(actor.key) * (1 - (over || 0) * DEEPER_EACH));
    after(0.4, function() { actor.mouthWanted = 0; });
  });
}

function crumbsOf(food) {
  return FRIEND_FOODS[food.key].crumb;
}

function tooMany() {
  const actor = subject;
  const extra = round.eaten - round.wants;
  stage = 'burp';
  hint.stop();
  round.overfed = true;
  round.waiting = [];
  round.saidEnough = false;
  actor.shake = 0.5;
  burp(actor, TOO_MANY_HOLD, extra);
  after(TOO_MANY_HOLD, function() {
    const m = mouthOf(actor);
    throwBits('drop', m.x, m.y, 16, actor.size * 60, crumbsOf(round.ate[0]));
    settled.forEach(function(a) {
      a.hops = 2;
      feel(a, 'happy', 1.4);
    });
  });
  after(TOO_MANY_HOLD + TOO_MANY_CRY, function() { cryOut(['Too!', 'Many!']); });
  for (let i = 0; i < extra; i++) after(TOO_MANY_HOLD + (i + 1) * TOO_MANY_BEAT, function() { spitOut(actor, i); });
  after(TOO_MANY_HOLD + (extra + 1) * TOO_MANY_BEAT, function() {
    stage = 'ask';
    hint.reset();
    eatWaiting();
  });
}

function spitOut(actor, i) {
  const food = round.ate.pop();
  const m = mouthOf(actor);
  round.eaten -= 1;
  fill(actor);
  const out = Object.assign({}, food, { x: m.x, y: m.y, size: actor.size * 0.42, bites: 0, glow: 0, pop: 1, gone: false });
  flung.push(out);
  sendFood(out, null, {
    time: 0.75, arc: land.h * (0.16 + i % 3 * 0.07), tumble: Math.PI * 4,
    then: function() {
      flung = flung.filter(function(f) { return f !== out; });
      if (food.key === out.key && food.gone) {
        food.gone = false;
        food.pop = 1;
      }
      sound('pop');
    }
  });
}

function fed(actor) {
  countRight('friendsFed', 'foodHard');
  feel(actor, 'happy', 2.6);
  actor.hops = 3;
  throwBits('heart', actor.x, actor.y - actor.size * 100, 5, actor.size * 40);
  cheer(false);
  showName(FRIEND_FOODS[round.ate[0].key].word);
  after(0.3, function() { actor.lickLeft = LICK_SECONDS; });
  after(FED_CHEER_SECONDS, function() { settle([actor]); });
}

function findBaby(baby, friend) {
  const mother = subject;
  choices = choices.filter(function(a) { return a !== baby; });
  settled.push(baby);
  feel(baby, 'happy', 3);
  sound('boing');
  const beside = function() { return { x: mother.x + mother.size * 57, y: mother.y + mother.size * 3, size: mother.size * 0.72 }; };
  send(baby, beside, {
    time: 0.8, arc: land.h * 0.08,
    then: function() {
      feel(mother, 'happy', 2.8);
      mother.tiltWanted = 0.17;
      baby.tiltWanted = -0.2;
      baby.hops = 2;
      sound(baby.key === 'butterfly' ? 'squeak' : friend.voice, 1.5);
      throwBits('heart', mother.x + mother.size * 26, mother.y - mother.size * 80, 9, mother.size * 44);
      cheer(false);
      showName(babyWord(baby.key));
      say(babyWord(baby.key));
      after(HUG_SECONDS, function() { settle([mother, baby]); });
    }
  });
  countRight('babiesFound', 'babiesHard');
}

// Off to the side, where they stay to watch.
function settle(group) {
  const place = round.at;
  group.forEach(function(a, i) {
    if (settled.indexOf(a) < 0) settled.push(a);
    const own = sizeOf(a.key);
    send(a, function() {
      const at = settledSpot(place);
      const pair = group.length > 1;
      return { x: at.x + (pair ? (i ? 27 : -14) * at.size : 0), y: at.y + i * at.size * 2, size: at.size * own * (i ? 0.72 : 1) };
    }, { time: 1.1, walk: true });
  });
  subject = null;
  nextFriend(0.25);
}

function wrong(choice) {
  round.misses += 1;
  round.slips += 1;
  thumbsDown.show();
  audio.playBuzzer();
  if (mode === 'homes') {
    subject.shake = 0.6;
    land.homes[choice].shake = 0.4;
    send(subject, frontSpot, { time: 0.6, wait: 0.35, arc: land.h * 0.05 });
  } else if (mode === 'food') {
    const food = choices.filter(function(f) { return f.key === choice; })[0];
    feel(subject, 'yuck', 2.3);
    subject.shake = 0.7;
    sendFood(food, null, { time: 0.6 });
  } else {
    const baby = choices.filter(function(a) { return a.key === choice; })[0];
    baby.shake = 0.6;
    send(baby, baby.spot, { time: 0.6, wait: 0.35, arc: land.h * 0.05 });
  }
  wrongPause.start(null, function() {
    if (stage !== 'ask') return;
    sayQuestion();
    hint.registerMiss();
  });
}

function flashEnough() {
  enoughBtn.classList.remove('is-calling');
  void enoughBtn.offsetWidth;
  enoughBtn.classList.add('is-calling');
}

function showHint(speak) {
  if (mode === 'food' && round.eaten >= round.wants) {
    if (round.level.number) round.hinted = true;
    flashEnough();
    if (speak) say('All done?');
    return;
  }
  round.hinted = true;
  const friend = ANIMAL_FRIENDS[subject.key];
  if (mode === 'homes') land.homes[friend.home[0]].glow = 1.7;
  else choices.forEach(function(c) {
    if (c.key !== (mode === 'food' ? friend.food[0] : subject.key)) return;
    c.glow = 1.7;
    if (mode === 'babies') c.hops = 2;
  });
  if (speak) sayQuestion();
}

function finishRound() {
  stage = 'party';
  subject = null;
  ladders[mode].recordRound(friendsRoundOutcome(round.misses, round.hinted || round.overfed));
  cheer(true);
  speakText('Hooray! You did it!', { rate: 0.95 });
  const everyone = settled.slice();
  Object.keys(land.homes).forEach(function(key) { land.homes[key].here.forEach(function(a) { everyone.push(a); }); });
  everyone.forEach(function(a, i) {
    after(i * 0.11, function() {
      feel(a, 'happy', 2.6);
      a.hops = 5;
    });
  });
  if (mode === 'homes') {
    // Night falls, the lamps come on and they go to sleep.
    after(1.8, function() { nightWanted = 1; });
    after(3.4, function() {
      sound('snore');
      everyone.forEach(function(a, i) {
        const home = land.homes[Object.keys(land.homes).filter(function(key) { return land.homes[key].here.indexOf(a) >= 0; })[0]];
        if (!home) return;
        const spot = slotSpot(home, a.slot);
        bits.push({ kind: 'zzz', x: spot.x + spot.size * 34, y: spot.y - spot.size * 92, vx: home.u * 5, vy: -home.u * 9, g: 0, r: home.u * 10, age: -i * 0.12, life: 2, spin: 0 });
      });
    });
    after(5.6, function() {
      nightWanted = 0;
      sound('rooster');
    });
    after(6.8, nextRound);
    return;
  }
  if (mode === 'food') {
    everyone.forEach(function(a, i) {
      after(2 + i * PARTY_BURP_GAP, function() { burp(a, PARTY_BURP_HOLD); });
      after(2 + i * PARTY_BURP_GAP + PARTY_BURP_HOLD, function() { a.hops = 1; });
    });
  } else {
    [0.4, 1.4, 2.4].forEach(function(at) {
      after(at, function() { everyone.forEach(function(a) { throwBits('heart', a.x, a.y - a.size * 95, 2, a.size * 50); }); });
    });
  }
  after(5.2, nextRound);
}

// ---- Her finger ------------------------------------------------------------------------------------------

function touches(a, x, y) {
  return Math.abs(x - a.x) < a.size * 52 && y < a.y + a.size * 16 && y > a.y - a.size * 125;
}

function homeAt(x, y) {
  let best = null;
  let near = Infinity;
  Object.keys(land.homes).forEach(function(key) {
    const home = land.homes[key];
    if (Math.abs(x - home.x) > home.u * 58 || y > home.y + home.u * 12 || y < home.y - home.u * 104) return;
    const far = Math.abs(x - home.x) + Math.abs(y - (home.y - home.u * 36));
    if (far < near) {
      near = far;
      best = home;
    }
  });
  return best;
}

function choiceAt(x, y) {
  if (mode === 'babies') return choices.filter(function(c) { return touches(c, x, y); })[0];
  const food = choices.filter(function(c) { return Math.abs(x - c.x) < c.size * 62 && Math.abs(y - c.y) < c.size * 62; })[0];
  return food && food.gone ? choices.find(isOnPlate) : food;
}

function foodOnPlateAt(x, y) {
  return choices.find(function(food) {
    const plate = food.spot();
    return Math.abs(x - plate.x) < plate.size * 62 && Math.abs(y - plate.y) < plate.size * 62;
  });
}

// What is under the thing she is dragging right now.
function dropTarget() {
  if (!drag || !drag.moved) return null;
  if (mode === 'homes') return homeAt(drag.x, drag.y);
  if (drag.actor === subject) return choiceAt(drag.x, drag.y) || null;
  return subject && Math.abs(drag.x - subject.x) < subject.size * 68 && Math.abs(drag.y - (subject.y - subject.size * 52)) < subject.size * 74 ? subject : null;
}

function stepHover() {
  if (mode === 'homes' && stage === 'ask') {
    const over = dropTarget();
    Object.keys(land.homes).forEach(function(key) { land.homes[key].want = land.homes[key] === over ? 1 : 0; });
  }
  if (mode === 'food' && stage === 'ask' && subject && subject.mood !== 'yuck') {
    let near = 0;
    if (drag && drag.food && drag.moved) {
      const m = mouthOf(subject);
      const far = Math.sqrt((drag.x - m.x) * (drag.x - m.x) + (drag.y - m.y) * (drag.y - m.y));
      near = Math.max(0, Math.min(1, 1.5 - far / (subject.size * 100)));
    }
    subject.mouthWanted = near;
  }
}

function poke(a) {
  a.hops = 1;
  feel(a, 'happy', 0.8);
  voiceOf(a);
}

function letGo(was) {
  if (was.food) sendFood(was.food, null, { time: 0.4 });
  else if (was.actor) send(was.actor, was.actor.spot, { time: 0.45, arc: 10 });
}

function onDown(event) {
  if (session.isSessionEnded()) return;
  if (drag) letGo(drag);
  const p = board.at(event);
  const resting = wrongPause.isResting();
  const ready = stage === 'ask' && !resting;
  drag = { id: event.pointerId, x: p.x, y: p.y, fromX: p.x, fromY: p.y, moved: false, actor: null, food: null, ready: ready, resting: resting };
  if (ready) {
    const choice = mode === 'homes' ? null : choiceAt(p.x, p.y);
    if (choice) {
      if (mode === 'food') drag.food = choice;
      else drag.actor = choice;
      choice.trip = null;
      sound('pop');
    } else if (subject && touches(subject, p.x, p.y)) {
      drag.actor = subject;
      sound('pop');
    }
    hint.poke();
  }
  try { canvasEl.setPointerCapture(event.pointerId); } catch (_) {}
}

function onMove(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const p = board.at(event);
  drag.x = p.x;
  drag.y = p.y;
  if (!drag.moved && Math.abs(p.x - drag.fromX) + Math.abs(p.y - drag.fromY) > TAP_PX) drag.moved = true;
}

function onUp(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const was = drag;
  const target = event.type === 'pointercancel' ? null : dropTarget();
  drag = null;
  const carried = was.actor || was.food;
  if (!carried) {
    tapped(was);
    return;
  }
  hint.poke();
  if (!was.moved) {
    if (was.actor && was.actor === subject) {
      poke(subject);
      after(0.8, function() { if (stage === 'ask' && !wrongPause.isResting()) sayQuestion(); });
    } else {
      answer(carried.key, carried);
    }
    return;
  }
  // Let go of: back it goes, unless this turns out to be the answer.
  letGo(was);
  if (target) answer(target === subject ? carried.key : target.key, target === subject ? carried : target);
}

function mayNameIt() {
  return stage === 'arrive' || (stage === 'show' && !round.level.number);
}

function touchHome(home) {
  sound('pop');
  home.want = 1;
  after(0.5, function() { home.want = 0; });
  if (mayNameIt()) say(FRIEND_HOMES[home.key].word);
}

function touchFood(food) {
  if ((round.eating || stage === 'burp') && isFriendsAnswer(ANIMAL_FRIENDS, 'food', subject.key, food.key)) {
    sound('pop');
    const piece = isOnPlate(food) ? food : choices.find(isOnPlate);
    if (piece && round.eaten + (round.eating ? 1 : 0) + round.waiting.length < mostBites()) round.waiting.push(piece);
    return;
  }
  if (food.trip || food.gone) return;
  sound('pop');
  sendFood(food, null, { time: 0.35, arc: food.size * 30 });
  if (mayNameIt()) say(FRIEND_FOODS[food.key].word);
}

function tapped(was) {
  if (was.resting) return;
  if (mode === 'homes') {
    const home = homeAt(was.x, was.y);
    if (!home) {
      if (subject && touches(subject, was.x, was.y)) poke(subject);
      else touchYard(was.x, was.y);
      return;
    }
    if (was.ready && subject) {
      answer(home.key);
      return;
    }
    const lives = home.here.filter(function(a) { return touches(Object.assign({}, a, slotSpot(home, a.slot)), was.x, was.y); })[0];
    if (lives) poke(lives);
    else touchHome(home);
    return;
  }
  const food = mode === 'food' && foodOnPlateAt(was.fromX, was.fromY);
  if (food) {
    touchFood(food);
    return;
  }
  const choice = mode === 'babies' && choiceAt(was.fromX, was.fromY);
  const friend = choice || settled.concat(subject ? [subject] : []).filter(function(a) { return touches(a, was.x, was.y); })[0];
  if (friend) poke(friend);
  else touchYard(was.x, was.y);
}

// ---- Coming and going --------------------------------------------------------------------------------------

function stopFriends() {
  timers.forEach(clearTimeout);
  timers = [];
  hint.stop();
  wrongPause.stop();
  thumbsDown.hide();
  cancelSpeech();
  nameEl.classList.remove('is-shown');
  drag = null;
  subject = null;
  stage = 'idle';
  enoughBtn.classList.remove('is-shown');
  board.stop();
}

function setMode(next) {
  stopFriends();
  mode = next;
  rememberSessionMode(FRIENDS_SESSION_KEY, mode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) {
    if (mode === 'homes') stats.usedHomes = true;
    else if (mode === 'food') stats.usedFood = true;
    else stats.usedBabies = true;
  });
  settled = [];
  leaving = [];
  choices = [];
  flung = [];
  bits = [];
  night = nightWanted = 0;
  Object.keys(land.homes).forEach(function(key) { land.homes[key].here = []; });
  board.start();
  newRound();
}

function startFriends() {
  if (session.isSessionEnded()) return;
  const was = readSessionMode(FRIENDS_SESSION_KEY, 'food');
  setMode(GAMES.indexOf(was) >= 0 ? was : 'homes');
}

canvasEl.addEventListener('pointerdown', onDown);
enoughBtn.addEventListener('click', function() {
  onEnough();
  enoughBtn.blur();
});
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
  stop: stopFriends,
  start: startFriends,
  onResume: startFriends
});
