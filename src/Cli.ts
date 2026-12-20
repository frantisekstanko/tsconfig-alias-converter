import { glob } from 'glob'
import * as path from 'node:path'
import { parseArgs } from 'node:util'
import { FileProcessor } from './FileProcessor.js'
import { ImportRewriter } from './ImportRewriter.js'
import { TsconfigAliasConverter } from './TsconfigAliasConverter.js'
import { TsconfigReader } from './TsconfigReader.js'

export interface CliOutput {
  log(message: string): void
  error(message: string): void
}

const EXIT_OK = 0
const EXIT_IMPORTS_NEED_FIXING = 1
const EXIT_ERROR = 2

const USAGE =
  'Usage: tsconfig-alias-converter [--write] [--tsconfig <path>] <pattern...>'

const HELP = `${USAGE}

Convert relative imports to the path aliases defined in tsconfig.json.

Patterns:
  <file>             a single file
  <directory>/, .    every .ts and .tsx file below it, skipping node_modules
  <glob>             files matching a glob, such as 'src/**/*.ts'

Options:
  --write            rewrite the files; without it, only report what needs fixing
  --tsconfig <path>  tsconfig to read the aliases from (default: ./tsconfig.json)
  -h, --help         show this help

Exit codes:
  0  all imports are correct, or the files were fixed with --write
  1  some files need fixing (without --write)
  2  usage or runtime error`

interface CliArguments {
  help: boolean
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

    if (cliArguments.help) {
      this.output.log(HELP)
      return EXIT_OK
    }

    if (cliArguments.patterns.length === 0) {
      this.printUsage()
      return EXIT_ERROR
    }

    try {
      return this.convert(cliArguments)
    } catch (error) {
      this.output.error(`error: ${(error as Error).message}`)
      return EXIT_ERROR
    }
  }

  private convert(cliArguments: CliArguments): number {
    const aliasConfigurations = new TsconfigReader().readAliasConfigurations(
      cliArguments.tsconfigPath,
    )
    const fileProcessor = new FileProcessor(
      new ImportRewriter(aliasConfigurations),
      !cliArguments.write,
    )
    const { modifiedCount, totalCount } = new TsconfigAliasConverter(
      fileProcessor,
    ).processFiles(this.expandPatterns(cliArguments.patterns))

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
          help: { type: 'boolean', short: 'h', default: false },
          write: { type: 'boolean', default: false },
          tsconfig: { type: 'string', default: './tsconfig.json' },
        },
      })

      return {
        help: values.help,
        patterns: positionals,
        tsconfigPath: values.tsconfig,
        write: values.write,
      }
    } catch (error) {
      this.output.error(`error: ${(error as Error).message}`)
      this.printUsage()
      return undefined
    }
  }

  private printUsage(): void {
    this.output.error(USAGE)
    this.output.error('Run tsconfig-alias-converter --help for details.')
  }

  private expandPatterns(patterns: string[]): string[] {
    const absolutePaths = patterns
      .flatMap((pattern) => this.expandPattern(pattern))
      .map((file) => path.resolve(file))

    return [...new Set(absolutePaths)]
  }

  private expandPattern(pattern: string): string[] {
    if (pattern === '.' || pattern.endsWith('/')) {
      const directory = pattern === '.' ? './' : pattern
      return glob.sync(`${directory}**/*.{ts,tsx}`, {
        ignore: ['**/node_modules/**'],
      })
    }

    const matches = glob.sync(pattern)
    return matches.length > 0 ? matches : [pattern]
  }
}
