// What swims in Go Fishing, and what Catch It asks for.
//
// A fish's look is { kind, color, pattern, size }. A wish names some of those
// things ("the big purple fish with spots"), and the pond is stocked so that
// every other fish is wrong by exactly one of them: she has to listen to all of
// it, not just the first word.

const FISH_COLORS = [
  { key: 'red', fill: '#e53935', near: ['orange', 'pink'] },
  { key: 'orange', fill: '#fb8c00', near: ['red', 'yellow'] },
  { key: 'yellow', fill: '#fdd835', near: ['orange'] },
  { key: 'green', fill: '#43a047', near: [] },
  { key: 'blue', fill: '#1f5fe0', near: ['purple'] },
  { key: 'purple', fill: '#8e24aa', near: ['pink', 'blue'] },
  { key: 'pink', fill: '#f06292', near: ['purple', 'red'] }
];
const FISH_PATTERNS = ['plain', 'stripes', 'spots', 'stars'];
const FISH_SIZES = { little: 0.62, middle: 1, big: 1.42 };
const FISH_KINDS = ['round', 'long', 'tall', 'puffer', 'shark'];

// One in this many fish in Free Play is golden.
const GOLD_CHANCE = 1 / 12;
const MOST_IN_TANK = 16;

// What changes from one level to the next. `picture` is whether the card shows
// the fish as well as the words.
const FISHING_LEVELS = [
  { about: 'one color at a time ("a red fish")', asks: ['color'], counts: [1], fish: 5, picture: true },
  { about: 'a color and how many ("3 blue fish")', asks: ['color'], counts: [2, 3], fish: 7, picture: true },
  { about: 'size and color ("a little green fish")', asks: ['size', 'color'], counts: [1], fish: 7, picture: true },
  { about: 'color and pattern ("a pink fish with stripes")', asks: ['color', 'pattern'], counts: [1], fish: 7, picture: true },
  { about: 'size, color and pattern, by listening, with no picture to match', asks: ['size', 'color', 'pattern'], counts: [1], fish: 8, picture: false }
];

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five'];

function pickOne(list, rand) {
  return list[Math.floor((rand || Math.random)() * list.length)];
}

function fishFill(look) {
  if (look.color === 'gold') return '#ffc107';
  return FISH_COLORS.find(function(c) { return c.key === look.color; }).fill;
}

function randomFish(rand) {
  const roll = rand || Math.random;
  if (roll() < GOLD_CHANCE) return { kind: pickOne(FISH_KINDS, roll), color: 'gold', pattern: 'plain', size: 'middle' };
  return {
    kind: pickOne(FISH_KINDS, roll),
    color: pickOne(FISH_COLORS, roll).key,
    pattern: pickOne(FISH_PATTERNS, roll),
    size: pickOne(['little', 'middle', 'big'], roll)
  };
}

function wishText(wish) {
  return (wish.size ? wish.size + ' ' : '') + wish.color + ' fish' +
    (wish.pattern && wish.pattern !== 'plain' ? ' with ' + wish.pattern : '');
}

function makeWish(rung, last, rand) {
  const level = FISHING_LEVELS[rung];
  let wish = null;
  // Never the same thing twice running.
  for (let tries = 0; tries < 12; tries++) {
    wish = { color: pickOne(FISH_COLORS, rand).key, count: pickOne(level.counts, rand) };
    if (level.asks.indexOf('size') >= 0) wish.size = pickOne(['little', 'big'], rand);
    // A wish for a plain fish would have no word for it.
    if (level.asks.indexOf('pattern') >= 0) wish.pattern = pickOne(FISH_PATTERNS.slice(1), rand);
    if (!last || wish.color !== last.color) break;
  }
  return wish;
}

function matchesWish(look, wish) {
  return look.color === wish.color &&
    (!wish.size || look.size === wish.size) &&
    (!wish.pattern || look.pattern === wish.pattern);
}

function otherThan(list, not, rand) {
  return pickOne(list.filter(function(x) { return not.indexOf(x) < 0; }), rand);
}

// Everything that swims while a wish is up: just enough that match, and the rest
// each wrong by one thing.
function stockPond(wish, rung, rand) {
  const level = FISHING_LEVELS[rung];
  const color = FISH_COLORS.find(function(c) { return c.key === wish.color; });
  const pond = [];
  function add(change) {
    const look = {
      kind: pickOne(FISH_KINDS, rand),
      color: wish.color,
      pattern: wish.pattern || pickOne(FISH_PATTERNS, rand),
      size: wish.size || 'middle'
    };
    if (change === 'color') {
      // While colors are all there is to go by, no red next to orange.
      const not = [wish.color].concat(level.asks.length === 1 ? color.near : []);
      look.color = otherThan(FISH_COLORS.map(function(c) { return c.key; }), not, rand);
    }
    if (change === 'size') look.size = wish.size === 'big' ? 'little' : 'big';
    if (change === 'pattern') look.pattern = otherThan(FISH_PATTERNS, [wish.pattern], rand);
    pond.push(look);
  }
  for (let i = 0; i < level.fish; i++) add(i < wish.count ? null : level.asks[(i - wish.count) % level.asks.length]);
  return pond;
}

// "a red fish", "3 blue fish"; `spelled` for saying it aloud.
function wishWords(wish, spelled) {
  if (wish.count > 1) return (spelled ? COUNT_WORDS[wish.count] : wish.count) + ' ' + wishText(wish);
  return (/^[aeiou]/.test(wishText(wish)) ? 'an ' : 'a ') + wishText(wish);
}

function fishWords(look) {
  if (look.color === 'gold') return 'a golden fish';
  return wishWords({ count: 1, color: look.color, pattern: look.pattern, size: look.size === 'middle' ? null : look.size });
}

function fishingRoundOutcome(misses, hinted) {
  if (misses > 0) return 'missed';
  return hinted ? 'assisted' : 'clean';
}

// The tank is kept between visits, so whatever was saved is checked first. It
// never starts empty: two fish are always home.
function readTank(raw) {
  let list = null;
  try { list = JSON.parse(raw); } catch (_) {}
  const colors = FISH_COLORS.map(function(c) { return c.key; }).concat('gold');
  const fish = (Array.isArray(list) ? list : []).filter(function(look) {
    return look && FISH_KINDS.indexOf(look.kind) >= 0 && colors.indexOf(look.color) >= 0 &&
      FISH_PATTERNS.indexOf(look.pattern) >= 0 && !!FISH_SIZES[look.size];
  }).map(function(look) {
    return { kind: look.kind, color: look.color, pattern: look.pattern, size: look.size };
  });
  if (fish.length) return fish.slice(-MOST_IN_TANK);
  return [
    { kind: 'round', color: 'orange', pattern: 'stripes', size: 'middle' },
    { kind: 'tall', color: 'yellow', pattern: 'plain', size: 'little' }
  ];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FISH_COLORS, FISH_PATTERNS, FISH_SIZES, FISH_KINDS, FISHING_LEVELS, MOST_IN_TANK,
    fishFill, randomFish, makeWish, matchesWish, stockPond, wishWords, fishWords, fishingRoundOutcome, readTank
  };
}
