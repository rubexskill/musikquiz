const { defineConfig } = require('playwright/test');
module.exports = defineConfig({
  testDir: __dirname, testMatch: '*.spec.js', timeout: 45000, fullyParallel: true, workers: 4, retries: 0, reporter: 'line',
  outputDir: `${__dirname}/../test-results`,
  webServer: { command: `node ${__dirname}/mock.js`, url: 'http://127.0.0.1:4173/musikquiz/', reuseExistingServer: true },
  use: { browserName: 'webkit', trace: 'off' },
});
