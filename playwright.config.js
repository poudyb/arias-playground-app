const { defineConfig } = require('@playwright/test');
const { PAGES, whatToPlay, filesNotPushed, filesSafariHasNotSeen } = require('./e2e/changed.js');

process.env.E2E_CHANGED ??= filesNotPushed().join('\n');
const OTHER_SIZES = [/ desktop /, / ipad-portrait /];

const isMac = process.platform === 'darwin';
process.env.E2E_UNSEEN ??= isMac ? filesSafariHasNotSeen().join('\n') : '';
const changed = process.env.E2E_CHANGED.split('\n').filter(Boolean);
const unseen = process.env.E2E_UNSEEN.split('\n').filter(Boolean);
const CHROME = { browserName: 'chromium', launchOptions: { args: isMac ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : [] } };
const LONG_ENOUGH_TO_BE_PAUSED = 120000;
const SAFARI = { use: { browserName: 'webkit' }, testIgnore: 'unit.spec.js', grepInvert: [/ desktop /, /@two-fingers/], timeout: LONG_ENOUGH_TO_BE_PAUSED };

function play(files, quick, full, engine) {
  const { pages, inFull, quickly } = whatToPlay(files);
  const untouched = PAGES.filter(function (page) { return !pages.includes(page); }).map(function (page) { return new RegExp(' ' + page + ' opens on its goal'); });
  const skipped = OTHER_SIZES.concat(engine.grepInvert || []);
  return [
    { ...engine, name: quick, testMatch: quickly, grep: /@core/, grepInvert: [...skipped, ...untouched] },
    { ...engine, name: full, testMatch: inFull, grepInvert: [...skipped, /@core/, /@after-push/] }
  ];
}

module.exports = defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e-proof',
  fullyParallel: true,
  workers: 4,
  retries: 1,
  failOnFlakyTests: true,
  expect: { timeout: 0 },
  reporter: [['list'], ['./e2e/proof-reporter.js']],
  projects: [
    ...play(changed, 'quick', 'changed', { use: CHROME }),
    { name: 'every-chrome', use: CHROME },
    ...(unseen.length ? play(unseen, 'safari-quick', 'safari-changed', SAFARI) : [{ name: 'safari-has-seen-it-all', testMatch: [] }]),
    ...(isMac ? [{ ...SAFARI, name: 'every-safari' }] : [])
  ],
  webServer: {
    command: 'python3 -u -m http.server 0 --bind 127.0.0.1',
    wait: { stdout: /port (?<e2e_port>\d+)/ },
    stderr: 'ignore'
  },
  use: { baseURL: 'http://127.0.0.1:' + process.env.E2E_PORT, video: 'on-first-retry', trace: 'on-first-retry' }
});
