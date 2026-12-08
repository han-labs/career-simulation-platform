import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { jobVibeWorker } from './build/jobVibeWorker.js'

export default defineConfig({
  plugins: [react(), jobVibeWorker()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
    testTimeout: 15000,
  },
})
