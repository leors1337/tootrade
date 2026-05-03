import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        // Главная страница (покупатель)
        main: resolve(__dirname, 'index.html'),
        // Страница логина
        login: resolve(__dirname, 'login/login.html'),
        // Админ-панель
        admin: resolve(__dirname, 'admin/admin.html')
      }
    }
  }
});