import { defineConfig } from '@playwright/test';

const baseURL = process.env.BUDUI_TEST_URL ?? 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.BUDUI_CHROME_PATH },
  },
  webServer: process.env.BUDUI_TEST_URL ? undefined : {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
