'use strict';
const test = require('node:test');
const assert = require('node:assert');
const paint = require('../shared/paint-logic.js');

function mix(scoops) {
  return Object.keys(scoops).reduce(function(bowl, key) {
    return paint.pourInto(bowl, paint.paintByKey(key).parts, scoops[key]);
  }, paint.emptyBowl());
}

function nameOf(scoops) {
  return paint.namePaint(mix(scoops).parts).paint.key;
}

function rgb(parts) {
  const hex = paint.mixHex(parts);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

test('paint mixes like paint: yellow and blue make green, not gray', () => {
  assert.strictEqual(nameOf({ yellow: 1, blue: 1 }), 'green');
  assert.strictEqual(nameOf({ red: 1, yellow: 1 }), 'orange');
  assert.strictEqual(nameOf({ red: 1, blue: 1 }), 'purple');
  assert.strictEqual(nameOf({ red: 1, white: 1 }), 'pink');
  assert.strictEqual(nameOf({ red: 1, yellow: 1, blue: 1 }), 'brown');
  const [r, g, b] = rgb([0, 1, 1, 0, 0]);
  assert.ok(g > r + 40 && g > b + 40, 'a real green: ' + [r, g, b]);
});

test('the in-between colors come from two scoops of one and one of the other', () => {
  assert.strictEqual(nameOf({ red: 2, yellow: 1 }), 'red-orange');
  assert.strictEqual(nameOf({ red: 1, yellow: 2 }), 'yellow-orange');
  assert.strictEqual(nameOf({ yellow: 2, blue: 1 }), 'yellow-green');
  assert.strictEqual(nameOf({ yellow: 1, blue: 2 }), 'blue-green');
  assert.strictEqual(nameOf({ blue: 2, red: 1 }), 'blue-purple');
  assert.strictEqual(nameOf({ blue: 1, red: 2 }), 'red-purple');
});

test('a mixed color can be mixed again, and it comes to the same as its parts', () => {
  const orange = paint.paintByKey('orange').parts;
  const viaOrange = paint.pourInto(paint.pourInto(paint.emptyBowl(), orange, 2), [0, 0, 0, 1, 0], 2);
  const direct = mix({ red: 1, yellow: 1, white: 2 });
  assert.ok(paint.mixDistance(viaOrange.parts, direct.parts) < 0.01);
  assert.strictEqual(paint.namePaint(viaOrange.parts).paint.key, 'peach');
});

test('every color in the paint box fits the bowl, is called by its own name, and looks like no other', () => {
  const keys = paint.PAINTS.map((p) => p.key);
  assert.strictEqual(new Set(keys).size, keys.length);
  paint.PAINTS.forEach((p, i) => {
    const scoops = p.parts.reduce((a, b) => a + b);
    assert.ok(scoops <= paint.BOWL_SCOOPS, p.key + ' needs ' + scoops + ' scoops');
    assert.strictEqual(paint.namePaint(p.parts).paint.key, p.key);
    paint.PAINTS.slice(i + 1).forEach((q) => {
      const d = paint.mixDistance(p.parts, q.parts);
      assert.ok(d > 7, p.key + ' and ' + q.key + ' look the same: ' + d.toFixed(1));
    });
  });
});

test('a full bowl still takes a scoop, so no mix is ever stuck', () => {
  let bowl = mix({ red: paint.BOWL_SCOOPS });
  for (let i = 0; i < 12; i++) bowl = paint.pourInto(bowl, [0, 0, 0, 1, 0], 1);
  assert.ok(Math.abs(bowl.total - paint.BOWL_SCOOPS) < 1e-9);
  assert.ok(bowl.parts[3] / bowl.total > 0.75);
});

test('following the hint makes every color anyone can ask for, with the pots on the shelf', () => {
  paint.PAINT_LEVELS.forEach((level, rung) => {
    level.goals.forEach((key) => {
      const goal = paint.paintByKey(key);
      assert.ok(goal, 'no color called ' + key);
      let bowl = paint.emptyBowl();
      let pours = 0;
      while (!paint.hasMadePaint(bowl, goal)) {
        const next = paint.paintHint(bowl, goal);
        assert.ok(level.pots.includes(next), 'rung ' + rung + ' ' + key + ' needs ' + next);
        bowl = paint.pourInto(bowl, paint.paintByKey(next).parts, 1);
        pours += 1;
        assert.ok(pours <= 8, key + ' is never reached');
      }
      assert.ok(pours >= 2, key + ' is over in one pour');
    });
  });
});

test('one pour too many can always be put right, and the wrong paint has to be washed out', () => {
  const orange = paint.paintByKey('orange');
  assert.strictEqual(paint.paintHint(mix({ red: 3, yellow: 1 }), orange), 'yellow');
  assert.strictEqual(paint.paintHint(mix({ red: 1, blue: 1 }), orange), 'wash');
  assert.strictEqual(paint.paintRoundOutcome(0, false), 'clean');
  assert.strictEqual(paint.paintRoundOutcome(0, true), 'assisted');
  assert.strictEqual(paint.paintRoundOutcome(1, false), 'missed');
});

test('half of the colors are asked for before any of them comes round again', () => {
  paint.PAINT_LEVELS.forEach((level, rung) => {
    const seen = [];
    for (let i = 0; i < 60; i++) {
      const key = paint.pickPaintGoal(rung, seen).key;
      const apart = Math.min(level.goals.length - 1, Math.ceil(level.goals.length / 2));
      assert.ok(!seen.slice(-apart).includes(key), key + ' came back too soon on rung ' + rung);
      seen.push(key);
    }
    assert.deepStrictEqual([...new Set(seen)].sort(), level.goals.slice().sort());
  });
});

test('on the blue day every color asked for has blue in it, even with few to choose from', () => {
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const goal = paint.pickPaintGoal(0, seen, Math.random, 'blue');
    assert.ok(paint.isPaintInRecipe(goal, 'blue'), goal.key);
    assert.notStrictEqual(goal.key, seen[seen.length - 1]);
    seen.push(goal.key);
  }
});

