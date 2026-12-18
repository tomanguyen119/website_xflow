import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests run against a running instance (API + built frontend), by default http://localhost:5080.
 *   E2E_BASE_URL=https://staging.example.com npm run e2e
 * Admin credentials come from E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (Development defaults below).
 * PW_CHROMIUM_PATH can point to a pre-installed Chromium binary.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5080',
    trace: 'off',
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
})
