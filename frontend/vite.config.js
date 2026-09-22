import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
        allowedHosts: ['hardened-faceted-bless.ngrok-free.dev'],
      }
    }
  }
});