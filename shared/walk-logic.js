// Walk It's rules, kept apart from the page so they can be tested.
//
// The garden is a row of stones. Her character stands on one and moves only
// when she presses a button, one stone per press: the friend she is walking to
// never moves her, however often it is tapped. That is the whole lesson, so no
// rule here may ever turn a tap on the friend into progress.
//
// A board is written as a row of characters, read left to right:
//
//   K  where she starts        .  an open stone
//   D  the friend, on a stone  G  the friend, up on a stump
//   L  a log                   R  a rock
//   T  a stump with nobody on it
//
// Logs and rocks are jumped over. A stump is too tall to walk into, so she jumps
// up onto it and walks off the other side.

const WALK_ACTIONS = ['left', 'right', 'jump'];

const WALK_LEVELS = [
  { buttons: ['right'], sides: ['right'], patterns: ['K..D..', '.K..D.', '..K..D'],
    about: 'the → button only' },
  { buttons: ['right', 'jump'], sides: ['right'], patterns: ['K.L.D.', '.K.L.D', 'K..L.D'],
    about: '→ and jump, with a log in the way' },
  { buttons: ['left', 'right'], sides: ['right', 'left'], patterns: ['K..D..', '.K...D', 'K...D.'],
    about: '← and →, with the friend on either side' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], patterns: ['K.L.D.', '.K.R.D', 'K..L.D', 'K.R..D'],
    about: 'all three buttons, with a log or a rock in the way' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], patterns: ['K..G..', '.K..G.', 'K...G.'],
    about: 'all three buttons, with the friend up on a stump' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], patterns: ['K.R.LD', 'K.L.G.', '.K.R.G', 'KL.R.D', 'K.T.D.'],
    about: 'all three buttons, with two things in the way' },
  { buttons: ['left', 'right'], sides: ['right', 'left'], patterns: ['O..K..D', 'O...K..D', 'O..K...D'],
    about: '← and →, with an animal on each side and only the spoken name to say which' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], patterns: ['O.R.K..D', 'O..K.R.D', 'O.L.K..D', 'O..K.L.D'],
    about: 'all three buttons, with an animal on each side and a log or a rock on one of them' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], platforms: 'ladders',
    about: 'the friend up on a ledge and a ladder to find' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], platforms: 'ledges',
    about: 'ledges to jump up onto, one after another' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], platforms: 'drops',
    about: 'a ledge she has to drop off on purpose' },
  { buttons: WALK_ACTIONS, sides: ['right', 'left'], mix: [6, 7, 8, 9, 10],
    about: 'a mix of two animals, ladders, ledges and drops' }
];

const PLATFORM_BOARDS = {
  ladders: [
    { floors: [[0], [0], [0, 1], [0, 1], [0, 1], [0, 1]], ladders: [[2, 0]], start: 0, startLevel: 0, goal: 5, goalLevel: 1 },
    { floors: [[0], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], ladders: [[1, 0]], start: 3, startLevel: 0, goal: 5, goalLevel: 1 },
    { floors: [[0], [0, 1], [0, 1], [0, 1], [0, 1, 2], [0, 2], [0, 2]], ladders: [[1, 0], [4, 1]], start: 0, startLevel: 0, goal: 6, goalLevel: 2 }
  ],
  ledges: [
    { floors: [[0], [0], [0, 1], [0, 1], [0, 1], [0, 1]], ladders: [], start: 0, startLevel: 0, goal: 5, goalLevel: 1 },
    { floors: [[0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2], [0]], ladders: [], start: 3, startLevel: 0, goal: 5, goalLevel: 2 },
    { floors: [[0], [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2]], ladders: [], start: 0, startLevel: 0, goal: 6, goalLevel: 2 }
  ],
  drops: [
    { floors: [[0, 1], [0, 1], [0, 1], [0], [0], [0]], ladders: [[1, 0]], start: 0, startLevel: 1, goal: 5, goalLevel: 0 },
    { floors: [[0], [0, 1], [0, 1, 2], [0, 2], [0, 2], [0, 1], [0, 1]], ladders: [[1, 0], [2, 1]], start: 1, startLevel: 1, goal: 6, goalLevel: 1 },
    { floors: [[0], [0, 1], [0, 1, 2], [0, 2], [0, 1], [0, 1]], ladders: [[1, 0], [2, 1]], start: 0, startLevel: 0, goal: 5, goalLevel: 1 }
  ]
};

const WALK_FREE_GARDEN = 'K.L.T.R.';

// Presses that don't bring her closer are let go once a board, so the first
// bump into a new log, or one tap on the friend, doesn't hold her back.
const WALK_WASTED_FORGIVEN = 1;

const PATTERN_THINGS = { '.': '', K: '', D: '', G: 'stump', O: '', L: 'log', R: 'rock', T: 'stump' };

