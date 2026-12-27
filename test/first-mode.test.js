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

test('the tabs were found', () => {
  assert.ok(pages.length >= 10, pages.map(function (page) { return page.name; }).join(' '));
});

test('a game opens on its goal, and Free Play is the last tab', () => {
  pages.forEach(function (page) {
    const modes = page.tabs.map(function (tab) { return tab.mode; });
    const free = modes.indexOf('freeplay');
    if (free < 0) return;
    assert.strictEqual(free, modes.length - 1, page.name + ' has Free Play before another game');
    assert.ok(!page.tabs[free].isActive, page.name + ' opens on Free Play');
  });
});
