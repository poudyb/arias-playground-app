const { test } = require('node:test');
const assert = require('node:assert');
const { FRIEND_LEVELS, FRIEND_STEP_NAMES, dealFriends, isFriendsAnswer, friendsRoundOutcome, friendSlot } = require('../shared/friends-logic.js');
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
    if (friend.foodStep === 0) foods[friend.food[0]] = true;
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

test('other true answers count, and only the right baby does', function() {
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'homes', 'duck', 'pond'));
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'homes', 'duck', 'barn'));
  assert.ok(!isFriendsAnswer(ANIMAL_FRIENDS, 'homes', 'cow', 'sea'));
  assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'food', 'horse', 'hay'));
  assert.ok(!isFriendsAnswer(ANIMAL_FRIENDS, 'food', 'cat', 'hay'));
  Object.keys(FRIEND_FOODS).forEach(function(food) { assert.ok(isFriendsAnswer(ANIMAL_FRIENDS, 'food', 'pig', food)); });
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
