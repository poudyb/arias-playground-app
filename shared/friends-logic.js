// What each round of Animal Friends asks.
//
// The homes and the food never change, so what gets harder is who comes: first
// the ones every small child knows, then the ones to think about. `steps` are the
// animals a level draws from (homeStep, foodStep or babyStep in
// data/animal-friends.js) and `fresh` how many of them come from the last step in
// that list, so that a new level always brings something new.
const FRIEND_LEVELS = {
  homes: [
    { about: 'animals she most likely knows, each with a home of its own', steps: [0], fresh: 5, many: 5, perHome: 1 },
    { about: 'more animals, some of them sharing a home', steps: [0, 1], fresh: 4, many: 6, perHome: 2 },
    { about: 'less obvious ones (fox, turtle, seal)', steps: [0, 1, 2], fresh: 3, many: 6, perHome: 2 },
    { about: 'guessing the animal from its shadow first', steps: [0, 1, 2], fresh: 2, many: 6, perHome: 2, shadow: true }
  ],
  food: [
    { about: 'animals with one well-known food', steps: [0], fresh: 5, many: 5, counts: [1] },
    { about: 'the food of more animals', steps: [0, 1, 2], fresh: 3, many: 5, counts: [1] },
    { about: 'counting out 2 or 3, all of one food', steps: [0, 1], fresh: 3, many: 5, counts: [2, 3] },
    { about: 'counting out 2 to 4', steps: [0, 1, 2], fresh: 2, many: 5, counts: [2, 3, 4] },
    { about: 'counting out 3 to 5', steps: [0, 1, 2], fresh: 3, many: 5, counts: [3, 4, 5] },
    { about: 'counting out 2 to 5 from a number, with no dots to fill', steps: [0, 1, 2], fresh: 3, many: 4, counts: [2, 3, 4, 5], number: true },
    { about: 'counting out 6 to 10, shown in a ten frame', steps: [0, 1, 2], fresh: 3, many: 4, counts: [6, 7, 8, 9, 10] },
    { about: 'counting out 6 to 10 from a number, with no ten frame to fill', steps: [0, 1, 2], fresh: 3, many: 4, counts: [6, 7, 8, 9, 10], number: true },
    { about: 'counting out 11 to 20, shown in two ten frames', steps: [0, 1, 2], fresh: 3, many: 3, counts: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] },
    { about: 'counting out 11 to 20 from a number, with no ten frames to fill', steps: [0, 1, 2], fresh: 3, many: 3, counts: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20], number: true }
  ],
  babies: [
    { about: '3 babies that look a lot like their mothers', steps: [0], fresh: 3, many: 3 },
    { about: '4 babies', steps: [0, 1], fresh: 2, many: 4 },
    { about: '5 babies, some of them alike', steps: [0, 1, 2], fresh: 3, many: 5 },
    { about: '6 babies, with some that look nothing like their mothers (tadpole, caterpillar)', steps: [0, 1, 2, 3], fresh: 2, many: 6 }
  ]
};
const FRIEND_STEP_NAMES = { homes: 'homeStep', food: 'foodStep', babies: 'babyStep' };

function shuffleFriends(list, rand) {
  const roll = rand || Math.random;
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(roll() * (i + 1));
    const was = out[i];
    out[i] = out[k];
    out[k] = was;
  }
  return out;
}

// Who comes this round, in order. `last` is who came last time: they wait until
// everybody else has had a turn.
function dealFriends(friends, game, rung, last, rand) {
  const level = FRIEND_LEVELS[game][rung];
  const step = FRIEND_STEP_NAMES[game];
  const newest = level.steps[level.steps.length - 1];
  const all = shuffleFriends(Object.keys(friends).filter(function(key) { return level.steps.indexOf(friends[key][step]) >= 0; }), rand);
  const rested = all.filter(function(key) { return (last || []).indexOf(key) < 0; });
  const inTurn = rested.concat(all.filter(function(key) { return rested.indexOf(key) < 0; }));
  const picked = [];
  const crowd = {};

  function take(key) {
    if (picked.length >= level.many || picked.indexOf(key) >= 0) return;
    if (level.perHome) {
      const home = friends[key].home[0];
      if ((crowd[home] || 0) >= level.perHome) return;
      crowd[home] = (crowd[home] || 0) + 1;
    }
    picked.push(key);
  }

  inTurn.filter(function(key) { return friends[key][step] === newest; }).slice(0, level.fresh).forEach(take);
  inTurn.forEach(take);
  return shuffleFriends(picked, rand);
}

