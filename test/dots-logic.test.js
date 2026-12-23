'use strict';
const test = require('node:test');
const assert = require('node:assert');
const dots = require('../shared/dots-logic.js');
const alive = require('../shared/come-alive.js');
const { DOT_PICTURES } = require('../data/dot-pictures.js');

const pictures = DOT_PICTURES.map((p) => Object.assign({}, p, { points: alive.pathPoints(p.line)[0].points }));
const kinds = ['numbers', 'letters'];

test('every picture is one line that closes, and stays on its board', () => {
  pictures.forEach((p) => {
    const strokes = alive.pathPoints(p.line);
    assert.strictEqual(strokes.length, 1, p.key);
    assert.ok(strokes[0].closed, p.key + ' is left open');
    p.points.forEach((q) => assert.ok(q[0] >= 0 && q[0] <= 100 && q[1] >= 0 && q[1] <= 100, p.key + ' runs off at ' + q));
  });
});

test('each level has plenty of pictures, with as many dots as it says', () => {
  dots.DOT_LEVELS.forEach((level, rung) => kinds.forEach((kind) => {
    const list = dots.picturesFor(rung, kind, pictures);
    assert.ok(list.length >= 8, 'level ' + rung + ' has ' + list.length + ' for ' + kind);
    list.forEach((p) => {
      const at = dots.chooseDots(p.points, level.dots[kind]);
      assert.strictEqual(at.length, level.dots[kind], p.key);
    });
  }));
  assert.strictEqual(dots.DOT_LEVELS[4].dots.letters, 26, 'the last level is the whole alphabet');
});

test('every picture turns up somewhere', () => {
  pictures.forEach((p) => {
    assert.ok(dots.DOT_LEVELS.some((level, rung) => dots.picturesFor(rung, 'numbers', [p]).length), p.key + ' is never dealt');
  });
});

test('dots start at the start, go round in order and keep apart', () => {
  pictures.forEach((p) => [7, 14, 20].forEach((count) => {
    const at = dots.chooseDots(p.points, count);
    assert.strictEqual(at[0], 0);
    at.forEach((d, i) => {
      if (i) assert.ok(d > at[i - 1]);
      at.slice(i + 1).forEach((e) => {
        const gap = Math.hypot(p.points[d][0] - p.points[e][0], p.points[d][1] - p.points[e][1]);
        assert.ok(gap >= dots.DOT_GAP - 1e-9, p.key + ' has dots ' + gap + ' apart');
      });
    });
  }));
});

test('more dots never look less like the picture', () => {
  pictures.forEach((p) => {
    const miss = (count) => dots.worstMiss(p.points, dots.chooseDots(p.points, count));
    assert.ok(miss(20) <= miss(7) + 1e-9, p.key);
  });
});

test('the stretches join up into the whole line, back to the first dot', () => {
  pictures.forEach((p) => {
    const at = dots.chooseDots(p.points, 10);
    const stretches = dots.lineStretches(p.points, at);
    assert.strictEqual(stretches.length, at.length);
    stretches.forEach((line, i) => {
      assert.deepStrictEqual(line[0], p.points[at[i]]);
      assert.deepStrictEqual(line[line.length - 1], p.points[at[(i + 1) % at.length]]);
    });
  });
});

test('no label sits on another dot or another label', () => {
  dots.DOT_LEVELS.forEach((level, rung) => kinds.forEach((kind) => {
    dots.picturesFor(rung, kind, pictures).forEach((p) => {
      const at = dots.chooseDots(p.points, level.dots[kind]);
      const labels = dots.placeLabels(p.points, at, 4.4, 5.2);
      labels.forEach((l, i) => {
        at.forEach((d) => {
          const gap = Math.hypot(p.points[d][0] - l[0], p.points[d][1] - l[1]);
          assert.ok(gap > 3, p.key + ' ' + kind + ' ' + dots.dotLabel(kind, i) + ' is on a dot');
        });
        labels.slice(i + 1).forEach((m) => assert.ok(Math.hypot(l[0] - m[0], l[1] - m[1]) > 2.6, p.key + ' has labels on top of each other'));
      });
    });
  }));
});

test('dots are named 1, 2, 3 or A, B, C', () => {
  assert.strictEqual(dots.dotLabel('numbers', 0), '1');
  assert.strictEqual(dots.dotLabel('numbers', 19), '20');
  assert.strictEqual(dots.dotLabel('letters', 25), 'Z');
});

test('a few wrong dots are fine; a lot, or a hint, hold her where she is', () => {
  assert.strictEqual(dots.dotsRoundOutcome(2, false), 'clean');
  assert.strictEqual(dots.dotsRoundOutcome(0, true), 'assisted');
  assert.strictEqual(dots.dotsRoundOutcome(3, true), 'missed');
});

test('every picture can come alive: its act, its scene, its drawing and its joints all exist', () => {
  pictures.forEach((p) => {
    assert.ok(alive.ALIVE_ACTS[p.act] && alive.ALIVE_PLACES[p.place] && alive.ALIVE_SCENES[p.place], p.key);
    assert.match(p.color, /^#[0-9a-f]{6}$/);
    const figure = dots.dotFigure(p, { x: 0, y: 0, w: 100, h: 100 });
    figure.parts.forEach((part) => {
      const strokes = part.points ? [{ points: part.points }] : alive.pathPoints(part.d);
      assert.ok(strokes.length && strokes.every((s) => s.points.length > 1), p.key + ' ' + part.d);
      strokes.forEach((s) => s.points.forEach((q) => {
        const bent = alive.bendPoint(q, part.on, figure.bones || [], 0.7, 1);
        assert.ok(Number.isFinite(bent[0]) && Number.isFinite(bent[1]), p.key + ' ' + part.d);
      }));
    });
  });
});
