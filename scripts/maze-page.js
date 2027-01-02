const stageEl = document.getElementById('maze-stage');
const fieldEl = document.getElementById('maze-field');
const pickerEl = document.getElementById('who-picker');
const pickerCardsEl = document.getElementById('who-cards');
const whoBtn = document.getElementById('who-btn');
const whoBtnImg = document.getElementById('who-btn-img');

const MAZE_SESSION_KEY = 'ariaMazeSession';
const MAZE_LADDER_KEY = 'ariaMazeLadder';
const PICTURES = GARDEN_PICTURES;
const CONFETTI_HEX = ['#558b2f', '#9ccc65', '#ffca28', '#e53935', '#1e88e5', '#8e24aa', '#ff9800', '#26c6da'];
const BUMP_MS = 420;
const STEP_SOUND_MS = 340;
const PIECE_ANIMATIONS = ['is-hopping', 'is-bumping', 'is-cheering'];

let avatar = loadGardenAvatar();
let board = null;
let pos = null;
let facing = 'right';
let friend = null;
let youEl = null;
let friendEl = null;
let sparkleEl = null;
let thingEls = {};
let tile = 0;
let locked = false;
let walk = null;
let bumps = 0;
let hinted = false;
let lastTap = 'none';
let bumpStreak = 0;
let lastBoardKey = null;
let lastFriendKey = null;
let boardSerial = 0;
let moveTimer = null;
let introTimer = null;
let cheerTimer = null;
let nextTimer = null;
let pickerTimer = null;
let walkFrame = null;

const ladder = createLadderProgression({
  storageKey: MAZE_LADDER_KEY,
  rungs: MAZE_LEVELS.length,
  promoteAfter: 2,
  demoteAfter: 2
});

function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

