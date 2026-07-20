import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: ['2d8d528ed0f61b5a8ccfe9643d381ddc.ctonew.app', '.ctonew.app', 'localhost', 'ip-10-110-108-200.us-west-2.prod.aws.beamlit.net', '.beamlit.net'],
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
});
