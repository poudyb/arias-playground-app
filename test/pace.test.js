'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { addPaceGap, paceOfToday, paceLines } = require('../shared/pace.js');

function played(gaps) {
  return gaps.reduce(addPaceGap, null);
}

test('the slowest game comes first, with how often it was late', () => {
  const pages = { dots: played([20, 20, 20, 20]), fishing: played([20, 60, 100, 20]) };
  assert.deepStrictEqual(paceLines({ day: 'x', pages: pages }, 'Safari 17.6'), [
    'Safari 17.6', 'fishing: 20 a second, 50% late, longest 100 ms', 'dots: 50 a second, 0% late, longest 20 ms'
  ]);
});

test('yesterday is forgotten', () => {
  const kept = JSON.stringify({ day: 'Thu', pages: { dots: played([20]) } });
  assert.deepStrictEqual(paceOfToday(kept, 'Fri'), { day: 'Fri', pages: {} });
  assert.strictEqual(paceOfToday(kept, 'Thu').pages.dots.frames, 1);
  assert.deepStrictEqual(paceOfToday('broken', 'Fri').pages, {});
});
