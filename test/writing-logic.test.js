'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const writing = require('../shared/writing-logic.js');
const alive = require('../shared/come-alive.js');
const { LETTER_STROKES, DIGIT_STROKES, WRITING_WORDS } = require('../data/letter-strokes.js');

const KEYS = Object.keys(LETTER_STROKES).sort();
const letters = {};
Object.entries({ ...LETTER_STROKES, ...DIGIT_STROKES }).forEach(([key, letter]) => {
  letters[key] = { w: letter.w, lines: letter.strokes.map((s) => alive.pathPoints(s.d, 40)[0].points) };
});

function draw(traces, step, points) {
  const pen = {};
  return writing.evenPoints(points, 2.5).map(([x, y]) => writing.inkTraces(pen, traces, x, y, writing.roadReach(step)));
}

test('there are 26 letters, all inside their box, each with a word that has it', () => {
  assert.strictEqual(KEYS.join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  assert.strictEqual(writing.WRITING_GROUPS.join('').split('').sort().join(''), KEYS.join(''));
  KEYS.forEach((key) => {
    const letter = LETTER_STROKES[key];
    letters[key].lines.forEach((line) => line.forEach((p) => {
      assert.ok(p[0] >= -1 && p[0] <= letter.w + 1 && p[1] >= -1 && p[1] <= 103, key + ' reaches ' + p);
    }));
    assert.strictEqual(letter.atEnd ? letter.word.slice(-1) : letter.word[0], key.toLowerCase());
    assert.ok(letter.emoji || fs.existsSync(path.join(__dirname, '../assets/spelling', letter.img)), key + ' has no picture');
  });
});

test('tracing a letter along its middle finishes it, at every step', () => {
  for (let step = 0; step < writing.WRITING_STEPS.length; step++) {
    Object.keys(letters).forEach((key) => {
      const traces = letters[key].lines.map(writing.makeTrace);
      letters[key].lines.forEach((line) => assert.ok(draw(traces, step, line).every((hit) => hit.on), key + ' at step ' + step));
      assert.ok(traces.every((t) => t.done), key + ' at step ' + step);
    });
  }
});

test('she can lift, trace from either end and take the strokes in any order', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    Object.entries(letters).forEach(([key, letter]) => {
      const traces = letter.lines.map(writing.makeTrace);
      for (const trace of traces.slice().reverse()) {
        const points = trace.samples.map(([x, y]) => [x + 4, y + 2]).reverse();
        const split = Math.floor(points.length / 2);
        draw(traces, i, points.slice(0, split + 1));
        draw(traces, i, points.slice(split));
      }
      assert.ok(traces.every((t) => t.done), key + ' ' + step.key);
    });
  });
});

test('covering every star with taps or sweeps across the page earns none', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    Object.entries(letters).forEach(([key, letter]) => {
      const traces = letter.lines.map(writing.makeTrace);
      for (const trace of traces) {
        for (const at of trace.pips) draw(traces, i, [trace.samples[at]]);
      }
      const zigzag = Array.from({ length: 31 }, (_, k) => [k % 2 ? 150 : -30, k * 5 - 20]);
      draw(traces, i, zigzag);
      draw(traces, i, zigzag.map(([x, y]) => [y, x]));
      assert.ok(traces.every((t) => !t.taken.some(Boolean)), key + ' ' + step.key);
    });
  });
});

test('going from the green dot into a scribble inside the road does not trace it', () => {
  const traces = letters.F.lines.map(writing.makeTrace);
  const zigzag = Array.from({ length: 51 }, (_, i) => [i % 2 ? 12 : -12, 2 * i]);
  draw(traces, 0, [[0, 0], ...zigzag]);
  assert.ok(!traces[0].taken.some(Boolean));
});

test('a finger that wobbles off the road carries on without lifting', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    Object.entries(letters).forEach(([key, letter]) => {
      const traces = letter.lines.map(writing.makeTrace);
      const longEnoughToWobbleOn = (trace) => trace.samples.length * 2.5 > writing.roadReach(i) * 4;
      traces.filter(longEnoughToWobbleOn).forEach((trace) => {
        const middle = Math.floor(trace.samples.length / 2);
        const [x, y] = trace.samples[middle];
        const pen = {};
        const reach = writing.roadReach(i);
        const wobble = [...trace.samples.slice(0, middle), [x - 60, y - 60], ...trace.samples.slice(middle + 4)];
        wobble.forEach(([px, py]) => writing.inkTraces(pen, traces, px, py, reach));
        assert.ok(trace.done, key + ' ' + step.key);
      });
    });
  });
});

