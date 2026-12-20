import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests for the scripted story. Starts the API (backend/) and the web app if they
 * aren't already running. The API's delay is shortened so the suite runs quickly.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://localhost:3100', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
  ],
  webServer: [
    {
      command: 'npm run dev',
      cwd: '../backend',
      url: 'http://localhost:4100/health',
      reuseExistingServer: true,
      env: { DEMO_DELAY_MS: '300' },
    },
    { command: 'npm run build && npm run start', url: 'http://localhost:3100', reuseExistingServer: true, timeout: 180_000 },
  ],
});
