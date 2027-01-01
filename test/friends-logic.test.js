const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {
  FRIEND_LEVELS, FRIEND_STEP_NAMES, FRIEND_PLATES, friendPlates, FRIEND_NUMBER_WORDS, FRIEND_DOTS_MOST, FRIEND_FRAME_SIZE,
  dealFriends, isFriendsAnswer, friendsRoundOutcome, friendSlot, friendFrames, friendFrameSlot, countOverSteps
} = require('../shared/friends-logic.js');
const { ANIMAL_FRIENDS, FRIEND_HOMES, FRIEND_FOODS } = require('../data/animal-friends.js');

// The same rolls every run, so a failure can be looked at again.
function dice(seed) {
  let s = seed;
  return function() {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

test('every animal in a game has a true answer there', function() {
  Object.keys(ANIMAL_FRIENDS).forEach(function(key) {
    const friend = ANIMAL_FRIENDS[key];
    if (friend.homeStep !== undefined) {
      friend.home.forEach(function(home) { assert.ok(FRIEND_HOMES[home], key + ' lives in ' + home); });
      assert.ok(friend.at >= 0 && friend.at < 3, key + ' has a place at home');
    }
    if (friend.foodStep !== undefined) friend.food.forEach(function(food) { assert.ok(FRIEND_FOODS[food], key + ' eats ' + food); });
  });
});

test('every home and every food is the best answer for somebody', function() {
  const homes = {};
  const foods = {};
  Object.keys(ANIMAL_FRIENDS).forEach(function(key) {
    const friend = ANIMAL_FRIENDS[key];
    if (friend.homeStep === 0) homes[friend.home[0]] = true;
    if (friend.foodStep !== undefined) foods[friend.food[0]] = true;
  });
  assert.deepStrictEqual(Object.keys(homes).sort(), Object.keys(FRIEND_HOMES).sort());
  assert.deepStrictEqual(Object.keys(foods).sort(), Object.keys(FRIEND_FOODS).sort());
});

test('a round is full, has nobody twice, keeps to its level and never crowds a home', function() {
  Object.keys(FRIEND_LEVELS).forEach(function(game) {
    FRIEND_LEVELS[game].forEach(function(level, rung) {
      let last = [];
      for (let seed = 1; seed < 80; seed++) {
        const dealt = dealFriends(ANIMAL_FRIENDS, game, rung, last, dice(seed * 7919));
        const where = game + ' level ' + rung + ': ' + dealt.join(', ');
        assert.strictEqual(dealt.length, level.many, where);
        assert.strictEqual(new Set(dealt).size, dealt.length, where);
        const steps = dealt.map(function(key) { return ANIMAL_FRIENDS[key][FRIEND_STEP_NAMES[game]]; });
        steps.forEach(function(step) { assert.ok(level.steps.includes(step), where); });
        const newest = level.steps[level.steps.length - 1];
        assert.ok(steps.filter(function(step) { return step === newest; }).length >= Math.min(2, level.fresh), 'something new in ' + where);
        if (level.perHome) {
          Object.keys(FRIEND_HOMES).forEach(function(home) {
            assert.ok(dealt.filter(function(key) { return ANIMAL_FRIENDS[key].home[0] === home; }).length <= level.perHome, home + ' in ' + where);
          });
        }
        last = dealt;
      }
    });
  });
});

test('whoever came last time waits while there are others', function() {
  const first = dealFriends(ANIMAL_FRIENDS, 'babies', 1, [], dice(5));
  const second = dealFriends(ANIMAL_FRIENDS, 'babies', 1, first, dice(6));
  assert.deepStrictEqual(second.filter(function(key) { return first.includes(key); }), []);
});

test('what each animal eats first is what a small child would say', function() {
  const first = {};
  Object.keys(ANIMAL_FRIENDS).forEach(function(key) { if (ANIMAL_FRIENDS[key].foodStep !== undefined) first[key] = ANIMAL_FRIENDS[key].food[0]; });
  assert.deepStrictEqual(first, {
    cow: 'grass', dog: 'bone', cat: 'fish', frog: 'fly', bird: 'worm', penguin: 'fish', monkey: 'banana', rabbit: 'carrot', pig: 'corn', hen: 'corn',
    horse: 'hay', sheep: 'grass', elephant: 'banana', squirrel: 'acorn', duck: 'corn', bear: 'fish', tiger: 'meat', mouse: 'cheese', fox: 'meat', seal: 'fish'
  });
});

test('the plates hold the best food of every animal in the round, and always something else to choose from', function() {
  const foods = Object.keys(FRIEND_FOODS);
  for (let n = 0; n < 200; n++) {
    const queue = dealFriends(ANIMAL_FRIENDS, 'food', n % 2, []);
    const plates = friendPlates(ANIMAL_FRIENDS, foods, queue, FRIEND_PLATES);
    assert.strictEqual(new Set(plates).size, FRIEND_PLATES);
    queue.forEach(function(key) { assert.ok(plates.includes(ANIMAL_FRIENDS[key].food[0]), key); });
  }
});

test('other true answers count, and only the right baby does', function() {
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'homes', 'duck', 'pond'));
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'homes', 'duck', 'barn'));
  assert.ok(!isFriendsAnswer(ANIMAL_FRIENDS, 'homes', 'cow', 'sea'));
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'food', 'horse', 'hay'));
  assert.ok(!isFriendsAnswer(ANIMAL_FRIENDS, 'food', 'cat', 'hay'));
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'babies', 'cow', 'cow'));
  assert.ok(!isFriendsAnswer(ANIMAL_FRIENDS, 'babies', 'cow', 'pig'));
});

