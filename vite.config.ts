import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { designFonts } from './build/design-fonts.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), designFonts()],
  server: {
    port: 5173,
    // Dev only, for the chat's "Connect to platform-core" panel: /chat-api/* goes to the local gateway (Traefik routes by
    // host). The Origin header is dropped so core sees a server-side call: its chat routes allow only the browser origins
    // in CHAT_STAFF_ORIGINS. The Centrifugo socket is opened by the browser directly (it allows every origin).
    proxy: {
      '/chat-api': {
        // CHAT_API_TARGET: the gateway's address when the dev server runs in a container (docker-compose.dev.yml)
        target: process.env.CHAT_API_TARGET ?? 'http://127.0.0.1',
        headers: { host: process.env.API_HOST ?? 'api.platform.localhost' },
        rewrite: (path) => path.replace(/^\/chat-api/, ''),
        configure: (proxy) => proxy.on('proxyReq', (request) => request.removeHeader('origin')),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // A developer's git-ignored .env.local prefills the chat's connect form; the tests must not depend on it.
    env: { VITE_CHAT_TENANT_ID: '', VITE_CHAT_WORKSPACE_ID: '' },
    // The wizard and archive tests click through whole flows with a real user-event; under coverage on a busy machine the default 5 s is not enough.
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text', 'lcov'],
      // A floor just under today's numbers (99.5% statements, 95.3% branches, 100% functions and lines): a change
      // that leaves new code untested fails `pnpm test:coverage` instead of quietly lowering the figure. Raise it as tests are added.
      thresholds: { statements: 99, branches: 95, functions: 100, lines: 100 },
    },
  },
});
