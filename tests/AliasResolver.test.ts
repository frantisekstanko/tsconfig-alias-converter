import { describe, expect, it } from 'vitest'
import { AliasResolver } from '../src/AliasResolver'
import * as path from 'node:path'

describe('AliasResolver', () => {
  const projectDir = path.resolve(__dirname, '__project__')
  const importingFile = path.join(projectDir, 'src/feature/main.ts')

  const resolver = new AliasResolver([
    { path: path.join(projectDir, 'src'), prefix: '@' },
    { path: path.join(projectDir, 'src/components'), prefix: '@components' },
  ])

  it('should resolve a relative import inside an alias directory', () => {
    expect(resolver.resolve('../utils/helper.js', importingFile)).toBe(
      '@/utils/helper.js',
    )
  })

  it('should resolve a same-directory import', () => {
    expect(resolver.resolve('./sibling.js', importingFile)).toBe(
      '@/feature/sibling.js',
    )
  })

  it('should prefer the most specific alias', () => {
    expect(resolver.resolve('../components/Button.js', importingFile)).toBe(
      '@components/Button.js',
    )
  })

  it('should not resolve a non-relative import', () => {
    expect(resolver.resolve('external-package', importingFile)).toBeUndefined()
  })

  it('should not resolve an import outside every alias directory', () => {
    expect(
      resolver.resolve('../../../outside/helper.js', importingFile),
    ).toBeUndefined()
  })

  it('should not resolve an import of a sibling directory sharing the alias path as a name prefix', () => {
    const appResolver = new AliasResolver([
      { path: path.join(projectDir, 'src/app'), prefix: '@app' },
    ])

    expect(
      appResolver.resolve(
        './application/a.js',
        path.join(projectDir, 'src/main.ts'),
      ),
    ).toBeUndefined()
  })

  it('should not resolve an import of the alias directory itself', () => {
    expect(resolver.resolve('../../src/', importingFile)).toBeUndefined()
  })
})
