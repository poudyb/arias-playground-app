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
    assert.ok(page.indexOf(HOLD) > 0 && page.indexOf(HOLD) < page.indexOf(name === 'index.html' ? '<main' : '<body'), name + ' does not hold its first paint');
    assert.ok(!page.includes('rel="expect"'), name + ' waits in a way older iPads ignore');
  });
});

test('the home page has something friendly to show before any other file arrives', () => {
  const page = sourceOf('index.html');
  const head = page.slice(0, page.indexOf('</head>'));
  assert.ok(!/rel="stylesheet"|<script/.test(head), 'a file in the head keeps the screen white until it arrives');
  const opening = page.indexOf('class="opening"');
  assert.ok(opening > 0 && opening < page.indexOf('<script') && opening < page.indexOf('rel="stylesheet"'));
  const words = page.slice(opening, page.indexOf('<script', opening)).replace(/<[^>]*>/g, '').replace(/^[^>]*>/, '').replace(/\s/g, '');
  assert.ok([...words].length > 220, 'an iPad draws nothing until a page has a couple of hundred characters');
  const styles = [...page.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((link) => link[1]);
  assert.ok(fs.readFileSync(path.join(ROOT, styles.at(-1)), 'utf8').includes('.opening { display: none; }'), 'the last styles to arrive put it away');
});

test('only the home page shows its cards at once on a first visit', () => {
  assert.deepStrictEqual(pages.filter((name) => sourceOf(name).includes('data-cards-first')), ['index.html']);
});

test('a page with a painting asks for it before anything else', () => {
  const painted = pages.filter((name) => sourceOf(name).includes('data-painted'));
  painted.forEach((name) => {
    const page = sourceOf(name);
    assert.ok(page.indexOf('shared/season-days.js') < page.indexOf(name === 'index.html' ? '<main' : '<body'), name);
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
