'use strict';
const test = require('node:test');
const assert = require('node:assert');
const calc = require('../shared/calc-logic.js');

function pressAll(keys, rules) {
  let s = calc.emptyCalc();
  for (const k of keys) s = calc.calcPress(s, k, rules);
  return s;
}

function enabledKeys(s, rules) {
  return calc.CALC_KEYS.filter((k) => k !== calc.CALC_CLEAR_KEY && calc.isKeyEnabled(s, k, rules));
}

// A tiny seeded generator so the random walk is the same every run.
function seeded(seed) {
  let x = seed >>> 0;
  return function() {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

const DIGITS = calc.CALC_DIGIT_KEYS;

test('there is no 0; besides numbers, plus and minus there are only = and C', () => {
  assert.deepStrictEqual(calc.CALC_KEYS, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '-', '=', 'C']);
});

test('a clean screen only takes a number: no minus first, no equals', () => {
  assert.deepStrictEqual(enabledKeys(calc.emptyCalc()), DIGITS);
});

test('after one number only plus and minus are on: no second number, no swapping it', () => {
  const s = pressAll(['5']);
  assert.deepStrictEqual(enabledKeys(s), ['+', '-']);
  assert.strictEqual(calc.calcPress(s, '3'), s, '5 then 3 does nothing: never 3, never fifty-three');
});

test('minus can take everything away, down to zero but never below', () => {
  assert.deepStrictEqual(enabledKeys(pressAll(['1'])), ['+', '-']);
  assert.deepStrictEqual(enabledKeys(pressAll(['4', '-'])), ['1', '2', '3', '4']);
  assert.deepStrictEqual(enabledKeys(pressAll(['4', '+'])), DIGITS);
});

test('5 - 5 = 0: zero is an answer, said "zero", and from it only plus carries on', () => {
  const zero = pressAll(['5', '-', '5', '=']);
  assert.deepStrictEqual(zero, { a: 5, op: '-', b: 5, result: 0 });
  assert.strictEqual(calc.equationText(zero), '5 − 5 = 0');
  assert.strictEqual(calc.equationWords(zero), 'five minus five equals zero');
  assert.deepStrictEqual(enabledKeys(zero), ['+'], 'nothing can be taken from zero');
  const carried = calc.calcPress(zero, '+');
  assert.deepStrictEqual(carried, { a: 0, op: '+', b: null, result: null });
  assert.deepStrictEqual(enabledKeys(carried), DIGITS);
  assert.strictEqual(calc.equationWords(pressAll(['5', '-', '5', '=', '+', '3', '='])), 'zero plus three equals three');
});

test('a whole sum lights only equals, and equals gives the answer', () => {
  const s = pressAll(['3', '+', '4']);
  assert.deepStrictEqual(s, { a: 3, op: '+', b: 4, result: null });
  assert.deepStrictEqual(enabledKeys(s), ['=']);
  assert.deepStrictEqual(calc.calcPress(s, '='), { a: 3, op: '+', b: 4, result: 7 });
  assert.deepStrictEqual(pressAll(['9', '-', '2', '=']), { a: 9, op: '-', b: 2, result: 7 });
});

test('equals works once: it never repeats', () => {
  const s = pressAll(['3', '+', '4', '=']);
  assert.strictEqual(calc.calcPress(s, '='), s);
});

test('after the answer no number can wipe the sum: only plus, minus and C are on', () => {
  const s = pressAll(['3', '+', '4', '=']);
  assert.deepStrictEqual(enabledKeys(s), ['+', '-']);
  assert.ok(calc.isKeyEnabled(s, 'C'));
  DIGITS.forEach((d) => assert.strictEqual(calc.calcPress(s, d), s, d + ' does nothing'));
});

test('Quiz: after any answer that isn\'t the number, a sign carries on toward it, and the hint is a key that is on', () => {
  calc.MAKE_RUNGS.forEach((rung) => {
    for (let target = rung.min; target <= rung.max; target++) {
      const rules = calc.makeRules(rung, target);
      for (const a of DIGITS) for (const op of rung.ops) for (const b of DIGITS) {
        const s = pressAll([a, op, b, '='], rules);
        if (s.result == null || s.result === target) continue;
        const where = a + op + b + ' making ' + target;
        DIGITS.forEach((d) => assert.ok(!calc.isKeyEnabled(s, d, rules), where));
        const wayOn = calc.carryKeyToward(s.result, target, rules);
        assert.ok(wayOn && calc.isKeyEnabled(s, wayOn, rules), where);
        assert.strictEqual(calc.hintKeyFor(s, target, rules), wayOn, where);
      }
    }
  });
});

test('C is always on and takes back only the last thing entered', () => {
  const steps = ['3', '+', '4', '='];
  for (let n = steps.length; n > 0; n--) {
    const s = pressAll(steps.slice(0, n));
    assert.ok(calc.isKeyEnabled(s, 'C'), 'C after ' + steps.slice(0, n).join(' '));
    assert.deepStrictEqual(calc.calcPress(s, 'C'), pressAll(steps.slice(0, n - 1)));
  }
  assert.deepStrictEqual(calc.calcPress(calc.emptyCalc(), 'C'), calc.emptyCalc());
});

test('Quiz has the same C, and its hint never points at it', () => {
  const rules = calc.makeRules(calc.makeRung(3), 5);
  const s = pressAll(['2', '+', '2'], rules);
  assert.ok(calc.isKeyEnabled(s, 'C', rules));
  assert.strictEqual(calc.hintKeyFor(s, 5, rules), '=');
});

test('an operator can\'t be pressed twice or swapped once chosen', () => {
  const s = pressAll(['5', '+']);
  assert.strictEqual(calc.calcPress(s, '+'), s);
  assert.strictEqual(calc.calcPress(s, '-'), s);
});

function assertSaneState(s, rules) {
  const inRange = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  assert.ok(s.a == null || inRange(s.a, rules.lowest, rules.highest), 'first number ' + s.a);
  assert.ok(s.a !== 0 || s.op === '+', 'zero only ever carries on with plus');
  assert.ok(s.b == null || inRange(s.b, 1, 9), 'second number ' + s.b);
  assert.ok(s.result == null || (inRange(s.result, rules.lowest, rules.highest) && s.result === calc.calcResult(s.a, s.op, s.b)), 'result ' + s.result);
  assert.ok(s.result !== 0 || s.op === '-', 'zero is only ever the answer to a minus');
  const ops = rules.ops.join('');
  const finished = rules.target != null && s.result != null;
  assert.ok(!finished || ops !== '+' || s.result <= rules.target, 'past ' + rules.target + ' with no minus');
  assert.ok(!finished || ops !== '-' || s.result >= rules.target, 'below ' + rules.target + ' with no plus');
}

test('no run of key presses can make a negative, a two-digit key, or an answer out of range', () => {
  const random = seeded(42);
  const ruleSets = [calc.FREE_RULES];
  calc.MAKE_RUNGS.forEach((rung) => {
    for (let t = rung.min; t <= rung.max; t++) ruleSets.push(calc.makeRules(rung, t));
  });
  for (const rules of ruleSets) {
    let s = calc.emptyCalc();
    for (let i = 0; i < 400; i++) {
      if (rules.target != null && s.result === rules.target) s = calc.emptyCalc();
      const keys = enabledKeys(s, rules);
      assert.ok(keys.length > 0, 'some key is always on: ' + JSON.stringify(s) + ' ' + JSON.stringify(rules));
      const k = keys[Math.floor(random() * keys.length)];
      const next = calc.calcPress(s, k, rules);
      assert.notStrictEqual(next, s, k + ' was enabled, so it must do something');
      s = next;
      assertSaneState(s, rules);
    }
  }
});

test('equationText and equationWords read the sum the way it is typed', () => {
  assert.strictEqual(calc.equationText(pressAll(['9', '-', '2', '='])), '9 − 2 = 7');
  assert.strictEqual(calc.equationWords(pressAll(['9', '-', '2', '='])), 'nine minus two equals seven');
  assert.strictEqual(calc.equationWords(pressAll(['9', '+'])), 'nine plus');
  assert.strictEqual(calc.equationWords(pressAll(['9', '+', '2'])), 'nine plus two');
  assert.strictEqual(calc.equationWords(pressAll(['9', '+', '9', '='])), 'nine plus nine equals eighteen');
});

test('Quiz only turns on the rung\'s operators, and no number is a dead end', () => {
  const rules = calc.makeRules(calc.makeRung(0));
  assert.deepStrictEqual(enabledKeys(pressAll(['4'], rules), rules), ['+']);
  const minus = calc.makeRules(calc.makeRung(2));
  assert.deepStrictEqual(enabledKeys(calc.emptyCalc(), minus), DIGITS.slice(1),
    'on a minus-only rung 1 has nothing it can take away, so it is off');
  assert.deepStrictEqual(enabledKeys(pressAll(['4'], minus), minus), ['-']);
  assert.deepStrictEqual(enabledKeys(pressAll(['4', '-'], minus), minus), ['1', '2', '3']);
});

test('every number on every Quiz rung can be made with the keys that rung leaves on', () => {
  calc.MAKE_RUNGS.forEach((rung, i) => {
    const rules = calc.makeRules(rung);
    for (let t = rung.min; t <= rung.max; t++) {
      assert.ok(calc.solutionsFor(t, rules).length > 0, 'rung ' + i + ' cannot make ' + t);
    }
    assert.ok(typeof rung.note === 'string' && rung.note.length > 0, 'rung ' + i + ' has a parent note');
  });
});

test('following the hint from any point that can still get there ends in the number', () => {
  calc.MAKE_RUNGS.forEach((rung) => {
    for (let t = rung.min; t <= rung.max; t++) {
      const rules = calc.makeRules(rung, t);
      // From a clean screen, and from every first number she can press.
      const starts = [[]].concat(DIGITS.filter((k) => calc.isKeyEnabled(calc.emptyCalc(), k, rules)).map((k) => [k]));
      for (const prefix of starts) {
        let s = pressAll(prefix, rules);
        for (let step = 0; step < 12 && s.result !== t; step++) {
          const key = calc.hintKeyFor(s, t, rules);
          assert.ok(key, 'a hint for ' + t + ' at ' + JSON.stringify(s));
          assert.ok(calc.isKeyEnabled(s, key, rules), 'the hint ' + key + ' is a key that is on');
          s = calc.calcPress(s, key, rules);
        }
        assert.strictEqual(s.result, t, 'hints from ' + prefix.join('') + ' make ' + t);
      }
    }
  });
});

test('the first hint for a number starts from the middle, not with 1', () => {
  const rules = calc.makeRules(calc.makeRung(1), 7);
  assert.strictEqual(calc.hintKeyFor(calc.emptyCalc(), 7, rules), '3');
  assert.strictEqual(calc.hintKeyFor(pressAll(['3'], rules), 7, rules), '+');
  assert.strictEqual(calc.hintKeyFor(pressAll(['3', '+'], rules), 7, rules), '4');
  assert.strictEqual(calc.hintKeyFor(pressAll(['3', '+', '4'], rules), 7, rules), '=');
  assert.ok(!calc.isKeyEnabled(calc.emptyCalc(), '9', rules), 'with no minus, 9 can never make 7, so it is off');
});

test('makeTarget stays in the rung\'s range and never repeats the last number', () => {
  const random = seeded(7);
  calc.MAKE_RUNGS.forEach((rung) => {
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const t = calc.makeTarget(rung, random, prev);
      assert.ok(t >= rung.min && t <= rung.max, 'target ' + t);
      assert.notStrictEqual(t, prev);
      prev = t;
    }
  });
});