function friendPlates(friends, foods, queue, most, rand) {
  const wanted = queue.map(function(key) { return friends[key].food[0]; });
  const others = shuffleFriends(foods.filter(function(food) { return wanted.indexOf(food) < 0; }), rand);
  const laid = wanted.filter(function(food, i) { return wanted.indexOf(food) === i; }).concat(others).slice(0, most);
  return foods.filter(function(food) { return laid.indexOf(food) >= 0; });
}

function isFriendsAnswer(friends, game, animal, choice) {
  if (game === 'babies') return animal === choice;
  return friends[animal][game === 'homes' ? 'home' : 'food'].indexOf(choice) >= 0;
}

// One slip in a whole round is neither here nor there, and nor is a round that
// needed a hint.
function friendsRoundOutcome(misses, hinted) {
  if (misses >= 2) return 'missed';
  return misses || hinted ? 'assisted' : 'clean';
}

// Its own place in its home if that is free, else the emptiest one.
function friendSlot(taken, wanted, slots) {
  if (wanted != null && taken.indexOf(wanted) < 0) return wanted;
  let best = 0;
  let fewest = Infinity;
  for (let i = 0; i < slots; i++) {
    const here = taken.filter(function(slot) { return slot === i; }).length;
    if (here < fewest) {
      fewest = here;
      best = i;
    }
  }
  return best;
}

const FRIEND_PLATES = 9;
const FRIEND_NUMBER_WORDS = [
  'no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
  'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine'
];

const FRIEND_DOTS_MOST = 5;
const FRIEND_FRAME_SIZE = 10;

function friendFrames(wants) {
  return wants > FRIEND_DOTS_MOST ? Math.ceil(wants / FRIEND_FRAME_SIZE) : 0;
}

function friendFrameSlot(i) {
  return { frame: Math.floor(i / FRIEND_FRAME_SIZE), row: Math.floor((i % FRIEND_FRAME_SIZE) / 5), col: i % 5 };
}

const COUNT_OVER_FIRST = 0.22;
const COUNT_OVER_BEAT = 0.62;
const COUNT_OVER_TEEN_BEAT = 1;
const COUNT_OVER_FULL_TEN_BEAT = 0.8;
const COUNT_OVER_LAST_HOLD = 0.13;

function countOverBeat(n, fullTen) {
  if (fullTen) return COUNT_OVER_FULL_TEN_BEAT;
  return FRIEND_NUMBER_WORDS[n].endsWith('teen') ? COUNT_OVER_TEEN_BEAT : COUNT_OVER_BEAT;
}

function countOverSteps(wants) {
  const steps = [];
  let at = COUNT_OVER_FIRST;
  for (let n = wants > FRIEND_FRAME_SIZE ? FRIEND_FRAME_SIZE : 1; n <= wants; n++) {
    steps.push({ count: n, at: at });
    at += countOverBeat(n, n === FRIEND_FRAME_SIZE && wants > FRIEND_FRAME_SIZE);
  }
  const last = steps[steps.length - 1];
  return { steps: steps, done: last.at + countOverBeat(wants, false) + COUNT_OVER_LAST_HOLD };
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FRIEND_LEVELS, FRIEND_STEP_NAMES, FRIEND_PLATES, friendPlates, FRIEND_NUMBER_WORDS, FRIEND_DOTS_MOST, FRIEND_FRAME_SIZE,
    dealFriends, isFriendsAnswer, friendsRoundOutcome, friendSlot, friendFrames, friendFrameSlot, countOverSteps
  };
}
