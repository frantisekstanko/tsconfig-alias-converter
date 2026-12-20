import { describe, expect, it } from 'vitest'
import { ModuleSpecifierScanner } from '../src/ModuleSpecifierScanner'

describe('ModuleSpecifierScanner', () => {
  const scanner = new ModuleSpecifierScanner()

  const specifierValues = (source: string): string[] =>
    scanner.scan(source).map(({ value }) => value)

  it('should locate the specifier of an import declaration', () => {
    const source = `import { a } from '../a.js'\n`

    const [specifier] = scanner.scan(source)

    expect(specifier.value).toBe('../a.js')
    expect(source.slice(specifier.start, specifier.end)).toBe('../a.js')
  })

  it.each([
    ['default', `import a from './a.js'`],
    ['namespace', `import * as a from './a.js'`],
    ['default and named', `import a, { b } from './a.js'`],
    ['default and namespace', `import a, * as b from './a.js'`],
    ['type-only', `import type { A } from './a.js'`],
    ['type-only namespace', `import type * as A from './a.js'`],
    ['double-quoted', `import { a } from "./a.js"`],
    ['without spaces', `import{a}from'./a.js'`],
    ['default binding named from', `import from from './a.js'`],
    ['with import attributes', `import a from './a.js' with { type: 'json' }`],
    ['with string export names', `import { 'a-b' as ab } from './a.js'`],
    ['with comments', `import /* x */ { a /* } */ } /* y */ from './a.js'`],
  ])('should find a %s import', (_, source) => {
    expect(specifierValues(source)).toEqual(['./a.js'])
  })

  it.each([
    ['plain', `import './a.js'`],
    ['without a space', `import"./a.js"`],
    ['with a comment', `import /* polyfill */ './a.js'`],
    ['with import attributes', `import './a.js' with { type: 'css' }`],
  ])('should find a %s side-effect import', (_, source) => {
    expect(specifierValues(source)).toEqual(['./a.js'])
  })

  it.each([
    ['named', `export { a } from './a.js'`],
    ['renamed', `export { a as b, c } from './a.js'`],
    ['default', `export { default } from './a.js'`],
    ['star', `export * from './a.js'`],
    ['namespace', `export * as a from './a.js'`],
    ['type-only', `export type { A } from './a.js'`],
    ['multi-line', `export {\n  a,\n  b,\n} from './a.js'`],
  ])('should find a %s re-export', (_, source) => {
    expect(specifierValues(source)).toEqual(['./a.js'])
  })

  it.each([
    ['a local export list', `export { a }`],
    ['an exported constant', `export const a = './a.js'`],
    ['a default export', `export default './a.js'`],
    ['an exported type alias', `export type A = typeof import('./a.js')`],
    ['an exported function named from', `export function from() {}`],
    ['an exported class', `export class A {\n  from = './a.js'\n}`],
  ])('should ignore %s', (_, source) => {
    expect(specifierValues(source)).toEqual([])
  })

  it('should find the next statement after a local export list', () => {
    const source = `export { a }\nimport './b.js'\nexport { c }\nexport { d } from './d.js'\n`

    expect(specifierValues(source)).toEqual(['./b.js', './d.js'])
  })

  it('should find an import with a line comment before from', () => {
    expect(specifierValues(`import a // comment\nfrom './a.js'`)).toEqual([
      './a.js',
    ])
  })

  it('should find a multi-line import', () => {
    expect(
      specifierValues(`import {\n  a,\n  b,\n} from\n  './a.js'\n`),
    ).toEqual(['./a.js'])
  })

  it('should find imports anywhere in the file', () => {
    const source = [
      `import { a } from './a.js'`,
      `// note`,
      `const x = 1`,
      `import { b } from './b.js'`,
      `function f() {}`,
      `import { c } from './c.js'`,
    ].join('\n')

    expect(specifierValues(source)).toEqual(['./a.js', './b.js', './c.js'])
  })

  it('should find imports in files with CRLF line endings', () => {
    expect(
      specifierValues(
        `import { a } from './a.js'\r\nimport {\r\n  b,\r\n} from './b.js'\r\n`,
      ),
    ).toEqual(['./a.js', './b.js'])
  })

  it.each([
    ['a line comment', `// import { a } from './a.js'`],
    ['a block comment', `/*\nimport { a } from './a.js'\n*/`],
    ['a single-quoted string', `const s = 'import { a } from "./a.js"'`],
    ['a double-quoted string', `const s = "import { a } from './a.js'"`],
    ['a template literal', "const s = `\nimport { a } from './a.js'\n`"],
    [
      'a template literal after an expression',
      "const s = `${'}'}\nimport { a } from './a.js'\n`",
    ],
    ['a dynamic import', `const a = await import('./a.js')`],
    ['import.meta', `const url = import.meta.url`],
    ['a property access', `loader.import('./a.js')`],
    ['an object key', `const o = { import: './a.js' }`],
    ['an import-equals declaration', `import a = require('./a.js')`],
    ['an identifier containing import', `const reimport = from('./a.js')`],
    ['an import without a from clause', `import {\n  a\n}\n\nconst x = 42\n`],
    ['an unterminated specifier', `import { a } from './a.js\nconst x = 1`],
  ])('should ignore %s', (_, source) => {
    expect(specifierValues(source)).toEqual([])
  })

  it.each([
    ['an import clause cut off at the end of the file', `import a`],
    ['an import keyword followed only by whitespace', `import `],
    ['a string cut off at the end of the file', `const s = 'abc`],
    [
      'a template literal whose expression holds nested braces',
      "const s = `${ { a: '`' }.a }\nimport { a } from './a.js'\n`",
    ],
  ])('should find nothing in %s', (_, source) => {
    expect(specifierValues(source)).toEqual([])
  })

  it('should find an import after a template literal whose expression holds nested braces', () => {
    const source =
      "const s = `${ { a: { b: 1 } }.a.b }`\nimport { a } from './a.js'\n"

    expect(specifierValues(source)).toEqual(['./a.js'])
  })

  it('should resume after an unterminated quote on the same line', () => {
    const source = `const t = <p>Don't</p>\nimport { a } from './a.js'\n`

    expect(specifierValues(source)).toEqual(['./a.js'])
  })

  it('should resume after an unterminated block comment or template literal', () => {
    expect(specifierValues(`/* never closed import a from './a.js'`)).toEqual(
      [],
    )
    expect(specifierValues("`never closed import a from './a.js'")).toEqual([])
    expect(specifierValues("`${ never closed import a from './a.js'")).toEqual(
      [],
    )
  })

  it('should handle escaped characters inside strings and template literals', () => {
    const source = [
      `const s = 'it\\'s'`,
      'const t = `a \\` b`',
      `import { a } from './a.js'`,
    ].join('\n')

    expect(specifierValues(source)).toEqual(['./a.js'])
  })
})
