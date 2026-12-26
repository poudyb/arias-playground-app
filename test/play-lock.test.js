'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { parsePlayDeadline, playTimeIsUp, nextPlayDeadline, liftsPlayDeadline } = require('../shared/portal-storage.js');
const { makeGrownUpProblem, isGrownUpAnswer, grownUpRestMs, parseGrownUpRest, afterGrownUpMiss } = require('../shared/grown-ups.js');

const MINUTE = 60 * 1000;

test('a saved deadline reads back, and anything else reads as no limit', () => {
  assert.deepStrictEqual(parsePlayDeadline('{"endsAt":120000,"limitMinutes":2}'), { endsAt: 120000, limitMinutes: 2 });
  assert.strictEqual(parsePlayDeadline(null), null);
  assert.strictEqual(parsePlayDeadline('{"endsAt":null}'), null);
  assert.strictEqual(parsePlayDeadline('{"endsAt":"soon"}'), null);
  assert.strictEqual(parsePlayDeadline('not json'), null);
});

test('the app is locked from the deadline on, and never without one', () => {
  const deadline = { endsAt: 5000, limitMinutes: 1 };
  assert.strictEqual(playTimeIsUp(null, 9e15), false);
  assert.strictEqual(playTimeIsUp(deadline, 4999), false);
  assert.strictEqual(playTimeIsUp(deadline, 5000), true);
  assert.strictEqual(playTimeIsUp(deadline, 9e15), true);
});

test('a deadline stays put while the same limit is chosen again, and a new limit starts from now', () => {
  const running = { endsAt: 10 * MINUTE, limitMinutes: 10 };
  assert.strictEqual(nextPlayDeadline(running, 10, 3 * MINUTE), running);
  assert.deepStrictEqual(nextPlayDeadline(running, 5, 3 * MINUTE), { endsAt: 8 * MINUTE, limitMinutes: 5 });
  assert.deepStrictEqual(nextPlayDeadline(running, 10, 11 * MINUTE), { endsAt: 21 * MINUTE, limitMinutes: 10 });
  assert.deepStrictEqual(nextPlayDeadline(null, 15, 0), { endsAt: 15 * MINUTE, limitMinutes: 15 });
  assert.strictEqual(nextPlayDeadline(running, null, 3 * MINUTE), null);
});

test('only a later deadline or no limit at all counts as lifting the running one', () => {
  const running = { endsAt: 10 * MINUTE, limitMinutes: 10 };
  assert.strictEqual(liftsPlayDeadline(running, null), true);
  assert.strictEqual(liftsPlayDeadline(running, { endsAt: 10 * MINUTE + 1, limitMinutes: 15 }), true);
  assert.strictEqual(liftsPlayDeadline(running, running), false);
  assert.strictEqual(liftsPlayDeadline(running, { endsAt: 8 * MINUTE, limitMinutes: 5 }), false);
  assert.strictEqual(liftsPlayDeadline(null, null), false);
  assert.strictEqual(liftsPlayDeadline(null, { endsAt: MINUTE, limitMinutes: 1 }), false);
});

test('a grown-up problem multiplies two numbers from 3 to 9 into a two-digit answer, and never repeats the last one', () => {
  let seed = 7;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }
  const seen = new Set();
  let previous = null;
  for (let i = 0; i < 2000; i++) {
    const problem = makeGrownUpProblem(random, previous);
    assert.ok(problem.a >= 3 && problem.a <= 9 && problem.b >= 3 && problem.b <= 9, JSON.stringify(problem));
    assert.ok(problem.a * problem.b >= 10, 'one digit ' + JSON.stringify(problem));
    assert.ok(!previous || problem.a !== previous.a || problem.b !== previous.b, 'repeated ' + JSON.stringify(problem));
    seen.add(problem.a + 'x' + problem.b);
    previous = problem;
  }
  assert.strictEqual(seen.size, 48);
});

test('only the product, typed in full, answers a grown-up problem', () => {
  const problem = { a: 7, b: 8 };
  assert.strictEqual(isGrownUpAnswer(problem, '56'), true);
  assert.strictEqual(isGrownUpAnswer(problem, '5'), false);
  assert.strictEqual(isGrownUpAnswer(problem, '65'), false);
  assert.strictEqual(isGrownUpAnswer(problem, ''), false);
});

test('each wrong answer in a row doubles the rest, up to half a minute, so guessing at random gets nowhere', () => {
  const rests = [1, 2, 3, 4, 5, 6, 40].map(grownUpRestMs);
  assert.deepStrictEqual(rests, [2000, 4000, 8000, 16000, 30000, 30000, 30000]);
});

test('a rest is kept as the misses so far and when it ends, and anything else reads as no rest', () => {
  const first = afterGrownUpMiss(parseGrownUpRest(null), 1000);
  assert.deepStrictEqual(first, { misses: 1, until: 3000, ms: 2000 });
  const second = afterGrownUpMiss(parseGrownUpRest(JSON.stringify(first)), 5000);
  assert.deepStrictEqual(second, { misses: 2, until: 9000, ms: 4000 });
  [null, '', 'nope', '{}', '{"misses":"2","until":9000,"ms":4000}'].forEach(function (raw) {
    assert.deepStrictEqual(parseGrownUpRest(raw), { misses: 0, until: 0, ms: 0 }, String(raw));
  });
});
