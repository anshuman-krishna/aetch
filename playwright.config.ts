import { defineConfig, devices } from '@playwright/test';
import { port } from './tests/e2e/world';

const ci = !!process.env.CI;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: ci,
  workers: ci ? 2 : 3,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  // needs `npm run build` first
  webServer: {
    command: 'npx tsx tests/e2e/serve.mts',
    url: `${baseURL}/sign-in`,
    timeout: 180_000,
    reuseExistingServer: !ci,
  },
});
