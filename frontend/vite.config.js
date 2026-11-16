import { defineConfig } from 'vite';

// Run with a root folder: `vite client` (public site) or `vite admin` (admin panel)
export default defineConfig({
  server: {
    allowedHosts: ['hardened-faceted-bless.ngrok-free.dev'],
    proxy: {
      '/api': {
        // 127.0.0.1, not localhost: the backend listens only on IPv4 loopback
        target: 'http://127.0.0.1:5001',
        // Keep the original Host header: the backend uses it to tell the site and the admin panel apart
        changeOrigin: false,
      }
    }
  }
});
