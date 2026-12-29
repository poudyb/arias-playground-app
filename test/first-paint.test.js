'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HOLD = '<link rel="expect" href="#page-ready" blocking="render">';
const LAST = '<span id="page-ready" hidden></span>\n</body>';
const pages = fs.readdirSync(ROOT).filter((name) => name.endsWith('.html'));
const sourceOf = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');

test('no game shows before it is dressed for the day and laid out', () => {
  assert.ok(pages.length >= 19, pages.join(' '));
  pages.filter((name) => name !== 'index.html').forEach((name) => {
    const page = sourceOf(name);
    assert.ok(page.indexOf(HOLD) > 0 && page.indexOf(HOLD) < page.indexOf('<body'), name + ' does not hold its first paint');
    assert.ok(page.lastIndexOf('<script') < page.indexOf(LAST), name + ' lets go before its last script');
  });
});

test('the home page holds its first paint only when it opens from the saved copy', () => {
  const home = sourceOf('index.html');
  assert.ok(!home.includes(HOLD));
  assert.ok(home.indexOf('shared/first-paint.js') < home.indexOf('<body'));
  assert.ok(home.lastIndexOf('<script') < home.indexOf(LAST));
});

test('a page with a painting asks for it before anything else', () => {
  pages.filter((name) => sourceOf(name).includes('<html lang="en" data-painted>')).forEach((name) => {
    const page = sourceOf(name);
    assert.ok(page.indexOf('shared/season-days.js') < page.indexOf('<body'), name);
  });
  const painted = pages.filter((name) => sourceOf(name).includes('data-painted'));
  assert.deepStrictEqual(painted.sort(), ['calculator.html', 'clock.html', 'index.html', 'memory.html', 'write.html']);
});
