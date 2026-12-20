import * as path from 'node:path'
import type { AliasConfiguration } from './TsconfigReader.js'

export class AliasResolver {
  private readonly mostSpecificFirst: AliasConfiguration[]

  constructor(aliasConfigurations: AliasConfiguration[]) {
    this.mostSpecificFirst = aliasConfigurations
      .map(({ path: aliasPath, prefix }) => ({
        path: path.resolve(aliasPath),
        prefix,
      }))
      .sort((first, second) => second.path.length - first.path.length)
  }

  resolve(importPath: string, importingFilePath: string): string | undefined {
    if (!this.isRelative(importPath)) {
      return undefined
    }

    const absoluteImportPath = path.resolve(
      path.dirname(importingFilePath),
      importPath,
    )

    const alias = this.mostSpecificFirst.find(({ path: aliasPath }) =>
      absoluteImportPath.startsWith(aliasPath + path.sep),
    )

    if (alias === undefined) {
      return undefined
    }

    const pathInsideAlias = path.relative(alias.path, absoluteImportPath)

    return `${alias.prefix}/${pathInsideAlias}`.replace(/\\/g, '/')
  }

  private isRelative(importPath: string): boolean {
    return importPath.startsWith('./') || importPath.startsWith('../')
  }
}
