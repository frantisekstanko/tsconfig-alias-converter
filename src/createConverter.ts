import { FileProcessor } from './FileProcessor.js'
import { ImportRewriter } from './ImportRewriter.js'
import { TsconfigAliasConverter } from './TsconfigAliasConverter.js'
import { TsconfigReader } from './TsconfigReader.js'

export interface ConverterOptions {
  tsconfigPath: string
  dryRun: boolean
}

export function createConverter(
  options: ConverterOptions,
): TsconfigAliasConverter {
  const aliasConfigurations = new TsconfigReader().readAliasConfigurations(
    options.tsconfigPath,
  )
  const importRewriter = new ImportRewriter(aliasConfigurations)
  const fileProcessor = new FileProcessor(importRewriter, options.dryRun)

  return new TsconfigAliasConverter(fileProcessor)
}
