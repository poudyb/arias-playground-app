const test = require('node:test');
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { PAGES, SPECS, whatToPlay } = require('../e2e/changed.js');

test('a change to one game plays that game in full, and opens no other', () => {
  const { pages, inFull, quickly } = whatToPlay(['scripts/tangram-page.js']);
  assert.deepEqual(inFull, ['tangram.spec.js']);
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

test('a push that changes only Markdown starts none of the checks on GitHub', () => {
  const workflows = path.join(__dirname, '..', '.github', 'workflows');
  readdirSync(workflows).forEach((file) => assert.match(readFileSync(path.join(workflows, file), 'utf8'), /^ {2}push:\n {4}branches: \[master\]\n {4}paths-ignore: \['\*\*\.md'\]$/m, file));
});
