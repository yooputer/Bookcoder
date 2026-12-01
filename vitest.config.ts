import { defineConfig, loadEnv } from 'vite'
import path from 'node:path'

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    env: loadEnv('', process.cwd(), ''),
    testTimeout: 30000,
    fileParallelism: false,
  },
})
