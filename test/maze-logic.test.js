'use strict';
const test = require('node:test');
const assert = require('node:assert');
const maze = require('../shared/maze-logic.js');

function sequence(values) {
  let i = 0;
  return function() { return values[i++ % values.length]; };
}

// Every board the game can deal: each rung's patterns in every flip, and on
// its side for a tall screen.
function everyBoard() {
  const boards = [];
  maze.MAZE_LEVELS.forEach((level, rung) => {
    level.patterns.forEach((pattern) => {
      maze.mazeVariants(pattern).forEach((rows) => {
        boards.push({ rung, rows, board: maze.boardFromRows(rows) });
      });
    });
  });
  return boards;
}

function manhattan(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

// Walking straight at the friend: every tap goes the way that closes the
// bigger gap, and the other closing way only when that one is blocked.
function walkStraightAt(board) {
  let pos = board.start;
  for (let taps = 0; taps < 100; taps++) {
    if (pos.r === board.goal.r && pos.c === board.goal.c) return true;
    const dr = board.goal.r - pos.r;
    const dc = board.goal.c - pos.c;
    const vertical = dr < 0 ? 'up' : 'down';
    const horizontal = dc < 0 ? 'left' : 'right';
    const ways = Math.abs(dc) >= Math.abs(dr)
      ? [dc && horizontal, dr && vertical]
      : [dr && vertical, dc && horizontal];
    const moved = ways.filter(Boolean)
      .map((dir) => maze.mazeMove(board, pos, dir))
      .find((m) => m.result === 'step');
    if (!moved) return false;
    pos = moved.pos;
  }
  return false;
}

test('a pattern reads into grass, hedges, ponds, a start and the friend', () => {
  const board = maze.boardFromRows(['.H.', 'K.F', '..P']);
  assert.strictEqual(board.cols, 3);
  assert.strictEqual(board.rows, 3);
  assert.deepStrictEqual(board.start, { r: 1, c: 0 });
  assert.deepStrictEqual(board.goal, { r: 1, c: 2 });
  assert.deepStrictEqual(board.cells, [['', 'hedge', ''], ['', '', ''], ['', '', 'pond']]);
  assert.throws(() => maze.boardFromRows(['K.X.F']), 'unknown thing');
  assert.throws(() => maze.boardFromRows(['K..', '.F']), 'ragged rows');
});

test('a board can be flipped either way and turned on its side', () => {
  assert.deepStrictEqual(maze.mirrorMazeRows(['K.H', '..F']), ['H.K', 'F..']);
  assert.deepStrictEqual(maze.flipMazeRows(['K.H', '..F']), ['..F', 'K.H']);
  assert.deepStrictEqual(maze.transposeMazeRows(['K.H', '..F']), ['K.', '..', 'HF']);
});

test('walking straight at the friend never works on any board', () => {
  everyBoard().forEach(({ rung, rows, board }) => {
    const name = 'rung ' + rung + ' ' + rows.join('/');
    const tapFriend = maze.mazeWalk(board, maze.mazeCellCenter(board.start), maze.mazeCellCenter(board.goal));
    assert.ok(tapFriend.result === 'hedge' || tapFriend.result === 'pond', name + ': tapping the friend gets her there');
    assert.strictEqual(walkStraightAt(board), false, name + ' can be walked straight on the grid');
    const plan = maze.mazePlan(board, board.start);
    assert.ok(plan.taps > manhattan(board.start, board.goal),
      'rung ' + rung + ' ' + rows.join('/') + ' has a straight way that is as short as any');
  });
});

test('every board can be finished, and takes a few taps', () => {
  everyBoard().forEach(({ rung, rows, board }) => {
    const plan = maze.mazePlan(board, board.start);
    assert.ok(Number.isFinite(plan.taps), 'rung ' + rung + ' ' + rows.join('/') + ' cannot be finished');
    assert.ok(plan.taps >= 3, 'rung ' + rung + ' ' + rows.join('/') + ' is over too fast');
    assert.ok(maze.MAZE_DIRECTIONS.includes(plan.firstDir));
  });
});

test('every board stays sparse: a hedge or pond for no more than one tile in six', () => {
  everyBoard().forEach(({ rung, rows, board }) => {
    const things = board.cells.flat().filter(Boolean).length;
    assert.ok(things >= 1, 'rung ' + rung + ' ' + rows.join('/') + ' has nothing in the way');
    assert.ok(things * 6 <= board.cols * board.rows, 'rung ' + rung + ' ' + rows.join('/') + ' is crowded');
  });
});

test('the rungs grow a step at a time: never a smaller garden or a shorter walk', () => {
  const summary = maze.MAZE_LEVELS.map((level) => {
    const boards = level.patterns.map((p) => maze.boardFromRows(p));
    return {
      tiles: Math.min(...boards.map((b) => b.cols * b.rows)),
      taps: boards.reduce((sum, b) => sum + maze.mazePlan(b, b.start).taps, 0) / boards.length,
      things: Math.max(...boards.map((b) => b.cells.flat().filter(Boolean).length))
    };
  });
  for (let i = 1; i < summary.length; i++) {
    assert.ok(summary[i].tiles >= summary[i - 1].tiles, 'rung ' + i + ' garden shrinks');
    assert.ok(summary[i].taps > summary[i - 1].taps, 'rung ' + i + ' walk is no longer');
    assert.ok(summary[i].things - summary[i - 1].things <= 1, 'rung ' + i + ' adds more than one thing');
  }
});

test('a step on the grid plan is a tile, and a hedge, a pond or the edge stops it', () => {
  const board = maze.boardFromRows(['.H.', 'K.F', 'P..']);
  assert.deepStrictEqual(maze.mazeMove(board, { r: 1, c: 0 }, 'right'), { pos: { r: 1, c: 1 }, result: 'step' });
  assert.deepStrictEqual(maze.mazeMove(board, { r: 1, c: 0 }, 'left'), { pos: { r: 1, c: 0 }, result: 'edge' });
  assert.deepStrictEqual(maze.mazeMove(board, { r: 1, c: 0 }, 'down'), { pos: { r: 1, c: 0 }, result: 'pond' });
  assert.deepStrictEqual(maze.mazeMove(board, { r: 1, c: 1 }, 'up'), { pos: { r: 1, c: 1 }, result: 'hedge' });
});

test('a tap walks her straight to the spot, anywhere on the grass, not tile by tile', () => {
  const board = maze.boardFromRows(['.....', 'K....', '....F']);
  const from = { x: 0.5, y: 1.5 };
  const walk = maze.mazeWalk(board, from, { x: 2.37, y: 0.81 });
  assert.strictEqual(walk.result, 'arrive');
  assert.ok(maze.mazeDistance(walk.to, { x: 2.37, y: 0.81 }) < 0.01, JSON.stringify(walk.to));
  assert.strictEqual(maze.mazeWalk(board, from, { x: 0.55, y: 1.52 }).result, 'none', 'a tap on her own feet');
});

test('a tap past the edge of the garden takes her to the edge, without a bump', () => {
  const board = maze.boardFromRows(['K....', '.....', '....F']);
  const walk = maze.mazeWalk(board, { x: 0.5, y: 0.5 }, { x: -3, y: 0.5 });
  assert.strictEqual(walk.result, 'arrive');
  assert.ok(Math.abs(walk.to.x - maze.MAZE_BODY_RADIUS) < 0.01);
});

test('a hedge or pond on the way stops her right in front of it with a bump', () => {
  const board = maze.boardFromRows(['.....', 'K.H.F', '..P..']);
  const hedge = maze.mazeWalk(board, { x: 0.5, y: 1.5 }, { x: 3.5, y: 1.5 });
  assert.strictEqual(hedge.result, 'hedge');
  assert.deepStrictEqual(hedge.blocker, { r: 1, c: 2 });
  assert.ok(Math.abs(hedge.to.x - (2 - maze.MAZE_BODY_RADIUS)) < 0.03, 'stops at the hedge: ' + hedge.to.x);
  assert.strictEqual(maze.mazeBlockerAt(board, hedge.to), null, 'and is never inside it');
  const pond = maze.mazeWalk(board, { x: 2.5, y: 0.5 }, { x: 2.5, y: 2.5 });
  assert.strictEqual(pond.result, 'hedge', 'the hedge comes first going down');
  assert.strictEqual(maze.mazeWalk(board, { x: 1.5, y: 2.5 }, { x: 4.5, y: 2.5 }).result, 'pond');
});

test('she stops beside the friend as soon as she reaches them', () => {
  const board = maze.boardFromRows(['.....', 'K...F', '.....']);
  const walk = maze.mazeWalk(board, { x: 0.5, y: 1.5 }, { x: 4.5, y: 1.5 });
  assert.strictEqual(walk.result, 'friend');
  assert.ok(Math.abs(maze.mazeDistance(walk.to, { x: 4.5, y: 1.5 }) - maze.MAZE_FRIEND_REACH) < 0.03);
  const past = maze.mazeWalk(board, { x: 0.5, y: 2.2 }, { x: 4.7, y: 2.2 });
  assert.strictEqual(past.result, 'arrive', 'a strip of grass still separates them');
  const alongside = maze.mazeWalk(board, { x: 0.5, y: 1.95 }, { x: 4.7, y: 1.95 });
  assert.strictEqual(alongside.result, 'friend', 'walking close enough to brush past still counts');
});

test('the hint is the farthest spot along the way round she can walk straight to', () => {
  const board = maze.boardFromRows(['...', 'KHF', '...']);
  const spot = maze.mazeHintSpot(board, maze.mazeCellCenter(board.start));
  assert.ok(spot.y === 0.5 || spot.y === 2.5, 'goes round above or below: ' + JSON.stringify(spot));
  assert.strictEqual(spot.x, 0.5, 'a diagonal would clip the hedge');
  assert.deepStrictEqual(maze.mazeHintSpot(board, { x: 0.5, y: 0.5 }), { x: 2.5, y: 0.5 });
  assert.deepStrictEqual(maze.mazeHintSpot(board, { x: 2.5, y: 0.5 }), { x: 2.5, y: 1.5 }, 'then the friend');
});

test('following the hint finishes every board in a few taps, never in one', () => {
  everyBoard().forEach(({ rung, rows, board }) => {
    const name = 'rung ' + rung + ' ' + rows.join('/');
    let at = maze.mazeCellCenter(board.start);
    let taps = 0;
    for (; taps < 12; taps++) {
      const walk = maze.mazeWalk(board, at, maze.mazeHintSpot(board, at));
      assert.ok(walk.result === 'arrive' || walk.result === 'friend', name + ': the hint led into a ' + walk.result);
      at = walk.to;
      if (walk.result === 'friend') break;
    }
    assert.ok(taps < 12, name + ' cannot be finished by following the hint');
    assert.ok(taps >= 1, name + ' is over in one tap');
  });
});

test('two bumps are let go; three make the board a missed one', () => {
  assert.strictEqual(maze.mazeBoardOutcome(0, false), 'clean');
  assert.strictEqual(maze.mazeBoardOutcome(maze.MAZE_BUMPS_FORGIVEN, false), 'clean');
  assert.strictEqual(maze.mazeBoardOutcome(maze.MAZE_BUMPS_FORGIVEN + 1, false), 'missed');
  assert.strictEqual(maze.mazeBoardOutcome(0, true), 'assisted');
  assert.strictEqual(maze.mazeBoardOutcome(maze.MAZE_BUMPS_FORGIVEN + 1, true), 'missed');
});

test('the same board is never dealt twice in a row, and a tall screen gets a tall board', () => {
  const first = maze.buildMazeBoard(2, sequence([0]), null, false);
  const second = maze.buildMazeBoard(2, sequence([0]), first.key, false);
  assert.notStrictEqual(second.key, first.key);
  maze.MAZE_LEVELS.forEach((_, rung) => {
    const wide = maze.buildMazeBoard(rung, sequence([0.3]), null, false);
    const tall = maze.buildMazeBoard(rung, sequence([0.3]), null, true);
    assert.ok(wide.cols >= wide.rows, 'rung ' + rung + ' wide');
    assert.ok(tall.rows >= tall.cols, 'rung ' + rung + ' tall');
  });
});

test('a spoken hint waits until she has stopped, longest while she is on her way', () => {
  assert.ok(maze.mazeHintWaitMs('progress') > maze.mazeHintWaitMs('nowhere'));
  assert.strictEqual(maze.mazeHintWaitMs('none'), maze.mazeHintWaitMs('nowhere'));
  assert.throws(() => maze.mazeHintWaitMs('sideways'));
});