test('the first rounds show the two paints that make the third, and pouring those two makes it', () => {
  const [first, second] = paint.PAINT_LEVELS;
  assert.ok(first.showsRecipe && !second.showsRecipe);
  assert.deepStrictEqual(first.goals, second.goals);
  first.goals.forEach((key) => {
    const goal = paint.paintByKey(key);
    const recipe = paint.paintRecipe(goal);
    assert.strictEqual(recipe.length, 2);
    const bowl = recipe.reduce((b, pot) => paint.pourInto(b, paint.paintByKey(pot).parts, 1), paint.emptyBowl());
    assert.ok(paint.hasMadePaint(bowl, goal), key);
  });
});

test('the shader is written from the same pigments', () => {
  const glsl = paint.paintGlsl();
  paint.PIGMENTS.forEach((p) => {
    p.K.concat(p.S).forEach((v) => assert.ok(glsl.includes(v.toFixed(5)), 'missing ' + v));
  });
});

test('she hears the ingredients, their amounts when they differ, and the color they make', () => {
  assert.strictEqual(paint.paintMixWords(['red', 'blue'], paint.paintByKey('purple')), 'Red and blue make purple!');
  assert.strictEqual(paint.paintMixWords(['purple', 'purple', 'red'], paint.paintByKey('red-purple')), 'Two scoops of purple and one scoop of red make magenta!');
  assert.strictEqual(paint.paintMixWords(['red', 'yellow', 'blue'], paint.paintByKey('brown')), 'Red, yellow and blue make brown!');
  assert.strictEqual(paint.paintMixWords(['purple', 'red'], paint.paintByKey('berry')), 'Purple and red make berry!');
});

test('a recipe can use a color she has in the box without changing the mix', () => {
  const magenta = paint.paintByKey('red-purple');
  assert.deepStrictEqual(paint.paintRecipe(magenta, {}), ['red', 'red', 'blue']);
  assert.deepStrictEqual(paint.paintRecipe(magenta, { purple: true }), ['purple', 'purple', 'red']);
  assert.deepStrictEqual(paint.paintRecipe(paint.paintByKey('peach'), { orange: true }), ['orange', 'white']);
  const fullBox = Object.fromEntries(paint.PAINTS.map(function (p) { return [p.key, true]; }));
  for (const goal of paint.PAINTS.filter(function (p) { return !paint.PIGMENT_KEYS.includes(p.key); })) {
    const recipe = paint.paintRecipe(goal, fullBox);
    assert.ok(!recipe.includes(goal.key));
    const bowl = recipe.reduce((b, key) => paint.pourInto(b, paint.paintByKey(key).parts), paint.emptyBowl());
    assert.ok(paint.mixDistance(bowl.parts, goal.parts) < 0.001, goal.name);
  }
});