test('a finger that leaves a stroke cannot land much further along and keep collecting', () => {
  const traces = letters.U.lines.map(writing.makeTrace);
  const points = traces[0].samples;
  draw(traces, 0, [...points.slice(0, 12), [-60, 30], [-60, 90], ...points.slice(40)]);
  assert.ok(traces[0].taken.some(Boolean));
  assert.ok(!traces[0].done);
  draw(traces, 0, points.slice(11));
  assert.ok(traces[0].done);
});

test('she can write all of F without ever lifting her finger', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    const traces = letters.F.lines.map(writing.makeTrace);
    const [stem, top, bar] = traces.map((trace) => trace.samples);
    draw(traces, i, [...stem, ...stem.slice().reverse(), ...top, ...top.slice().reverse(), ...stem.slice(0, 20), ...bar]);
    assert.deepStrictEqual(traces.map((t) => t.done), [true, true, true], step.key);
  });
});

test('a touch that comes down just outside the start still counts once it slides in', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    const traces = letters.F.lines.map(writing.makeTrace);
    draw(traces, i, [[-writing.roadReach(i) - 6, -4], ...traces[0].samples]);
    assert.ok(traces[0].done, step.key);
  });
});

test('one good beginning does not let a scribble write the rest of the letter', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    Object.entries(letters).forEach(([key, letter]) => {
      const traces = letter.lines.map(writing.makeTrace);
      const zigzag = Array.from({ length: 31 }, (_, k) => [k % 2 ? 150 : -30, k * 5 - 20]);
      draw(traces, i, [...traces[0].samples.slice(0, 6), ...zigzag]);
      if (traces.length > 1) assert.ok(!traces.every((t) => t.done), key + ' ' + step.key);
    });
  });
});

test('on a small letter a fingertip gets more room, up to the widest road and no further', () => {
  const widest = writing.roadReach(0);
  writing.WRITING_STEPS.forEach((step, i) => {
    assert.strictEqual(writing.fingerReach(i, 6), writing.roadReach(i), step.key + ' when the letter is big');
    assert.strictEqual(writing.fingerReach(i, 1.8), widest, step.key + ' in a long word');
  });
});

test('new letters come along even while she still needs the walls', () => {
  const book = writing.readBook(null);
  const dealt = [];
  for (let i = 0; i < 12; i++) {
    const key = writing.chooseLetter(book);
    dealt.push(key);
    writing.recordLetter(book, key, 'assisted');
  }
  assert.strictEqual(dealt.slice(0, 4).join(''), 'FUNA');
  assert.strictEqual(dealt.slice(8).sort().join(''), 'ILRT', 'the same four letters go round for ever: ' + dealt.join(''));
});

test('a finger can turn the corners of N without lifting', () => {
  writing.WRITING_STEPS.forEach((step, i) => {
    const traces = letters.N.lines.map(writing.makeTrace);
    draw(traces, i, [[0, 100], [0, 0], [74, 100], [74, 0]]);
    assert.ok(traces.every((t) => t.done), step.key);
  });
});

test('touching a finished stroke earns nothing but does not hit a wall', () => {
  const traces = letters.F.lines.map(writing.makeTrace);
  const reach = writing.roadReach(0);
  draw(traces, 0, traces[0].samples);
  assert.ok(traces[0].done);
  const touch = writing.inkTraces({}, traces, 0, 90, reach);
  assert.deepStrictEqual(touch.taken, []);
  assert.ok(!writing.outsideRoad(traces, 0, 90, reach));
  assert.ok(writing.outsideRoad(traces, 30, 90, reach));
});

test('no stroke is given away: with one left out, the letter is not finished', () => {
  for (let step = 0; step < writing.WRITING_STEPS.length; step++) {
    KEYS.forEach((key) => letters[key].lines.forEach((_, left) => {
      const traces = letters[key].lines.map(writing.makeTrace);
      letters[key].lines.forEach((line, i) => {
        if (i !== left) draw(traces, step, line);
      });
      assert.ok(!traces[left].done, key + ' stroke ' + (left + 1) + ' at step ' + step);
    }));
  }
});

