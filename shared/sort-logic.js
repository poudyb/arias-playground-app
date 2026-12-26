const SORT_LEVELS = [
  {
    about: 'two holes, a circle and a square, each rimmed in its block\'s color',
    always: ['circle', 'square'], extra: [], count: [2, 2], pairs: [], rims: 'color', turned: 0
  },
  {
    about: 'three holes, the triangle added, still rimmed in color',
    always: ['circle', 'square', 'triangle'], extra: [], count: [3, 3], pairs: [], rims: 'color', turned: 0
  },
  {
    about: 'four holes, the star added, with plain rims',
    always: ['circle', 'square', 'triangle', 'star'], extra: [], count: [4, 4], pairs: [], rims: 'plain', turned: 0
  },
  {
    about: 'five holes, with look-alikes side by side (square and diamond, pentagon and hexagon)',
    always: ['square', 'diamond', 'pentagon', 'hexagon'], extra: ['circle', 'triangle', 'star'], count: [5, 5],
    pairs: [['square', 'diamond'], ['pentagon', 'hexagon']], rims: 'plain', turned: 0
  },
  {
    about: 'five or six holes, some of them turned',
    always: [], extra: ['circle', 'square', 'triangle', 'star', 'diamond', 'pentagon', 'hexagon'], count: [5, 6],
    pairs: [], rims: 'plain', turned: 2
  }
];

const SORT_BLOCK_SIZES = {
  circle: [0.9, 0.9],
  square: [0.8, 0.8],
  triangle: [1.06, 1.06 * Math.sqrt(3) / 2],
  star: [1.08, 1.03],
  diamond: [0.74, 1.04],
  pentagon: [0.98, 0.94],
  hexagon: [0.86, 0.99]
};

const SORT_HOLE_GROWTH = 1.16;

const SORT_SYMMETRY = { circle: 360, square: 90, triangle: 120, star: 72, diamond: 180, pentagon: 72, hexagon: 60 };

const SORT_TURNS = {
  square: [30, -30],
  triangle: [180, 90, -90],
  star: [180],
  diamond: [90],
  pentagon: [180],
  hexagon: [90]
};

const SORT_ROW_SPLITS = { 2: [[2]], 3: [[3]], 4: [[4], [2, 2]], 5: [[5], [3, 2]], 6: [[6], [3, 3]] };

const SORT_FIT_REACH = 0.95;
const SORT_BUMP_REACH = 0.55;

function sortShuffled(list, roll) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}

function sortPick(list, roll) {
  return list[Math.min(list.length - 1, Math.floor(roll() * list.length))];
}

function pairedOrder(kinds, pairs, roll) {
  const paired = [].concat.apply([], pairs);
  const lone = kinds.filter(function(kind) { return paired.indexOf(kind) < 0; });
  const [first, second] = sortShuffled(pairs, roll).map(function(pair) { return sortShuffled(pair, roll); });
  const firstRow = roll() < 0.5 ? first.concat(lone) : lone.concat(first);
  return firstRow.concat(second);
}

function colorsFor(kinds, shapes, roll) {
  const variants = kinds.map(function(kind) {
    return shapes.filter(function(item) { return item.shape === kind; });
  });
  const keys = [];
  const used = [];
  kinds.map(function(_, i) { return i; })
    .sort(function(a, b) { return variants[a].length - variants[b].length; })
    .forEach(function(i) {
      const fresh = variants[i].filter(function(item) { return used.indexOf(item.color) < 0; });
      const item = sortPick(fresh.length ? fresh : variants[i], roll);
      used.push(item.color);
      keys[i] = item.key;
    });
  return keys;
}

function turnsFor(kinds, turned, roll) {
  const turns = kinds.map(function() { return 0; });
  const turnable = kinds.map(function(_, i) { return i; }).filter(function(i) { return SORT_TURNS[kinds[i]]; });
  sortShuffled(turnable, roll).slice(0, turned).forEach(function(i) {
    turns[i] = sortPick(SORT_TURNS[kinds[i]], roll);
  });
  return turns;
}

