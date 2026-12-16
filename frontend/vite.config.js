import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), ...(process.env.VITEST ? [] : [tailwindcss()])],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js?(x)'],
    setupFiles: ['./tests/setup.js'],
  },
});
