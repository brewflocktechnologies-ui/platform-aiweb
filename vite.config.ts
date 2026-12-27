import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { designFonts } from './build/design-fonts.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), designFonts()],
  server: { port: 5173 },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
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
