import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: false,
    target: 'es2020',
    minify: false,
    lib: {
      entry: ['index', 'core', 'layouts', 'svg'].map(name => 'src/' + name + '.ts'),
      formats: ['es', 'cjs'],
      fileName: (format, name) => name + (format === 'es' ? '.js' : '.cjs')
    }
  }
})