function renderSummary(boardEl, stats) {
  if (!stats.mazeFriends) return;
  const body = createIntroBody('You walked to ' + plural(stats.mazeFriends, 'friend') + '!');
  // For the grown-up: how the boards change, which she is never told.
  appendBodyNote(body, 'Now on boards with ' + MAZE_LEVELS[ladder.getRung()].about + '. ' +
    'She walks in a straight line to wherever she taps, and stops with a bump at a hedge or pond in the way' +
    (stats.bumps ? ' (' + plural(stats.bumps, 'bump') + ' today)' : '') + '. ' +
    'Two tidy boards in a row move her up, where she bumped no more than twice; two messy boards in a row move her back' +
    (stats.mazeBoardsMissed ? ' (' + stats.mazeBoardsMissed + ' messy today)' : '') + '. ' +
    'A board she finishes only after the sparkle hint shows leaves her where she is.');
  appendScoreSection(boardEl, { icon: '🌳', title: 'Garden Maze', body: body });
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: MAZE_SESSION_KEY,
  statsKey: 'ariaMazeStats',
  defaultStats: createMazeStats,
  normalizeStats: normalizeMazeStats,
  stopGame: stopMazeGame,
  renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const hint = createHintNudge({
  onFlash: function(speak) {
    hinted = true;
    showSparkle();
    if (speak) speakText('Tap the sparkle!', { rate: 0.9 });
  },
  isActive: function() {
    return board != null && !locked && walk == null && pickerEl.hidden && !session.isSessionEnded();
  }
});

function clearMazeTimers() {
  [moveTimer, introTimer, cheerTimer, nextTimer, pickerTimer].forEach(function(timer) {
    if (timer != null) clearTimeout(timer);
  });
  if (walkFrame != null) cancelAnimationFrame(walkFrame);
  walkFrame = null;
  walk = null;
  moveTimer = null;
  introTimer = null;
  cheerTimer = null;
  nextTimer = null;
  pickerTimer = null;
}

function layoutField() {
  const width = stageEl.clientWidth * 0.94;
  const height = stageEl.clientHeight * 0.92;
  tile = Math.floor(Math.min(width / board.cols, height / board.rows, 220));
  fieldEl.style.setProperty('--tile', tile + 'px');
  fieldEl.style.width = (tile * board.cols) + 'px';
  fieldEl.style.height = (tile * board.rows) + 'px';
}

function placeAt(el, at) {
  el.style.setProperty('--r', String(at.r));
  el.style.setProperty('--c', String(at.c));
}

function placePoint(el, point) {
  el.style.setProperty('--x', point.x.toFixed(4));
  el.style.setProperty('--y', point.y.toFixed(4));
}

function thingAt(r, c) {
  return r >= 0 && r < board.rows && c >= 0 && c < board.cols ? board.cells[r][c] : '';
}

// A hedge tile reaches into a hedge beside it, so two or more in a row grow
// into one long clipped hedge instead of a row of bushes.
function addThing(thing, at) {
  const el = document.createElement('div');
  el.className = 'maze-thing maze-' + thing;
  el.setAttribute('aria-hidden', 'true');
  placeAt(el, at);
  if (thing === 'hedge') {
    [['up', -1, 0], ['down', 1, 0], ['left', 0, -1], ['right', 0, 1]].forEach(function(side) {
      if (thingAt(at.r + side[1], at.c + side[2]) === 'hedge') el.classList.add('joins-' + side[0]);
    });
    const top = document.createElement('span');
    top.className = 'maze-hedge__top';
    el.appendChild(top);
  } else if (thing === 'pond') {
    const pad = document.createElement('span');
    pad.className = 'maze-pond__pad';
    el.appendChild(pad);
  }
  fieldEl.appendChild(el);
  thingEls[at.r + ',' + at.c] = el;
}

// A few daisies on the open grass, so the garden doesn't read as a board of
// squares. They are flat and small, and nothing to walk round.
function addFlowers() {
  const open = [];
  board.cells.forEach(function(row, r) {
    row.forEach(function(thing, c) {
      if (thing || (r === board.start.r && c === board.start.c) || (r === board.goal.r && c === board.goal.c)) return;
      if (thingAt(r - 1, c) || thingAt(r + 1, c) || thingAt(r, c - 1) || thingAt(r, c + 1)) return;
      open.push({ r: r, c: c });
    });
  });
  const count = Math.min(open.length, Math.round(board.rows * board.cols / 7));
  for (let i = 0; i < count; i++) {
    const cell = open.splice(Math.floor(Math.random() * open.length), 1)[0];
    const flower = document.createElement('span');
    flower.className = 'maze-flower' + (Math.random() < 0.4 ? ' maze-flower--pink' : '');
    flower.setAttribute('aria-hidden', 'true');
    placePoint(flower, { x: cell.c + 0.2 + Math.random() * 0.6, y: cell.r + 0.2 + Math.random() * 0.6 });
    fieldEl.appendChild(flower);
  }
}

function makePiece(picture, className, label) {
  const piece = document.createElement('div');
  piece.className = 'maze-piece ' + className;
  piece.style.setProperty('--feet', String(picture.feet));
  const body = document.createElement('div');
  body.className = 'maze-piece__body';
  const img = document.createElement('img');
  img.src = PICTURES + picture.img;
  img.alt = '';
  img.decoding = 'async';
  body.appendChild(img);
  SEASON.wear(body, picture.key);
  piece.appendChild(body);
  piece.setAttribute('aria-label', label);
  fieldEl.appendChild(piece);
  return piece;
}

// Whoever stands lower on the screen is nearer, so is drawn in front.
function placeYou() {
  placePoint(youEl, pos);
  youEl.style.setProperty('--flip', facing === 'left' ? '-1' : '1');
  youEl.style.zIndex = pos.y >= board.goal.r + 0.5 ? '5' : '3';
}

function renderBoard() {
  fieldEl.innerHTML = '';
  thingEls = {};
  addFlowers();
  board.cells.forEach(function(row, r) {
    row.forEach(function(thing, c) {
      if (thing) addThing(thing, { r: r, c: c });
    });
  });

  sparkleEl = document.createElement('div');
  sparkleEl.className = 'maze-sparkle';
  sparkleEl.setAttribute('aria-hidden', 'true');
  fieldEl.appendChild(sparkleEl);

  friendEl = makePiece(friend, 'maze-piece--friend', friend.key);
  placePoint(friendEl, mazeCellCenter(board.goal));
  friendEl.style.setProperty('--flip', friend.facesFront || board.goal.c >= board.start.c ? '-1' : '1');

  youEl = makePiece(avatar, 'maze-piece--you', 'You, the ' + avatar.name);
  placeYou();

  layoutField();
}

function playPieceAnimation(el, className) {
  PIECE_ANIMATIONS.forEach(function(name) { el.classList.remove(name); });
  void el.offsetWidth;
  el.classList.add(className);
}

function replayClass(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

// The hint: a sparkle on the grass at a good spot to tap next.
function showSparkle() {
  const spot = mazeHintSpot(board, pos);
  if (!spot) return;
  placePoint(sparkleEl, spot);
  replayClass(sparkleEl, 'is-glowing');
}

function hideSparkle() {
  if (sparkleEl) sparkleEl.classList.remove('is-glowing');
}

function sayIntro(line, greet) {
  if (introTimer != null) clearTimeout(introTimer);
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (session.isSessionEnded()) return;
    if (greet) {
      playPieceAnimation(youEl, 'is-hopping');
      speakText("That's you!", { rate: 0.9 });
      speakText(line, { rate: 0.9, queue: true });
    } else {
      speakText(line, { rate: 0.9 });
    }
  }, 360);
}