test('every step has the letter on the page, to go over', () => {
  writing.WRITING_STEPS.forEach((step) => {
    assert.ok(step.road > 0, step.key);
    assert.ok(step.walls || step.dashes || step.pale, step.key + ' draws no letter');
  });
});

test('only a tidy try without help counts toward less of it', () => {
  assert.strictEqual(writing.tracedOutcome(200, 230, 10, false), 'clean');
  assert.strictEqual(writing.tracedOutcome(200, 230, 10, true), 'assisted');
  assert.strictEqual(writing.tracedOutcome(200, 700, 10, false), 'assisted');
  assert.strictEqual(writing.tracedOutcome(200, 200, 90, false), 'assisted');
  assert.strictEqual(writing.tracedOutcome(200, 200, 300, false), 'missed');
  assert.strictEqual(writing.tracedOutcome(200, 1500, 0, false), 'missed');
});

test('F, U and N come first, then the A she can write already', () => {
  const book = writing.readBook(null);
  const dealt = [];
  for (let i = 0; i < 12; i++) {
    const key = writing.chooseLetter(book);
    dealt.push(key);
    writing.recordLetter(book, key, 'clean');
  }
  assert.strictEqual(dealt.slice(0, 4).join(''), 'FUNA');
  assert.ok(book.A.own, 'A was asked for with the least help');
  // Once F, U and N need no walls, the rest of her name opens.
  assert.ok(dealt.slice(4, 7).every((key) => 'FUN'.includes(key)), dealt.join(''));
  assert.ok(dealt.slice(7).some((key) => 'IRLT'.includes(key)), dealt.join(''));
});

test('a letter climbs a step for each tidy try and comes back down after two hard ones', () => {
  const book = writing.readBook(null);
  const top = writing.WRITING_STEPS.length - 1;
  for (let i = 0; i < top; i++) writing.recordLetter(book, 'F', 'clean');
  assert.deepStrictEqual([book.F.step, book.F.own], [top, false]);
  writing.recordLetter(book, 'F', 'clean');
  assert.deepStrictEqual([book.F.step, book.F.own], [top, true]);
  writing.recordLetter(book, 'F', 'missed');
  assert.deepStrictEqual([book.F.step, book.F.own], [top, true]);
  writing.recordLetter(book, 'F', 'assisted');
  writing.recordLetter(book, 'F', 'missed');
  assert.deepStrictEqual([book.F.step, book.F.own], [top - 1, false]);
  assert.strictEqual(book.U.step, 0, 'the others stay where they are');
});

test('every letter turns up in the end', () => {
  const book = writing.readBook(null);
  const seen = {};
  for (let i = 0; i < 130; i++) {
    const key = writing.chooseLetter(book);
    seen[key] = true;
    writing.recordLetter(book, key, 'clean');
  }
  assert.strictEqual(Object.keys(seen).length, 26);
});

test('her name is the first word and every fourth, and the others use letters she has met', () => {
  const pool = ['tin', 'zoo', 'run', 'fox'].map((word) => ({ word }));
  const book = writing.readBook(null);
  assert.strictEqual(writing.chooseWord(book, WRITING_WORDS, pool, 0, []).word, 'aria');
  assert.strictEqual(writing.chooseWord(book, WRITING_WORDS, pool, 1, ['aria']).word, 'fun');
  assert.strictEqual(writing.chooseWord(book, WRITING_WORDS, pool, 2, ['aria', 'fun']).word, 'run');
  assert.strictEqual(writing.chooseWord(book, WRITING_WORDS, pool, 4, ['run']).word, 'aria');
});

test('what is remembered survives anything saved badly', () => {
  [null, 'not json', '[]', '3', '{"F":7}'].forEach((raw) => {
    const book = writing.readBook(raw);
    assert.deepStrictEqual([book.F.step, book.A.step], [0, writing.WRITING_HEAD_START.A], String(raw));
  });
  assert.strictEqual(writing.readBook('{"F":{"step":99}}').F.step, writing.WRITING_STEPS.length - 1);
});
