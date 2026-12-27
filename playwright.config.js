const { defineConfig } = require('@playwright/test');

const SAFARI = { name: 'safari', use: { browserName: 'webkit' }, testIgnore: 'unit.spec.js', grepInvert: [/ desktop /, /@two-fingers/] };

module.exports = defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e-proof',
  fullyParallel: true,
  workers: 4,
  retries: 1,
  failOnFlakyTests: true,
  reporter: [['list'], ['./e2e/proof-reporter.js']],
  projects: [
    { name: 'chrome', use: { browserName: 'chromium' } },
    ...(process.platform === 'darwin' ? [SAFARI] : [])
  ],
  webServer: {
    command: 'python3 -u -m http.server 0 --bind 127.0.0.1',
    wait: { stdout: /port (?<e2e_port>\d+)/ },
    stderr: 'ignore'
  },
  use: { baseURL: 'http://127.0.0.1:' + process.env.E2E_PORT, video: 'on-first-retry', trace: 'on-first-retry', screenshot: 'only-on-failure' }
});
