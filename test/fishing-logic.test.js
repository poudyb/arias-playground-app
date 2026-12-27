'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fishing = require('../shared/fishing-logic.js');

function eachWish(run) {
  fishing.FISHING_LEVELS.forEach((level, rung) => {
    for (let i = 0; i < 60; i++) run(level, rung, fishing.makeWish(rung, null));
  });
}

test('the pond holds exactly the fish that were asked for', () => {
  eachWish((level, rung, wish) => {
    const pond = fishing.stockPond(wish, rung);
    assert.strictEqual(pond.length, level.fish);
    assert.strictEqual(pond.filter((look) => fishing.matchesWish(look, wish)).length, wish.count);
  });
});

test('every other fish is wrong by just one of the things asked, and each of them comes up', () => {
  eachWish((level, rung, wish) => {
    const seen = {};
    fishing.stockPond(wish, rung).filter((look) => !fishing.matchesWish(look, wish)).forEach((look) => {
      const wrong = level.asks.filter((ask) => look[ask] !== wish[ask]);
      assert.strictEqual(wrong.length, 1, fishing.fishName(look) + ' for ' + fishing.wishWords(wish));
      seen[wrong[0]] = true;
    });
    assert.deepStrictEqual(Object.keys(seen).sort(), level.asks.slice().sort());
  });
});

test('no fish is a color easily mixed up with the one asked for', () => {
  eachWish((level, rung, wish) => {
    const near = fishing.FISH_COLORS.find((c) => c.key === wish.color).near;
    fishing.stockPond(wish, rung).forEach((look) => assert.ok(!near.includes(look.color), look.color + ' beside ' + wish.color));
  });
});

test('every request takes more than a color to answer', () => {
  fishing.FISHING_LEVELS.forEach((level) => assert.ok(level.asks.length >= 2, level.about));
});

test('a wish names everything its level asks for, and not the same color twice running', () => {
  eachWish((level, rung, wish) => {
    level.asks.forEach((ask) => assert.ok(wish[ask], ask));
    assert.notStrictEqual(wish.pattern, 'plain');
    assert.notStrictEqual(wish.size, 'middle');
    assert.notStrictEqual(fishing.makeWish(rung, wish).color, wish.color);
  });
});

test('wishes read the way they are said', () => {
  assert.strictEqual(fishing.wishWords({ count: 1, color: 'red' }), 'a red fish');
  assert.strictEqual(fishing.wishWords({ count: 1, color: 'orange' }), 'an orange fish');
  assert.strictEqual(fishing.wishWords({ count: 3, color: 'blue' }), '3 blue fish');
  assert.strictEqual(fishing.wishWords({ count: 3, color: 'blue' }, true), 'three blue fish');
  assert.strictEqual(fishing.wishWords({ count: 1, size: 'big', color: 'orange', pattern: 'spots' }), 'a big orange fish with spots');
  assert.strictEqual(fishing.fishName({ kind: 'long', color: 'gold', pattern: 'plain', size: 'middle' }), 'golden fish');
  assert.strictEqual(fishing.fishName({ kind: 'long', color: 'pink', pattern: 'plain', size: 'middle' }), 'pink fish');
});

test('a golden fish turns up now and then, and never fits a wish', () => {
  const caught = [];
  for (let i = 0; i < 2000; i++) caught.push(fishing.randomFish());
  const gold = caught.filter((look) => look.color === 'gold');
  assert.ok(gold.length > 80 && gold.length < 280, gold.length + ' golden');
  eachWish((level, rung, wish) => assert.ok(!fishing.matchesWish(gold[0], wish)));
});

test('the tank survives anything saved badly, never starts empty and never overflows', () => {
  assert.strictEqual(fishing.readTank(null).length, 2);
  assert.strictEqual(fishing.readTank('not json').length, 2);
  assert.strictEqual(fishing.readTank('{"a":1}').length, 2);
  const good = { kind: 'puffer', color: 'pink', pattern: 'stars', size: 'big' };
  const mixed = fishing.readTank(JSON.stringify([null, 3, { kind: 'cow' }, good, Object.assign({}, good, { color: 'plaid' })]));
  assert.deepStrictEqual(mixed, [good]);
  assert.strictEqual(fishing.readTank(JSON.stringify(Array(50).fill(good))).length, fishing.MOST_IN_TANK);
  fishing.readTank(null).forEach((look) => assert.deepStrictEqual(fishing.readTank(JSON.stringify([look])), [look]));
});

test('one wrong fish counts, a hint holds her where she is', () => {
  assert.strictEqual(fishing.fishingRoundOutcome(0, false), 'clean');
  assert.strictEqual(fishing.fishingRoundOutcome(0, true), 'assisted');
  assert.strictEqual(fishing.fishingRoundOutcome(1, true), 'missed');
});
