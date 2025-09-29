import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  server: {
    proxy: {
      '/upload': {
        target: 'http://localhost:5174',
        changeOrigin: true,
        secure: false
      }
      ,'/suggestions': {
        target: 'http://localhost:5174',
        changeOrigin: true,
        secure: false
      },
      '/gallery': {
        target: 'http://localhost:5174',
        changeOrigin: true,
        secure: false
      }
    }
  }
})
