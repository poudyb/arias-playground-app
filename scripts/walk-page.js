const modeBtns = document.querySelectorAll('.mode-btn');
const rowEl = document.getElementById('walk-row');
const pickerEl = document.getElementById('who-picker');
const pickerCardsEl = document.getElementById('who-cards');
const whoBtn = document.getElementById('who-btn');
const whoBtnImg = document.getElementById('who-btn-img');
const actionBtns = {};
document.querySelectorAll('.walk-btn').forEach(function(btn) {
  actionBtns[btn.dataset.action] = btn;
});

const WALK_SESSION_KEY = 'ariaWalkSession';
const WALK_LADDER_KEY = 'ariaWalkLadder';
const PICTURES = GARDEN_PICTURES;
const CONFETTI_HEX = ['#558b2f', '#9ccc65', '#ffca28', '#e53935', '#1e88e5', '#8e24aa', '#ff9800', '#26c6da'];

const MOVE_MS = { step: 380, over: 620, onto: 620, up: 620, drop: 620, climb: 800, teeter: 480, hop: 500, blocked: 420, edge: 420, meet: 420 };
const CLIMB_STEP_MS = 200;
const PIECE_ANIMATIONS = ['is-stepping', 'is-jumping', 'is-hopping', 'is-bumping', 'is-teetering', 'is-clambering', 'is-dropping', 'is-cheering', 'shake'];

let mode = null;
let avatar = loadGardenAvatar();
let board = null;
let state = null;
let friend = null;
let youEl = null;
let friendEl = null;
let other = null;
let otherEl = null;
let telling = false;
let locked = false;
let nextPress = null;
let wasted = 0;
let hinted = false;
let lastPress = 'none';
let nowhereStreak = 0;
let lastBoardKey = null;
let lastFriendKey = null;
let boardSerial = 0;
let moveTimer = null;
let climbTimer = null;
let introTimer = null;
let cheerTimer = null;
let nextTimer = null;
let pickerTimer = null;

const ladder = createLadderProgression({
  storageKey: WALK_LADDER_KEY,
  rungs: WALK_LEVELS.length,
  promoteAfter: 1,
  demoteAfter: 2
});

function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

function freePlaySummary(stats) {
  return 'You took ' + plural(stats.freeSteps, 'step') + ' and jumped ' + plural(stats.freeJumps, 'time') + '!';
}

function walkSummary(stats) {
  const body = createIntroBody('You walked to ' + plural(stats.walkFriends, 'friend') + '!');
  // For the grown-up: how the boards change, which she is never told.
  appendBodyNote(body, 'Now on boards with ' + WALK_LEVELS[ladder.getRung()].about + '. ' +
    'A board where no more than one press went nowhere moves her up; two messy boards in a row move her back' +
    (stats.walkBoardsMissed ? ' (' + stats.walkBoardsMissed + ' messy today)' : '') + '. ' +
    'A tap on the friend counts as a press that went nowhere' +
    (stats.friendTaps ? ' (' + stats.friendTaps + ' today)' : '') + '. ' +
    'A board she finishes only after the hint shows leaves her where she is.');
  return body;
}

function renderSummary(boardEl, stats) {
  if (stats.freeSteps || stats.freeJumps) {
    appendScoreSection(boardEl, { icon: '🌳', title: 'Free Play', body: freePlaySummary(stats) });
  }
  if (stats.walkFriends) {
    appendScoreSection(boardEl, { icon: '🐾', title: 'Walk It', body: walkSummary(stats) });
  }
  cancelSpeech();
}

const session = createTimedSession({
  sessionKey: WALK_SESSION_KEY,
  statsKey: 'ariaWalkStats',
  defaultStats: createWalkStats,
  normalizeStats: normalizeWalkStats,
  stopGame: stopWalkGame,
  renderSummary
});

const audio = createAudioFeedback();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

const hint = createHintNudge({
  onFlash: function(speak) {
    hinted = true;
    const action = walkPlan(board, state).firstAction;
    flashHintEl(actionBtns[action]);
    if (speak) speakText(hintLine(action), { rate: 0.9 });
  },
  isActive: function() {
    return mode === 'walk' && board != null && !locked && pickerEl.hidden && !session.isSessionEnded();
  }
});

function hintLine(action) {
  if (other && action !== 'jump') return friendLine();
  if (action !== 'jump') return 'Tap the arrow to walk!';
  const result = walkMove(board, state, 'jump').result;
  switch (result) {
    case 'climb':
      return 'Climb up!';
    case 'onto':
    case 'up':
      return 'Jump up!';
    case 'over':
      return 'Jump over it!';
    default:
      throw new Error('No hint for a jump that ends in: ' + result);
  }
}

