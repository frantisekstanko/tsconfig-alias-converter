import * as path from 'node:path'
import type { FileProcessor } from './FileProcessor.js'

export interface ConversionResult {
  modifiedCount: number
  totalCount: number
}

export class TsconfigAliasConverter {
  constructor(
    private readonly fileProcessor: Pick<FileProcessor, 'processFile'>,
  ) {}

  processFiles(filePaths: string[]): ConversionResult {
    const modifiedCount = filePaths.filter((filePath) =>
      this.fileProcessor.processFile(path.resolve(filePath)),
    ).length

    return {
      modifiedCount,
      totalCount: filePaths.length,
    }
  }
}