function dropIntro() {
  if (introTimer != null) {
    clearTimeout(introTimer);
    introTimer = null;
  }
}

function dealMazeBoard(greet) {
  clearMazeTimers();
  boardSerial += 1;
  const tall = stageEl.clientHeight > stageEl.clientWidth;
  board = buildMazeBoard(ladder.getRung(), Math.random, lastBoardKey, tall);
  lastBoardKey = board.key;
  friend = pickGardenFriend(avatar, lastFriendKey);
  lastFriendKey = friend.key;
  pos = mazeCellCenter(board.start);
  facing = board.goal.c < board.start.c ? 'left' : 'right';
  bumps = 0;
  hinted = false;
  lastTap = 'none';
  bumpStreak = 0;
  locked = false;
  renderBoard();
  sayIntro('Walk to the ' + friend.key + '!', greet);
  hint.reset(mazeHintWaitMs(lastTap));
}

function spawnFriendConfetti() {
  const rect = friendEl.getBoundingClientRect();
  spawnConfetti({
    colors: CONFETTI_HEX,
    count: 80,
    originLeft: ((rect.left + rect.width / 2) / window.innerWidth) * 100 + 'vw',
    originTop: ((rect.top + rect.height / 2) / window.innerHeight) * 100 + 'vh',
    minDistance: 30,
    distanceJitter: 50,
    minDuration: 1.0,
    durationJitter: 0.8
  });
}

function finishMazeBoard() {
  locked = true;
  hint.stop();
  hideSparkle();
  const outcome = mazeBoardOutcome(bumps, hinted);
  ladder.recordRound(outcome);
  session.mutateStats(function(stats) {
    stats.mazeFriends += 1;
    if (outcome === 'missed') stats.mazeBoardsMissed += 1;
  });

  playPieceAnimation(youEl, 'is-cheering');
  playPieceAnimation(friendEl, 'is-cheering');
  spawnFriendConfetti();
  audio.playFanfare();
  cancelSpeech();
  cheerTimer = window.setTimeout(function() {
    cheerTimer = null;
    if (!session.isSessionEnded()) speakText('Hooray! You did it!', { rate: 0.95 });
  }, 240);
  const serial = boardSerial;
  nextTimer = window.setTimeout(function() {
    nextTimer = null;
    if (serial === boardSerial && !session.endsHere()) dealMazeBoard(false);
  }, 2600);
}

