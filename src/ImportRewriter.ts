import { AliasResolver } from './AliasResolver.js'
import { ModuleSpecifierScanner } from './ModuleSpecifierScanner.js'
import type { ModuleSpecifier } from './ModuleSpecifierScanner.js'
import type { AliasConfiguration } from './TsconfigReader.js'

interface Replacement {
  specifier: ModuleSpecifier
  aliasPath: string
}

export class ImportRewriter {
  private readonly aliasResolver: AliasResolver
  private readonly scanner = new ModuleSpecifierScanner()

  constructor(aliasConfigurations: AliasConfiguration[]) {
    this.aliasResolver = new AliasResolver(aliasConfigurations)
  }

  rewriteImportsInFile(
    filePath: string,
    fileContent: string,
  ): { modified: boolean; content: string } {
    const replacements = this.findReplacements(filePath, fileContent)

    if (replacements.length === 0) {
      return { modified: false, content: fileContent }
    }

    const content = replacements.reduceRight(
      (text, { specifier, aliasPath }) =>
        text.slice(0, specifier.start) + aliasPath + text.slice(specifier.end),
      fileContent,
    )

    return { modified: true, content }
  }

  private findReplacements(
    filePath: string,
    fileContent: string,
  ): Replacement[] {
    return this.scanner.scan(fileContent).flatMap((specifier) => {
      const aliasPath = this.aliasResolver.resolve(specifier.value, filePath)

      return aliasPath === undefined ? [] : [{ specifier, aliasPath }]
    })
  }
}
