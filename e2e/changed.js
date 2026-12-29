const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync, readdirSync, writeFileSync } = require('node:fs');
const { homedir } = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SEEN_BY_SAFARI = path.join(homedir(), '.local/state/abc-app/seen-by-safari');
const MOST_PAGES_PLAYED_IN_FULL = 3;
const NEVER_SERVED = /^(test|ipad|\.github)\/|^e2e\/.*\.spec\.js$|\.md$|^\.gitignore$/;
const ALWAYS_PLAYED = ['every-page.spec.js', 'unit.spec.js'];

function read(file) { return readFileSync(path.join(ROOT, file), 'utf8'); }
function nameOf(file) { return path.basename(file).split('.')[0]; }

const PAGES = readdirSync(ROOT).filter(function (file) { return file.endsWith('.html'); });
const SPECS = readdirSync(__dirname).filter(function (file) { return file.endsWith('.spec.js'); });

function pagesUsing(file) {
  if (PAGES.includes(file)) return [file];
  return PAGES.filter(function (page) { return read(page).includes('"' + file + '"'); });
}

function opensOneOf(spec, pages) {
  return pages.some(function (page) { return read('e2e/' + spec).includes(page); });
}

function mustPlayInFull(spec, file) {
  if (file === 'e2e/' + spec) return true;
  if (NEVER_SERVED.test(file)) return false;
  if (nameOf(file).startsWith(nameOf(spec))) return true;
  const games = pagesUsing(file).filter(function (page) { return page !== 'index.html'; });
  return games.length <= MOST_PAGES_PLAYED_IN_FULL && opensOneOf(spec, games);
}

function pagesThatCouldBreak(files) {
  const served = files.filter(function (file) { return !NEVER_SERVED.test(file); });
  const using = served.map(pagesUsing);
  if (!files.length || using.some(function (pages) { return !pages.length || pages.length > MOST_PAGES_PLAYED_IN_FULL; })) return PAGES;
  return PAGES.filter(function (page) { return page === 'index.html' || using.some(function (pages) { return pages.includes(page); }); });
}

function whatToPlay(files) {
  const pages = pagesThatCouldBreak(files);
  const inFull = SPECS.filter(function (spec) { return files.some(function (file) { return mustPlayInFull(spec, file); }); });
  const quickly = pages === PAGES ? SPECS : SPECS.filter(function (spec) {
    return ALWAYS_PLAYED.includes(spec) || inFull.includes(spec) || opensOneOf(spec, pages);
  });
  return { pages, inFull, quickly };
}

function git(...args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
}

function lastPushed() { return git('merge-base', 'HEAD', 'origin/master')[0]; }

function changedIn(commits) { return git('diff', '--no-ext-diff', '--no-renames', '--name-only', commits); }

function safariHasSeen(commit) {
  const since = changedIn(commit);
  if (since.length) return console.log('Not marked as seen by Safari, because these files changed since ' + commit + ':\n' + since.join('\n'));
  mkdirSync(path.dirname(SEEN_BY_SAFARI), { recursive: true });
  writeFileSync(SEEN_BY_SAFARI, commit + '\n');
}

function filesSafariHasNotSeen() {
  let seen = null;
  try { seen = readFileSync(SEEN_BY_SAFARI, 'utf8').trim(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const files = seen ? changedIn(seen + '...' + lastPushed()) : git('ls-files');
  return files.filter(function (file) { return !file.endsWith('.md'); });
}

function filesNotPushed() {
  return changedIn(lastPushed()).concat(git('ls-files', '--others', '--exclude-standard'));
}

module.exports = { PAGES, SPECS, whatToPlay, filesNotPushed, filesSafariHasNotSeen, safariHasSeen };
