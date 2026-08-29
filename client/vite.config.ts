import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { join } from 'path';

export default defineConfig({
  root: join(__dirname),
  plugins: [
    tailwindcss(),
    svelte()
  ],
  build: {
    outDir: join(__dirname, '../public'),
    emptyOutDir: true,
    rollupOptions: {
      input: join(__dirname, 'index.html'),
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/auth': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/projects': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/deployments': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:4000',
        ws: true,
        changeOrigin: true,
      }
    }
  }
});
