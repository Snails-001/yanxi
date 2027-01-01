import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  build: {
    rollupOptions: {
      output: {
        // 按依赖边界拆包，降低首屏下载量并提升缓存复用
        manualChunks(id) {
          const p = String(id).replace(/\\/g, '/')
          if (p.includes('/node_modules/')) return 'vendor'
          if (p.includes('/src/data/bank/')) return 'bank-questions'
          if (p.includes('/src/data/hanzi-pinyin.js')) return 'hanzi-pinyin'
          return undefined
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    // 把 /api、/admin 与 /static 请求转发给 Django（8000 端口），
    // 这样前端与后端同源，避免跨域。
    // 注意：后台（simpleui）的 CSS/JS 都在 /static 下，漏掉这一条会导致后台空白页。
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/admin': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
