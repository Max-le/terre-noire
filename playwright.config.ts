import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  // Les missions 2 et 3 durent une dizaine de minutes chacune : on les lance à part.
  testIgnore: process.env.LONG ? undefined : '**/long/**',
  outputDir: 'test-results',
  // La mission 1 se joue en vraie vitesse 3 : compter plusieurs minutes sans carte graphique.
  timeout: 240_000,
  fullyParallel: true,
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Chrome installé sur la machine. Pour le Chromium de Playwright : PW_CHANNEL=chromium npm run test:e2e
    channel: process.env.PW_CHANNEL ?? 'chrome',
    viewport: { width: 1280, height: 720 },
    trace: 'off',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    // Les tests portent sur la version construite, celle que l'on livre.
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
