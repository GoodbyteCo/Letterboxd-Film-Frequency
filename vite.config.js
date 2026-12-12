import diary from './api/index.js';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  build: {
    cssCodeSplit: false
  },
  optimizeDeps: {
    include: ['vue']
  },
  plugins: [vue(), {
    name: 'diary-api',
    configurePreviewServer(server) {
      server.middlewares.use("/api", diary);
    },
    configureServer(server) {
      server.middlewares.use('/api', diary);
    }
  }]
});