test('one slip in a round moves her neither up nor back', function() {
  assert.strictEqual(friendsRoundOutcome(0, false), 'clean');
  assert.strictEqual(friendsRoundOutcome(1, false), 'assisted');
  assert.strictEqual(friendsRoundOutcome(0, true), 'assisted');
  assert.strictEqual(friendsRoundOutcome(2, true), 'missed');
});

test('an animal gets its own place at home, or the emptiest', function() {
  assert.strictEqual(friendSlot([], 2, 3), 2);
  assert.strictEqual(friendSlot([2], 2, 3), 0);
  assert.strictEqual(friendSlot([0, 1], undefined, 3), 2);
  assert.strictEqual(friendSlot([0, 1, 2, 0], 1, 3), 1);
});

function span(level) {
  return [Math.min.apply(null, level.counts), Math.max.apply(null, level.counts)];
}

test('food climbs to twenty: each new span first has frames to fill, then only a number', function() {
  const above = FRIEND_LEVELS.food.filter(function(level) { return span(level)[1] > FRIEND_DOTS_MOST; });
  assert.deepStrictEqual(above.map(function(level) { return span(level).concat(!!level.number); }), [
    [6, 10, false], [6, 10, true], [11, 20, false], [11, 20, true]
  ]);
  FRIEND_LEVELS.food.forEach(function(level, rung) {
    const [least, most] = span(level);
    assert.strictEqual(level.counts.length, most - least + 1, 'every number from ' + least + ' to ' + most + ' at level ' + rung);
    if (rung === 0) return;
    const before = span(FRIEND_LEVELS.food[rung - 1]);
    assert.ok(most >= before[1], 'level ' + rung + ' asks for no fewer than the level before');
  });
});

test('every number she can hear has its word', function() {
  FRIEND_LEVELS.food.forEach(function(level, rung) {
    const loudest = span(level)[1] + FRIEND_PLATES;
    for (let n = 1; n <= loudest; n++) assert.ok(FRIEND_NUMBER_WORDS[n], n + ' at level ' + rung);
  });
  assert.strictEqual(FRIEND_NUMBER_WORDS[13], 'thirteen');
  assert.strictEqual(FRIEND_NUMBER_WORDS[20], 'twenty');
  assert.strictEqual(FRIEND_NUMBER_WORDS[22], 'twenty-two');
});

