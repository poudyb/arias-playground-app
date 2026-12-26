'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const hunt = require('../shared/hunt-logic.js');
const { shapeOutline, boundsOf } = require('../shared/shape-outline.js');
const { HUNT_SCENES } = require('../data/hunt-scenes.js');

function seeded(seed) {
  let s = seed * 2654435761 >>> 0;
  return function() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RUNGS = hunt.HUNT_LEVELS.map((_, rung) => rung);
const LAYOUTS = Object.keys(hunt.HUNT_LAYOUTS);

function boxOf(thing, layout) {
  const b = boundsOf(shapeOutline(thing.shape, thing.size[0], thing.size[1]));
  return { left: thing[layout][0] + b.left, top: thing[layout][1] + b.top, w: b.w, h: b.h };
}

function overlaps(a, b) {
  return a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;
}

function sitsWellInside(inner, outer) {
  const edge = 10;
  return inner.left >= outer.left + edge && inner.top >= outer.top + edge &&
    inner.left + inner.w <= outer.left + outer.w - edge && inner.top + inner.h <= outer.top + outer.h - edge;
}

test('there are five rungs, and the fresh shapes on each are ones it asks for', () => {
  assert.strictEqual(hunt.HUNT_LEVELS.length, 5);
  hunt.HUNT_LEVELS.forEach((level) => {
    assert.ok(level.ask.every((shape) => hunt.HUNT_SHAPES.includes(shape)));
    assert.ok(level.fresh.every((shape) => level.ask.includes(shape)));
    assert.ok(level.about.length > 0);
  });
  assert.deepStrictEqual(hunt.HUNT_LEVELS.map((level) => level.findAll), [false, false, true, false, true]);
});

test('every thing is honestly its shape: round things and squares are as wide as tall, look-alikes are clearly not', () => {
  HUNT_SCENES.forEach((scene) => {
    scene.things.forEach((thing) => {
      const label = scene.key + ' ' + thing.key;
      assert.ok(hunt.HUNT_SHAPES.includes(thing.shape), label);
      assert.doesNotThrow(() => shapeOutline(thing.shape, thing.size[0], thing.size[1]), label);
      const long = Math.max(thing.size[0], thing.size[1]) / Math.min(thing.size[0], thing.size[1]);
      if (thing.shape === 'rectangle') assert.ok(long >= 1.35, label + ' is too close to a square');
      if (thing.shape === 'oval') assert.ok(long >= 1.25, label + ' is too close to a circle');
      if (thing.shape === 'diamond') assert.ok(thing.size[0] / thing.size[1] >= 0.55 && thing.size[0] / thing.size[1] <= 0.8, label);
      assert.ok(Math.min(thing.size[0], thing.size[1]) >= 60, label + ' is too small for a small finger');
      assert.ok(thing.name.length > 0 && thing.fill.length > 0, label);
    });
  });
});

test('things fit inside both layouts, and on the same rung one only ever sits well inside another, like a magnet on the fridge', () => {
  HUNT_SCENES.forEach((scene) => {
    const keys = scene.things.map((thing) => thing.key);
    assert.strictEqual(new Set(keys).size, keys.length, scene.key + ' has a repeated key');
    LAYOUTS.forEach((layout) => {
      const view = hunt.HUNT_LAYOUTS[layout];
      RUNGS.forEach((rung) => {
        const on = hunt.huntThingsOn(scene, rung);
        on.forEach((thing, i) => {
          const box = boxOf(thing, layout);
          assert.ok(box.left >= 0 && box.top >= 0 && box.left + box.w <= view.w && box.top + box.h <= view.h, scene.key + ' ' + thing.key + ' leaves the ' + layout + ' view');
          on.slice(i + 1).forEach((other) => {
            const later = boxOf(other, layout);
            assert.ok(!overlaps(box, later) || sitsWellInside(later, box), scene.key + ' ' + layout + ' rung ' + rung + ': ' + thing.key + ' and ' + other.key + ' overlap');
          });
        });
      });
    });
  });
});

test('each scene holds six to twelve things on every rung, and gets busier as she climbs', () => {
  HUNT_SCENES.forEach((scene) => {
    const counts = RUNGS.map((rung) => hunt.huntThingsOn(scene, rung).length);
    counts.forEach((count) => { assert.ok(count >= 6 && count <= 12, scene.key + ' has ' + count); });
    counts.slice(1).forEach((count, i) => { assert.ok(count >= counts[i], scene.key + ' gets emptier at rung ' + (i + 1)); });
  });
});

test('every rung can fill its round in every scene, and find-all shapes come two or three at a time', () => {
  HUNT_SCENES.forEach((scene) => {
    hunt.HUNT_LEVELS.forEach((level, rung) => {
      const askable = hunt.huntAskable(scene, rung);
      assert.ok(askable.length >= level.asks, scene.key + ' rung ' + rung + ' can ask only ' + askable.join(', '));
      level.fresh.forEach((shape) => { assert.ok(askable.includes(shape), scene.key + ' rung ' + rung + ' never shows a ' + shape); });
      if (level.findAll) {
        askable.forEach((shape) => {
          const count = hunt.huntCount(scene, rung, shape);
          assert.ok(count >= 2 && count <= 3, scene.key + ' rung ' + rung + ' has ' + count + ' ' + shape + 's');
        });
      }
    });
  });
});

test('look-alikes share a scene once ovals, hearts and diamonds arrive', () => {
  HUNT_SCENES.forEach((scene) => {
    [3, 4].forEach((rung) => {
      ['circle', 'oval', 'square', 'rectangle', 'diamond', 'heart'].forEach((shape) => {
        assert.ok(hunt.huntCount(scene, rung, shape) >= 1, scene.key + ' rung ' + rung + ' has no ' + shape);
      });
    });
    [0, 1, 2].forEach((rung) => {
      ['oval', 'heart', 'diamond'].forEach((shape) => {
        assert.strictEqual(hunt.huntCount(scene, rung, shape), 0, scene.key + ' shows a ' + shape + ' before she is asked for one');
      });
    });
  });
});

test('a round moves to the next scene and asks only shapes that scene can answer', () => {
  RUNGS.forEach((rung) => {
    let last = null;
    for (let seed = 1; seed <= 30; seed++) {
      const round = hunt.dealHuntRound(rung, HUNT_SCENES, last, seeded(seed));
      const scene = HUNT_SCENES.find((s) => s.key === round.scene);
      if (last) assert.notStrictEqual(round.scene, last);
      assert.strictEqual(round.asks.length, hunt.HUNT_LEVELS[rung].asks);
      assert.strictEqual(new Set(round.asks).size, round.asks.length);
      assert.ok(round.asks.every((shape) => hunt.huntAskable(scene, rung).includes(shape)));
      if (hunt.HUNT_LEVELS[rung].fresh.length) assert.ok(hunt.HUNT_LEVELS[rung].fresh.includes(round.asks[0]), 'a new shape leads');
      assert.deepStrictEqual([round.at, round.found, round.woke, round.misses, round.hinted], [0, [], [], 0, false]);
      last = round.scene;
    }
  });
  assert.strictEqual(hunt.dealHuntRound(0, HUNT_SCENES, null, seeded(1)).scene, 'playroom');
  assert.strictEqual(hunt.dealHuntRound(0, HUNT_SCENES, 'garden', seeded(1)).scene, 'playroom');
});

test('a saved round comes back as it was, and a broken one starts fresh', () => {
  const round = hunt.dealHuntRound(2, HUNT_SCENES, null, seeded(4));
  const scene = HUNT_SCENES.find((s) => s.key === round.scene);
  const first = hunt.huntThingsOn(scene, 2).find((thing) => thing.shape === round.asks[0]);
  const earlier = hunt.huntThingsOn(scene, 2).find((thing) => thing.shape !== round.asks[0]);
  const saved = Object.assign({}, round, {
    found: [first.key, first.key, 'door-that-is-not-there'], woke: [earlier.key, 'gone'], misses: 1, hinted: true
  });
  const back = hunt.restoreHuntRound(JSON.parse(JSON.stringify(saved)), HUNT_SCENES);
  assert.deepStrictEqual(back, Object.assign({}, round, { found: [first.key], woke: [earlier.key, first.key], misses: 1, hinted: true }));
  const fromBefore = Object.assign({}, saved);
  delete fromBefore.woke;
  assert.deepStrictEqual(hunt.restoreHuntRound(fromBefore, HUNT_SCENES).woke, [first.key], 'a round saved before things woke up wakes what it found');
  [null, 'x', {}, Object.assign({}, round, { rung: 9 }), Object.assign({}, round, { scene: 'moon' }),
    Object.assign({}, round, { at: 2 }), Object.assign({}, round, { asks: ['hexagon'] }), Object.assign({}, round, { asks: [] })]
    .forEach((bad) => { assert.strictEqual(hunt.restoreHuntRound(bad, HUNT_SCENES), null); });
});

test('the voice asks plainly and names what she found', () => {
  assert.strictEqual(hunt.huntPrompt('circle', false), 'Find a circle!');
  assert.strictEqual(hunt.huntPrompt('oval', false), 'Find an oval!');
  assert.strictEqual(hunt.huntPrompt('triangle', true), 'Find all the triangles!');
  assert.strictEqual(hunt.huntFoundLine({ name: 'clock', shape: 'circle' }), 'The clock is a circle!');
  assert.strictEqual(hunt.huntFoundLine({ name: 'pond', shape: 'oval' }), 'The pond is an oval!');
  assert.strictEqual(hunt.huntNeeded(HUNT_SCENES[0], 0, 'circle'), 1);
  assert.strictEqual(hunt.huntNeeded(HUNT_SCENES[0], 2, 'circle'), hunt.huntCount(HUNT_SCENES[0], 2, 'circle'));
});

test('every shape she can be asked for has an icon that is honestly that shape', () => {
  assert.deepStrictEqual(Object.keys(hunt.HUNT_ICON_SIZES).sort(), hunt.HUNT_SHAPES.slice().sort());
  hunt.HUNT_SHAPES.forEach((shape) => {
    assert.doesNotThrow(() => shapeOutline(shape, hunt.HUNT_ICON_SIZES[shape][0], hunt.HUNT_ICON_SIZES[shape][1]), shape);
  });
});

test('a round with one wrong tap still counts as smooth; two, or a hint, do not', () => {
  assert.strictEqual(hunt.huntRoundOutcome(0, false), 'clean');
  assert.strictEqual(hunt.huntRoundOutcome(1, false), 'clean');
  assert.strictEqual(hunt.huntRoundOutcome(0, true), 'assisted');
  assert.strictEqual(hunt.huntRoundOutcome(2, true), 'missed');
});

test('a tall screen gets the tall picture and a wide one the wide picture', () => {
  assert.strictEqual(hunt.huntLayoutFor(818, 1000), 'tall');
  assert.strictEqual(hunt.huntLayoutFor(818, 860), 'tall');
  assert.strictEqual(hunt.huntLayoutFor(1178, 660), 'wide');
  assert.strictEqual(hunt.huntLayoutFor(1424, 720), 'wide');
});

test('every thing in every picture knows how it wakes up', () => {
  for (const scene of HUNT_SCENES) {
    for (const thing of scene.things) assert.ok(hunt.HUNT_ACTS[thing.act], scene.key + ' ' + thing.key + ' has no way to wake up');
  }
  assert.deepStrictEqual(Object.keys(hunt.HUNT_EYE_RISE).sort(), hunt.HUNT_SHAPES.slice().sort(), 'every shape knows where its eyes go');
  const alive = fs.readFileSync(path.join(__dirname, '..', 'shared', 'come-alive.js'), 'utf8');
  Object.keys(hunt.HUNT_ACTS).forEach((act) => {
    const sound = hunt.HUNT_ACTS[act].sound;
    assert.ok(alive.includes('\n    ' + sound + ': function(ctx'), act + ' asks for ' + sound + ', which come-alive.js does not make');
  });
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'shapes.css'), 'utf8');
  Object.keys(hunt.HUNT_ACTS).forEach((act) => {
    assert.ok(css.includes('[data-act="' + act + '"]'), act + ' has no movement in styles/shapes.css');
  });
});

test('at night a thing only changes how it looks and what it is called, and the sun turns into the moon', () => {
  for (const scene of HUNT_SCENES) {
    for (const thing of scene.things) {
      if (!thing.night) {
        assert.strictEqual(hunt.huntLook(thing, true), thing);
        continue;
      }
      for (const key of Object.keys(thing.night)) assert.ok(hunt.HUNT_NIGHT_LOOK.includes(key), scene.key + ' ' + thing.key + ' changes its ' + key + ' at night');
      const night = hunt.huntLook(thing, true);
      assert.deepStrictEqual([night.key, night.shape, night.size, night.wide, night.tall, night.act], [thing.key, thing.shape, thing.size, thing.wide, thing.tall, thing.act]);
      assert.strictEqual(hunt.huntLook(thing, false), thing);
    }
  }
  const sun = HUNT_SCENES.find((scene) => scene.key === 'garden').things.find((thing) => thing.key === 'sun');
  assert.strictEqual(hunt.huntFoundLine(hunt.huntLook(sun, true)), 'The moon is a circle!');
});
