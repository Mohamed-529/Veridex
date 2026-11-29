/**
 * Veridex — Production-Grade Playwright End-to-End (E2E) Configuration
 *
 * Target Environments:
 *   - Frontend (Default): https://veridex.embarko.app
 *   - Backend  (Default): https://veridex-frb1.onrender.com
 *
 * Quickstart Commands:
 *   1. Install Playwright browsers (first time only):
 *      npx playwright install chromium
 *
 *   2. Run the full E2E suite in headed mode:
 *      npx playwright test --headed
 *
 *   3. Run against local dev server (optional override):
 *      VERIDEX_FRONTEND_URL=http://localhost:3000 VERIDEX_BACKEND_URL=http://localhost:3000 npx playwright test --headed
 *
 *   4. Open the interactive HTML test report:
 *      npx playwright show-report
 */

import { defineConfig, devices } from '@playwright/test';

const FRONTEND_URL =
  process.env.VERIDEX_FRONTEND_URL?.trim() || 'https://veridex.embarko.app';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  /* Maximum time one test can run for (accounts for Render cold starts & live GitHub AST scans) */
  timeout: 90_000,
  expect: {
    /* Maximum time expect() should wait for condition to be met */
    timeout: 15_000,
  },
  /* Run tests in files in parallel, but keep financial state transitions deterministic */
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : 2,
  /* Generate both live console output and an interactive HTML report */
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: FRONTEND_URL,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'desktop-chromium-1440x900',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'mobile-chromium-390x844',
      use: {
        ...devices['iPhone 13'],
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
