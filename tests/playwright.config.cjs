const { defineConfig } = require('playwright/test');
module.exports = defineConfig({
  testDir: __dirname, testMatch: '*.spec.cjs', outputDir: `${__dirname}/../test-results`,
  timeout: 40000, fullyParallel: true, workers: 4, retries: 0, reporter: 'line',
  webServer: { command: `node ${__dirname}/server.mjs`, url: 'http://127.0.0.1:4173/musikquiz/', reuseExistingServer: true },
  // WEBKIT=/pfad/pw_run.sh nutzt ein bestimmtes WebKit, sonst nimmt Playwright das eigene.
  use: { browserName: 'webkit', trace: 'off', serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', launchOptions: process.env.WEBKIT ? { executablePath: process.env.WEBKIT } : {} },
});
