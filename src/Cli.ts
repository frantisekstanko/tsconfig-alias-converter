import { glob } from 'glob'
import { TsconfigAliasConverter } from './TsconfigAliasConverter.js'

export interface CliOutput {
  log(message: string): void
  error(message: string): void
}

const EXIT_OK = 0
const EXIT_IMPORTS_NEED_FIXING = 1
const EXIT_ERROR = 2

const USAGE =
  'Usage: tsconfig-alias-converter <file1> [file2] [...] [--tsconfig=path/to/tsconfig.json] [--write]'

export class Cli {
  constructor(private readonly output: CliOutput) {}

  run(args: string[]): number {
    if (args.length === 0) {
      this.output.error(USAGE)
      return EXIT_ERROR
    }

    const tsconfigArg = args.find((arg) => arg.startsWith('--tsconfig='))
    const dryRun = !args.includes('--write')
    const tsconfigPath = tsconfigArg
      ? tsconfigArg.replace('--tsconfig=', '')
      : './tsconfig.json'
    const patterns = args.filter(
      (arg) => !arg.startsWith('--tsconfig=') && arg !== '--write',
    )

    const { modifiedCount, totalCount } = TsconfigAliasConverter.processFiles(
      this.expandPatterns(patterns),
      tsconfigPath,
      dryRun,
    )

    if (!dryRun) {
      this.output.log(
        `Fixed imports in ${String(modifiedCount)} of ${String(totalCount)} files`,
      )
      return EXIT_OK
    }

    if (modifiedCount === 0) {
      this.output.log('All imports are correct.')
      return EXIT_OK
    }

    this.output.log(
      `${String(modifiedCount)}/${String(totalCount)} files need fixing (use --write to apply fixes)`,
    )
    return EXIT_IMPORTS_NEED_FIXING
  }

  private expandPatterns(patterns: string[]): string[] {
    return patterns.flatMap((pattern) => {
      if (pattern === '.' || pattern.endsWith('/')) {
        const directory = pattern === '.' ? './' : pattern
        return glob.sync(`${directory}**/*.{ts,tsx}`, {
          ignore: ['**/node_modules/**'],
        })
      }

      const matches = glob.sync(pattern)
      return matches.length > 0 ? matches : [pattern]
    })
  }
}