test('more than five shows in ten frames, filled from the top left a row of five at a time', function() {
  [1, 2, 5].forEach(function(n) { assert.strictEqual(friendFrames(n), 0, n + ' stays as dots'); });
  [6, 9, 10].forEach(function(n) { assert.strictEqual(friendFrames(n), 1, n + ' fits one frame'); });
  [11, 15, 20].forEach(function(n) { assert.strictEqual(friendFrames(n), 2, n + ' needs two frames'); });
  assert.deepStrictEqual(friendFrameSlot(0), { frame: 0, row: 0, col: 0 });
  assert.deepStrictEqual(friendFrameSlot(4), { frame: 0, row: 0, col: 4 });
  assert.deepStrictEqual(friendFrameSlot(5), { frame: 0, row: 1, col: 0 });
  assert.deepStrictEqual(friendFrameSlot(10), { frame: 1, row: 0, col: 0 });
  assert.deepStrictEqual(friendFrameSlot(19), { frame: 1, row: 1, col: 4 });
  const order = Array.from({ length: 20 }, function(_, i) {
    const slot = friendFrameSlot(i);
    return slot.frame * 100 + slot.row * 10 + slot.col;
  });
  order.forEach(function(place, i) { if (i) assert.ok(place > order[i - 1], 'slot ' + i + ' comes after slot ' + (i - 1)); });
});

test('the meadow behind Food and Babies has no homes, which would look like ones she can touch', function() {
  const page = fs.readFileSync(path.join(__dirname, '../scripts/animal-friends-page.js'), 'utf8');
  const meadow = page.slice(page.indexOf('function drawMeadow('), page.indexOf('\n}\n', page.indexOf('function drawMeadow(')));
  assert.match(meadow, /drawHill\(/);
  assert.doesNotMatch(meadow, /drawFriendHome/);
});

test('counting over up to five keeps its beat', function() {
  for (let wants = 2; wants <= FRIEND_DOTS_MOST; wants++) {
    const times = countOverSteps(wants);
    assert.deepEqual(times.steps.map(function(step) { return step.count; }), Array.from({ length: wants }, function(_, i) { return i + 1; }));
    times.steps.forEach(function(step, i) { assert.ok(Math.abs(step.at - ((i + 1) * 0.62 - 0.4)) < 1e-9, 'number ' + (i + 1) + ' of ' + wants); });
    assert.ok(Math.abs(times.done - (times.steps[wants - 1].at + 0.75)) < 1e-9, 'fed after ' + wants);
  }
});

test('up to ten they count every one over, and past ten they count on from the full ten frame', function() {
  assert.deepEqual(countOverSteps(10).steps.map(function(step) { return step.count; }), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(countOverSteps(13).steps.map(function(step) { return step.count; }), [10, 11, 12, 13]);
  assert.equal(countOverSteps(20).steps[0].count, FRIEND_FRAME_SIZE);
  assert.equal(countOverSteps(20).steps.length, 11);
});

test('counting over lets even a slower voice finish each number before the next, and stays lively to twenty', function() {
  const macVoiceEnds = { 5: 0.44, 6: 0.53, 7: 0.5, 10: 0.42, 11: 0.51, 13: 0.71, 14: 0.76, 15: 0.7, 16: 0.8, 17: 0.89, 18: 0.68, 19: 0.74 };
  const tenPercentSlower = 1.1;
  [10, 20].forEach(function(wants) {
    const steps = countOverSteps(wants).steps;
    steps.slice(1).forEach(function(step, i) {
      const said = steps[i].count;
      if (!macVoiceEnds[said]) return;
      const gap = step.at - steps[i].at;
      assert.ok(gap > macVoiceEnds[said] * tenPercentSlower, FRIEND_NUMBER_WORDS[said] + ' has ' + gap.toFixed(2) + 's');
    });
  });
  const twenty = countOverSteps(20).done;
  assert.ok(twenty < 10.5, 'twenty is counted over in ' + twenty.toFixed(1) + 's');
});

test('a recording that opens with the animal\'s name is played from after it', function() {
  const fs = require('node:fs');
  const path = require('node:path');
  const recorded = fs.readdirSync(path.join(__dirname, '../assets/animals/sounds')).map(function(file) { return file.replace('.m4a', ''); });
  const source = fs.readFileSync(path.join(__dirname, '../shared/come-alive.js'), 'utf8');
  const skips = source.match(/const AFTER_ITS_NAME = \{([^}]*)\}/)[1];
  recorded.forEach(function(key) { assert.match(skips, new RegExp('\\b' + key + ': [0-9]'), key + ' says its name twice'); });
});
