import * as fs from 'node:fs'
import * as path from 'node:path'
import { JsoncParser } from './JsoncParser.js'

export interface PathMapping {
  paths: Record<string, string[]>
  pathsBaseDirectory: string
}

interface TsconfigFile {
  extends?: string | string[]
  compilerOptions?: { baseUrl?: string; paths?: Record<string, string[]> }
}

interface InheritedOptions {
  baseUrl?: string
  paths?: Record<string, string[]>
  pathsDirectory?: string
}

export class TsconfigLoader {
  private readonly parser = new JsoncParser()

  load(tsconfigPath: string): PathMapping {
    const absoluteTsconfigPath = path.resolve(tsconfigPath)
    const options = this.loadWithExtended(absoluteTsconfigPath, [])

    return {
      paths: options.paths ?? {},
      pathsBaseDirectory:
        options.baseUrl ??
        options.pathsDirectory ??
        path.dirname(absoluteTsconfigPath),
    }
  }

  private loadWithExtended(
    configPath: string,
    extendingConfigs: string[],
  ): InheritedOptions {
    const chain = [...extendingConfigs, configPath]

    if (extendingConfigs.includes(configPath)) {
      throw new Error(`Circular extends: ${chain.join(' -> ')}`)
    }

    const config = this.parser.parse(
      fs.readFileSync(configPath, 'utf8'),
    ) as TsconfigFile

    return {
      ...this.loadExtended(config, configPath, chain),
      ...this.ownOptions(config, path.dirname(configPath)),
    }
  }

  private loadExtended(
    config: TsconfigFile,
    configPath: string,
    chain: string[],
  ): InheritedOptions {
    const specifiers = [config.extends ?? []].flat()

    return specifiers.reduce<InheritedOptions>(
      (inherited, specifier) => ({
        ...inherited,
        ...this.loadExtendedSpecifier(specifier, configPath, chain),
      }),
      {},
    )
  }

  private loadExtendedSpecifier(
    specifier: string,
    configPath: string,
    chain: string[],
  ): InheritedOptions {
    const extendedPath = this.resolveExtended(specifier, configPath)

    if (extendedPath === undefined) {
      return {}
    }

    return this.loadWithExtended(extendedPath, chain)
  }

  private ownOptions(
    config: TsconfigFile,
    configDirectory: string,
  ): InheritedOptions {
    const { baseUrl, paths } = config.compilerOptions ?? {}
    const options: InheritedOptions = {}

    if (baseUrl !== undefined) {
      options.baseUrl = path.resolve(configDirectory, baseUrl)
    }

    if (paths !== undefined) {
      options.paths = paths
      options.pathsDirectory = configDirectory
    }

    return options
  }

  private resolveExtended(
    specifier: string,
    configPath: string,
  ): string | undefined {
    if (!this.isPathSpecifier(specifier)) {
      return undefined
    }

    const candidate = path.resolve(path.dirname(configPath), specifier)
    const extendedPath = [candidate, `${candidate}.json`].find((file) =>
      this.isFile(file),
    )

    if (extendedPath === undefined) {
      throw new Error(`Cannot find "${specifier}" extended by ${configPath}`)
    }

    return extendedPath
  }

  private isPathSpecifier(specifier: string): boolean {
    return (
      specifier.startsWith('./') ||
      specifier.startsWith('../') ||
      path.isAbsolute(specifier)
    )
  }

  private isFile(filePath: string): boolean {
    return fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false
  }
}
