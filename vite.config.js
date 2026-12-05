import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { normalizeBackendOrigin } from './src/api/config/backendUrl'

/** Set-Cookie từ BE → lưu trên localhost để browser gửi kèm /chatbot (dev). */
function rewriteSetCookieForLocalhost(proxyRes) {
  const cookies = proxyRes.headers['set-cookie']
  if (!cookies) return
  proxyRes.headers['set-cookie'] = cookies.map((cookie) =>
    cookie
      .replace(/;\s*Domain=[^;]*/gi, '')
      .replace(/;\s*Secure/gi, '')
      .replace(/;\s*SameSite=None/gi, '; SameSite=Lax')
  )
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const target = normalizeBackendOrigin(env.VITE_CINEMA_API_BASE_URL)

  return {
    plugins: [react()],
    server: {
      proxy: target ? {
        // Giữ request và cookie cùng origin khi phát triển trên localhost.
        '/api': {
          target,
          changeOrigin: true,
          secure: true,
          configure: (proxy) => {
            proxy.on('proxyRes', rewriteSetCookieForLocalhost)
          },
        },
        '/media': { target, changeOrigin: true, secure: true },
        '/chatbot': {
          target,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/chatbot/, ''),
        },
      } : undefined,
    },
    preview: { host: true, port: process.env.PORT },
  }
})
