import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: './',
  plugins: [vue(), {
    name: 'local-only',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const { host, origin } = request.headers
        if (host !== '127.0.0.1:5173' || (origin && origin !== `http://${host}`)) {
          response.writeHead(403).end('Local origin required')
          return
        }
        next()
      })
    },
  }],
  server: {
    strictPort: true,
    cors: false,
    headers: {
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws://127.0.0.1:5173; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
    fs: { strict: true, deny: ['**/.env*', '**/*.sqlite*', '**/*.db', '**/*.{crt,pem,key,bin}', '**/.git/**', '**/backend/**', '**/src-tauri/**'] },
    proxy: process.env.VITE_TRANSPORT === 'ipc' ? { '^/ipc$': { target: 'http://backend:8787', changeOrigin: false } } : undefined,
  },
})
