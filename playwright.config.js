const { defineConfig, devices } = require('@playwright/test');

const PORT = 8765;

function ipad(name) {
  return { ...devices[name], browserName: 'chromium' };
}

module.exports = defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e-proof',
  workers: 2,
  retries: 1,
  failOnFlakyTests: true,
  reporter: [['list'], ['./e2e/proof-reporter.js']],
  webServer: {
    command: 'python3 -m http.server ' + PORT + ' --bind 127.0.0.1',
    port: PORT,
    stderr: 'ignore'
  },
  use: { baseURL: 'http://127.0.0.1:' + PORT, channel: 'chrome', video: 'on-first-retry', trace: 'on-first-retry', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'ipad-portrait', use: ipad('iPad Pro 11') },
    { name: 'ipad-landscape', use: ipad('iPad Pro 11 landscape') }
  ]
});
