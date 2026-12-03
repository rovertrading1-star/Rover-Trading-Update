import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        login: resolve(__dirname, 'login.html'),
        signup: resolve(__dirname, 'signup.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        admin: resolve(__dirname, 'admin.html'),
        academy: resolve(__dirname, 'academy.html'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    // Allow the Arena live-preview proxy host (and any other dev host).
    allowedHosts: true,
  },
});
