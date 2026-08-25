import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// 开发环境：/api 代理到 NestJS 后端（默认 3000）。
// 如后端端口不同，可用环境变量 VITE_API_BASE_URL 让前端直连（如 http://127.0.0.1:3100/api）。
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true,
            },
        },
    },
});
