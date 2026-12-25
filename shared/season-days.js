// Which holiday the app is dressed up for today, if any.
//
// Every page loads this in its <head>, before anything is drawn. It puts the
// season's name on <html data-season="...">, which is all that styles/season.css
// and shared/season.js go by. Nothing about how a game plays may depend on it.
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

// `days(year)` is the first and the last day, as day numbers. The first season
// in the list that has today in it is the one.
const SEASONS = [
  // The twelfth day of Christmas is January 5, counting Christmas Day as one.
  { key: 'christmas', days: function(year) { return [firstOfAdvent(year), dayNumber(year + 1, 1, 5)]; } }
];

function seasonOn(date) {
  const today = dayNumber(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const found = SEASONS.find(function(season) {
    // One that runs over New Year belongs to the year it began in.
    return [date.getFullYear(), date.getFullYear() - 1].some(function(year) {
      const days = season.days(year);
      return today >= days[0] && today <= days[1];
    });
  });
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

if (typeof document !== 'undefined') {
  const season = seasonToShow(new Date(), window.location.search, window.sessionStorage);
  if (season) document.documentElement.setAttribute('data-season', season);
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SEASONS, dayNumber, firstOfAdvent, seasonOn, seasonToShow };
}
