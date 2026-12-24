import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', testIgnore: 'shared/**', workers: 1, reporter: 'list', timeout: 60_000, expect: { timeout: 12_000 },
  use: { ...devices['Pixel 7'], baseURL: process.env.SITE ?? 'http://localhost:4173/', locale: 'ar-SA', launchOptions: { executablePath: process.env.CHROME_PATH || undefined } },
  webServer: process.env.SITE ? undefined : { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/' },
});
