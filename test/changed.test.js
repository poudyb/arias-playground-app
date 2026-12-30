const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { PAGES, SPECS, whatToPlay } = require('../e2e/changed.js');

test('a change to one game plays that game in full, and opens no other', () => {
  const { pages, inFull, quickly } = whatToPlay(['scripts/tangram-page.js']);
  assert.deepEqual(inFull, ['last-round.spec.js', 'tangram.spec.js']);
  assert.deepEqual(pages, ['index.html', 'tangram.html']);
  assert.ok(quickly.includes('unit.spec.js') && quickly.includes('every-page.spec.js') && !quickly.includes('write.spec.js'));
});

test('a change to the home page, which every game links to, opens only the home page', () => {
  assert.deepEqual(whatToPlay(['index.html']).pages, ['index.html']);
});

test('a change to a file many pages load, or one no page names, checks every page', () => {
  ['shared/feedback.js', 'shared/play-canvas.js', 'assets/animals/sounds/cow.m4a', 'sw.js', 'e2e/play.js', 'playwright.config.js'].forEach((file) => {
    const { pages, quickly } = whatToPlay(['scripts/tangram-page.js', file]);
    assert.deepEqual(pages, PAGES, file);
    assert.deepEqual(quickly, SPECS, file);
  });
});

test('with nothing left to push, every page is checked', () => {
  assert.deepEqual(whatToPlay([]), { pages: PAGES, inFull: [], quickly: SPECS });
});

test('a change to a part of the app plays the checks named for it', () => {
  Object.entries({ 'shared/season-life.js': 'season', 'shared/grown-ups.js': 'grown-ups', 'sw.js': 'sw', 'scripts/index-page.js': 'index', 'shared/bedtime.js': 'bedtime', 'shared/blue-fifteen.js': 'blue-fifteen' })
    .forEach(([file, spec]) => assert.ok(whatToPlay([file]).inFull.includes(spec + '.spec.js'), file));
});

test('a check that was changed is played', () => {
  SPECS.forEach((spec) => assert.ok(whatToPlay(['e2e/' + spec]).inFull.includes(spec), spec));
});

const WORKFLOWS = path.join(__dirname, '..', '.github', 'workflows');
const workflow = (file) => readFileSync(path.join(WORKFLOWS, file), 'utf8');

test('a push that changes only Markdown starts none of the checks on GitHub', () => {
  readdirSync(WORKFLOWS).filter((file) => /^ {2}push:/m.test(workflow(file)))
    .forEach((file) => assert.match(workflow(file), /^ {2}push:\n {4}branches: \[master\]\n {4}paths-ignore: \['\*\*\.md'\]$/m, file));
});

test('no push waits for one of GitHub\'s Macs, which it often does not have', () => {
  readdirSync(WORKFLOWS).filter((file) => /runs-on: macos/.test(workflow(file)))
    .forEach((file) => assert.doesNotMatch(workflow(file), /^ {2}(push|pull_request|schedule):/m, file));
});

test('what reached master since Safari last played it all is still to be played in Safari', (t) => {
  const home = mkdtempSync(path.join(tmpdir(), 'unseen-'));
  const root = path.join(home, 'app');
  t.after(() => rmSync(home, { recursive: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
  Object.assign(env, { HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'Tyler', GIT_AUTHOR_EMAIL: 'tyler@example.com', GIT_COMMITTER_NAME: 'Tyler', GIT_COMMITTER_EMAIL: 'tyler@example.com' });
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const run = (code) => execFileSync(process.execPath, ['-p', 'const changed = require("./e2e/changed.js"); ' + code], { cwd: root, env, encoding: 'utf8' });
  const push = (file) => {
    writeFileSync(path.join(root, file), file);
    git('add', '.');
    git('commit', '-qm', file);
    git('push', '-q', 'origin', 'HEAD:master');
  };
  const unseen = () => JSON.parse(run('JSON.stringify(changed.filesSafariHasNotSeen())'));
  const seeIt = () => run('changed.safariHasSeen("' + git('rev-parse', 'HEAD') + '")');
  execFileSync('git', ['init', '-q', '--bare', path.join(home, 'github')], { env });
  execFileSync('git', ['init', '-q', root], { env });
  git('remote', 'add', 'origin', path.join(home, 'github'));
  cpSync(path.join(__dirname, '..', 'e2e', 'changed.js'), path.join(root, 'e2e', 'changed.js'));
  push('index.html');
  assert.deepEqual(unseen(), ['e2e/changed.js', 'index.html']);
  seeIt();
  assert.deepEqual(unseen(), []);
  push('README.md');
  push('maze.html');
  assert.deepEqual(unseen(), ['maze.html']);
  writeFileSync(path.join(root, 'maze.html'), 'changed while Safari was playing');
  seeIt();
  assert.deepEqual(unseen(), ['maze.html']);
});
