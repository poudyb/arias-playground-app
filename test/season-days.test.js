const test = require('node:test');
const assert = require('node:assert');
const { SEASONS, firstOfAdvent, dayNumber, seasonOn, seasonToShow } = require('../shared/season-days.js');

function on(day) {
  return seasonOn(new Date(day + 'T12:00:00'));
}

test('Advent starts on the right Sunday', function() {
  const starts = { 2024: [12, 1], 2025: [11, 30], 2026: [11, 29], 2027: [11, 28], 2028: [12, 3], 2033: [11, 27], 2034: [12, 3] };
  Object.keys(starts).forEach(function(year) {
    assert.strictEqual(firstOfAdvent(+year), dayNumber(+year, starts[year][0], starts[year][1]), year);
  });
  for (let year = 2024; year < 2124; year++) {
    const first = new Date(firstOfAdvent(year) * 86400000);
    assert.strictEqual(first.getUTCDay(), 0, year + ' starts on a Sunday');
    const days = dayNumber(year, 12, 25) - firstOfAdvent(year);
    assert.ok(days >= 22 && days <= 28, year + ' has four Sundays before Christmas');
  }
});

test('Christmas runs from the first day of Advent through the twelfth day of Christmas', function() {
  assert.strictEqual(on('2026-11-28'), null);
  assert.strictEqual(on('2026-11-29'), 'christmas');
  assert.strictEqual(on('2026-12-25'), 'christmas');
  assert.strictEqual(on('2026-12-31'), 'christmas');
  assert.strictEqual(on('2027-01-05'), 'christmas');
  assert.strictEqual(on('2027-01-06'), null);
  assert.strictEqual(on('2027-11-27'), null);
  assert.strictEqual(on('2027-11-28'), 'christmas');
});

test('it goes by the day where she is, from midnight to midnight', function() {
  assert.strictEqual(seasonOn(new Date(2026, 10, 28, 23, 59)), null);
  assert.strictEqual(seasonOn(new Date(2026, 10, 29, 0, 0)), 'christmas');
  assert.strictEqual(seasonOn(new Date(2027, 0, 5, 23, 59)), 'christmas');
  assert.strictEqual(seasonOn(new Date(2027, 0, 6, 0, 0)), null);
});

test('every season has its first day before its last', function() {
  SEASONS.forEach(function(season) {
    for (let year = 2024; year < 2060; year++) {
      const days = season.days(year);
      assert.ok(days[0] <= days[1], season.key + ' ' + year);
    }
  });
});

test('a grown-up can try a season on, and it lasts until it is put back', function() {
  const kept = {};
  const storage = { getItem: function(k) { return k in kept ? kept[k] : null; }, setItem: function(k, v) { kept[k] = v; } };
  const summer = new Date(2026, 7, 12);
  const winter = new Date(2026, 11, 20);
  assert.strictEqual(seasonToShow(summer, '', storage), null);
  assert.strictEqual(seasonToShow(summer, '?season=christmas', storage), 'christmas');
  assert.strictEqual(seasonToShow(summer, '', storage), 'christmas');
  assert.strictEqual(seasonToShow(winter, '?season=none', storage), null);
  assert.strictEqual(seasonToShow(winter, '?season=today', storage), 'christmas');
  assert.strictEqual(seasonToShow(summer, '', storage), null);
  assert.strictEqual(seasonToShow(summer, '?season=nonsense', storage), null);
});
