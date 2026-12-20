import { describe, expect, it } from 'vitest'
import { ImportRewriter } from '../src/ImportRewriter'
import type { AliasConfiguration } from '../src/TsconfigReader'
import * as path from 'node:path'

describe('ImportRewriter', () => {
  const aliasConfigurations: AliasConfiguration[] = [
    { path: path.resolve(__dirname, '../src'), prefix: '@' },
    { path: path.resolve(__dirname, '../tests'), prefix: '@Tests' },
  ]

  const importRewriter = new ImportRewriter(aliasConfigurations)

  it('should convert relative import to alias import', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { something } from '../utils/helper.js'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(true)
    expect(content).toContain(`import { something } from '@/utils/helper.js'`)
  })

  it('should not modify non-relative imports', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { something } from 'external-package'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })

  it('should handle multiple imports', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { a } from '../utils/a.js'\nimport { b } from '../utils/b.js'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(true)
    expect(content).toContain(`import { a } from '@/utils/a.js'`)
    expect(content).toContain(`import { b } from '@/utils/b.js'`)
  })

  it('should handle files with no imports', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `const x = 42\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })

  it('should preserve code after import block', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { something } from '../utils/helper.js'\n\nconst x = 42\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(true)
    expect(content).toContain(`const x = 42`)
  })

  it('should not convert relative imports outside alias paths', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { external } from '../../outside/helper.js'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })

  it('should handle empty file content', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = ``

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })

  it('should handle multiline imports', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { Foo } from '../domain/Foo.js'
import {
  A,
  B,
  C,
} from 'vendor-package'
import { Bar } from '../application/Bar.js'

const x = 42
`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(true)
    expect(content).toBe(`import { Foo } from '@/domain/Foo.js'
import {
  A,
  B,
  C,
} from 'vendor-package'
import { Bar } from '@/application/Bar.js'

const x = 42
`)
  })

  it('should not modify malformed multiline import without from clause', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import {
  Something
}

const x = 42
`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })
  it('should not convert imports from a sibling directory sharing the alias path as a name prefix', () => {
    const rewriter = new ImportRewriter([
      { path: path.resolve(__dirname, '../src/app'), prefix: '@app' },
    ])
    const filePath = path.resolve(__dirname, '../src/main.ts')
    const fileContent = `import { a } from './application/a.js'\n`

    const { modified, content } = rewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })

  it('should not convert an import of the alias directory itself', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import * as root from '../'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(false)
    expect(content).toBe(fileContent)
  })
  it('should prefer the most specific alias regardless of configuration order', () => {
    const rewriter = new ImportRewriter([
      { path: path.resolve(__dirname, '../src'), prefix: '@' },
      {
        path: path.resolve(__dirname, '../src/components'),
        prefix: '@components',
      },
    ])
    const filePath = path.resolve(__dirname, '../src/main.ts')
    const fileContent = `import { Button } from './components/Button.js'\n`

    const { content } = rewriter.rewriteImportsInFile(filePath, fileContent)

    expect(content).toBe(`import { Button } from '@components/Button.js'\n`)
  })
  it('should convert imports in files with CRLF line endings and keep the line endings', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { a } from '../utils/a.js'\r\nimport { b } from '../utils/b.js'\r\nconst x = 1\r\n`

    const { content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(content).toBe(
      `import { a } from '@/utils/a.js'\r\nimport { b } from '@/utils/b.js'\r\nconst x = 1\r\n`,
    )
  })

  it('should convert imports that follow a comment or code', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import { a } from '../utils/a.js'\n// note\nimport { b } from '../utils/b.js'\nconst x = 1\nimport { c } from '../utils/c.js'\n`

    const { content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(content).toBe(
      `import { a } from '@/utils/a.js'\n// note\nimport { b } from '@/utils/b.js'\nconst x = 1\nimport { c } from '@/utils/c.js'\n`,
    )
  })

  it('should not touch import-like text inside template literals', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent =
      "import { a } from '../utils/a.js'\nconst fixture = `\nimport { b } from '../utils/b.js'\n`\n"

    const { content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(content).toBe(
      "import { a } from '@/utils/a.js'\nconst fixture = `\nimport { b } from '../utils/b.js'\n`\n",
    )
  })
  it('should convert side-effect imports', () => {
    const filePath = path.resolve(__dirname, '../src/foo/bar.ts')
    const fileContent = `import '../polyfills/fetch.js'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(true)
    expect(content).toBe(`import '@/polyfills/fetch.js'\n`)
  })
  it('should convert re-exports', () => {
    const filePath = path.resolve(__dirname, '../src/foo/index.ts')
    const fileContent = `export { a } from '../utils/a.js'\nexport * from '../utils/b.js'\n`

    const { modified, content } = importRewriter.rewriteImportsInFile(
      filePath,
      fileContent,
    )

    expect(modified).toBe(true)
    expect(content).toBe(
      `export { a } from '@/utils/a.js'\nexport * from '@/utils/b.js'\n`,
    )
  })
})
