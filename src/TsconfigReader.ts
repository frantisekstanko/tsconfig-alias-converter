import * as path from 'node:path'
import { TsconfigLoader } from './TsconfigLoader.js'

export interface AliasConfiguration {
  path: string
  prefix: string
}

export class TsconfigReader {
  constructor(
    private readonly loader: Pick<
      TsconfigLoader,
      'load'
    > = new TsconfigLoader(),
  ) {}

  readAliasConfigurations(tsconfigPath: string): AliasConfiguration[] {
    const { paths, pathsBaseDirectory } = this.loader.load(tsconfigPath)

    const aliasConfigurations: AliasConfiguration[] = []

    for (const [aliasPattern, targetPaths] of Object.entries(paths)) {
      if (targetPaths.length === 0) {
        continue
      }

      const prefix = aliasPattern.replace(/\/\*$/, '')
      const targetPath = targetPaths[0].replace(/\*$/, '')
      const absolutePath = path.resolve(pathsBaseDirectory, targetPath)

      aliasConfigurations.push({
        path: absolutePath,
        prefix,
      })
    }

    return aliasConfigurations
  }
}
