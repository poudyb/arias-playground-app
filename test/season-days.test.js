const test = require('node:test');
const assert = require('node:assert');
const { SEASONS, firstOfAdvent, easterOf, thanksgivingOf, dayNumber, seasonOn, seasonToShow, specialsOn } = require('../shared/season-days.js');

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

test('the countdown is there from December 30 through January 2, every year', function() {
  const there = function(day) { return specialsOn(new Date(day + 'T12:00:00'), on(day)); };
  ['2026', '2031'].forEach(function(year) {
    const next = Number(year) + 1;
    [year + '-12-30', year + '-12-31', next + '-01-01', next + '-01-02'].forEach(function(day) { assert.deepStrictEqual(there(day), ['countdown'], day); });
    [year + '-12-29', next + '-01-03', next + '-07-04'].forEach(function(day) { assert.deepStrictEqual(there(day), [], day); });
  });
});

test('Christmas runs from the first day of Advent through the twelfth day of Christmas', function() {
  assert.notStrictEqual(on('2026-11-28'), 'christmas');
  assert.strictEqual(on('2026-11-29'), 'christmas');
  assert.strictEqual(on('2026-12-25'), 'christmas');
  assert.strictEqual(on('2026-12-30'), 'christmas');
  assert.strictEqual(on('2026-12-31'), 'new-year');
  assert.strictEqual(on('2027-01-01'), 'new-year');
  assert.strictEqual(on('2027-01-02'), 'christmas');
  ['2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02'].forEach(function(day, i) {
    assert.strictEqual(on(day), i % 3 ? 'new-year' : 'christmas', day);
  });
  assert.strictEqual(on('2027-01-05'), 'christmas');
  assert.strictEqual(on('2027-01-06'), null);
  assert.notStrictEqual(on('2027-11-27'), 'christmas');
  assert.strictEqual(on('2027-11-28'), 'christmas');
});

test('Easter and Thanksgiving are on the right day', function() {
  const easters = { 2024: [3, 31], 2025: [4, 20], 2026: [4, 5], 2027: [3, 28], 2028: [4, 16], 2029: [4, 1], 2030: [4, 21], 2038: [4, 25] };
  Object.keys(easters).forEach(function(year) { assert.strictEqual(easterOf(+year), dayNumber(+year, easters[year][0], easters[year][1]), year); });
  const thanks = { 2024: 28, 2025: 27, 2026: 26, 2027: 25, 2028: 23, 2029: 22, 2030: 28 };
  Object.keys(thanks).forEach(function(year) { assert.strictEqual(thanksgivingOf(+year), dayNumber(+year, 11, thanks[year]), year); });
});

test('the other holidays come in their time, and an ordinary day has none', function() {
  const days = {
    '2027-02-06': null, '2027-02-07': 'valentines', '2027-02-14': 'valentines', '2027-02-15': null,
    '2027-03-10': null, '2027-03-11': 'st-patricks', '2027-03-17': 'st-patricks', '2027-03-18': null,
    '2027-03-20': null, '2027-03-21': 'easter', '2027-04-04': 'easter', '2027-04-05': null,
    '2027-06-27': null, '2027-06-28': 'fourth-of-july', '2027-07-04': 'fourth-of-july', '2027-07-05': null,
    '2027-10-14': null, '2027-10-15': 'halloween', '2027-10-31': 'halloween', '2027-11-01': null,
    '2027-11-14': null, '2027-11-15': 'thanksgiving', '2027-11-27': 'thanksgiving', '2027-11-28': 'christmas'
  };
  Object.keys(days).forEach(function(day) { assert.strictEqual(on(day), days[day], day); });
});

test('the blue day is one day, and Easter gives way to it', function() {
  for (let year = 2024; year < 2124; year++) {
    assert.strictEqual(on(year + '-04-10'), 'blue-fifteen-day', year + '');
    assert.notStrictEqual(on(year + '-04-09'), 'blue-fifteen-day', year + '');
    assert.notStrictEqual(on(year + '-04-11'), 'blue-fifteen-day', year + '');
  }
  assert.strictEqual(on('2026-04-11'), 'easter');
});

test('Thanksgiving is over before Advent begins, and St. Patrick keeps his day', function() {
  for (let year = 2024; year < 2124; year++) {
    assert.ok(thanksgivingOf(year) + 2 < firstOfAdvent(year), 'Thanksgiving ' + year);
    assert.strictEqual(on(year + '-03-17'), 'st-patricks', year + '');
  }
});

test('it goes by the day where she is, from midnight to midnight', function() {
  assert.strictEqual(seasonOn(new Date(2026, 10, 28, 23, 59)), 'thanksgiving');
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
