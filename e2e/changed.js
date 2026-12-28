const { execFileSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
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

function filesNotPushed() {
  const [pushed] = git('merge-base', 'HEAD', 'origin/master');
  return git('diff', '--no-ext-diff', '--no-renames', '--name-only', pushed).concat(git('ls-files', '--others', '--exclude-standard'));
}

module.exports = { PAGES, SPECS, whatToPlay, filesNotPushed };