function friendLine() {
  return 'Walk to the ' + friend.key + '!';
}

function clearWalkTimers() {
  telling = false;
  nextPress = null;
  [moveTimer, climbTimer, introTimer, cheerTimer, nextTimer, pickerTimer].forEach(function(timer) {
    if (timer != null) clearTimeout(timer);
  });
  moveTimer = null;
  climbTimer = null;
  introTimer = null;
  cheerTimer = null;
  nextTimer = null;
  pickerTimer = null;
}

function layoutRow() {
  const width = rowEl.clientWidth;
  const height = rowEl.clientHeight;
  const slot = width / board.things.length;
  const highest = board.floors ? Math.max.apply(null, board.floors.flat()) : 0;
  const rise = board.floors && board.ladders.length > 0 ? 1.4 : 1.12;
  const sprite = Math.min(slot * 1.2, height * 0.46, 240, height * 0.88 / (highest * rise + 1.05));
  rowEl.style.setProperty('--rise', (sprite * rise) + 'px');
  rowEl.style.setProperty('--slot', slot + 'px');
  rowEl.style.setProperty('--sprite', sprite + 'px');
  rowEl.style.setProperty('--stump', (sprite * 0.42) + 'px');
}

function addThing(className, pos, tag) {
  const el = document.createElement(tag || 'div');
  el.className = className;
  el.style.setProperty('--at', String(pos));
  el.setAttribute('aria-hidden', 'true');
  rowEl.appendChild(el);
  return el;
}

function makePiece(picture, className, label) {
  const piece = document.createElement('div');
  piece.className = 'walk-piece ' + className;
  piece.style.setProperty('--feet', String(picture.feet));
  const body = document.createElement('div');
  body.className = 'walk-piece__body';
  const img = document.createElement('img');
  img.src = PICTURES + picture.img;
  img.alt = '';
  img.decoding = 'async';
  body.appendChild(img);
  SEASON.wear(body, picture.key);
  piece.appendChild(body);
  piece.setAttribute('aria-label', label);
  rowEl.appendChild(piece);
  return piece;
}

function liftAt(pos, level) {
  if (level) return 'calc(var(--rise) * ' + level + ')';
  return board.things[pos] === 'stump' ? 'var(--stump)' : '0px';
}

function placePiece(el, pos, level, facing, facesFront) {
  el.style.setProperty('--at', String(pos));
  el.style.setProperty('--lift', liftAt(pos, level));
  el.style.setProperty('--flip', facesFront || facing === 'right' ? '1' : '-1');
  el.style.setProperty('--dir', facing === 'left' ? '-1' : '1');
}

function playPieceAnimation(el, className) {
  PIECE_ANIMATIONS.forEach(function(name) { el.classList.remove(name); });
  void el.offsetWidth;
  el.classList.add(className);
}

function renderBoard() {
  rowEl.innerHTML = '';
  layoutRow();
  if (board.floors) drawPlatforms();
  board.things.forEach(function(thing, pos) {
    switch (thing) {
      case '':
        addThing('walk-stone', pos);
        break;
      case 'rock':
        addThing('walk-rock', pos);
        break;
      case 'log': {
        const log = addThing('walk-log', pos, 'img');
        log.src = PICTURES + 'log.webp';
        log.alt = '';
        break;
      }
      case 'stump':
        addThing('walk-stump', pos);
        break;
      default:
        throw new Error('Unknown walk thing: ' + thing);
    }
  });

  friendEl = null;
  otherEl = null;
  if (other) {
    otherEl = makePiece(other, 'walk-piece--friend', other.key);
    placePiece(otherEl, board.other, 0, board.other > board.start ? 'left' : 'right', other.facesFront);
    otherEl.addEventListener('click', onOtherTap);
  }
  if (friend) {
    friendEl = makePiece(friend, 'walk-piece--friend', friend.key);
    placePiece(friendEl, board.goal, board.goalLevel, board.goal > board.start ? 'left' : 'right', friend.facesFront);
    friendEl.addEventListener('click', onFriendTap);
  }

  youEl = makePiece(avatar, 'walk-piece--you', 'You, the ' + avatar.name);
  placePiece(youEl, state.pos, state.level, state.facing, false);
  leanAtBrink();

  Object.keys(actionBtns).forEach(function(action) {
    actionBtns[action].classList.toggle('is-absent', !board.buttons.includes(action));
  });

}

