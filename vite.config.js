import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true,
    port: 3000,
    open: false,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3005',
        ws: true
      }
    }
  }
});
