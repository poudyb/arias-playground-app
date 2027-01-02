// Mix Colors' colours, kept apart from the page so they can be tested.
//
// Paint is mixed the way paint mixes, not the way light does: blue and yellow
// make green, not gray. Every colour is an amount of five pigments, and each
// pigment soaks up (K) and scatters back (S) red, green and blue light by its
// own amount. Mixing adds those up and works out what comes back (Kubelka and
// Munk's formula). The numbers in PIGMENTS were fitted so that the five pots and
// the colours they make match the ones in Learn Colors as closely as real
// mixing allows.
//
// Because a mix is just five amounts, there is no end to it: a mixed colour can
// be poured into another one, and the answer is still right.
//
// The page draws moving paint with the same formula in a shader. paintGlsl()
// writes that shader's numbers from this table, so the two can't drift apart.

const PIGMENT_KEYS = ['red', 'yellow', 'blue', 'white', 'black'];

const PIGMENTS = [
  { K: [0.4894, 7.3738, 3.0108], S: [21.0042, 0.3158, 0.2042] },
  { K: [0.0317, 0.3086, 24.0879], S: [5.8219, 3.9001, 0.3874] },
  { K: [19.0248, 0.9517, 0.1878], S: [0.0188, 0.5295, 6.1754] },
  { K: [0.0012, 0.0003, 0.0024], S: [15.8352, 4.8844, 8.9953] },
  { K: [21.9488, 7.9392, 12.2216], S: [0.7851, 0.2768, 0.6328] }
];

// Above 1, the paint there is more of counts for more, which is what keeps
// red-orange and yellow-orange plainly different from orange.
const PIGMENT_SHARPNESS = 1.308;

// The bowl holds this many scoops. Past that, a scoop pushes out some of what
// was there, so there is always room for one more and she can always get there.
const BOWL_SCOOPS = 8;

function emptyBowl() {
  return { parts: [0, 0, 0, 0, 0], total: 0 };
}

function partsShare(parts) {
  const total = parts.reduce(function(sum, p) { return sum + p; }, 0);
  return parts.map(function(p) { return total > 0 ? p / total : 0; });
}

function pourInto(bowl, parts, scoops) {
  const amount = Math.min(scoops == null ? 1 : scoops, BOWL_SCOOPS);
  const share = partsShare(parts);
  const room = BOWL_SCOOPS - amount;
  const keep = bowl.total > room ? room / bowl.total : 1;
  const next = bowl.parts.map(function(p, i) { return p * keep + share[i] * amount; });
  return { parts: next, total: next.reduce(function(sum, p) { return sum + p; }, 0) };
}

// The colour of a mix, as linear light (0 to 1 for each of red, green, blue).
function mixLight(parts) {
  const share = partsShare(parts).map(function(p) { return p > 0 ? Math.pow(p, PIGMENT_SHARPNESS) : 0; });
  return [0, 1, 2].map(function(channel) {
    let k = 0;
    let s = 0;
    share.forEach(function(p, i) {
      k += p * PIGMENTS[i].K[channel];
      s += p * PIGMENTS[i].S[channel];
    });
    if (s === 0) return 1;
    const q = k / s;
    return 1 + q - Math.sqrt(q * q + 2 * q);
  });
}

function lightToByte(value) {
  const v = Math.max(0, Math.min(1, value));
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
}

function mixHex(parts) {
  return '#' + mixLight(parts).map(function(v) {
    return lightToByte(v).toString(16).padStart(2, '0');
  }).join('');
}

