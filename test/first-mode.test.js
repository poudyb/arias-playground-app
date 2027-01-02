'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const pages = fs.readdirSync(ROOT).filter(function (name) { return name.endsWith('.html'); }).map(function (name) {
  const source = fs.readFileSync(path.join(ROOT, name), 'utf8');
  const tabs = Array.from(source.matchAll(/<button[^>]*class="([^"]*\bmode-btn\b[^"]*)"[^>]*data-mode="([^"]+)"/g), function (match) {
    return { mode: match[2], isActive: /\bactive\b/.test(match[1]) };
  });
  return { name: name, tabs: tabs };
}).filter(function (page) { return page.tabs.length > 0; });

const FREE_PLAY_IS_THE_GAME = ['calculator.html', 'light.html', 'paint.html', 'spelling.html'];

test('the tabs were found', () => {
  assert.ok(pages.length >= 10, pages.map(function (page) { return page.name; }).join(' '));
});

test('Free Play opens first only where what she reaches for first leads somewhere', () => {
  const opensFree = pages.filter(function (page) {
    return page.tabs.length > 0 && page.tabs[0].mode === 'freeplay' && page.tabs[0].isActive;
  }).map(function (page) { return page.name; });
  assert.deepStrictEqual(opensFree.sort(), FREE_PLAY_IS_THE_GAME);
});

test('every other game opens on its goal, and Free Play is the last tab', () => {
  pages.forEach(function (page) {
    const modes = page.tabs.map(function (tab) { return tab.mode; });
    const free = modes.indexOf('freeplay');
    if (free < 0 || FREE_PLAY_IS_THE_GAME.includes(page.name)) return;
    assert.strictEqual(free, modes.length - 1, page.name + ' has Free Play before another game');
    assert.ok(!page.tabs[free].isActive, page.name + ' opens on Free Play');
  });
});
