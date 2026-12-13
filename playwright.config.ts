import { defineConfig, devices } from '@playwright/test';

// Port dédié au projet ; on relance toujours le serveur pour ne jamais tester celui d'un autre projet.
const PORT = 4317;

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--use-gl=swiftshader'] } },
    },
  ],
});
