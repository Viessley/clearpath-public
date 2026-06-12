import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.js so the PWA plugin never runs during tests
export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: './src/test/setup.js',
  },
})