// She leans into whatever stopped her, and it rustles or ripples.
function bumpInto(result, dx, dy, blocker) {
  const length = Math.hypot(dx, dy) || 1;
  youEl.style.setProperty('--bx', (dx / length).toFixed(3));
  youEl.style.setProperty('--by', (dy / length).toFixed(3));
  playPieceAnimation(youEl, 'is-bumping');
  audio.playBump();
  const thingEl = blocker && thingEls[blocker.r + ',' + blocker.c];
  if (thingEl) replayClass(thingEl, 'is-bumped');
}

// A walk ended. A bump counts against the board; a walk that got somewhere
// lets the spoken hint wait longer.
function noteWalk(bumped) {
  if (bumped) {
    bumps += 1;
    bumpStreak += 1;
    lastTap = 'nowhere';
    if (bumpStreak >= MAZE_STUCK_BUMPS) showSparkle();
  } else {
    bumpStreak = 0;
    lastTap = 'progress';
  }
  hint.reset(mazeHintWaitMs(lastTap));
}

function quietForHerTap() {
  dropIntro();
  cancelSpeech();
}

function canTap() {
  return board != null && !locked && pickerEl.hidden && !session.isSessionEnded();
}

function showTapMark(point) {
  const mark = document.createElement('span');
  mark.className = 'maze-tap-mark';
  placePoint(mark, point);
  mark.setAttribute('aria-hidden', 'true');
  fieldEl.appendChild(mark);
  window.setTimeout(function() { mark.remove(); }, 500);
}

function endWalk() {
  const done = walk;
  walk = null;
  walkFrame = null;
  pos = done.to;
  youEl.classList.remove('is-walking');
  placeYou();

  if (done.result === 'friend') {
    facing = board.goal.c + 0.5 < pos.x ? 'left' : 'right';
    placeYou();
    finishMazeBoard();
    return;
  }
  if (done.result === 'arrive') {
    noteWalk(false);
    return;
  }
  bumpInto(done.result, done.dx, done.dy, done.blocker);
  session.mutateStats(function(stats) { stats.bumps += 1; });
  noteWalk(true);
  const serial = boardSerial;
  locked = true;
  moveTimer = window.setTimeout(function() {
    moveTimer = null;
    if (serial === boardSerial) locked = false;
  }, BUMP_MS);
}

function walkTick(now) {
  if (!walk) return;
  const t = Math.min(1, (now - walk.startedAt) / walk.ms);
  pos = { x: walk.from.x + (walk.to.x - walk.from.x) * t, y: walk.from.y + (walk.to.y - walk.from.y) * t };
  placeYou();
  if (now - walk.soundAt >= STEP_SOUND_MS) {
    walk.soundAt = now;
    audio.playStep();
  }
  if (t >= 1) {
    endWalk();
    return;
  }
  walkFrame = requestAnimationFrame(walkTick);
}

// She sets off in a straight line toward the spot. A new tap while she is
// walking turns her toward the new spot from wherever she has got to.
function walkToward(target) {
  haltWalk();
  const planned = mazeWalk(board, pos, target);
  if (planned.result === 'none') return;
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  if (Math.abs(dx) > 0.05) facing = dx < 0 ? 'left' : 'right';
  hint.stop();
  hideSparkle();
  const now = performance.now();
  walk = {
    from: pos,
    to: planned.to,
    result: planned.result,
    blocker: planned.blocker,
    dx: dx,
    dy: dy,
    startedAt: now,
    soundAt: now - STEP_SOUND_MS,
    ms: (mazeDistance(pos, planned.to) / MAZE_WALK_SPEED) * 1000
  };
  PIECE_ANIMATIONS.forEach(function(name) { youEl.classList.remove(name); });
  youEl.classList.add('is-walking');
  if (walk.ms < 16) {
    endWalk();
    return;
  }
  walkFrame = requestAnimationFrame(walkTick);
}

