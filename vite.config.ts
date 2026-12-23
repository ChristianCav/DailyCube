import { defineConfig } from 'vite'

export default defineConfig({
  // Keep cubing's worker entry separate from React and the DOM preload shim.
  optimizeDeps: { exclude: ['cubing'] },
  build: {
    modulePreload: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/cubing/dist/lib/cubing/scramble/')) return 'scramble'
        },
      },
    },
  },
})
