import { describe, expect, it } from 'vitest'
import { TsconfigAliasConverter } from '../src/TsconfigAliasConverter'
import * as path from 'node:path'

function fakeFileProcessor(filesNeedingChanges: string[]) {
  const processedFiles: string[] = []

  return {
    processedFiles,
    processFile(filePath: string): boolean {
      processedFiles.push(filePath)
      return filesNeedingChanges.includes(filePath)
    },
  }
}

describe('TsconfigAliasConverter', () => {
  it('should count the files the processor modified', () => {
    const fileProcessor = fakeFileProcessor(['/project/a.ts', '/project/c.ts'])

    const result = new TsconfigAliasConverter(fileProcessor).processFiles([
      '/project/a.ts',
      '/project/b.ts',
      '/project/c.ts',
    ])

    expect(result).toEqual({ modifiedCount: 2, totalCount: 3 })
  })

  it('should process every file', () => {
    const fileProcessor = fakeFileProcessor([])

    new TsconfigAliasConverter(fileProcessor).processFiles([
      '/project/a.ts',
      '/project/b.ts',
    ])

    expect(fileProcessor.processedFiles).toEqual([
      '/project/a.ts',
      '/project/b.ts',
    ])
  })

  it('should pass relative file paths to the processor as absolute paths', () => {
    const fileProcessor = fakeFileProcessor([])

    new TsconfigAliasConverter(fileProcessor).processFiles(['src/a.ts'])

    expect(fileProcessor.processedFiles).toEqual([path.resolve('src/a.ts')])
  })

  it('should report nothing for no files', () => {
    const fileProcessor = fakeFileProcessor([])

    const result = new TsconfigAliasConverter(fileProcessor).processFiles([])

    expect(result).toEqual({ modifiedCount: 0, totalCount: 0 })
  })
})
