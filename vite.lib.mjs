import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: false,
  build: {
    target: 'es2020',
    minify: false,
    lib: {
      entry: 'src/index.ts',
      name: 'GoDiagram',
      formats: ['es', 'cjs', 'umd'],
      fileName: format => ({
        es: 'index.js',
        cjs: 'index.cjs',
        umd: 'go-diagram.umd.js'
      })[format]
    }
  }
})
