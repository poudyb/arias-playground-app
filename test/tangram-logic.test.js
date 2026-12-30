'use strict';
const test = require('node:test');
const assert = require('node:assert');
const tan = require('../shared/tangram-logic.js');
const alive = require('../shared/come-alive.js');
const { ALIVE_TRICKS } = require('../shared/alive-tricks.js');
const { TANGRAM_FIGURES } = require('../data/tangram-figures.js');

const byKey = {};
TANGRAM_FIGURES.forEach((f) => { byKey[f.key] = f; });
const shapesOf = (figure) => tan.figurePlaces(figure).map(tan.tanCorners);

test('the seven pieces are the real ones: together they make a square', () => {
  const area = (kind) => Math.abs(tan.areaOf(tan.tanCorners({ piece: kind, turn: 3, flip: true, x: 1, y: 2 })));
  assert.ok(Math.abs(area('L') - 2) < 1e-9);
  assert.ok(['M', 'Q', 'P'].every((kind) => Math.abs(area(kind) - 1) < 1e-9));
  assert.ok(Math.abs(area('S') - 0.5) < 1e-9);
  assert.ok(Math.abs(tan.TAN_SET.reduce((sum, kind) => sum + area(kind), 0) - 8) < 1e-9);
});

test('every picture is a real tangram: no piece on another, none from outside the set', () => {
  TANGRAM_FIGURES.forEach((figure) => {
    const shapes = shapesOf(figure);
    shapes.forEach((a, i) => shapes.slice(i + 1).forEach((b) => {
      assert.ok(tan.overlapArea(a, b) < 1e-6, figure.key + ' has overlapping pieces');
    }));
    const left = tan.TAN_SET.slice();
    figure.pieces.forEach((row) => {
      const at = left.indexOf(row[0]);
      assert.ok(at >= 0, figure.key + ' uses too many of ' + row[0]);
      left.splice(at, 1);
    });
  });
});

test('every level has its pictures, and the later ones use all seven pieces', () => {
  tan.TANGRAM_LEVELS.forEach((level, rung) => {
    assert.ok(level.figures.length >= 4);
    level.figures.forEach((key) => {
      assert.ok(byKey[key], 'no picture called ' + key);
      if (rung >= 2) assert.strictEqual(byKey[key].pieces.length, 7, key);
      else assert.ok(byKey[key].pieces.length < 7, key);
    });
  });
});

test('no picture comes back until she has seen them all, and no two of the same thing come close together', () => {
  const kept = {};
  const storage = { getItem: (key) => (key in kept ? kept[key] : null), setItem: (key, value) => { kept[key] = value; } };
  const open = () => tan.createTangramBag({ storageKey: 'bag', storage, nameOf: (key) => byKey[key].name });
  tan.TANGRAM_LEVELS.forEach((level, rung) => {
    delete kept.bag;
    let next = open();
    let before = [];
    for (let round = 0; round < 40; round++) {
      const seen = level.figures.map((_, i) => {
        if (i === 2) next = open();
        return next(rung);
      });
      assert.deepStrictEqual(seen.slice().sort(), level.figures.slice().sort());
      const names = before.concat(seen).map((key) => byKey[key].name);
      names.forEach((name, i) => assert.ok(!names.slice(i + 1, i + 3).includes(name), name + ' came back too soon: ' + names));
      before = seen;
    }
  });
  const next = open();
  const names = [];
  for (let i = 0; i < 5000; i++) {
    const name = byKey[next(Math.floor(Math.random() * tan.TANGRAM_LEVELS.length))].name;
    assert.ok(!names.slice(-3).includes(name), name + ' came back too soon on another level: ' + names.slice(-3));
    names.push(name);
  }
});

test('a broken note of what she has seen just starts the bag again', () => {
  ['{', 'null', '{"left":3}', '{"left":{"0":["gone"]},"recent":["fish"]}'].forEach((text) => {
    const next = tan.createTangramBag({ storageKey: 'bag', storage: { getItem: () => text, setItem() {} }, nameOf: (key) => byKey[key].name });
    assert.ok(tan.TANGRAM_LEVELS[0].figures.includes(next(0)));
  });
});

test('every piece is dealt the wrong way round, and never more than a few taps from right', () => {
  tan.TANGRAM_LEVELS.forEach((level) => level.figures.forEach((key) => {
    const places = tan.figurePlaces(byKey[key]);
    places.forEach((place) => {
      for (let n = 0; n < 24; n++) {
        const way = tan.dealtTurn(place.piece, places, () => n / 24);
        const own = places.filter((other) => other.piece === place.piece);
        assert.ok(!own.some((other) => tan.liesLike(way, other)), key + ': ' + place.piece + ' is dealt ready to go in');
        if (level.outline === 'whole') continue;
        const dropped = { piece: way.piece, turn: tan.squaredTo(way, place), flip: way.flip };
        const taps = tan.turnsToFit(dropped, place, tan.turnStep(place.piece, level.outline));
        assert.ok(taps >= 0 && taps <= 3, key + ': ' + place.piece + ' needs ' + taps + ' taps');
      }
    });
  }));
});

