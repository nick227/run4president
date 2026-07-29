import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { previewMetaPlugin } from './vite.preview-meta'

export default defineConfig({
  plugins: [react(), previewMetaPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
})
