import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createConverter } from '../src/createConverter'
import * as fs from 'node:fs'
import * as path from 'node:path'

describe('createConverter', () => {
  const tempDir = path.join(__dirname, '__temp_create_converter__')
  const srcDir = path.join(tempDir, 'src')
  const tsconfigPath = path.join(tempDir, 'tsconfig.json')
  const relativeImport = `import { helper } from './utils.js'\n`
  const aliasImport = `import { helper } from '@/utils.js'\n`

  beforeEach(() => {
    fs.mkdirSync(srcDir, { recursive: true })
    fs.writeFileSync(
      tsconfigPath,
      JSON.stringify({ compilerOptions: { paths: { '@/*': ['./src/*'] } } }),
      'utf8',
    )
  })

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('should rewrite files with the aliases of the tsconfig', () => {
    const fixable = path.join(srcDir, 'fixable.ts')
    const correct = path.join(srcDir, 'correct.ts')
    fs.writeFileSync(fixable, relativeImport, 'utf8')
    fs.writeFileSync(correct, `import { something } from 'external'\n`, 'utf8')

    const result = createConverter({
      tsconfigPath,
      dryRun: false,
    }).processFiles([fixable, correct])

    expect(result).toEqual({ modifiedCount: 1, totalCount: 2 })
    expect(fs.readFileSync(fixable, 'utf8')).toBe(aliasImport)
  })

  it('should only count the files in a dry run', () => {
    const fixable = path.join(srcDir, 'fixable.ts')
    fs.writeFileSync(fixable, relativeImport, 'utf8')

    const result = createConverter({ tsconfigPath, dryRun: true }).processFiles(
      [fixable],
    )

    expect(result).toEqual({ modifiedCount: 1, totalCount: 1 })
    expect(fs.readFileSync(fixable, 'utf8')).toBe(relativeImport)
  })

  it('should fail when the tsconfig does not exist', () => {
    expect(() =>
      createConverter({
        tsconfigPath: path.join(tempDir, 'missing.json'),
        dryRun: true,
      }),
    ).toThrow('ENOENT')
  })
})
