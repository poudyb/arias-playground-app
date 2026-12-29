const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const CHECKS = path.join(__dirname, '..', 'e2e');

test('no check waits in real time, which a slow machine can outlast', function () {
  const waiting = fs.readdirSync(CHECKS).filter(function (file) {
    return file.endsWith('.js') && /waitForTimeout|timers\/promises/.test(fs.readFileSync(path.join(CHECKS, file), 'utf8'));
  });
  assert.deepStrictEqual(waiting, [], 'move the page with page.clock.runFor(ms), or wait for the thing itself');
});

test('a check has one time limit, its own, so a machine that stalls for a moment does not fail it', function () {
  assert.strictEqual(require('../playwright.config.js').expect.timeout, 0);
});