test('the tray never holds the pieces in the order they go in', () => {
  TANGRAM_FIGURES.forEach((figure) => {
    const pieces = figure.pieces.map((row) => ({ piece: row[0] }));
    const kinds = (list) => list.map((p) => p.piece).join('');
    for (let n = 0; n < 50; n++) {
      const order = tan.trayOrder(pieces);
      assert.strictEqual(new Set(order).size, pieces.length);
      assert.notStrictEqual(kinds(order), kinds(pieces), figure.key);
    }
  });
});

test('tapping alone reaches every way every piece can lie', () => {
  Object.keys(tan.TANS).forEach((kind) => {
    for (let turn = 0; turn < 8; turn++) {
      [false, true].forEach((flip) => {
        const n = tan.turnsToFit({ piece: kind, turn: 0, flip: false }, { piece: kind, turn, flip, x: 0, y: 0 }, tan.turnStep(kind, 'whole'));
        assert.ok(n >= 0 && n < 8, kind + ' never lies like ' + turn + ' ' + flip);
      });
    }
  });
});

test('a dropped piece goes to the nearest free place of its own shape', () => {
  const places = tan.figurePlaces(byKey.cat);
  const free = places.map((place, index) => ({ place, index }));
  places.forEach((place, i) => {
    const m = tan.placeMiddle(place);
    const near = tan.nearestPlace(place, [m[0] + 0.3, m[1] - 0.2], free, 1);
    assert.strictEqual(places[near.index].piece, place.piece);
    assert.strictEqual(near.index, i);
  });
  assert.strictEqual(tan.nearestPlace({ piece: 'Q' }, [20, 20], free, 1), null);
});

test('with only the whole shape to go by, pieces dropped roughly right still click in', () => {
  tan.TANGRAM_LEVELS[4].figures.forEach((key) => {
    const places = tan.figurePlaces(byKey[key]);
    const seated = [];
    places.forEach((place) => {
      const m = tan.placeMiddle(place);
      const at = tan.seatInWhole(place, [m[0] + 0.17, m[1] - 0.12], places, seated, 0.55);
      assert.ok(at, key + ': a ' + place.piece + ' would not go in');
      seated.push(tan.tanCorners(at));
    });
  });
});

test('any other way of filling the whole shape counts too', () => {
  const places = tan.figurePlaces(byKey.house);
  // The two big triangles the other way about: the square's other diagonal.
  const a = tan.placeByCorner(['L', 6, 0, -1, 3]);
  const first = tan.seatInWhole(a, tan.placeMiddle(a), places, [], 0.4);
  assert.ok(first, 'the first one goes in');
  const b = tan.placeByCorner(['L', 2, 0, 1, 1]);
  assert.ok(tan.seatInWhole(b, tan.placeMiddle(b), places, [tan.tanCorners(first)], 0.4), 'and so does the second');
});

test('a piece may not hang out of the shape or lie on another', () => {
  const shapes = shapesOf(byKey.house);
  assert.ok(tan.isInside(shapes[1], shapes));
  assert.ok(!tan.isInside(shapes[1].map((p) => [p[0] - 0.4, p[1]]), shapes));
  assert.ok(!tan.isClearOf(shapes[1], [shapes[1].map((p) => [p[0] + 0.3, p[1]])]));
});

test('a few wrong tries are fine; a lot, or a hint, hold her where she is', () => {
  assert.strictEqual(tan.tangramRoundOutcome(2, false), 'clean');
  assert.strictEqual(tan.tangramRoundOutcome(1, true), 'assisted');
  assert.strictEqual(tan.tangramRoundOutcome(3, false), 'missed');
});

test('nothing drawn on an unbuilt picture looks like another place for a piece', () => {
  TANGRAM_FIGURES.forEach((figure) => {
    (figure.details || []).forEach((part) => {
      const row = figure.pieces[part.on];
      if (row && !part.line) assert.strictEqual(part.fill === row[6], !!part.joins, figure.key + ' ' + part.d);
    });
  });
});

test('every picture can come alive: its act, its scene, its drawing and its joints all exist', () => {
  TANGRAM_FIGURES.forEach((figure) => {
    assert.ok(alive.ALIVE_ACTS[figure.act], figure.key);
    assert.ok(alive.ALIVE_PLACES[figure.place] && alive.ALIVE_SCENES[figure.place], figure.key);
    (figure.details || []).forEach((part) => {
      alive.pathPoints(part.d).forEach((stroke) => stroke.points.forEach((p) => {
        const q = alive.bendPoint(p, part.on, figure.bones || [], 0.7, 1);
        assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]), figure.key + ' ' + part.d);
      }));
    });
    figure.pieces.forEach((row) => assert.match(row[6], /^#[0-9a-f]{6}$/));
  });
});

test('every finished picture has its own trick for her tap', () => {
  TANGRAM_FIGURES.forEach((figure) => {
    const trick = ALIVE_TRICKS[figure.key];
    assert.ok(trick && trick.seconds > 0 && typeof trick.pose === 'function', figure.key);
  });
});
