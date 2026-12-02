import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Base path is configurable so the same build works on GitHub Pages (/lexika/) or at a domain root.
export default defineConfig({
  base: process.env.LEXIKA_BASE ?? './',
  plugins: [preact()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'] },
});
