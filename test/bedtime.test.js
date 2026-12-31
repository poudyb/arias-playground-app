'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { bedtimeLines, bedtimeFriends, bedtimeNotes, noteBedtime, bedtimeNeedsHeadsUp, bedtimeStage, bedtimeScale, BEDTIME_FRIENDS, BEDTIME_HEADS_UP_MS } = require('../shared/bedtime.js');
const fs = require('node:fs');
const path = require('node:path');

function memoryStorage() {
  const kept = new Map();
  return {
    getItem: function (key) { return kept.has(key) ? kept.get(key) : null; },
    setItem: function (key, value) { kept.set(key, String(value)); }
  };
}

test('only an evening ends with sweet dreams', () => {
  const at = (hour) => bedtimeLines(new Date(2026, 11, 30, hour, 30).getTime());
  [18, 20, 23, 0, 4].forEach((hour) => assert.deepStrictEqual(at(hour), { headsUp: 'Almost bedtime!', goodbye: 'Sweet dreams!' }));
  [5, 9, 13, 17].forEach((hour) => assert.doesNotMatch(Object.values(at(hour)).join(' '), /nap|bed|dream/i));
});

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

test('the bedroom stays big enough to see, however little room the summary leaves', () => {
  for (const [width, height] of [[1180, 715], [744, 1030], [390, 664], [375, 547], [667, 320]]) {
    for (let left = -40; left < width; left += 4) {
      for (let top = -40; top < height; top += 4) {
        const scale = bedtimeScale(bedtimeStage(width, height, { left, top }));
        assert.ok(scale >= 0.15, width + 'x' + height + ' with the summary at ' + left + ',' + top + ' draws it at ' + scale);
      }
    }
  }
  assert.deepStrictEqual(bedtimeStage(1180, 715, { left: 700, top: 40 }), { x: 0, y: 0, w: 688, h: 715 });
  assert.deepStrictEqual(bedtimeStage(744, 1030, { left: 150, top: 500 }), { x: 0, y: 0, w: 744, h: 488 });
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
