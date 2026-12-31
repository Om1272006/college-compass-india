import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react-helmet-async"],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Core React framework - keep together to avoid circular deps
          'vendor-react': ['react', 'react-dom', 'react-router-dom', 'react-helmet-async', '@tanstack/react-query'],
          // UI Component libraries - all radix together
          'vendor-radix': [
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-select',
            '@radix-ui/react-tabs',
            '@radix-ui/react-tooltip',
            '@radix-ui/react-popover',
            '@radix-ui/react-accordion',
            '@radix-ui/react-avatar',
            '@radix-ui/react-checkbox',
            '@radix-ui/react-label',
            '@radix-ui/react-separator',
            '@radix-ui/react-slot',
            '@radix-ui/react-switch',
            '@radix-ui/react-toast',
          ],
          // Charts and visualization
          'vendor-charts': ['recharts'],
          // Supabase and auth
          'vendor-supabase': ['@supabase/supabase-js'],
          // Forms and validation
          'vendor-forms': ['react-hook-form', '@hookform/resolvers', 'zod'],
          // Date utilities
          'vendor-date': ['date-fns', 'react-day-picker'],
          // Icons
          'vendor-icons': ['lucide-react'],
          // Carousel
          'vendor-carousel': ['embla-carousel-react'],
          // Excel
          'vendor-excel': ['xlsx'],
          // Animation
          'vendor-animation': ['tailwindcss-animate', 'vaul'],
          // Resizable panels
          'vendor-resizable': ['react-resizable-panels'],
          // Command palette
          'vendor-cmd': ['cmdk'],
        },
        // Ensure consistent chunk naming
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.');
          const ext = info[info.length - 1];
          if (/\.(png|jpe?g|gif|svg|webp|avif)$/.test(assetInfo.name)) {
            return `assets/images/[name]-[hash].${ext}`;
          }
          if (/\.(woff2?|ttf|eot)$/.test(assetInfo.name)) {
            return `assets/fonts/[name]-[hash].${ext}`;
          }
          return `assets/[ext]/[name]-[hash].${ext}`;
        },
      },
    },
    // Increase chunk size warning limit
    chunkSizeWarningLimit: 1000,
    sourcemap: false,
    minify: 'esbuild',
  },
}));
