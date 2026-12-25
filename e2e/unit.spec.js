const { spawnSync } = require('node:child_process');
const { test, expect } = require('@playwright/test');

test('unit tests', () => {
  const run = spawnSync(process.execPath, ['--test', '--test-concurrency=2', '--test-reporter=dot', 'test/*.test.js'], { encoding: 'utf8' });
  expect(run.status, run.stdout + run.stderr).toBe(0);
});