test('makeRung clamps a stored rung that is out of range or junk', () => {
  assert.strictEqual(calc.makeRung(-3), calc.MAKE_RUNGS[0]);
  assert.strictEqual(calc.makeRung(99), calc.MAKE_RUNGS[calc.MAKE_RUNGS.length - 1]);
  assert.strictEqual(calc.makeRung('x'), calc.MAKE_RUNGS[0]);
});

test('in Quiz the number to make can\'t start a sum, but is on once a sum has started', () => {
  const plus = calc.makeRules(calc.makeRung(1), 5);
  assert.ok(!calc.isKeyEnabled(calc.emptyCalc(), '5', plus), 'not as the first number');
  assert.ok(calc.isKeyEnabled(pressAll(['2', '+'], plus), '3', plus), 'a second number that makes it is on');
  assert.ok(!calc.isKeyEnabled(pressAll(['2', '+'], plus), '5', plus), 'with no minus, 2 + 5 would pass 5, so it is off');
  const both = calc.makeRules(calc.makeRung(3), 3);
  assert.ok(!calc.isKeyEnabled(calc.emptyCalc(), '3', both));
  assert.ok(calc.isKeyEnabled(pressAll(['6', '-'], both), '3', both));
  // and after a finished sum, starting the next one
  assert.ok(!calc.isKeyEnabled(pressAll(['2', '+', '3', '='], plus), '5', plus));
  // Free Play has no target, so nothing extra is off
  assert.ok(calc.isKeyEnabled(calc.emptyCalc(), '5'));
});

