import { defineConfig } from 'vitest/config';
import { contentSecurityPolicy } from './src/security/csp.ts';

export default defineConfig({
  base: './',
  plugins: [
    {
      // Build only: the dev server injects inline scripts (hot reload) the policy would block.
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy() },
          // First in <head>, so it applies before any script or stylesheet loads.
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
