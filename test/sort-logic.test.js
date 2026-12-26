'use strict';
const test = require('node:test');
const assert = require('node:assert');
const sort = require('../shared/sort-logic.js');
const { shapeOutline, boundsOf, centroidOf } = require('../shared/shape-outline.js');
const { SHAPES } = require('../data/shapes.js');

function seeded(seed) {
  let s = seed * 2654435761 >>> 0;
  return function() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deals(rung, many) {
  const out = [];
  for (let seed = 1; seed <= many; seed++) out.push(sort.dealSortBoard(rung, SHAPES, seeded(seed)));
  return out;
}

const RUNG_KINDS = [
  ['circle', 'square'],
  ['circle', 'square', 'triangle'],
  ['circle', 'square', 'triangle', 'star']
];

test('the first three boxes have exactly their own holes, never turned', () => {
  RUNG_KINDS.forEach((kinds, rung) => {
    deals(rung, 40).forEach((board) => {
      assert.deepStrictEqual(board.holes.map((h) => h.kind).sort(), kinds.slice().sort());
      assert.ok(board.holes.every((h) => h.turn === 0));
    });
  });
});

test('colored rims come only on the first two boxes', () => {
  assert.deepStrictEqual(sort.SORT_LEVELS.map((level) => level.rims), ['color', 'color', 'plain', 'plain', 'plain']);
});

test('a colored-rim box never gives two blocks the same color', () => {
  [0, 1].forEach((rung) => {
    deals(rung, 60).forEach((board) => {
      const colors = board.holes.map((h) => SHAPES.find((item) => item.key === h.key).color);
      assert.strictEqual(new Set(colors).size, colors.length, JSON.stringify(board));
    });
  });
});

test('every block is a shape from the Shapes game, in its own color', () => {
  sort.SORT_LEVELS.forEach((_, rung) => {
    deals(rung, 30).forEach((board) => {
      board.holes.forEach((hole) => {
        const item = SHAPES.find((s) => s.key === hole.key);
        assert.ok(item, hole.key);
        assert.strictEqual(item.shape, hole.kind);
      });
      assert.strictEqual(new Set(board.holes.map((h) => h.kind)).size, board.holes.length, 'one hole per shape');
    });
  });
});

test('look-alikes sit side by side in the same row, however the rows are split', () => {
  deals(3, 80).forEach((board) => {
    const kinds = board.holes.map((h) => h.kind);
    assert.strictEqual(kinds.length, 5);
    sort.SORT_ROW_SPLITS[5].forEach((split) => {
      let at = 0;
      const rows = split.map((n) => { const row = kinds.slice(at, at + n); at += n; return row; });
      sort.SORT_LEVELS[3].pairs.forEach(([a, b]) => {
        const row = rows.find((r) => r.includes(a));
        assert.ok(row.includes(b), a + ' and ' + b + ' share a row in ' + JSON.stringify(rows));
        assert.strictEqual(Math.abs(row.indexOf(a) - row.indexOf(b)), 1, a + ' beside ' + b);
      });
    });
  });
});

test('the top box has five or six holes, two of them turned, and never a turned circle', () => {
  const sizes = new Set();
  deals(4, 80).forEach((board) => {
    sizes.add(board.holes.length);
    const turned = board.holes.filter((h) => h.turn !== 0);
    assert.strictEqual(turned.length, 2);
    assert.ok(turned.every((h) => h.kind !== 'circle'));
    turned.forEach((h) => { assert.notStrictEqual(sort.fitTurn(h.kind, h.turn), 0, h.kind + ' turned ' + h.turn + ' must look turned'); });
  });
  assert.deepStrictEqual([...sizes].sort(), [5, 6]);
});

test('a turned square never turns as far as a diamond', () => {
  sort.SORT_TURNS.square.forEach((turn) => { assert.ok(Math.abs(sort.fitTurn('square', turn)) < 40); });
});

test('a block turns the short way round to fit its turned hole', () => {
  assert.strictEqual(sort.fitTurn('triangle', 180), 60);
  assert.strictEqual(sort.fitTurn('triangle', 90), -30);
  assert.strictEqual(sort.fitTurn('hexagon', 90), 30);
  assert.strictEqual(sort.fitTurn('pentagon', 180), 36);
  assert.strictEqual(sort.fitTurn('square', -30), -30);
  assert.strictEqual(Math.abs(sort.fitTurn('diamond', 90)), 90);
});

test('a block turned to fit lies exactly on its turned hole', () => {
  Object.keys(sort.SORT_TURNS).forEach((kind) => {
    const [w, h] = sort.SORT_BLOCK_SIZES[kind];
    sort.SORT_TURNS[kind].forEach((turn) => {
      const hole = shapeOutline(kind, w, h, turn);
      const block = shapeOutline(kind, w, h, sort.fitTurn(kind, turn));
      hole.forEach((p) => {
        const near = Math.min(...block.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
        assert.ok(near < 1e-6, kind + ' turned ' + turn);
      });
    });
  });
});

test('every block is about a hole across, and its hole leaves room around it', () => {
  Object.keys(sort.SORT_BLOCK_SIZES).forEach((kind) => {
    const [w, h] = sort.SORT_BLOCK_SIZES[kind];
    const box = boundsOf(shapeOutline(kind, w, h, 0));
    assert.ok(Math.max(box.w, box.h) > 0.75 && Math.max(box.w, box.h) <= 1.1, kind);
  });
  assert.ok(sort.SORT_HOLE_GROWTH > 1.08 && sort.SORT_HOLE_GROWTH < 1.3);
});

test('no block starts in the tray right under its own hole', () => {
  const holes = [-1.7, 0, 1.7, -0.85, 0.85];
  const slots = [-1.55, 0, 1.55, -0.775, 0.775];
  for (let seed = 1; seed < 30; seed++) {
    const order = sort.trayOrder(holes, slots, 0.6, seeded(seed));
    assert.deepStrictEqual(order.slice().sort(), [0, 1, 2, 3, 4]);
    order.forEach((hole, slot) => { assert.ok(Math.abs(slots[slot] - holes[hole]) >= 0.6); });
  }
  assert.deepStrictEqual(sort.trayOrder([-1, 1], [-1, 1], 0.6, seeded(3)), [1, 0]);
});

test('a block dropped near its own hole goes in, even nearer a wrong one', () => {
  const holes = [
    { kind: 'circle', x: 0, y: 0 },
    { kind: 'square', x: 170, y: 0 }
  ];
  assert.deepStrictEqual(sort.sortDropTarget(holes, 'circle', { x: 85, y: 10 }, 100), { index: 0, fits: true, reach: Math.hypot(85, 10) / 100 });
  const wrong = sort.sortDropTarget(holes, 'circle', { x: 160, y: 20 }, 100);
  assert.strictEqual(wrong.index, 1);
  assert.strictEqual(wrong.fits, false);
  assert.strictEqual(sort.sortDropTarget(holes, 'circle', { x: 85, y: 160 }, 100), null);
  holes[0].filled = true;
  assert.strictEqual(sort.sortDropTarget(holes, 'circle', { x: 0, y: 0 }, 100), null);
});

test('one bump still counts as a smooth board, a hint holds her where she is, two bumps count as hard', () => {
  assert.strictEqual(sort.sortBoardOutcome(0, false), 'clean');
  assert.strictEqual(sort.sortBoardOutcome(1, false), 'clean');
  assert.strictEqual(sort.sortBoardOutcome(0, true), 'assisted');
  assert.strictEqual(sort.sortBoardOutcome(2, true), 'missed');
});

test('a board half done comes back after a reload just as she left it', () => {
  const board = sort.dealSortBoard(2, SHAPES, seeded(9));
  const saved = JSON.parse(JSON.stringify({ rung: 2, holes: board.holes, seated: [1, 3], misses: 1, hinted: true }));
  assert.deepStrictEqual(sort.restoreSortBoard(saved, SHAPES), {
    rung: 2,
    holes: board.holes,
    seated: [1, 3],
    misses: 1,
    hinted: true
  });
});

test('a saved board that cannot be played again is dealt fresh instead', () => {
  const holes = [{ key: 'red_circle', kind: 'circle', turn: 0 }, { key: 'blue_square', kind: 'square', turn: 0 }];
  assert.strictEqual(sort.restoreSortBoard(null, SHAPES), null);
  assert.strictEqual(sort.restoreSortBoard({ rung: 9, holes, seated: [] }, SHAPES), null);
  assert.strictEqual(sort.restoreSortBoard({ rung: 0, holes: [holes[0], { key: 'nope', turn: 0 }], seated: [] }, SHAPES), null);
  assert.strictEqual(sort.restoreSortBoard({ rung: 0, holes: [holes[0], { key: 'teal_parallelogram', turn: 0 }], seated: [] }, SHAPES), null);
  assert.strictEqual(sort.restoreSortBoard({ rung: 0, holes, seated: [0, 1] }, SHAPES), null);
  assert.deepStrictEqual(sort.restoreSortBoard({ rung: 0, holes, seated: [0, 0, 7, 'x'] }, SHAPES).seated, [0]);
});

test('a woken block wears its eyes in the middle of its body, low in a triangle', () => {
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const square = centroidOf(shapeOutline('square', 2, 2));
  assert.ok(near(square[0], 0) && near(square[1], 0));
  const triangle = shapeOutline('triangle', 3, 3);
  const box = boundsOf(triangle);
  const middle = centroidOf(triangle);
  assert.ok(near(middle[1], box.top + box.h * 2 / 3), 'a triangle is heavier at its base');
  const moved = centroidOf(shapeOutline('heart', 2, 2).map((p) => [p[0] + 10, p[1] - 4]));
  const still = centroidOf(shapeOutline('heart', 2, 2));
  assert.ok(near(moved[0], still[0] + 10) && near(moved[1], still[1] - 4));
});
