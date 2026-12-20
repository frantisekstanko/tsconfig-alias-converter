import { describe, expect, it } from 'vitest'
import { JsoncParser } from '../src/JsoncParser'

describe('JsoncParser', () => {
  const parser = new JsoncParser()

  it('should parse plain JSON', () => {
    expect(parser.parse(`{ "a": [1, "b"], "c": { "d": null } }`)).toEqual({
      a: [1, 'b'],
      c: { d: null },
    })
  })

  it('should ignore a leading byte order mark', () => {
    expect(parser.parse('\uFEFF{ "a": 1 }')).toEqual({ a: 1 })
  })

  it('should ignore line comments', () => {
    expect(parser.parse(`{\n  // comment\n  "a": 1 // trailing\n}`)).toEqual({
      a: 1,
    })
  })

  it('should ignore a line comment at the end without a newline', () => {
    expect(parser.parse(`{ "a": 1 } // end`)).toEqual({ a: 1 })
  })

  it('should ignore block comments', () => {
    expect(
      parser.parse(
        `/* header */ {\n  /* multi\n  line */ "a": /* inline */ 1\n}`,
      ),
    ).toEqual({ a: 1 })
  })

  it('should ignore trailing commas in objects and arrays', () => {
    expect(parser.parse(`{ "a": [1, 2,], "b": { "c": 3, }, }`)).toEqual({
      a: [1, 2],
      b: { c: 3 },
    })
  })

  it('should ignore a trailing comma followed by comments', () => {
    expect(
      parser.parse(`{\n  "a": 1, // last\n  /* nothing more */\n}`),
    ).toEqual({ a: 1 })
  })

  it('should keep comment-like text and commas inside strings', () => {
    expect(
      parser.parse(
        `{ "url": "https://example.com", "glob": "src/**/*.ts", "list": "a,}" }`,
      ),
    ).toEqual({
      url: 'https://example.com',
      glob: 'src/**/*.ts',
      list: 'a,}',
    })
  })

  it('should keep escaped quotes inside strings', () => {
    expect(parser.parse(`{ "a": "say \\"hi\\" // not a comment" }`)).toEqual({
      a: 'say "hi" // not a comment',
    })
  })

  it('should keep a comma that is not trailing', () => {
    expect(parser.parse(`[1, /* two */ 2]`)).toEqual([1, 2])
  })

  it('should ignore an unterminated block comment at the end', () => {
    expect(parser.parse(`{ "a": 1 } /* never closed`)).toEqual({ a: 1 })
  })

  it.each([
    ['unquoted keys', `{ a: 1 }`],
    ['a comma at the end of the input', `[1,`],
    ['an unterminated string', `{ "a": "never closed }`],
  ])('should still reject %s', (_, text) => {
    expect(() => parser.parse(text)).toThrow(SyntaxError)
  })
})
