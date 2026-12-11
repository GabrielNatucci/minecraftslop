import { defineConfig } from 'vite'

// Keep the rendering library cacheable across changes to the game.
export default defineConfig({
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } },
    },
  },
})
