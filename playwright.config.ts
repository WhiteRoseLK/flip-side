import { defineConfig, devices } from '@playwright/test';

// Port dédié au projet ; on relance toujours le serveur pour ne jamais tester celui d'un autre projet.
const PORT = 4317;

export default defineConfig({
  testDir: 'e2e',
  // One retry in CI: the covers test depends on Cover Art Archive being reachable.
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /mobile\.spec/,
      use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--use-gl=swiftshader'] } },
    },
    {
      // Phone in portrait, touch only.
      name: 'mobile',
      testMatch: /mobile\.spec/,
      use: { ...devices['Pixel 7'], launchOptions: { args: ['--use-gl=swiftshader'] } },
    },
  ],
});