test('the target being off never removes a right answer', () => {
  calc.MAKE_RUNGS.forEach((rung) => {
    for (let t = rung.min; t <= rung.max; t++) {
      const rules = calc.makeRules(rung, t);
      for (const sol of calc.solutionsFor(t, rules)) {
        const keys = [String(sol.a), sol.op, String(sol.b), '='];
        let s = calc.emptyCalc();
        for (const k of keys) {
          assert.ok(calc.isKeyEnabled(s, k, rules), sol.a + sol.op + sol.b + ' needs ' + k + ' on');
          s = calc.calcPress(s, k, rules);
        }
        assert.strictEqual(s.result, t);
      }
    }
  });
});

test('Free Play: after the answer, plus and minus carry on from it', () => {
  const s = pressAll(['3', '+', '4', '=']);
  assert.deepStrictEqual(enabledKeys(s), ['+', '-']);
  assert.deepStrictEqual(calc.calcPress(s, '+'), { a: 7, op: '+', b: null, result: null });
  assert.deepStrictEqual(calc.calcPress(s, '-'), { a: 7, op: '-', b: null, result: null });
  assert.strictEqual(calc.calcPress(s, '='), s, 'equals still never repeats');
});

test('carrying on goes past 18, up to 100 and no further', () => {
  const eighteen = pressAll(['9', '+', '9', '=']);
  assert.ok(calc.isKeyEnabled(eighteen, '+'), '18 carries on upward');
  assert.deepStrictEqual(enabledKeys(calc.calcPress(eighteen, '+')), DIGITS);
  assert.strictEqual(pressAll(['9', '+', '9', '=', '+', '1', '=']).result, 19);
  const upToNinety = ['9', '+', '9', '='].concat(...Array(8).fill(['+', '9', '=']));
  assert.strictEqual(pressAll(upToNinety).result, 90);
  const ninetyFive = pressAll(upToNinety.concat(['+', '5', '=', '+']));
  assert.strictEqual(ninetyFive.a, 95);
  assert.deepStrictEqual(enabledKeys(ninetyFive), ['1', '2', '3', '4', '5'], 'nothing past 100');
  const hundred = calc.calcPress(calc.calcPress(ninetyFive, '5'), '=');
  assert.strictEqual(hundred.result, 100);
  assert.ok(!calc.isKeyEnabled(hundred, '+'), 'nothing fits on top of 100');
  assert.deepStrictEqual(enabledKeys(calc.calcPress(hundred, '-')), DIGITS);
  assert.deepStrictEqual(enabledKeys(pressAll(['3', '+', '2', '=', '-'])), ['1', '2', '3', '4', '5'], 'down to 0, never below');
  assert.ok(calc.isKeyEnabled(pressAll(['3', '-', '2', '=']), '-'), '1 can be taken away from 1');
});

