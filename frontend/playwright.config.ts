import { defineConfig, devices } from '@playwright/test';
import { E2E_PROXY_CONFIG } from './e2e/test-config';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'end-to-end-test.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: 'http://127.0.0.1:4300',
    ignoreHTTPSErrors: true,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `npm start -- --host 127.0.0.1 --port 4300 --proxy-config ${E2E_PROXY_CONFIG}`,
    url: 'http://127.0.0.1:4300/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
