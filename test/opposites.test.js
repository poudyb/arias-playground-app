const test = require('node:test');
const assert = require('node:assert');
const { OPPOSITES, OPPOSITE_PAIRS, oppositeOf } = require('../data/opposites.js');

test('every picture is on the page once and its opposite points back', () => {
  assert.strictEqual(OPPOSITES.length, OPPOSITE_PAIRS.length * 2);
  assert.strictEqual(new Set(OPPOSITES.map((item) => item.key)).size, OPPOSITES.length);
  OPPOSITES.forEach((item) => {
    assert.notStrictEqual(oppositeOf(item), item);
    assert.strictEqual(oppositeOf(oppositeOf(item)), item);
  });
});

[4, 6, 8].forEach((across) => {
  test('no picture touches its opposite with ' + across + ' in a row', () => {
    const inLastRow = OPPOSITES.length % across;
    const spot = (item) => {
      const i = OPPOSITES.indexOf(item);
      const centered = i >= OPPOSITES.length - inLastRow ? (across - inLastRow) / 2 : 0;
      return [i % across + centered, Math.floor(i / across)];
    };
    OPPOSITES.forEach((item) => {
      const [x, y] = spot(item);
      const [otherX, otherY] = spot(oppositeOf(item));
      assert.ok(Math.max(Math.abs(x - otherX), Math.abs(y - otherY)) > 1, item.key + ' is beside its opposite');
    });
  });
});
