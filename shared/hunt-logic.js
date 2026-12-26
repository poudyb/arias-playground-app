const HUNT_SHAPES = ['circle', 'square', 'triangle', 'rectangle', 'star', 'oval', 'heart', 'diamond'];

const HUNT_LEVELS = [
  {
    about: 'one circle, square or triangle at a time',
    ask: ['circle', 'square', 'triangle'], fresh: [], findAll: false, asks: 3
  },
  {
    about: 'one shape at a time, with rectangles and stars added',
    ask: ['circle', 'square', 'triangle', 'rectangle', 'star'], fresh: ['rectangle', 'star'], findAll: false, asks: 3
  },
  {
    about: 'every one of a shape in the picture, two or three of each',
    ask: ['circle', 'square', 'triangle', 'rectangle', 'star'], fresh: [], findAll: true, asks: 2
  },
  {
    about: 'one shape at a time, with ovals, hearts and diamonds beside their look-alikes',
    ask: HUNT_SHAPES, fresh: ['oval', 'heart', 'diamond'], findAll: false, asks: 3
  },
  {
    about: 'every one of a shape in the busiest pictures, look-alikes and all',
    ask: HUNT_SHAPES, fresh: [], findAll: true, asks: 2
  }
];

const HUNT_ACTS = {
  bounce: { ms: 1300, sound: 'boing' },
  hop: { ms: 900, sound: 'boing' },
  wobble: { ms: 1000, sound: 'pop' },
  squish: { ms: 900, sound: 'pop' },
  float: { ms: 2200, sound: 'whoosh' },
  flutter: { ms: 2000, sound: 'whoosh' },
  swing: { ms: 1800, sound: 'pop' },
  tick: { ms: 1500, sound: 'tick' },
  beat: { ms: 1000, sound: 'thud' },
  twinkle: { ms: 1300, sound: 'twinkle' },
  shine: { ms: 1300, sound: 'twinkle' },
  ripple: { ms: 1600, sound: 'bubbles' },
  peek: { ms: 2400, sound: 'squeak' },
  spin: { ms: 1700, sound: 'whoosh' },
  unwrap: { ms: 1800, sound: 'pop' },
  breeze: { ms: 2000, sound: 'tweet' },
  sizzle: { ms: 1200, sound: 'splash' },
  hum: { ms: 1200, sound: 'hum' }
};

const HUNT_NIGHT_LOOK = ['name', 'fill', 'over'];

function huntLook(thing, night) {
  return night && thing.night ? Object.assign({}, thing, thing.night) : thing;
}

const HUNT_EYE_RISE = {
  circle: -0.08, square: -0.06, triangle: 0.14, rectangle: -0.1, star: 0.04, oval: -0.06, heart: -0.04, diamond: 0
};

const HUNT_ICON_SIZES = {
  circle: [90, 90],
  square: [84, 84],
  triangle: [96, 84],
  rectangle: [100, 62],
  star: [96, 92],
  oval: [100, 64],
  heart: [96, 88],
  diamond: [66, 96]
};

const HUNT_LAYOUTS = {
  wide: { w: 1200, h: 700 },
  tall: { w: 800, h: 1000 }
};

function huntLayoutFor(width, height) {
  const aspect = width / height;
  const misfit = function(name) { return Math.abs(Math.log(aspect * HUNT_LAYOUTS[name].h / HUNT_LAYOUTS[name].w)); };
  return misfit('tall') < misfit('wide') ? 'tall' : 'wide';
}

function huntThingsOn(scene, rung) {
  return scene.things.filter(function(thing) { return thing.on.indexOf(rung) >= 0; });
}

function huntCount(scene, rung, shape) {
  return huntThingsOn(scene, rung).filter(function(thing) { return thing.shape === shape; }).length;
}

function huntAskable(scene, rung) {
  const level = HUNT_LEVELS[rung];
  return level.ask.filter(function(shape) {
    const count = huntCount(scene, rung, shape);
    return level.findAll ? count >= 2 && count <= 3 : count >= 1;
  });
}

function huntShuffled(list, roll) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}

function nextHuntScene(scenes, lastScene) {
  const at = scenes.findIndex(function(scene) { return scene.key === lastScene; });
  return scenes[(at + 1) % scenes.length];
}

function dealHuntRound(rung, scenes, lastScene, random) {
  const roll = random || Math.random;
  const level = HUNT_LEVELS[rung];
  const scene = nextHuntScene(scenes, lastScene);
  const askable = huntAskable(scene, rung);
  const fresh = huntShuffled(askable.filter(function(shape) { return level.fresh.indexOf(shape) >= 0; }), roll);
  const rest = huntShuffled(askable.filter(function(shape) { return fresh.indexOf(shape) < 0; }), roll);
  const asks = fresh.slice(0, 1).concat(huntShuffled(fresh.slice(1).concat(rest), roll)).slice(0, level.asks);
  return { rung: rung, scene: scene.key, asks: asks, at: 0, found: [], woke: [], misses: 0, hinted: false };
}

function restoreHuntRound(saved, scenes) {
  if (!saved || typeof saved !== 'object' || !HUNT_LEVELS[saved.rung]) return null;
  const scene = scenes.find(function(s) { return s.key === saved.scene; });
  if (!scene || !Array.isArray(saved.asks) || !Array.isArray(saved.found)) return null;
  const askable = huntAskable(scene, saved.rung);
  if (!saved.asks.length || saved.asks.some(function(shape) { return askable.indexOf(shape) < 0; })) return null;
  if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= saved.asks.length) return null;
  const on = huntThingsOn(scene, saved.rung);
  const shape = saved.asks[saved.at];
  const found = saved.found.filter(function(key, i) {
    return saved.found.indexOf(key) === i && on.some(function(thing) { return thing.key === key && thing.shape === shape; });
  });
  const woke = (Array.isArray(saved.woke) ? saved.woke : []).concat(found).filter(function(key, i, all) {
    return all.indexOf(key) === i && on.some(function(thing) { return thing.key === key; });
  });
  return {
    rung: saved.rung, scene: scene.key, asks: saved.asks.slice(), at: saved.at, found: found, woke: woke,
    misses: Number.isInteger(saved.misses) && saved.misses > 0 ? saved.misses : 0,
    hinted: saved.hinted === true
  };
}

function huntNeeded(scene, rung, shape) {
  return HUNT_LEVELS[rung].findAll ? huntCount(scene, rung, shape) : 1;
}

function huntArticle(word) {
  return /^[aeiou]/.test(word) ? 'an ' : 'a ';
}

function huntPrompt(shape, findAll) {
  return findAll ? 'Find all the ' + shape + 's!' : 'Find ' + huntArticle(shape) + shape + '!';
}

function huntFoundLine(thing) {
  return 'The ' + thing.name + ' is ' + huntArticle(thing.shape) + thing.shape + '!';
}

function huntRoundOutcome(misses, hinted) {
  if (misses >= 2) return 'missed';
  return hinted ? 'assisted' : 'clean';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    HUNT_SHAPES,
    HUNT_LEVELS,
    HUNT_ACTS,
    HUNT_EYE_RISE,
    HUNT_NIGHT_LOOK,
    huntLook,
    HUNT_ICON_SIZES,
    HUNT_LAYOUTS,
    huntLayoutFor,
    huntThingsOn,
    huntCount,
    huntAskable,
    nextHuntScene,
    dealHuntRound,
    restoreHuntRound,
    huntNeeded,
    huntPrompt,
    huntFoundLine,
    huntRoundOutcome
  };
}
