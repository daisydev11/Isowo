import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// "preview" mode builds a self-contained bundle (relative paths, fixed file names)
// that can be hosted from any folder. The normal build is a standard SPA.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Only the real entry page is scanned; preview.html is a hosting wrapper, not source.
  optimizeDeps: { entries: ['index.html'] },
  base: mode === 'preview' ? './' : '/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions:
      mode === 'preview'
        ? { output: { entryFileNames: 'assets/app.js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/app[extname]' } }
        : {},
  },
}))