test('the big numbers have words: nineteen, forty-seven, one hundred', () => {
  assert.strictEqual(calc.CALC_NUMBER_WORDS.length, 101);
  assert.strictEqual(calc.CALC_NUMBER_WORDS[18], 'eighteen');
  assert.strictEqual(calc.CALC_NUMBER_WORDS[19], 'nineteen');
  assert.strictEqual(calc.CALC_NUMBER_WORDS[20], 'twenty');
  assert.strictEqual(calc.CALC_NUMBER_WORDS[47], 'forty-seven');
  assert.strictEqual(calc.CALC_NUMBER_WORDS[90], 'ninety');
  assert.strictEqual(calc.CALC_NUMBER_WORDS[99], 'ninety-nine');
  assert.strictEqual(calc.CALC_NUMBER_WORDS[100], 'one hundred');
  assert.strictEqual(calc.equationWords(pressAll(['9', '+', '9', '=', '+', '1', '='])), 'eighteen plus one equals nineteen');
});

test('up to 18 keeps its rows of dots; 19, 47 and 100 go in ten frames', () => {
  assert.ok(!calc.usesTenFrames(7));
  assert.ok(!calc.usesTenFrames(18));
  assert.ok(calc.usesTenFrames(19));
  assert.strictEqual(calc.tenFrameCount(19), 2);
  assert.strictEqual(calc.tenFrameCount(20), 2);
  assert.strictEqual(calc.tenFrameCount(47), 5);
  assert.strictEqual(calc.tenFrameCount(100), 10);
  assert.strictEqual(calc.tenFrameColumns(19), 1, 'two frames stack, so their dots stay near full size');
  assert.strictEqual(calc.tenFrameColumns(47), 1);
  assert.strictEqual(calc.tenFrameColumns(50), 1);
  assert.strictEqual(calc.tenFrameColumns(51), 2);
  assert.strictEqual(calc.tenFrameColumns(100), 2);
});

