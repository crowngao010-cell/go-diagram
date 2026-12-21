import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// NodeNext 按扩展名解析相对导入，两种模块各自使用匹配的声明树。
async function emitTypes(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      await emitTypes(path)
    } else if (entry.name.endsWith('.d.ts')) {
      const source = (await readFile(path, 'utf8')).replaceAll('import("..")', 'import("../index")')
      const relative = /((?:from\s+|import\s*\(?)['"]\.{1,2}\/[^'"]+)(['"])/g
      await writeFile(path, source.replace(relative, '$1.js$2'))
      await writeFile(path.replace(/\.ts$/, '.cts'), source.replace(relative, '$1.cjs$2'))
    }
  }
}

await emitTypes('dist')

