const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ASSETS = path.join(__dirname, '..', 'assets');
const LIST = 'files.json';

test('every picture, sound and font is on the list the iPad saves, marked with what is in it, so none is missing or out of date', function () {
  const shipped = fs.readdirSync(ASSETS, { recursive: true, withFileTypes: true })
    .filter(function (file) { return file.isFile() && !file.name.startsWith('.') && !file.name.endsWith('.txt') && file.name !== LIST; })
    .map(function (file) { return path.relative(ASSETS, path.join(file.parentPath, file.name)); })
    .sort()
    .map(function (name) { return name + '?' + crypto.createHash('sha256').update(fs.readFileSync(path.join(ASSETS, name))).digest('hex').slice(0, 12); });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(ASSETS, LIST), 'utf8')), shipped, 'list it in assets/' + LIST);
});
