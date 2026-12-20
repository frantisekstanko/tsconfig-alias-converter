import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Cli } from '../src/Cli'
import * as fs from 'node:fs'
import * as path from 'node:path'

interface CliRun {
  exitCode: number
  logs: string[]
  errors: string[]
}

describe('Cli', () => {
  const tempDir = path.join(__dirname, '__temp_cli__')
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

  const runCli = (args: string[]): CliRun => {
    const logs: string[] = []
    const errors: string[] = []
    const exitCode = new Cli({
      log: (message) => logs.push(message),
      error: (message) => errors.push(message),
    }).run(args)

    return { exitCode, logs, errors }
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
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('should print usage and exit with 2 when no arguments are given', () => {
    const run = runCli([])

    expect(run.exitCode).toBe(2)
    expect(run.errors).toEqual([
      'Usage: tsconfig-alias-converter [--write] [--tsconfig <path>] <pattern...>',
      'Run tsconfig-alias-converter --help for details.',
    ])
  })

  it('should report files needing fixes in dry run and exit with 1 without changing them', () => {
    const run = runCli(['src/'])

    expect(run.exitCode).toBe(1)
    expect(run.logs).toEqual([
      '1/3 files need fixing (use --write to apply fixes)',
    ])
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '../utils.js'\n`,
    )
  })

  it('should report all imports correct in dry run and exit with 0', () => {
    const run = runCli(['src/correct.ts'])

    expect(run.exitCode).toBe(0)
    expect(run.logs).toEqual(['All imports are correct.'])
  })

  it('should fix files with --write and finish without exiting', () => {
    const run = runCli(['src/', '--write'])

    expect(run.exitCode).toBe(0)
    expect(run.logs).toEqual(['Fixed imports in 1 of 3 files'])
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })

  it('should collect ts and tsx files under the current directory for "." and skip node_modules', () => {
    writeFile('src/component.tsx', `import { helper } from './utils.js'\n`)
    writeFile(
      'node_modules/dependency/index.ts',
      `import { helper } from '../../src/utils.js'\n`,
    )

    const run = runCli(['.', '--write'])

    expect(run.logs).toEqual(['Fixed imports in 2 of 4 files'])
    expect(readFile('src/component.tsx')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
    expect(readFile('node_modules/dependency/index.ts')).toBe(
      `import { helper } from '../../src/utils.js'\n`,
    )
  })

  it('should expand glob patterns', () => {
    const run = runCli(['src/**/needs*.ts', '--write'])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })

  it('should use the pattern as a literal path when glob matches nothing', () => {
    writeFile(
      'src/feature/weird[1].ts',
      `import { helper } from '../utils.js'\n`,
    )

    const run = runCli(['src/feature/weird[1].ts', '--write'])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('src/feature/weird[1].ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })

  it('should read aliases from the tsconfig given by --tsconfig', () => {
    fs.rmSync(path.join(tempDir, 'tsconfig.json'))
    writeTsconfig('config/tsconfig.custom.json')
    writeFile('config/src/utils.ts', `export const helper = 1\n`)
    writeFile(
      'config/src/feature/needsFix.ts',
      `import { helper } from '../utils.js'\n`,
    )

    const run = runCli([
      'config/src/feature/needsFix.ts',
      '--tsconfig=config/tsconfig.custom.json',
      '--write',
    ])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('config/src/feature/needsFix.ts')).toBe(
      `import { helper } from '@/utils.js'\n`,
    )
  })
  it('should reject an unknown option with exit code 2', () => {
    const run = runCli(['src/', '--wirte'])

    expect(run.exitCode).toBe(2)
    expect(run.errors[0]).toMatch(/^error: Unknown option '--wirte'/)
    expect(run.errors[1]).toMatch(/^Usage: /)
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '../utils.js'\n`,
    )
  })

  it('should reject --tsconfig without a value with exit code 2', () => {
    const run = runCli(['src/', '--tsconfig'])

    expect(run.exitCode).toBe(2)
    expect(run.errors[0]).toMatch(/^error: Option '--tsconfig <value>'/)
  })

  it('should reject options without file patterns with exit code 2', () => {
    const run = runCli(['--write'])

    expect(run.exitCode).toBe(2)
    expect(run.errors).toEqual([
      'Usage: tsconfig-alias-converter [--write] [--tsconfig <path>] <pattern...>',
      'Run tsconfig-alias-converter --help for details.',
    ])
  })

  it('should accept the tsconfig path as a separate argument', () => {
    fs.rmSync(path.join(tempDir, 'tsconfig.json'))
    writeTsconfig('config/tsconfig.custom.json')
    writeFile('config/src/utils.ts', `export const helper = 1\n`)
    writeFile(
      'config/src/feature/needsFix.ts',
      `import { helper } from '../utils.js'\n`,
    )

    const run = runCli([
      'config/src/feature/needsFix.ts',
      '--tsconfig',
      'config/tsconfig.custom.json',
      '--write',
    ])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
  })

  it('should treat arguments after -- as file patterns', () => {
    writeFile('-odd.ts', `import { helper } from './src/utils.js'\n`)

    const run = runCli(['--write', '--', '-odd.ts'])

    expect(run.logs).toEqual(['Fixed imports in 1 of 1 files'])
    expect(readFile('-odd.ts')).toBe(`import { helper } from '@/utils.js'\n`)
  })
  it.each([['--help'], ['-h']])(
    'should print help to stdout and exit with 0 for %s',
    (flag) => {
      const run = runCli([flag])

      expect(run.exitCode).toBe(0)
      expect(run.errors).toEqual([])
      expect(run.logs).toHaveLength(1)
      expect(run.logs[0]).toMatch(
        /^Usage: tsconfig-alias-converter \[--write\] \[--tsconfig <path>\] <pattern\.\.\.>\n/,
      )
      expect(run.logs[0]).toContain('--write')
      expect(run.logs[0]).toContain('--tsconfig <path>')
      expect(run.logs[0]).toContain('Exit codes:')
    },
  )

  it('should print help without processing files when patterns are given too', () => {
    const run = runCli(['src/', '--write', '--help'])

    expect(run.exitCode).toBe(0)
    expect(readFile('src/feature/needsFix.ts')).toBe(
      `import { helper } from '../utils.js'\n`,
    )
  })
  it('should report a missing tsconfig on one line with exit code 2', () => {
    const run = runCli(['src/', '--tsconfig=missing.json'])

    expect(run.exitCode).toBe(2)
    expect(run.errors).toHaveLength(1)
    expect(run.errors[0]).toMatch(/^error: ENOENT: .*missing\.json/)
  })

  it('should report an invalid tsconfig with exit code 2', () => {
    writeFile('tsconfig.json', `{ "compilerOptions": { paths: {} } }`)

    const run = runCli(['src/'])

    expect(run.exitCode).toBe(2)
    expect(run.errors).toHaveLength(1)
    expect(run.errors[0]).toMatch(/^error: .*JSON/)
  })

  it('should report a file that does not exist with exit code 2', () => {
    const run = runCli(['src/missing.ts'])

    expect(run.exitCode).toBe(2)
    expect(run.errors).toHaveLength(1)
    expect(run.errors[0]).toMatch(/^error: ENOENT: .*missing\.ts/)
  })
  it.each([
    [
      'a directory and a file inside it',
      ['src/', 'src/feature/needsFix.ts'],
      '1/3',
    ],
    [
      'two spellings of the same file',
      ['src/feature/needsFix.ts', './src/feature/needsFix.ts'],
      '1/1',
    ],
  ])(
    'should count each file once when patterns overlap: %s',
    (_, patterns, counts) => {
      const run = runCli(patterns)

      expect(run.logs).toEqual([
        `${counts} files need fixing (use --write to apply fixes)`,
      ])
    },
  )
})
