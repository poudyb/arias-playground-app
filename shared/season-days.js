// Which holiday the app is dressed up for today, if any.
//
// Every page loads this in its <head>, before anything is drawn. It puts the
// season's name on <html data-season="..." data-holiday="...">, which is all that styles/season.css
// and shared/season.js go by. Nothing about how a game plays may depend on it, except on
// BLUE_FIFTEEN_DAY (shared/blue-fifteen.js).
//
// For a grown-up: index.html?season=christmas tries a season on, for as long as
// this tab is open, and ?season=today goes back to the calendar.

const DAY_MS = 24 * 60 * 60 * 1000;
const SEASON_PREVIEW_KEY = 'ariaSeasonPreview';

// Counting days in UTC keeps the hour the clocks change from losing one.
function dayNumber(year, month, day) {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

function weekdayOf(number) {
  return new Date(number * DAY_MS).getUTCDay();
}

// Advent starts on the fourth Sunday before Christmas Day.
function firstOfAdvent(year) {
  const eve = dayNumber(year, 12, 24);
  return eve - weekdayOf(eve) - 21;
}

// Easter Sunday, by the usual sum for the Western calendar.
function easterOf(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return dayNumber(year, Math.floor(f / 31), f % 31 + 1);
}

// The fourth Thursday of November.
function thanksgivingOf(year) {
  const first = dayNumber(year, 11, 1);
  return first + (4 - weekdayOf(first) + 7) % 7 + 21;
}

function eachYear(fromMonth, fromDay, toMonth, toDay) {
  return function(year) { return [dayNumber(year, fromMonth, fromDay), dayNumber(year, toMonth, toDay)]; };
}

// `days(year)` is the first and the last day, as day numbers. The first season
// in the list that has today in it is the one.
// One day a year everything is blue and about the number 15, the games as well.
const BLUE_FIFTEEN_DAY = { key: 'blue-fifteen-day', sky: ['#06155a', '#071f72', '#0b3fa5', '#2389cd'], days: eachYear(4, 10, 4, 10) };

const SEASONS = [
  // Before Easter, which it often falls in.
  BLUE_FIFTEEN_DAY,
  { key: 'new-year', sky: ['#070f33', '#101d55', '#2f3f8c', '#8a78b8'], days: function(year) { return [dayNumber(year, 12, 31), dayNumber(year + 1, 1, 1)]; } },
  // The twelfth day of Christmas is January 5, counting Christmas Day as one.
  { key: 'christmas', sky: ['#081937', '#0b254d', '#1a4677', '#6390b8'], days: function(year) { return [firstOfAdvent(year), dayNumber(year + 1, 1, 5)]; } },
  { key: 'valentines', sky: ['#210e35', '#201046', '#4b306a', '#9c5179'], days: eachYear(2, 7, 2, 14) },
  // Before Easter, so that an early Easter leaves it its own day.
  { key: 'st-patricks', sky: ['#021e2b', '#04373e', '#075450', '#2b7764'], days: eachYear(3, 11, 3, 17) },
  // From Palm Sunday through the Sunday after Easter.
  { key: 'easter', sky: ['#102340', '#04295b', '#224978', '#7987ac'], days: function(year) { return [easterOf(year) - 7, easterOf(year) + 7]; } },
  { key: 'fourth-of-july', sky: ['#091932', '#112957', '#1e3465', '#6170a4'], days: eachYear(6, 28, 7, 4) },
  { key: 'halloween', sky: ['#1a112b', '#361836', '#3a204d', '#653a66'], days: eachYear(10, 15, 10, 31) },
  // From the week before through that Saturday. Advent is never sooner than the day after.
  { key: 'thanksgiving', sky: ['#19182b', '#383049', '#4a344d', '#83544a'], days: function(year) { return [thanksgivingOf(year) - 10, thanksgivingOf(year) + 2]; } }
];

const SPECIALS = [
  { key: 'countdown', season: 'new-year', days: function(year) { return [dayNumber(year, 12, 30), dayNumber(year + 1, 1, 2)]; } }
];

function specialsOn(date, season) {
  return SPECIALS.filter(function(special) { return special.season === season || runsOn(special, date); }).map(function(special) { return special.key; });
}

function runsOn(one, date) {
  const today = dayNumber(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return [date.getFullYear(), date.getFullYear() - 1].some(function(year) {
    const days = one.days(year);
    return today >= days[0] && today <= days[1];
  });
}

function skyOf(key) {
  return SEASONS.find(function(season) { return season.key === key; }).sky;
}

function seasonOn(date) {
  const found = SEASONS.find(function(season) { return runsOn(season, date); });
  return found ? found.key : null;
}

function seasonToShow(date, search, storage) {
  const asked = /[?&]season=([a-z-]+)/.exec(search || '');
  let wanted = null;
  try {
    if (asked) storage.setItem(SEASON_PREVIEW_KEY, asked[1]);
    wanted = storage.getItem(SEASON_PREVIEW_KEY);
  } catch (_) {
    wanted = asked && asked[1];
  }
  if (wanted === 'none') return null;
  return SEASONS.some(function(season) { return season.key === wanted; }) ? wanted : seasonOn(date);
}

let seasonPainting = null;

function whenPaintingArrives(then) {
  if (seasonPainting.complete) {
    window.setTimeout(then, 0);
    return;
  }
  seasonPainting.addEventListener('load', then);
  seasonPainting.addEventListener('error', then);
}

if (typeof document !== 'undefined') {
  const season = seasonToShow(new Date(), window.location.search, window.sessionStorage);
  document.documentElement.setAttribute('data-specials', specialsOn(new Date(), season).join(' '));
  if (season) {
    document.documentElement.setAttribute('data-holiday', season);
    document.documentElement.setAttribute('data-season', season);
    if (document.documentElement.hasAttribute('data-painted')) {
      seasonPainting = new Image();
      seasonPainting.src = 'assets/' + season + '.webp';
      const sky = skyOf(season);
      document.documentElement.style.background = 'linear-gradient(' + sky[0] + ', ' + sky[2] + ') fixed';
    }
  }
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BLUE_FIFTEEN_DAY, SEASONS, dayNumber, firstOfAdvent, easterOf, thanksgivingOf, seasonOn, seasonToShow, specialsOn };
}
