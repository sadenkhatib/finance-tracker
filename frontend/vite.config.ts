import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  envDir: '../',
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        // Big libraries in their own files, so they cache separately from app code.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (id.includes('@supabase')) return 'supabase';
          // Charts are only needed inside the app, never on the landing page.
          if (/node_modules\/(recharts|recharts-scale|d3-[a-z-]+|victory-vendor|react-smooth)\//.test(id)) return 'charts';
          return undefined;
        },
      },
    },
  },
})
