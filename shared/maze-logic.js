// Garden Maze's rules, kept apart from the page so they can be tested.
//
// The garden is seen from above, with a few clipped hedges and ponds that
// never move. Her character stands somewhere on the grass and a friend
// somewhere else. She walks by tapping the grass: she sets off in a straight
// line toward the spot she tapped and keeps going until she gets there. She
// never finds her own way round. If a hedge or a pond is on the line, she
// walks up to it, bumps, and stops there. So tapping the friend only works
// once nothing is in the way, and getting round is the whole lesson.
//
// The layout is still written on a grid, which keeps the boards easy to write
// and test, but she isn't held to it: she can stop anywhere on the grass.
//
// Every board puts a hedge or a pond across the straight line from her to
// the friend, so tapping the friend from the start never works. A test checks
// every board, flipped and turned, for that.
//
// A board is written as rows of characters, top to bottom:
//
//   K  where she starts     .  grass
//   F  the friend           H  a hedge
//                           P  a pond

const MAZE_DIRECTIONS = ['up', 'down', 'left', 'right'];

const MAZE_LEVELS = [
  { about: 'a short hedge between her and the friend, a short walk round',
    patterns: [
      ['..H..', '.KH.F', '.....'],
      ['.....', 'K.H.F', '..H..'],
      ['..H..', '.KHF.', '.....']
    ] },
  { about: 'a pond in the way and a longer walk',
    patterns: [
      ['......', 'K..P.F', '......'],
      ['......', '.K.P.F', '......'],
      ['......', 'K.P..F', '......']
    ] },
  { about: 'a hedge or pond along the edge, so only one way round',
    patterns: [
      ['K..H..F', '...H...', '.......'],
      ['.K..P.F', '.......', '.......'],
      ['K...H.F', '....H..', '.......']
    ] },
  { about: 'a long hedge or a hedge and a pond across the way, a longer way round',
    patterns: [
      ['...H...', 'K..H..F', '...H...', '.......'],
      ['K..H..F', '...H...', '...P...', '.......'],
      ['...H...', '.K.H..F', '...P...', '.......']
    ] },
  { about: 'the friend tucked behind a hedge and a pond, reached from the far side',
    patterns: [
      ['K...HF.', '....HP.', '....H..', '.......'],
      ['..H...K', '..FH...', '..P....', '.......'],
      ['......K', '.......', '.PH....', '.FH....']
    ] },
  { about: 'a bigger garden, the friend tucked away and one more hedge on the way',
    patterns: [
      ['........', '......HF', '...H..HP', '...H....', 'K.......'],
      ['K.......', '...P....', '...H....', '...H..P.', '.....HF.'],
      ['.......K', '........', 'P....H..', 'FH...H..', '........']
    ] }
];

const MAZE_THINGS = { '.': '', K: '', F: '', H: 'hedge', P: 'pond' };

const MAZE_STEPS = {
  up: { r: -1, c: 0 },
  down: { r: 1, c: 0 },
  left: { r: 0, c: -1 },
  right: { r: 0, c: 1 }
};

// Sizes and speeds are in tiles. Her feet take up a circle this wide around
// the point she stands on; she stops when that circle touches a hedge or pond.
const MAZE_BODY_RADIUS = 0.3;
// Close enough to the friend to say hello: she stops right beside them.
const MAZE_FRIEND_REACH = 0.85;
const MAZE_WALK_SPEED = 2.4;
// A tap this close to her own feet is not a walk anywhere.
const MAZE_TAP_DEADZONE = 0.15;
const MAZE_WALK_STEP = 0.02;

// Bumps are let go twice a board: walking into a hedge is how she finds it,
// so the first bump or two must not hold her back.
const MAZE_BUMPS_FORGIVEN = 2;

// Bumps in a row before a sparkle shows a good spot to tap, silently: she is
// stuck but still trying, so she gets a look, not a voice.
const MAZE_STUCK_BUMPS = 2;

function boardFromRows(rows) {
  const cols = rows[0].length;
  let start = null;
  let goal = null;
  const cells = rows.map(function(row, r) {
    if (row.length !== cols) throw new Error('Maze rows differ in length: ' + rows.join('/'));
    return row.split('').map(function(ch, c) {
      if (!(ch in MAZE_THINGS)) throw new Error('Unknown maze character: ' + ch);
      if (ch === 'K') start = { r: r, c: c };
      if (ch === 'F') goal = { r: r, c: c };
      return MAZE_THINGS[ch];
    });
  });
  if (!start || !goal) throw new Error('Maze needs a start and a friend: ' + rows.join('/'));
  return { key: rows.join('/'), cols: cols, rows: rows.length, cells: cells, start: start, goal: goal };
}