test('Quiz keeps its answers from 1 to 18: no zero, nothing past 18', () => {
  const rules = calc.makeRules(calc.makeRung(3), 7);
  assert.ok(!calc.isKeyEnabled(pressAll(['5', '-'], rules), '5', rules), '5 - 5 is off in Quiz');
  const eighteen = pressAll(['9', '+', '9', '='], rules);
  assert.ok(!calc.isKeyEnabled(eighteen, '+', rules), 'nothing past 18 in Quiz');
});

test('Quiz, plus only: no key can take her past the number', () => {
  const rules = calc.makeRules(calc.makeRung(1), 7);
  assert.deepStrictEqual(enabledKeys(calc.emptyCalc(), rules), ['1', '2', '3', '4', '5', '6']);
  assert.deepStrictEqual(enabledKeys(pressAll(['3', '+'], rules), rules), ['1', '2', '3', '4']);
  const short = pressAll(['3', '+', '2', '='], rules);
  assert.ok(calc.isKeyEnabled(short, '+', rules), 'five carries on toward seven');
  assert.deepStrictEqual(enabledKeys(calc.calcPress(short, '+', rules), rules), ['1', '2']);
  const two = calc.makeRules(calc.makeRung(0), 2);
  assert.deepStrictEqual(enabledKeys(calc.emptyCalc(), two), ['1'], 'Make 2 lights only 1');
});

test('Quiz, minus only: no key can take her below the number', () => {
  const rules = calc.makeRules(calc.makeRung(2), 3);
  assert.deepStrictEqual(enabledKeys(calc.emptyCalc(), rules), ['4', '5', '6', '7', '8', '9']);
  assert.deepStrictEqual(enabledKeys(pressAll(['6', '-'], rules), rules), ['1', '2', '3']);
  const over = pressAll(['6', '-', '1', '='], rules);
  assert.ok(calc.isKeyEnabled(over, '-', rules), 'five carries on down toward three');
  assert.deepStrictEqual(enabledKeys(calc.calcPress(over, '-', rules), rules), ['1', '2']);
});

test('Quiz, plus and minus: nothing extra is off, and an overshoot can come back', () => {
  const rules = calc.makeRules(calc.makeRung(3), 7);
  assert.deepStrictEqual(enabledKeys(calc.emptyCalc(), rules), ['1', '2', '3', '4', '5', '6', '8', '9']);
  const over = pressAll(['4', '+', '5', '='], rules);
  assert.ok(calc.isKeyEnabled(over, '-', rules) && calc.isKeyEnabled(over, '+', rules));
  assert.strictEqual(calc.carryKeyToward(over.result, 7, rules), '-');
  assert.strictEqual(calc.carryKeyToward(5, 7, rules), '+');
  assert.strictEqual(calc.carryKeyToward(7, 7, rules), null);
});

test('a Quiz round made in one sum is clean, in two it is helped, in three or by a step away it is missed', () => {
  assert.strictEqual(calc.makeRoundOutcome(1, false, false), 'clean');
  assert.strictEqual(calc.makeRoundOutcome(1, false, true), 'assisted');
  assert.strictEqual(calc.makeRoundOutcome(2, false, false), 'assisted');
  assert.strictEqual(calc.makeRoundOutcome(3, false, false), 'missed');
  assert.strictEqual(calc.makeRoundOutcome(2, true, false), 'missed');
  assert.ok(calc.isStepAway(9, 10, 7), '9 + 1 = 10 when making 7 goes the wrong way');
  assert.ok(!calc.isStepAway(9, 8, 7));
  assert.ok(!calc.isStepAway(5, 7, 7));
});

test('after a short answer the hint points along the carry, then the rest of the way', () => {
  const rules = calc.makeRules(calc.makeRung(1), 7);
  assert.strictEqual(calc.hintKeyFor(pressAll(['3', '+', '1'], rules), 7, rules), '=', 'finish the sum, then carry on');
  const short = pressAll(['3', '+', '2', '='], rules);
  assert.strictEqual(calc.hintKeyFor(short, 7, rules), '+');
  assert.strictEqual(calc.hintKeyFor(calc.calcPress(short, '+', rules), 7, rules), '2');
  const mixed = calc.makeRules(calc.makeRung(3), 7);
  assert.strictEqual(calc.hintKeyFor(pressAll(['4', '+', '5', '='], mixed), 7, mixed), '-');
});
