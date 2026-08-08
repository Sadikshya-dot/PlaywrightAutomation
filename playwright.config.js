import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  timeout: 600000,          // 10 minutes — some scenarios now chain 4+ logins/logouts plus verification-heavy actions
  use: {
    baseURL: 'http://192.168.10.6:7474',
    headless: false,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});