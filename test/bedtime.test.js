'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { bedtimeFriends, bedtimeNotes, noteBedtime, bedtimeNeedsHeadsUp, BEDTIME_FRIENDS, BEDTIME_HEADS_UP_MS } = require('../shared/bedtime.js');
const fs = require('node:fs');
const path = require('node:path');

function memoryStorage() {
  const kept = new Map();
  return {
    getItem: function (key) { return kept.has(key) ? kept.get(key) : null; },
    setItem: function (key, value) { kept.set(key, String(value)); }
  };
}

test('the same deadline always puts the same three friends to bed, with the little one in the middle', () => {
  const deadline = 1786530000000;
  assert.deepStrictEqual(bedtimeFriends(deadline), bedtimeFriends(deadline));
  const seen = new Set();
  for (let endsAt = deadline; endsAt < deadline + 200 * 60000; endsAt += 60000) {
    const friends = bedtimeFriends(endsAt);
    assert.strictEqual(new Set(friends.map(function (friend) { return friend.key; })).size, 3);
    assert.deepStrictEqual(friends.map(function (friend) { return friend.baby; }), [false, true, false]);
    friends.forEach(function (friend) { seen.add(friend.key); });
  }
  assert.strictEqual(seen.size, BEDTIME_FRIENDS.length);
});

test('every friend who can go to bed is one of the animals the app can draw', () => {
  const critters = fs.readFileSync(path.join(__dirname, '..', 'shared', 'critters.js'), 'utf8');
  BEDTIME_FRIENDS.forEach(function (key) { assert.match(critters, new RegExp('^  ' + key + ': \\{', 'm'), key); });
});

test('the wind-down and the heads-up each happen once for a deadline, and again for the next one', () => {
  const storage = memoryStorage();
  assert.deepStrictEqual(bedtimeNotes(storage, 5000), { endsAt: 5000 });
  noteBedtime(storage, 5000, 'tucked');
  assert.strictEqual(bedtimeNotes(storage, 5000).tucked, true);
  noteBedtime(storage, 5000, 'warned');
  assert.deepStrictEqual(bedtimeNotes(storage, 5000), { endsAt: 5000, tucked: true, warned: true });
  assert.deepStrictEqual(bedtimeNotes(storage, 9000), { endsAt: 9000 });
});

test('the heads-up comes in the last minute of a limit longer than a minute, once', () => {
  const deadline = { endsAt: 10 * 60000, limitMinutes: 10 };
  assert.strictEqual(bedtimeNeedsHeadsUp({}, deadline, BEDTIME_HEADS_UP_MS), true);
  assert.strictEqual(bedtimeNeedsHeadsUp({}, deadline, BEDTIME_HEADS_UP_MS + 1), false);
  assert.strictEqual(bedtimeNeedsHeadsUp({}, deadline, 0), false);
  assert.strictEqual(bedtimeNeedsHeadsUp({ warned: true }, deadline, 30000), false);
  assert.strictEqual(bedtimeNeedsHeadsUp({}, { endsAt: 60000, limitMinutes: 1 }, 30000), false);
});