function dealSortBoard(rung, shapes, random) {
  const roll = random || Math.random;
  const level = SORT_LEVELS[rung];
  const count = level.count[0] + Math.floor(roll() * (level.count[1] - level.count[0] + 1));
  const kinds = level.always.concat(sortShuffled(level.extra, roll).slice(0, count - level.always.length));
  const order = level.pairs.length ? pairedOrder(kinds, level.pairs, roll) : sortShuffled(kinds, roll);
  const keys = colorsFor(order, shapes, roll);
  const turns = turnsFor(order, level.turned, roll);
  return {
    rung: rung,
    holes: order.map(function(kind, i) { return { key: keys[i], kind: kind, turn: turns[i] }; })
  };
}

function restoreSortBoard(saved, shapes) {
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.holes) || !Array.isArray(saved.seated)) return null;
  if (!SORT_LEVELS[saved.rung]) return null;
  const holes = saved.holes.map(function(hole) {
    const item = hole && shapes.find(function(s) { return s.key === hole.key; });
    if (!item || !SORT_SYMMETRY[item.shape] || typeof hole.turn !== 'number') return null;
    return { key: item.key, kind: item.shape, turn: hole.turn };
  });
  if (holes.length < 2 || holes.length > 6 || holes.some(function(hole) { return !hole; })) return null;
  const seated = saved.seated.filter(function(i, at) {
    return Number.isInteger(i) && i >= 0 && i < holes.length && saved.seated.indexOf(i) === at;
  });
  if (seated.length === holes.length) return null;
  return {
    rung: saved.rung,
    holes: holes,
    seated: seated,
    misses: Number.isInteger(saved.misses) && saved.misses > 0 ? saved.misses : 0,
    hinted: saved.hinted === true
  };
}

function fitTurn(kind, turn) {
  const period = SORT_SYMMETRY[kind];
  const rest = ((turn % period) + period) % period;
  return rest > period / 2 ? rest - period : rest;
}

function sortPermutations(n) {
  if (n === 0) return [[]];
  const out = [];
  sortPermutations(n - 1).forEach(function(rest) {
    for (let at = 0; at <= rest.length; at++) out.push(rest.slice(0, at).concat([n - 1], rest.slice(at)));
  });
  return out;
}

function trayOrder(holeXs, slotXs, apart, random) {
  const roll = random || Math.random;
  let best = null;
  const clear = [];
  sortPermutations(holeXs.length).forEach(function(order) {
    const gap = Math.min.apply(null, order.map(function(hole, slot) { return Math.abs(slotXs[slot] - holeXs[hole]); }));
    if (gap >= apart) clear.push(order);
    if (!best || gap > best.gap) best = { order: order, gap: gap };
  });
  return clear.length ? sortPick(clear, roll) : best.order;
}

function sortDropTarget(holes, kind, at, unit) {
  let best = null;
  holes.forEach(function(hole, index) {
    if (hole.filled) return;
    const reach = Math.hypot(hole.x - at.x, hole.y - at.y) / unit;
    const fits = hole.kind === kind;
    if (reach > (fits ? SORT_FIT_REACH : SORT_BUMP_REACH)) return;
    if (!best || (fits && !best.fits) || (fits === best.fits && reach < best.reach)) {
      best = { index: index, fits: fits, reach: reach };
    }
  });
  return best;
}

function sortBoardOutcome(misses, hinted) {
  if (misses >= 2) return 'missed';
  return hinted ? 'assisted' : 'clean';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SORT_LEVELS,
    SORT_BLOCK_SIZES,
    SORT_HOLE_GROWTH,
    SORT_SYMMETRY,
    SORT_TURNS,
    SORT_ROW_SPLITS,
    dealSortBoard,
    restoreSortBoard,
    fitTurn,
    trayOrder,
    sortDropTarget,
    sortBoardOutcome
  };
}