function drawPlatforms() {
  board.ladders.forEach(function(ladder) {
    addThing('walk-ladder', ladder[0]).style.setProperty('--level', String(ladder[1]));
  });
  board.floors.forEach(function(floors, pos) {
    floors.filter(function(level) { return level > 0; }).forEach(function(level) {
      const goesOn = function(at) { return board.floors[at] != null && board.floors[at].includes(level); };
      const ledge = addThing('walk-ledge', pos);
      ledge.style.setProperty('--level', String(level));
      ledge.classList.toggle('is-left', !goesOn(pos - 1));
      ledge.classList.toggle('is-right', !goesOn(pos + 1));
      addThing('walk-stone', pos).style.setProperty('--level', String(level));
    });
  });
}

function leanAtBrink() {
  const lean = state.facing === 'left' ? -0.3 : 0.3;
  youEl.style.setProperty('--nudge', state.brink ? 'calc(var(--slot) * ' + lean + ')' : '0px');
}

function playClimbSteps(left) {
  audio.playStep();
  climbTimer = left === 1 ? null : window.setTimeout(function() { playClimbSteps(left - 1); }, CLIMB_STEP_MS);
}

function pickFriend() {
  const pick = pickGardenFriend(avatar, lastFriendKey);
  lastFriendKey = pick.key;
  return pick;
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
    } else if (other) {
      speakSequence([line], { rates: [0.9], onEnd: function() { telling = false; } });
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

function dealWalkBoard(greet) {
  clearWalkTimers();
  boardSerial += 1;
  board = buildWalkBoard(ladder.getRung(), Math.random, lastBoardKey);
  lastBoardKey = board.key;
  friend = pickFriend();
  other = board.other === -1 ? null : pickGardenFriend(avatar, friend.key);
  state = walkStartState(board);
  wasted = 0;
  hinted = false;
  lastPress = 'none';
  nowhereStreak = 0;
  locked = false;
  renderBoard();
  telling = other != null;
  sayIntro(friendLine(), greet && !other);
  hint.reset(walkHintWaitMs(lastPress));
}

function enterFreeGarden(greet) {
  clearWalkTimers();
  boardSerial += 1;
  board = buildFreeGarden();
  friend = null;
  other = null;
  state = walkStartState(board);
  locked = false;
  renderBoard();
  if (greet) playPieceAnimation(youEl, 'is-hopping');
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

function finishWalkBoard() {
  locked = true;
  hint.stop();
  const outcome = walkBoardOutcome(wasted, hinted);
  ladder.recordRound(outcome);
  session.mutateStats(function(stats) {
    stats.walkFriends += 1;
    if (outcome === 'missed') stats.walkBoardsMissed += 1;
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
    if (serial === boardSerial && !session.endsHere()) dealWalkBoard(false);
  }, 2600);
}

// Arriving on the friend's stone, she stops just in front of it and the friend
// leans back a little, so the two stand together instead of on top of each other.
function standBeside(approach) {
  youEl.style.setProperty('--nudge', 'calc(var(--sprite) * ' + (-0.36 * approach) + ')');
  friendEl.style.setProperty('--nudge', 'calc(var(--sprite) * ' + (0.12 * approach) + ')');
}

function showMove(result) {
  const airborne = ['over', 'onto', 'up', 'drop'].includes(result);
  youEl.classList.toggle('is-climbing', result === 'climb');
  youEl.classList.toggle('is-airborne', airborne);
  placePiece(youEl, state.pos, state.level, state.facing, false);
  switch (result) {
    case 'step':
      playPieceAnimation(youEl, 'is-stepping');
      audio.playStep();
      break;
    case 'over':
    case 'onto':
    case 'up':
      playPieceAnimation(youEl, 'is-jumping');
      audio.playHop();
      break;
    case 'drop':
      playPieceAnimation(youEl, 'is-dropping');
      audio.playHop();
      break;
    case 'climb':
      playPieceAnimation(youEl, 'is-clambering');
      playClimbSteps(MOVE_MS.climb / CLIMB_STEP_MS);
      break;
    case 'teeter':
      playPieceAnimation(youEl, 'is-teetering');
      audio.playSoftTone();
      break;
    case 'hop':
      playPieceAnimation(youEl, 'is-hopping');
      audio.playHop();
      break;
    case 'blocked':
    case 'edge':
      playPieceAnimation(youEl, 'is-bumping');
      audio.playBump();
      break;
    case 'meet':
      playPieceAnimation(youEl, 'is-bumping');
      playPieceAnimation(otherEl, 'shake');
      audio.playSoftTone();
      speakText(friendLine(), { rate: 0.9 });
      break;
    default:
      throw new Error('Unknown walk result: ' + result);
  }
}

function flashHelpfulButton() {
  flashHintEl(actionBtns[walkPlan(board, state).firstAction]);
}

// She is trying something: the voice stops, and the spoken hint waits again.
function notePress(wentNowhere) {
  if (wentNowhere) {
    wasted += 1;
    nowhereStreak += 1;
    lastPress = 'nowhere';
    if (nowhereStreak >= WALK_STUCK_PRESSES) flashHelpfulButton();
  } else {
    nowhereStreak = 0;
    lastPress = 'progress';
  }
  hint.reset(walkHintWaitMs(lastPress));
}

function quietForHerTap() {
  if (telling) return;
  dropIntro();
  cancelSpeech();
}

function rememberPress(action) {
  const isStoppingAtEdge = youEl.classList.contains('is-teetering');
  if (moveTimer != null && !isStoppingAtEdge && !atWalkGoal(board, state)) nextPress = action;
}

function playRememberedPress() {
  const action = nextPress;
  nextPress = null;
  if (action) onAction(action);
}

function onAction(action) {
  if (board == null || !pickerEl.hidden || session.isSessionEnded()) return;
  if (!board.buttons.includes(action)) return;
  if (locked) {
    rememberPress(action);
    return;
  }
  quietForHerTap();

  const before = state;
  const moved = walkMove(board, state, action);
  const wentNowhere = mode === 'walk' && isWalkPressWasted(board, before, moved);
  const reached = mode === 'walk' && atWalkGoal(board, moved);
  state = moved;
  if (reached) standBeside(moved.facing === 'right' ? 1 : -1);
  else leanAtBrink();
  showMove(moved.result);

  if (mode === 'freeplay') {
    session.mutateStats(function(stats) {
      if (action === 'jump') stats.freeJumps += 1;
      else if (moved.result === 'step') stats.freeSteps += 1;
    });
  } else if (!reached) {
    notePress(wentNowhere);
  }

  const serial = boardSerial;
  locked = true;
  moveTimer = window.setTimeout(function() {
    moveTimer = null;
    if (serial !== boardSerial) return;
    youEl.classList.remove('is-airborne', 'is-teetering');
    if (reached) {
      finishWalkBoard();
      return;
    }
    locked = false;
    playRememberedPress();
  }, MOVE_MS[moved.result]);
}

function onFriendTap() {
  if (mode !== 'walk' || locked || session.isSessionEnded()) return;
  quietForHerTap();
  session.mutateStats(function(stats) { stats.friendTaps += 1; });
  playPieceAnimation(friendEl, 'shake');
  audio.playSoftTone();
  flashHelpfulButton();
  notePress(true);
}

function onOtherTap() {
  if (mode !== 'walk' || locked || session.isSessionEnded()) return;
  telling = false;
  dropIntro();
  session.mutateStats(function(stats) { stats.friendTaps += 1; });
  playPieceAnimation(otherEl, 'shake');
  audio.playSoftTone();
  speakText(friendLine(), { rate: 0.9 });
  notePress(true);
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

function openPicker() {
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
      MODES[mode].start(true);
      return;
    }
    renderBoard();
    if (mode === 'walk') hint.reset(walkHintWaitMs(lastPress));
    playPieceAnimation(youEl, 'is-hopping');
    speakText("That's you!", { rate: 0.9 });
  }, 700);
}

