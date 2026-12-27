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
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text', 'lcov'],
      // A floor just under today's numbers (74.9% statements, 58.1% branches, 67.3% functions, 76.9% lines): a change
      // that leaves new code untested fails `pnpm test:coverage` instead of quietly lowering the figure. Raise it as tests are added.
      thresholds: { statements: 74, branches: 57, functions: 66, lines: 76 },
    },
  },
});
