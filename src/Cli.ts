import { glob } from 'glob'
import { parseArgs } from 'node:util'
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

interface CliArguments {
  patterns: string[]
  tsconfigPath: string
  write: boolean
}

export class Cli {
  constructor(private readonly output: CliOutput) {}

  run(args: string[]): number {
    const cliArguments = this.parseArguments(args)

    if (cliArguments === undefined) {
      return EXIT_ERROR
    }

    if (cliArguments.patterns.length === 0) {
      this.output.error(USAGE)
      return EXIT_ERROR
    }

    const { modifiedCount, totalCount } = TsconfigAliasConverter.processFiles(
      this.expandPatterns(cliArguments.patterns),
      cliArguments.tsconfigPath,
      !cliArguments.write,
    )

    if (cliArguments.write) {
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

  private parseArguments(args: string[]): CliArguments | undefined {
    try {
      const { values, positionals } = parseArgs({
        args,
        allowPositionals: true,
        options: {
          write: { type: 'boolean', default: false },
          tsconfig: { type: 'string', default: './tsconfig.json' },
        },
      })

      return {
        patterns: positionals,
        tsconfigPath: values.tsconfig,
        write: values.write,
      }
    } catch (error) {
      this.output.error(`error: ${(error as Error).message}`)
      this.output.error(USAGE)
      return undefined
    }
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
