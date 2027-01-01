'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HOLD = '<script src="shared/first-paint.js"></script>';
const pages = fs.readdirSync(ROOT).filter((name) => name.endsWith('.html'));
const sourceOf = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');

test('no page shows before it is dressed for the day and laid out', () => {
  assert.ok(pages.length >= 19, pages.join(' '));
  pages.forEach((name) => {
    const page = sourceOf(name);
    assert.ok(page.indexOf(HOLD) > 0 && page.indexOf(HOLD) < page.indexOf('<body'), name + ' does not hold its first paint');
    assert.ok(!page.includes('rel="expect"'), name + ' waits in a way older iPads ignore');
  });
});

test('only the home page shows its cards at once on a first visit', () => {
  assert.deepStrictEqual(pages.filter((name) => sourceOf(name).includes('data-cards-first')), ['index.html']);
});

test('a page with a painting asks for it before anything else', () => {
  const painted = pages.filter((name) => sourceOf(name).includes('data-painted'));
  painted.forEach((name) => {
    const page = sourceOf(name);
    assert.ok(page.indexOf('shared/season-days.js') < page.indexOf('<body'), name);
  });
  painted.forEach((name) => {
    const page = sourceOf(name);
    assert.ok(page.indexOf('shared/season-days.js') < page.indexOf('rel="stylesheet"'), name + ' waits for its styles before asking');
    assert.ok(page.indexOf('shared/season-previews.js') > 0, name + ' has nothing to show until the painting arrives');
  });
  const paintings = fs.readdirSync(path.join(ROOT, 'assets')).filter((file) => file.endsWith('.webp')).map((file) => file.slice(0, -5));
  assert.deepStrictEqual(Object.keys(require('../shared/season-previews.js').SEASON_PREVIEWS).sort(), paintings.sort());
  assert.deepStrictEqual(painted.sort(), ['calculator.html', 'clock.html', 'index.html', 'memory.html', 'write.html']);
});
