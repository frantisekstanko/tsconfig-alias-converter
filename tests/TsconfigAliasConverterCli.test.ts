import { afterEach, describe, expect, it, vi } from 'vitest'

describe('TsconfigAliasConverterCli', () => {
  const originalArgv = process.argv

  afterEach(() => {
    process.argv = originalArgv
    process.exitCode = undefined
    vi.restoreAllMocks()
  })

  it('should run the CLI with the process arguments and set its exit code', async () => {
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((message: string) => {
      errors.push(message)
    })
    process.argv = ['node', 'tsconfig-alias-converter']

    await import('../src/TsconfigAliasConverterCli')

    expect(process.exitCode).toBe(2)
    expect(errors).toEqual([
      'Usage: tsconfig-alias-converter [--write] [--tsconfig <path>] <pattern...>',
      'Run tsconfig-alias-converter --help for details.',
    ])
  })
})