function stopWalkGame() {
  boardSerial += 1;
  clearWalkTimers();
  hint.stop();
  cancelSpeech();
  locked = false;
}

const MODES = {
  freeplay: { start: enterFreeGarden, usedField: 'usedFreeplay' },
  walk: { start: dealWalkBoard, usedField: 'usedWalk' }
};

function setMode(name) {
  if (session.isSessionEnded()) return;
  stopWalkGame();
  mode = MODES[name] ? name : 'freeplay';
  rememberSessionMode(WALK_SESSION_KEY, mode);
  modeBtns.forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) { stats[MODES[mode].usedField] = true; });
  board = null;
  if (avatar == null) {
    rowEl.innerHTML = '';
    openPicker();
    return;
  }
  pickerEl.hidden = true;
  MODES[mode].start(false);
}

modeBtns.forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (btn.dataset.mode === mode) return;
    setMode(btn.dataset.mode);
    btn.blur();
  });
});

Object.keys(actionBtns).forEach(function(action) {
  actionBtns[action].addEventListener('click', function() { onAction(action); });
});

whoBtn.addEventListener('click', function() {
  if (session.isSessionEnded() || !pickerEl.hidden) return;
  openPicker();
  whoBtn.blur();
});

new ResizeObserver(function() {
  if (board) layoutRow();
}).observe(rowEl);

syncWhoButton();

initGamePage({
  session: session,
  stop: stopWalkGame,
  start: function() { setMode(readSessionMode(WALK_SESSION_KEY, 'walk')); },
  onResume: function() { setMode(mode); }
});