function parseWalkPattern(pattern) {
  const chars = pattern.split('');
  chars.forEach(function(ch) {
    if (!(ch in PATTERN_THINGS)) throw new Error('Unknown walk pattern character: ' + ch);
  });
  const start = chars.indexOf('K');
  const goal = chars.findIndex(function(ch) { return ch === 'D' || ch === 'G'; });
  if (start === -1) throw new Error('Walk pattern has no start: ' + pattern);
  return {
    things: chars.map(function(ch) { return PATTERN_THINGS[ch]; }),
    start: start,
    goal: goal,
    other: chars.indexOf('O')
  };
}

function mirrorWalkPattern(pattern) {
  return pattern.split('').reverse().join('');
}

function walkFacingToward(from, to) {
  return to < from ? 'left' : 'right';
}

function stepOf(facing) {
  return facing === 'left' ? -1 : 1;
}

function mirrorPlatformBoard(made) {
  const end = made.floors.length - 1;
  return Object.assign({}, made, {
    floors: made.floors.slice().reverse(),
    ladders: made.ladders.map(function(ladder) { return [end - ladder[0], ladder[1]]; }),
    start: end - made.start,
    goal: end - made.goal
  });
}

function patternOptions(level, kind) {
  return level.patterns.flatMap(function(pattern) {
    return level.sides.map(function(side) {
      const key = side === 'left' ? mirrorWalkPattern(pattern) : pattern;
      return { key: key, picture: key, side: side, kind: kind, board: parseWalkPattern(key) };
    });
  });
}

function platformOptions(level, kind) {
  return PLATFORM_BOARDS[level.platforms].flatMap(function(made, at) {
    return level.sides.map(function(side) {
      const placed = side === 'left' ? mirrorPlatformBoard(made) : made;
      return {
        key: level.platforms + at + side,
        picture: level.platforms + at,
        side: side,
        kind: kind,
        isEasiest: at === 0,
        board: Object.assign({ things: placed.floors.map(function() { return ''; }), other: -1 }, placed)
      };
    });
  });
}

function walkOptions(levelIdx) {
  const level = WALK_LEVELS[levelIdx];
  if (level.mix) return level.mix.flatMap(walkOptions);
  return level.platforms ? platformOptions(level, levelIdx) : patternOptions(level, levelIdx);
}

function freshOptions(level, options, lastKey) {
  const last = options.find(function(option) { return option.key === lastKey; });
  if (level.platforms && !last) return options.filter(function(option) { return option.isEasiest; });
  if (!last) return options;
  return options.filter(function(option) {
    return level.mix ? option.kind !== last.kind : option.picture !== last.picture;
  });
}

// One board for the given rung. `lastKey` is the board before it, which is
// never dealt twice in a row; `random` is injectable so tests can pin it.
function buildWalkBoard(levelIdx, random, lastKey) {
  const rand = random || Math.random;
  const level = WALK_LEVELS[levelIdx];
  const options = walkOptions(levelIdx);
  const fresh = freshOptions(level, options, lastKey);
  const pool = fresh.length > 0 ? fresh : options;
  const pick = pool[Math.floor(rand() * pool.length)];
  return Object.assign({}, pick.board, {
    key: pick.key,
    startFacing: pick.board.other === -1 ? pick.side : rand() < 0.5 ? 'left' : 'right',
    side: pick.side,
    buttons: WALK_LEVELS[pick.kind].buttons.slice()
  });
}

function buildFreeGarden() {
  const parsed = parseWalkPattern(WALK_FREE_GARDEN);
  return {
    key: WALK_FREE_GARDEN,
    things: parsed.things,
    start: parsed.start,
    goal: -1,
    other: -1,
    startFacing: 'right',
    side: 'right',
    buttons: WALK_ACTIONS.slice()
  };
}

function walkStartState(board) {
  const state = {
    pos: board.start,
    facing: board.startFacing || walkFacingToward(board.start, board.goal)
  };
  return board.floors ? Object.assign(state, { level: board.startLevel, brink: false }) : state;
}

function atWalkGoal(board, state) {
  return state.pos === board.goal && (!board.floors || state.level === board.goalLevel);
}

function isJumpedOver(thing) {
  return thing === 'log' || thing === 'rock';
}

// What one press does. `result` is what the page shows:
//
//   step    - walked one stone (down off a stump included)
//   edge    - walked into the end of the garden; she stays
//   blocked - walked into a log, a rock or a stump; she stays
//   over    - jumped over the log or rock in front, landing past it
//   onto    - jumped up onto the stump in front
//   hop     - jumped with nothing in front to jump: a hop on the spot
//
// An arrow always turns her to face its way, even when she can't go.
function walkMove(board, state, action) {
  switch (action) {
    case 'left':
    case 'right':
      return board.floors ? platformStep(board, state, action) : walkStep(board, state.pos, action);
    case 'jump':
      return board.floors ? platformJump(board, state) : walkJump(board.things, state.pos, state.facing);
    default:
      throw new Error('Unknown walk action: ' + action);
  }
}

