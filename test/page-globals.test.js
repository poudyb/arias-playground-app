'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const TOP_LEVEL_NAME = /^(?:async\s+)?(?:function\*?\s+|const\s+|let\s+|var\s+|class\s+)([A-Za-z_$][\w$]*)/gm;

test('no page loads a script twice, and no two scripts on one page declare the same top-level name', () => {
  const pages = fs.readdirSync(ROOT).filter(function (name) { return name.endsWith('.html'); });
  assert.ok(pages.length > 10);
  const clashes = pages.flatMap(function (page) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const owners = new Map();
    const loaded = new Set();
    return Array.from(html.matchAll(/<script src="([^"]+)"/g), function (match) { return match[1]; }).flatMap(function (src) {
      if (loaded.has(src)) return [page + ': ' + src + ' loaded twice'];
      loaded.add(src);
      const code = fs.readFileSync(path.join(ROOT, src), 'utf8');
      return Array.from(code.matchAll(TOP_LEVEL_NAME), function (match) { return match[1]; }).flatMap(function (name) {
        const owner = owners.get(name);
        if (owner && owner !== src) return [page + ': ' + name + ' in ' + owner + ' and ' + src];
        owners.set(name, src);
        return [];
      });
    });
  });
  assert.deepStrictEqual(clashes, []);
});