function onStageTap(event) {
  if (!canTap()) return;
  quietForHerTap();
  const fieldRect = fieldEl.getBoundingClientRect();
  const point = friendEl.contains(event.target) ? mazeCellCenter(board.goal) : {
    x: (event.clientX - fieldRect.left) / tile,
    y: (event.clientY - fieldRect.top) / tile
  };
  showTapMark(mazeClampPoint(board, point));
  walkToward(point);
}

function renderPickerCards() {
  pickerCardsEl.innerHTML = '';
  AVATARS.forEach(function(choice) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'who-card' + (avatar && avatar.key === choice.key ? ' is-picked' : '');
    card.setAttribute('aria-label', choice.name);
    const img = document.createElement('img');
    img.src = PICTURES + choice.img;
    img.alt = '';
    const name = document.createElement('span');
    name.className = 'picture-card__name';
    name.textContent = choice.name;
    card.appendChild(SEASON.wearOn(img, choice.key));
    card.appendChild(name);
    card.addEventListener('click', function() { onPickAvatar(choice, card); });
    pickerCardsEl.appendChild(card);
  });
}

// She stops where she is, partway or not.
function haltWalk() {
  if (walkFrame != null) cancelAnimationFrame(walkFrame);
  walkFrame = null;
  walk = null;
  if (youEl) youEl.classList.remove('is-walking');
}

function openPicker() {
  haltWalk();
  hint.stop();
  dropIntro();
  renderPickerCards();
  pickerEl.hidden = false;
  cancelSpeech();
  introTimer = window.setTimeout(function() {
    introTimer = null;
    if (!session.isSessionEnded()) speakText('Who do you want to be?', { rate: 0.9 });
  }, 360);
}

function syncWhoButton() {
  whoBtn.hidden = avatar == null;
  if (avatar) whoBtnImg.src = PICTURES + avatar.img;
}

function onPickAvatar(choice, card) {
  if (pickerTimer != null || session.isSessionEnded()) return;
  pickerCardsEl.querySelectorAll('.who-card').forEach(function(el) { el.classList.remove('is-picked'); });
  card.classList.add('is-picked');
  dropIntro();
  speakText(choice.name, { rate: 0.9 });
  const firstPick = avatar == null;
  avatar = choice;
  saveGardenAvatar(choice);
  syncWhoButton();
  pickerTimer = window.setTimeout(function() {
    pickerTimer = null;
    pickerEl.hidden = true;
    if (firstPick || board == null) {
      dealMazeBoard(true);
      return;
    }
    if (friend.key === avatar.key) {
      dealMazeBoard(true);
      return;
    }
    renderBoard();
    hint.reset(mazeHintWaitMs(lastTap));
    playPieceAnimation(youEl, 'is-hopping');
    speakText("That's you!", { rate: 0.9 });
  }, 700);
}

function stopMazeGame() {
  boardSerial += 1;
  clearMazeTimers();
  hint.stop();
  cancelSpeech();
  locked = false;
}

function startMaze() {
  if (session.isSessionEnded()) return;
  stopMazeGame();
  board = null;
  if (avatar == null) {
    fieldEl.innerHTML = '';
    openPicker();
    return;
  }
  pickerEl.hidden = true;
  dealMazeBoard(false);
}

stageEl.addEventListener('click', onStageTap);

whoBtn.addEventListener('click', function() {
  if (session.isSessionEnded() || !pickerEl.hidden) return;
  openPicker();
  whoBtn.blur();
});

new ResizeObserver(function() {
  if (board) layoutField();
}).observe(stageEl);

syncWhoButton();

initGamePage({
  session: session,
  stop: stopMazeGame,
  start: startMaze,
  onResume: startMaze
});
