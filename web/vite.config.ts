import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // 监听所有网络接口，支持局域网访问
    port: 5173, // 默认端口
    strictPort: false, // 如果端口被占用，尝试下一个可用端口
    // 代理配置，用于解决 CORS 问题（可选）
    // proxy: {
    //   '/api/dify': {
    //     target: 'https://api.dify.ai',
    //     changeOrigin: true,
    //     rewrite: (path) => path.replace(/^\/api\/dify/, ''),
    //   },
    // },
  },
})
