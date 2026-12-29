const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ASSETS = path.join(__dirname, '..', 'assets');
const LIST = 'files.json';

test('every picture, sound and font is on the list the iPad saves, so no game misses one without a connection', function () {
  const shipped = fs.readdirSync(ASSETS, { recursive: true, withFileTypes: true })
    .filter(function (file) { return file.isFile() && !file.name.startsWith('.') && !file.name.endsWith('.txt') && file.name !== LIST; })
    .map(function (file) { return path.relative(ASSETS, path.join(file.parentPath, file.name)); })
    .sort();
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(ASSETS, LIST), 'utf8')), shipped, 'list it in assets/' + LIST);
});
