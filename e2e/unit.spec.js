const { spawnSync } = require('node:child_process');
const { test, expect } = require('@playwright/test');

test('unit tests', { tag: '@core' }, () => {
  const run = spawnSync(process.execPath, ['--test', '--test-isolation=none', '--test-reporter=dot', 'test/*.test.js'], { encoding: 'utf8' });
  expect(run.status, run.stdout + run.stderr).toBe(0);
});
