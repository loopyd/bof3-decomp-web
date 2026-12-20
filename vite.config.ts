import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    strictPort: true,
    cors: false,
    fs: { strict: true, deny: ['.env', '.env.*', '**/.git/**', '**/backend/**', '**/src-tauri/**'] },
    proxy: process.env.VITE_TRANSPORT === 'ipc' ? { '^/ipc$': { target: 'http://backend:8787', changeOrigin: false } } : undefined,
  },
})
