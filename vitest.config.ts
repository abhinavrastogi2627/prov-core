import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    include: ['packages/*/tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@dataprovenance/prov-core': path.resolve(__dirname, 'packages/lib/src/index.ts'),
    },
  },
})