function lightToLab(rgb) {
  function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  const x = f((0.4124 * rgb[0] + 0.3576 * rgb[1] + 0.1805 * rgb[2]) / 0.9505);
  const y = f(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);
  const z = f((0.0193 * rgb[0] + 0.1192 * rgb[1] + 0.9505 * rgb[2]) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// How different two mixes look: under about 5 they pass for the same colour.
function mixDistance(a, b) {
  const labA = lightToLab(mixLight(a));
  const labB = lightToLab(mixLight(b));
  return Math.hypot(labA[0] - labB[0], labA[1] - labB[1], labA[2] - labB[2]);
}

// Every colour with a place in the paint box, by the recipe that makes it
// (scoops of red, yellow, blue, white, black). The rows are the colour wheel,
// the same with white in, the same with black in, and the ones with no hue.
const PAINTS = [
  { key: 'red', name: 'red', row: 'wheel', parts: [1, 0, 0, 0, 0] },
  { key: 'red-orange', name: 'vermilion', row: 'wheel', parts: [2, 1, 0, 0, 0] },
  { key: 'orange', name: 'orange', row: 'wheel', parts: [1, 1, 0, 0, 0] },
  { key: 'yellow-orange', name: 'amber', row: 'wheel', parts: [1, 2, 0, 0, 0] },
  { key: 'yellow', name: 'yellow', row: 'wheel', parts: [0, 1, 0, 0, 0] },
  { key: 'yellow-green', name: 'lime', row: 'wheel', parts: [0, 2, 1, 0, 0] },
  { key: 'green', name: 'green', row: 'wheel', parts: [0, 1, 1, 0, 0] },
  { key: 'blue-green', name: 'jade', row: 'wheel', parts: [0, 1, 2, 0, 0] },
  { key: 'blue', name: 'blue', row: 'wheel', parts: [0, 0, 1, 0, 0] },
  { key: 'blue-purple', name: 'violet', row: 'wheel', parts: [1, 0, 2, 0, 0] },
  { key: 'purple', name: 'purple', row: 'wheel', parts: [1, 0, 1, 0, 0] },
  { key: 'red-purple', name: 'magenta', row: 'wheel', parts: [2, 0, 1, 0, 0] },

  { key: 'pink', name: 'pink', row: 'light', parts: [1, 0, 0, 1, 0] },
  { key: 'coral', name: 'coral', row: 'light', parts: [2, 1, 0, 2, 0] },
  { key: 'peach', name: 'peach', row: 'light', parts: [1, 1, 0, 2, 0] },
  { key: 'apricot', name: 'apricot', row: 'light', parts: [1, 2, 0, 2, 0] },
  { key: 'cream', name: 'cream', row: 'light', parts: [0, 1, 0, 3, 0] },
  { key: 'pistachio', name: 'pistachio', row: 'light', parts: [0, 2, 1, 3, 0] },
  { key: 'mint', name: 'mint', row: 'light', parts: [0, 1, 1, 3, 0] },
  { key: 'aqua', name: 'aqua', row: 'light', parts: [0, 1, 3, 3, 0] },
  { key: 'sky-blue', name: 'sky blue', row: 'light', parts: [0, 0, 1, 1, 0] },
  { key: 'periwinkle', name: 'periwinkle', row: 'light', parts: [1, 0, 3, 3, 0] },
  { key: 'lavender', name: 'lavender', row: 'light', parts: [1, 0, 1, 3, 0] },
  { key: 'orchid', name: 'orchid', row: 'light', parts: [2, 0, 1, 2, 0] },

  { key: 'maroon', name: 'maroon', row: 'dark', parts: [2, 0, 0, 0, 1] },
  { key: 'rust', name: 'rust', row: 'dark', parts: [3, 2, 0, 0, 1] },
  { key: 'bronze', name: 'bronze', row: 'dark', parts: [2, 2, 0, 0, 1] },
  { key: 'gold', name: 'gold', row: 'dark', parts: [1, 5, 0, 0, 1] },
  { key: 'olive', name: 'olive', row: 'dark', parts: [0, 2, 0, 0, 1] },
  { key: 'moss', name: 'moss green', row: 'dark', parts: [0, 2, 1, 0, 1] },
  { key: 'forest-green', name: 'forest green', row: 'dark', parts: [0, 1, 1, 0, 1] },
  { key: 'pine', name: 'pine green', row: 'dark', parts: [0, 1, 2, 0, 1] },
  { key: 'navy', name: 'navy blue', row: 'dark', parts: [0, 0, 1, 0, 1] },
  { key: 'midnight', name: 'midnight blue', row: 'dark', parts: [1, 0, 3, 0, 3] },
  { key: 'plum', name: 'plum', row: 'dark', parts: [1, 0, 1, 0, 1] },
  { key: 'berry', name: 'berry', row: 'dark', parts: [3, 0, 1, 0, 1] },

  { key: 'white', name: 'white', row: 'plain', parts: [0, 0, 0, 1, 0] },
  { key: 'light-gray', name: 'light gray', row: 'plain', parts: [0, 0, 0, 3, 1] },
  { key: 'gray', name: 'gray', row: 'plain', parts: [0, 0, 0, 1, 1] },
  { key: 'dark-gray', name: 'dark gray', row: 'plain', parts: [0, 0, 0, 1, 3] },
  { key: 'black', name: 'black', row: 'plain', parts: [0, 0, 0, 0, 1] },
  { key: 'chocolate', name: 'chocolate', row: 'plain', parts: [2, 2, 1, 0, 2] },
  { key: 'brown', name: 'brown', row: 'plain', parts: [1, 1, 1, 0, 0] },
  { key: 'tan', name: 'tan', row: 'plain', parts: [1, 1, 1, 3, 0] }
];

function paintByKey(key) {
  return PAINTS.find(function(p) { return p.key === key; }) || null;
}

// Whatever she has mixed, the named colour it looks most like.
function namePaint(parts) {
  let best = null;
  let bestDistance = Infinity;
  PAINTS.forEach(function(paint) {
    const d = mixDistance(parts, paint.parts);
    if (d < bestDistance) {
      best = paint;
      bestDistance = d;
    }
  });
  return { paint: best, distance: bestDistance };
}

// Make It: somebody wants a colour, and she mixes it. A mix counts as soon as the
// app would call it by that name, so what she hears and what counts always
// agree. Each rung offers only the pots listed, and asks for the colours listed.
const PAINT_LEVELS = [
  { about: 'two of the three main colors, with the two that make it shown',
    pots: ['red', 'yellow', 'blue'],
    goals: ['orange', 'green', 'purple'],
    showsRecipe: true },
  { about: 'two of the three main colors, a scoop of each',
    pots: ['red', 'yellow', 'blue'],
    goals: ['orange', 'green', 'purple'] },
  { about: 'white to make a color lighter',
    pots: ['red', 'yellow', 'blue', 'white'],
    goals: ['pink', 'sky-blue', 'cream'] },
  { about: 'the in-between colors: two scoops of one, one of another',
    pots: ['red', 'yellow', 'blue'],
    goals: ['red-orange', 'yellow-orange', 'yellow-green', 'blue-green', 'blue-purple', 'red-purple'] },
  { about: 'three paints in one color',
    pots: ['red', 'yellow', 'blue', 'white'],
    goals: ['peach', 'mint', 'lavender', 'brown', 'tan', 'coral', 'aqua'] },
  { about: 'black in the pots too, and any color in the paint box',
    pots: ['red', 'yellow', 'blue', 'white', 'black'],
    goals: ['gray', 'navy', 'maroon', 'forest-green', 'plum', 'olive', 'chocolate', 'bronze', 'orchid', 'periwinkle', 'apricot', 'pistachio'] }
];

function pickNotSeenLately(keys, seen, random) {
  const rand = random || Math.random;
  const resting = Math.min(keys.length - 1, Math.ceil(keys.length / 2));
  const known = seen.filter(function(key) { return keys.indexOf(key) >= 0; });
  const lately = known.slice(Math.max(0, known.length - resting));
  const pool = keys.filter(function(key) { return lately.indexOf(key) < 0; });
  return pool[Math.floor(rand() * pool.length)];
}

function pickPaintGoal(rung, seen, random, mustHave) {
  const goals = PAINT_LEVELS[rung].goals.filter(function(key) {
    return !mustHave || isPaintInRecipe(paintByKey(key), mustHave);
  });
  return paintByKey(pickNotSeenLately(goals, seen, random));
}

function pigmentScoops(parts) {
  return PIGMENT_KEYS.reduce(function(scoops, key, i) {
    return scoops.concat(new Array(parts[i]).fill(key));
  }, []);
}

function paintRecipe(paint, box) {
  const direct = pigmentScoops(paint.parts);
  if (!box) return direct;
  let best = direct;
  for (const base of PAINTS) {
    if (!box[base.key] || PIGMENT_KEYS.includes(base.key)) continue;
    const remaining = paint.parts.map(function(amount, i) { return amount - base.parts[i]; });
    if (remaining.some(function(amount) { return amount < 0; })) continue;
    const extra = pigmentScoops(remaining);
    if (new Set(extra).size !== 1) continue;
    const mixed = direct.length - extra.length;
    let divisor = Math.min(mixed, extra.length);
    while (mixed % divisor || extra.length % divisor) divisor--;
    const recipe = new Array(mixed / divisor).fill(base.key).concat(extra.slice(0, extra.length / divisor));
    if (best === direct || recipe.length < best.length) best = recipe;
  }
  return best;
}

function paintGroups(scoops) {
  const counts = new Map();
  for (const key of scoops) counts.set(key, (counts.get(key) || 0) + 1);
  return Array.from(counts, function([key, count]) { return { paint: paintByKey(key), count }; });
}

function paintMixWords(scoops, result) {
  const groups = paintGroups(scoops);
  if (groups.length < 2) return result.name;
  if (scoops.length > BOWL_SCOOPS) return 'Adding ' + paintByKey(scoops.at(-1)).name + ' makes ' + result.name + '!';
  const numbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
  const equal = groups.every(function(group) { return group.count === groups[0].count; });
  const names = groups.map(function(group) {
    if (equal) return group.paint.name;
    return numbers[group.count] + (group.count === 1 ? ' scoop of ' : ' scoops of ') + group.paint.name;
  });
  const last = names.pop();
  const line = names.join(', ') + ' and ' + last + ' make ' + result.name + '!';
  return line[0].toUpperCase() + line.slice(1);
}

// More than a trace of a paint that isn't in the recipe can't be stirred out.
const PAINT_SPOILED_SHARE = 0.08;

// What would help next: the pot the mix is shortest of, or 'wash' when there is
// something in the bowl that shouldn't be.
function paintHint(bowl, goal) {
  const have = partsShare(bowl.parts);
  const want = partsShare(goal.parts);
  const spoiled = have.reduce(function(sum, p, i) { return sum + (want[i] === 0 ? p : 0); }, 0);
  if (bowl.total > 0 && spoiled > PAINT_SPOILED_SHARE) return 'wash';
  let best = 0;
  want.forEach(function(w, i) {
    if (w > 0 && w - have[i] > want[best] - have[best]) best = i;
  });
  return PIGMENT_KEYS[best];
}

function isPaintInRecipe(goal, potKey) {
  return goal.parts[PIGMENT_KEYS.indexOf(potKey)] > 0;
}

function hasMadePaint(bowl, goal) {
  return bowl.total > 0 && namePaint(bowl.parts).paint.key === goal.key;
}

// A pot that isn't in the colour at all counts against the round; a scoop too
// many of one that is doesn't, because the next scoop puts it right.
function paintRoundOutcome(wrongPots, hinted) {
  if (wrongPots > 0) return 'missed';
  if (hinted) return 'assisted';
  return 'clean';
}

// The same mixing formula for the page's shader. Its paint is four numbers, the
// shares of red, yellow, blue and white; black is whatever is left.
function paintGlsl() {
  function vec(values) {
    return 'vec3(' + values.map(function(v) { return v.toFixed(5); }).join(', ') + ')';
  }
  const names = ['c.r', 'c.g', 'c.b', 'c.a', 'black'];
  function sum(field) {
    return PIGMENTS.map(function(p, i) { return 'p' + i + ' * ' + vec(p[field]); }).join(' + ');
  }
  return 'vec3 paintLight(vec4 c) {\n' +
    '  float black = 1.0 - c.r - c.g - c.b - c.a;\n' +
    names.map(function(name, i) {
      return '  float p' + i + ' = pow(max(' + name + ', 0.00001), ' + PIGMENT_SHARPNESS.toFixed(4) + ');\n';
    }).join('') +
    '  vec3 q = (' + sum('K') + ') / (' + sum('S') + ');\n' +
    '  return 1.0 + q - sqrt(q * q + 2.0 * q);\n' +
    '}\n';
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PIGMENT_KEYS,
    PIGMENTS,
    PIGMENT_SHARPNESS,
    BOWL_SCOOPS,
    PAINTS,
    PAINT_LEVELS,
    emptyBowl,
    partsShare,
    pourInto,
    mixLight,
    mixHex,
    mixDistance,
    paintByKey,
    namePaint,
    pickNotSeenLately,
    pickPaintGoal,
    paintRecipe,
    paintMixWords,
    paintHint,
    isPaintInRecipe,
    hasMadePaint,
    paintRoundOutcome,
    paintGlsl
  };
}
