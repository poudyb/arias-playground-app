const { defineConfig } = require('@playwright/test');
const { PAGES, whatToPlay, filesNotPushed } = require('./e2e/changed.js');

process.env.E2E_CHANGED ??= filesNotPushed().join('\n');
const { pages, inFull, quickly } = whatToPlay(process.env.E2E_CHANGED.split('\n').filter(Boolean));
const UNTOUCHED = PAGES.filter(function (page) { return !pages.includes(page); }).map(function (page) { return new RegExp(' ' + page + ' opens on its goal'); });
const OTHER_SIZES = [/ desktop /, / ipad-portrait /];

const isMac = process.platform === 'darwin';
const CHROME = { browserName: 'chromium', launchOptions: { args: isMac ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : [] } };
const SAFARI = { name: 'every-safari', use: { browserName: 'webkit' }, testIgnore: 'unit.spec.js', grepInvert: [/ desktop /, /@two-fingers/] };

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
    { name: 'quick', use: CHROME, testMatch: quickly, grep: /@core/, grepInvert: [...OTHER_SIZES, ...UNTOUCHED] },
    { name: 'changed', use: CHROME, testMatch: inFull, grepInvert: [...OTHER_SIZES, /@core/, /@after-push/] },
    { name: 'every-chrome', use: CHROME },
    ...(isMac ? [SAFARI] : [])
  ],
  webServer: {
    command: 'python3 -u -m http.server 0 --bind 127.0.0.1',
    wait: { stdout: /port (?<e2e_port>\d+)/ },
    stderr: 'ignore'
  },
  use: { baseURL: 'http://127.0.0.1:' + process.env.E2E_PORT, video: 'on-first-retry', trace: 'on-first-retry' }
});
