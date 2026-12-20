import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'

class ProcessExit extends Error {
  constructor(readonly exitCode: number) {
    super(`process.exit(${String(exitCode)})`)
  }
}

interface CliRun {
  exitCode: number | undefined
  logs: string[]
  errors: string[]
}

describe('TsconfigAliasConverterCli', () => {
  const tempDir = path.join(__dirname, '__temp_cli__')
  const originalArgv = process.argv
  const originalCwd = process.cwd()

  const writeFile = (relativePath: string, content: string): void => {
    const absolutePath = path.join(tempDir, relativePath)
    fs.mkdirSync(path.dirname(absolutePath), { recursive: true })
    fs.writeFileSync(absolutePath, content, 'utf8')
  }

  const readFile = (relativePath: string): string =>
    fs.readFileSync(path.join(tempDir, relativePath), 'utf8')

  const writeTsconfig = (relativePath: string): void => {
    writeFile(
      relativePath,
      JSON.stringify({
        compilerOptions: {
          baseUrl: './',
          paths: { '@/*': ['src/*'] },
        },
      }),
    )
  }

  const runCli = async (args: string[]): Promise<CliRun> => {
    const logs: string[] = []
    const errors: string[] = []
    vi.spyOn(console, 'log').mockImplementation((message: string) => {
      logs.push(message)
    })
    vi.spyOn(console, 'error').mockImplementation((message: string) => {
      errors.push(message)
    })
    vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new ProcessExit(Number(code))
    })
    process.argv = ['node', 'tsconfig-alias-converter', ...args]
    vi.resetModules()

    try {
      await import('../src/TsconfigAliasConverterCli')
      return { exitCode: undefined, logs, errors }
    } catch (error) {
      if (error instanceof ProcessExit) {
        return { exitCode: error.exitCode, logs, errors }
      }
      throw error
    }
  }

  beforeEach(() => {
    fs.mkdirSync(tempDir, { recursive: true })
    writeTsconfig('tsconfig.json')
    writeFile('src/utils.ts', `export const helper = 1\n`)
    writeFile(
      'src/feature/needsFix.ts',
      `import { helper } from '../utils.js'\n`,
    )
    writeFile('src/correct.ts', `import { helper } from '@/utils.js'\n`)
    process.chdir(tempDir)
  })

  afterEach(() => {
    process.chdir(originalCwd)
    process.argv = originalArgv
    vi.restoreAllMocks()
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('should print usage and exit with 1 when no arguments are given', async () => {
    const run = await runCli([])

    expect(run.exitCode).toBe(1)
    expect(run.errors).toEqual([
      'Usage: tsconfig-alias-converter <file1> [file2] [...] [--tsconfig=path/to/tsconfig.json] [--write]',
    ])
  })

  it('should report files needing fixes in dry run and exit with 1 without changing them', async () => {
    const run = await runCli(['src/'])

    expect(run.exitCode).toBe(1)
    expect(run.logs).toEqual([
      '1/3 files need fixing (use --write to apply fixes)',
    ])
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '../utils.js'\n`,
    )
  })

  it('should report all imports correct in dry run and exit with 0', async () => {
    const run = await runCli(['src/correct.ts'])

    expect(run.exitCode).toBe(0)
    expect(run.logs).toEqual(['All imports are correct.'])
  })

  it('should fix files with --write and finish without exiting', async () => {
    const run = await runCli(['src/', '--write'])

    expect(run.exitCode).toBeUndefined()
    expect(run.logs).toEqual(['Fixed imports in 1 of 3 files'])
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })

  it('should collect ts and tsx files under the current directory for "." and skip node_modules', async () => {
    writeFile('src/component.tsx', `import { helper } from './utils.js'\n`)
    writeFile(
      'node_modules/dependency/index.ts',
      `import { helper } from '../../src/utils.js'\n`,
    )

    const run = await runCli(['.', '--write'])

    expect(run.logs).toEqual(['Fixed imports in 2 of 4 files'])
    expect(readFile('src/component.tsx')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
    expect(readFile('node_modules/dependency/index.ts')).toBe(
      `import { helper } from '../../src/utils.js'\n`,
    )
  })

  it('should expand glob patterns', async () => {
    const run = await runCli(['src/**/needs*.ts', '--write'])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })

  it('should use the pattern as a literal path when glob matches nothing', async () => {
    writeFile(
      'src/feature/weird[1].ts',
      `import { helper } from '../utils.js'\n`,
    )

    const run = await runCli(['src/feature/weird[1].ts', '--write'])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('src/feature/weird[1].ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })

  it('should read aliases from the tsconfig given by --tsconfig', async () => {
    fs.rmSync(path.join(tempDir, 'tsconfig.json'))
    writeTsconfig('config/tsconfig.custom.json')
    writeFile('config/src/utils.ts', `export const helper = 1\n`)
    writeFile(
      'config/src/feature/needsFix.ts',
      `import { helper } from '../utils.js'\n`,
    )

    const run = await runCli([
      'config/src/feature/needsFix.ts',
      '--tsconfig=config/tsconfig.custom.json',
      '--write',
    ])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('config/src/feature/needsFix.ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })
})