function mirrorMazeRows(rows) {
  return rows.map(function(row) { return row.split('').reverse().join(''); });
}

function flipMazeRows(rows) {
  return rows.slice().reverse();
}

function transposeMazeRows(rows) {
  const out = [];
  for (let c = 0; c < rows[0].length; c++) {
    out.push(rows.map(function(row) { return row[c]; }).join(''));
  }
  return out;
}

// The four ways a pattern can be dealt on a wide screen: as written, mirrored,
// flipped top to bottom, and both.
function mazeVariants(rows) {
  const mirrored = mirrorMazeRows(rows);
  return [rows, mirrored, flipMazeRows(rows), flipMazeRows(mirrored)];
}

// One board for the given rung. `lastKey` is the board before it, which is
// never dealt twice in a row; `tall` turns it on its side for a portrait
// screen; `random` is injectable so tests can pin it.
function buildMazeBoard(levelIdx, random, lastKey, tall) {
  const rand = random || Math.random;
  const options = [];
  MAZE_LEVELS[levelIdx].patterns.forEach(function(pattern) {
    mazeVariants(pattern).forEach(function(rows) {
      options.push(tall ? transposeMazeRows(rows) : rows);
    });
  });
  const fresh = options.filter(function(rows) { return rows.join('/') !== lastKey; });
  const pool = fresh.length > 0 ? fresh : options;
  return boardFromRows(pool[Math.floor(rand() * pool.length)]);
}

function samePlace(a, b) {
  return a.r === b.r && a.c === b.c;
}

// One tile on the grid toward `dir`, for planning the way round (the hint and
// the tests). `result` is step, hedge, pond or edge.
function mazeMove(board, pos, dir) {
  const step = MAZE_STEPS[dir];
  if (!step) throw new Error('Unknown maze direction: ' + dir);
  const r = pos.r + step.r;
  const c = pos.c + step.c;
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return { pos: pos, result: 'edge' };
  const thing = board.cells[r][c];
  if (thing) return { pos: pos, result: thing };
  return { pos: { r: r, c: c }, result: 'step' };
}

// Shortest walk to the friend: { taps, firstDir }, with taps Infinity when
// there is no way there.
function mazePlan(board, pos) {
  if (samePlace(pos, board.goal)) return { taps: 0, firstDir: null };
  const seen = {};
  seen[pos.r + ',' + pos.c] = true;
  let frontier = [{ pos: pos, firstDir: null }];
  for (let taps = 1; frontier.length > 0; taps++) {
    const next = [];
    for (const node of frontier) {
      for (const dir of MAZE_DIRECTIONS) {
        const moved = mazeMove(board, node.pos, dir);
        if (moved.result !== 'step') continue;
        const firstDir = node.firstDir || dir;
        if (samePlace(moved.pos, board.goal)) return { taps: taps, firstDir: firstDir };
        const key = moved.pos.r + ',' + moved.pos.c;
        if (seen[key]) continue;
        seen[key] = true;
        next.push({ pos: moved.pos, firstDir: firstDir });
      }
    }
    frontier = next;
  }
  return { taps: Infinity, firstDir: null };
}

// The tiles of a shortest way from `from` to the friend, both ends included,
// or null when there is no way there.
function mazeCellPath(board, from) {
  const parent = {};
  const key = function(cell) { return cell.r + ',' + cell.c; };
  parent[key(from)] = null;
  let frontier = [from];
  while (frontier.length > 0) {
    const next = [];
    for (const cell of frontier) {
      if (samePlace(cell, board.goal)) {
        const path = [];
        for (let at = cell; at; at = parent[key(at)]) path.unshift(at);
        return path;
      }
      for (const dir of MAZE_DIRECTIONS) {
        const moved = mazeMove(board, cell, dir);
        if (moved.result !== 'step' || key(moved.pos) in parent) continue;
        parent[key(moved.pos)] = cell;
        next.push(moved.pos);
      }
    }
    frontier = next;
  }
  return null;
}

// Points are { x, y } in tiles from the garden's top left corner, so the
// middle of tile (r, c) is (c + 0.5, r + 0.5).
function mazeCellCenter(cell) {
  return { x: cell.c + 0.5, y: cell.r + 0.5 };
}

function mazeDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// The nearest spot to `p` she can stand on without her feet leaving the grass.
function mazeClampPoint(board, p) {
  const R = MAZE_BODY_RADIUS;
  return {
    x: Math.min(Math.max(p.x, R), board.cols - R),
    y: Math.min(Math.max(p.y, R), board.rows - R)
  };
}

// The hedge or pond her feet would touch standing at `p`, or null.
function mazeBlockerAt(board, p) {
  const R = MAZE_BODY_RADIUS;
  for (let r = Math.max(0, Math.floor(p.y - R)); r <= Math.min(board.rows - 1, Math.floor(p.y + R)); r++) {
    for (let c = Math.max(0, Math.floor(p.x - R)); c <= Math.min(board.cols - 1, Math.floor(p.x + R)); c++) {
      const thing = board.cells[r][c];
      if (!thing) continue;
      const nearX = Math.min(Math.max(p.x, c), c + 1);
      const nearY = Math.min(Math.max(p.y, r), r + 1);
      if (Math.hypot(p.x - nearX, p.y - nearY) < R) return { r: r, c: c, thing: thing };
    }
  }
  return null;
}

// What one tap does: she walks in a straight line from `from` toward
// `target` and stops at `to`. `result` is what the page shows:
//
//   arrive  - she got to the spot tapped (or as near as the grass goes)
//   friend  - she came up beside the friend on the way: the board is done
//   hedge   - she walked up to a hedge and bumped; `blocker` is its tile
//   pond    - the same, at a pond
//   none    - the tap was on her own feet, so she doesn't go anywhere
function mazeWalk(board, from, target) {
  const goal = mazeCellCenter(board.goal);
  const to = mazeClampPoint(board, target);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < MAZE_TAP_DEADZONE) return { to: from, result: 'none', blocker: null };
  const steps = Math.ceil(length / MAZE_WALK_STEP);
  let last = from;
  for (let i = 1; i <= steps; i++) {
    const p = { x: from.x + dx * i / steps, y: from.y + dy * i / steps };
    const blocker = mazeBlockerAt(board, p);
    if (blocker) return { to: last, result: blocker.thing, blocker: { r: blocker.r, c: blocker.c } };
    last = p;
    if (mazeDistance(p, goal) <= MAZE_FRIEND_REACH) return { to: p, result: 'friend', blocker: null };
  }
  return { to: last, result: 'arrive', blocker: null };
}

// The hint: a good spot to tap next. It is the farthest tile along a shortest
// way round that she can walk straight to from where she stands, which is the
// friend once nothing is in the way.
function mazeHintSpot(board, from) {
  const path = mazeCellPath(board, { r: Math.floor(from.y), c: Math.floor(from.x) });
  if (!path) return null;
  for (let i = path.length - 1; i >= 1; i--) {
    const spot = mazeCellCenter(path[i]);
    const result = mazeWalk(board, from, spot).result;
    if (result === 'arrive' || result === 'friend') return spot;
  }
  return path.length > 1 ? mazeCellCenter(path[1]) : mazeCellCenter(board.goal);
}

// A voice while she is tapping reads to her as "that was wrong", so a hint
// only speaks once she has stopped: the wait runs from her last tap, and is
// longest when that tap took her somewhere without a bump. `lastTap` is 'none' on a
// fresh board.
function mazeHintWaitMs(lastTap) {
  switch (lastTap) {
    case 'none':
    case 'nowhere':
      return 8000;
    case 'progress':
      return 15000;
    default:
      throw new Error('Unknown maze tap: ' + lastTap);
  }
}

// How a finished board went: missed when she bumped more often than the two
// forgiven, assisted when she only got there once the hint was showing.
function mazeBoardOutcome(bumps, hinted) {
  if (bumps > MAZE_BUMPS_FORGIVEN) return 'missed';
  if (hinted) return 'assisted';
  return 'clean';
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MAZE_DIRECTIONS,
    MAZE_LEVELS,
    MAZE_BODY_RADIUS,
    MAZE_FRIEND_REACH,
    MAZE_WALK_SPEED,
    MAZE_BUMPS_FORGIVEN,
    MAZE_STUCK_BUMPS,
    boardFromRows,
    mirrorMazeRows,
    flipMazeRows,
    transposeMazeRows,
    mazeVariants,
    buildMazeBoard,
    mazeMove,
    mazePlan,
    mazeCellPath,
    mazeCellCenter,
    mazeDistance,
    mazeClampPoint,
    mazeBlockerAt,
    mazeWalk,
    mazeHintSpot,
    mazeHintWaitMs,
    mazeBoardOutcome
  };
}