function walkStep(board, pos, facing) {
  const things = board.things;
  const target = pos + stepOf(facing);
  if (target === board.other) return { pos: pos, facing: facing, result: 'meet' };
  if (target < 0 || target >= things.length) return { pos: pos, facing: facing, result: 'edge' };
  const ahead = things[target];
  if (isJumpedOver(ahead) || (ahead === 'stump' && things[pos] !== 'stump')) {
    return { pos: pos, facing: facing, result: 'blocked' };
  }
  return { pos: target, facing: facing, result: 'step' };
}

function walkJump(things, pos, facing) {
  const dir = stepOf(facing);
  const front = pos + dir;
  const ahead = things[front];
  if (ahead === 'stump' && things[pos] !== 'stump') return { pos: front, facing: facing, result: 'onto' };
  if (isJumpedOver(ahead) && things[front + dir] === '') return { pos: front + dir, facing: facing, result: 'over' };
  return { pos: pos, facing: facing, result: 'hop' };
}

function platformStep(board, state, facing) {
  const target = state.pos + stepOf(facing);
  const stay = { pos: state.pos, level: state.level, facing: facing, brink: false };
  if (target < 0 || target >= board.floors.length) return Object.assign(stay, { result: 'edge' });
  const landing = Math.max.apply(null, board.floors[target].filter(function(floor) { return floor <= state.level; }));
  if (landing === state.level) return Object.assign(stay, { pos: target, result: 'step' });
  if (state.brink && state.facing === facing) return Object.assign(stay, { pos: target, level: landing, result: 'drop' });
  return Object.assign(stay, { brink: true, result: 'teeter' });
}

function platformJump(board, state) {
  const up = state.level + 1;
  const front = state.pos + stepOf(state.facing);
  const land = function(pos, result) {
    return { pos: pos, level: up, facing: state.facing, brink: false, result: result };
  };
  const atLadder = board.ladders.some(function(ladder) { return ladder[0] === state.pos && ladder[1] === state.level; });
  if (atLadder) return land(state.pos, 'climb');
  if (board.ladders.length === 0) {
    if (board.floors[state.pos].includes(up)) return land(state.pos, 'up');
    if (board.floors[front] && board.floors[front].includes(up)) return land(front, 'onto');
  }
  return Object.assign({}, state, { result: 'hop' });
}

function stateKey(state) {
  return [state.pos, state.level, state.facing, state.brink].join();
}

// Shortest walk to the friend using only this board's buttons:
// { presses, firstAction }, with presses Infinity when there is no way there.
function walkPlan(board, state) {
  if (atWalkGoal(board, state)) return { presses: 0, firstAction: null };
  const seen = {};
  seen[stateKey(state)] = true;
  let frontier = [{ state: state, firstAction: null }];
  for (let presses = 1; frontier.length > 0; presses++) {
    const next = [];
    for (const node of frontier) {
      const arrivedBy = pressOnceFrom(board, node, seen, next);
      if (arrivedBy) return { presses: presses, firstAction: arrivedBy };
    }
    frontier = next;
  }
  return { presses: Infinity, firstAction: null };
}

// Tries every button once from `node`, queueing new places into `next`.
// Returns the first action of the walk when one of them reaches the friend.
function pressOnceFrom(board, node, seen, next) {
  for (const action of board.buttons) {
    const moved = walkMove(board, node.state, action);
    const firstAction = node.firstAction || action;
    if (atWalkGoal(board, moved)) return firstAction;
    if (!seen[stateKey(moved)]) {
      seen[stateKey(moved)] = true;
      next.push({ state: moved, firstAction: firstAction });
    }
  }
  return null;
}

function isWalkPressWasted(board, before, after) {
  if (after.result === 'teeter') return false;
  return walkPlan(board, after).presses >= walkPlan(board, before).presses;
}

// A voice while she is pressing reads to her as "that was wrong", and she
// switches arrows even when she was on her way. So a hint only speaks once
// she has stopped: the wait runs from her last press, and is longest when
// that press was getting her there. `lastPress` is 'none' on a fresh board.
function walkHintWaitMs(lastPress) {
  switch (lastPress) {
    case 'none':
    case 'nowhere':
      return 8000;
    case 'progress':
      return 15000;
    default:
      throw new Error('Unknown walk press: ' + lastPress);
  }
}

// Presses in a row that go nowhere before the button that would help flashes,
// silently: she is stuck but still trying, so she gets a look, not a voice.
const WALK_STUCK_PRESSES = 2;

// How a finished board went: missed when more presses went nowhere than the
// one forgiven, assisted when she only got there once the hint was showing.
function walkBoardOutcome(wasted, hinted) {
  if (wasted > WALK_WASTED_FORGIVEN) return 'missed';
  if (hinted) return 'assisted';
  return 'clean';
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WALK_ACTIONS,
    WALK_LEVELS,
    PLATFORM_BOARDS,
    WALK_FREE_GARDEN,
    WALK_WASTED_FORGIVEN,
    WALK_STUCK_PRESSES,
    walkHintWaitMs,
    parseWalkPattern,
    mirrorWalkPattern,
    buildWalkBoard,
    buildFreeGarden,
    walkStartState,
    atWalkGoal,
    walkMove,
    walkPlan,
    isWalkPressWasted,
    walkBoardOutcome
  };
}
