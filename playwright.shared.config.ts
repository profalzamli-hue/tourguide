import { defineConfig } from '@playwright/test';
import base from './playwright.config';
/** The shared version against the stand-in server: `npm run test:shared`. */
export default defineConfig({ ...base, testDir: 'e2e/shared', testIgnore: [], use: { ...base.use, serviceWorkers: 'block', baseURL: 'http://localhost:4174/' },
  webServer: [{ command: 'node tests/stand-in.ts', url: 'http://localhost:54321/health', timeout: 60_000 },
    { command: 'npx vite build --mode trial --outDir dist-test && npx vite preview --outDir dist-test --port 4174 --strictPort', url: 'http://localhost:4174/', env: { VITE_SERVER_URL: 'http://localhost:54321', VITE_SERVER_KEY: 'local' }, timeout: 60_000 }] });
