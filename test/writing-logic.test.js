'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const writing = require('../shared/writing-logic.js');
const alive = require('../shared/come-alive.js');
const { LETTER_STROKES, WRITING_WORDS } = require('../data/letter-strokes.js');

const KEYS = Object.keys(LETTER_STROKES).sort();
const letters = {};
KEYS.forEach((key) => {
  letters[key] = { w: LETTER_STROKES[key].w, lines: LETTER_STROKES[key].strokes.map((s) => alive.pathPoints(s.d, 40)[0].points) };
});

function dice(seed) {
  let at = seed;
  return () => { at = at * 16807 % 2147483647; return at / 2147483647; };
}

// The letter as a small hand draws it: every line wobbles, starts and stops a
// little off, and the whole thing leans.
function byHand(lines, rand) {
  const off = () => rand() + rand() + rand() - 1.5;
  const lean = off() * 0.15;
  return lines.map((line) => {
    const x = off() * 5;
    const y = off() * 5;
    const turn = [rand() * 6, rand() * 6];
    return writing.evenPoints(line, 4).map((p, i) => [
      p[0] + x + Math.sin(i * 0.2 + turn[0]) * 4 + (100 - p[1]) * lean, p[1] + y + Math.sin(i * 0.17 + turn[1]) * 4
    ]);
  });
}

test('there are 26 letters, all inside their box, each with a word that has it', () => {
  assert.strictEqual(KEYS.join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  assert.strictEqual(writing.WRITING_GROUPS.join('').split('').sort().join(''), KEYS.join(''));
  KEYS.forEach((key) => {
    const letter = LETTER_STROKES[key];
    letters[key].lines.forEach((line) => line.forEach((p) => {
      assert.ok(p[0] >= -1 && p[0] <= letter.w + 1 && p[1] >= -1 && p[1] <= 103, key + ' reaches ' + p);
    }));
    letter.strokes.forEach((s) => assert.ok(s.say, key));
    assert.strictEqual(letter.atEnd ? letter.word.slice(-1) : letter.word[0], key.toLowerCase());
    assert.ok(letter.emoji || fs.existsSync(path.join(__dirname, '../assets/spelling', letter.img)), key + ' has no picture');
  });
});

test('tracing a letter along its middle finishes it, on every kind of road', () => {
  for (let step = 0; step <= writing.LAST_GUIDED_STEP; step++) {
    KEYS.forEach((key) => {
      const traces = letters[key].lines.map(writing.makeTrace);
      letters[key].lines.forEach((line) => writing.evenPoints(line, 2.5).forEach((p) => {
        assert.ok(writing.inkTraces(traces, p[0], p[1], writing.roadReach(step)).on);
      }));
      assert.ok(traces.every((t) => t.done), key + ' at step ' + step);
    });
  }
});

test('no stroke is given away: with one left out, the letter is not finished', () => {
  for (let step = 0; step <= writing.LAST_GUIDED_STEP; step++) {
    KEYS.forEach((key) => letters[key].lines.forEach((_, left) => {
      const traces = letters[key].lines.map(writing.makeTrace);
      letters[key].lines.forEach((line, i) => {
        if (i !== left) writing.evenPoints(line, 2.5).forEach((p) => writing.inkTraces(traces, p[0], p[1], writing.roadReach(step)));
      });
      assert.ok(!traces[left].done, key + ' stroke ' + (left + 1) + ' at step ' + step);
    }));
  }
});

test('on an empty page a wobbly letter counts, any size, anywhere and in any order', () => {
  const rand = dice(11);
  let right = 0;
  let tried = 0;
  KEYS.forEach((key) => {
    for (let i = 0; i < 6; i++) {
      const drawn = byHand(letters[key].lines, rand).map((line) => line.map((p) => [p[0] * 0.5 + 200, p[1] * 0.6 - 40]));
      if (i % 2) drawn.reverse().forEach((line) => line.reverse());
      tried += 1;
      if (writing.isLetter(drawn, key, letters)) right += 1;
    }
  });
  assert.ok(right / tried > 0.9, right + ' of ' + tried);
});

test('another letter, a backwards one, a half one or a scribble does not', () => {
  KEYS.forEach((key) => KEYS.forEach((other) => {
    if (other !== key) assert.ok(!writing.isLetter(letters[other].lines, key, letters), other + ' passed for ' + key);
  }));
  'BCDEFGJKLNPQRSZ'.split('').forEach((key) => {
    const back = letters[key].lines.map((line) => line.map((p) => [letters[key].w - p[0], p[1]]));
    assert.ok(!writing.isLetter(back, key, letters), key + ' backwards');
  });
  'ABDEFHKMNPRTXY'.split('').forEach((key) => {
    assert.ok(!writing.isLetter(letters[key].lines.slice(0, -1), key, letters), key + ' without its last stroke');
  });
  // Round and round, and to and fro, from a little of it to a lot.
  [40, 160].forEach((long) => [[1.9, 1.3], [0.9, 0.13], [0.11, 1.7]].forEach((pace) => {
    const scribble = [];
    for (let i = 0; i < long; i++) scribble.push([50 + 45 * Math.sin(i * pace[0]), 50 + 48 * Math.cos(i * pace[1])]);
    assert.deepStrictEqual(KEYS.filter((key) => writing.isLetter([scribble], key, letters)), [], long + ' at ' + pace);
  }));
  KEYS.forEach((key) => assert.ok(writing.isLetter(letters[key].lines.concat(letters[key].lines), key, letters), key + ' gone over twice'));
  assert.ok(!writing.isLetter([], 'A', letters));
  assert.ok(!writing.isLetter([[[5, 5]]], 'A', letters));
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
  assert.ok(book.A.own, 'A was asked for with no help');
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
    assert.deepStrictEqual(writing.readDrawings(raw), {});
  });
  assert.strictEqual(writing.readBook('{"F":{"step":99}}').F.step, writing.WRITING_STEPS.length - 1);
  const kept = writing.readDrawings(JSON.stringify({
    F: { step: 1, color: 2, lines: [[0, 0, 0, 100], [1], ['x', 2, 3, 4]] }, U: { lines: 'no' }, Q: { lines: [[1, 2, 3]] }
  }));
  assert.deepStrictEqual(kept, { F: { step: 1, color: 2, lines: [[0, 0, 0, 100]] } });
});

test('a kept drawing is small and still looks the same', () => {
  const drawn = byHand(letters.R.lines, dice(5)).map((line) => writing.evenPoints(line, 0.7));
  const packed = writing.packInk(drawn);
  assert.ok(JSON.stringify(packed).length < 2200, JSON.stringify(packed).length + ' characters');
  assert.ok(writing.isLetter(writing.unpackInk(packed), 'R', letters));
});
