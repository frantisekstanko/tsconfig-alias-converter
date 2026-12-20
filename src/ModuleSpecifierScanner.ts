export interface ModuleSpecifier {
  start: number
  end: number
  value: string
}

interface QuotedString {
  closed: boolean
  end: number
}

const IDENTIFIER_CHARACTER = /[\p{ID_Continue}$\u200C\u200D]/u
const WHITESPACE = /\s/
const QUOTES = new Set(["'", '"'])
const STATEMENT_KEYWORDS = new Set(['import', 'export'])

export class ModuleSpecifierScanner {
  scan(source: string): ModuleSpecifier[] {
    const specifiers: ModuleSpecifier[] = []
    let position = 0

    while (position < source.length) {
      position = this.scanFrom(source, position, specifiers)
    }

    return specifiers
  }

  private scanFrom(
    source: string,
    position: number,
    specifiers: ModuleSpecifier[],
  ): number {
    const afterNonCode = this.skipNonCode(source, position)

    if (afterNonCode !== position) {
      return afterNonCode
    }

    if (!this.isIdentifierCharacter(source[position])) {
      return position + 1
    }

    const wordEnd = this.skipIdentifier(source, position)
    const word = source.slice(position, wordEnd)

    if (word === 'import') {
      return this.scanImportClause(source, wordEnd, specifiers)
    }

    if (word === 'export') {
      return this.scanExportClause(source, wordEnd, specifiers)
    }

    return wordEnd
  }

  private scanImportClause(
    source: string,
    position: number,
    specifiers: ModuleSpecifier[],
  ): number {
    const cursor = this.skipTrivia(source, position)

    if (QUOTES.has(source[cursor])) {
      return this.recordSpecifier(source, cursor, specifiers)
    }

    return this.scanClauseUntilSpecifier(source, cursor, specifiers)
  }

  private scanExportClause(
    source: string,
    position: number,
    specifiers: ModuleSpecifier[],
  ): number {
    const cursor = this.skipTypeKeyword(
      source,
      this.skipTrivia(source, position),
    )

    if (source[cursor] !== '{' && source[cursor] !== '*') {
      return cursor
    }

    return this.scanClauseUntilSpecifier(source, cursor, specifiers)
  }

  private skipTypeKeyword(source: string, position: number): number {
    const wordEnd = this.skipIdentifier(source, position)

    if (source.slice(position, wordEnd) !== 'type') {
      return position
    }

    return this.skipTrivia(source, wordEnd)
  }

  private scanClauseUntilSpecifier(
    source: string,
    position: number,
    specifiers: ModuleSpecifier[],
  ): number {
    let cursor = position

    while (cursor < source.length) {
      if (this.isFromBeforeSpecifier(source, cursor)) {
        return this.recordSpecifier(
          source,
          this.skipTrivia(source, cursor + 'from'.length),
          specifiers,
        )
      }

      const afterToken = this.skipClauseToken(source, cursor)

      if (afterToken === cursor) {
        return cursor
      }

      cursor = this.skipTrivia(source, afterToken)
    }

    return cursor
  }

  private isFromBeforeSpecifier(source: string, position: number): boolean {
    const wordEnd = this.skipIdentifier(source, position)

    return (
      source.slice(position, wordEnd) === 'from' &&
      QUOTES.has(source[this.skipTrivia(source, wordEnd)])
    )
  }

  private skipClauseToken(source: string, position: number): number {
    const character = source[position]

    if (character === '{') {
      return this.skipBraceGroup(source, position)
    }

    if (character === '*' || character === ',') {
      return position + 1
    }

    const wordEnd = this.skipIdentifier(source, position)

    if (STATEMENT_KEYWORDS.has(source.slice(position, wordEnd))) {
      return position
    }

    return wordEnd
  }

  private recordSpecifier(
    source: string,
    quotePosition: number,
    specifiers: ModuleSpecifier[],
  ): number {
    const { closed, end } = this.skipQuoted(source, quotePosition)

    if (closed) {
      specifiers.push({
        start: quotePosition + 1,
        end: end - 1,
        value: source.slice(quotePosition + 1, end - 1),
      })
    }

    return end
  }

  private skipNonCode(source: string, position: number): number {
    if (source.startsWith('//', position)) {
      return this.skipLineComment(source, position)
    }

    if (source.startsWith('/*', position)) {
      return this.skipBlockComment(source, position)
    }

    if (QUOTES.has(source[position])) {
      return this.skipQuoted(source, position).end
    }

    if (source[position] === '`') {
      return this.skipTemplate(source, position)
    }

    return position
  }

  private skipTrivia(source: string, position: number): number {
    let cursor = position

    while (cursor < source.length) {
      if (WHITESPACE.test(source[cursor])) {
        cursor++
        continue
      }

      if (source.startsWith('//', cursor)) {
        cursor = this.skipLineComment(source, cursor)
        continue
      }

      if (source.startsWith('/*', cursor)) {
        cursor = this.skipBlockComment(source, cursor)
        continue
      }

      return cursor
    }

    return cursor
  }

  private skipLineComment(source: string, position: number): number {
    const lineEnd = source.indexOf('\n', position)

    return lineEnd === -1 ? source.length : lineEnd
  }

  private skipBlockComment(source: string, position: number): number {
    const commentEnd = source.indexOf('*/', position + 2)

    return commentEnd === -1 ? source.length : commentEnd + 2
  }

  private skipQuoted(source: string, position: number): QuotedString {
    const quote = source[position]
    let cursor = position + 1

    while (cursor < source.length) {
      const character = source[cursor]

      if (character === '\\') {
        cursor += 2
        continue
      }

      if (character === quote) {
        return { closed: true, end: cursor + 1 }
      }

      if (character === '\n') {
        return { closed: false, end: cursor }
      }

      cursor++
    }

    return { closed: false, end: source.length }
  }

  private skipTemplate(source: string, position: number): number {
    let cursor = position + 1

    while (cursor < source.length) {
      if (source[cursor] === '\\') {
        cursor += 2
        continue
      }

      if (source[cursor] === '`') {
        return cursor + 1
      }

      if (source.startsWith('${', cursor)) {
        cursor = this.skipBracedCode(source, cursor + 2)
        continue
      }

      cursor++
    }

    return source.length
  }

  private skipBraceGroup(source: string, position: number): number {
    return this.skipBracedCode(source, position + 1)
  }

  private skipBracedCode(source: string, position: number): number {
    let depth = 0
    let cursor = position

    while (cursor < source.length) {
      const afterNonCode = this.skipNonCode(source, cursor)

      if (afterNonCode !== cursor) {
        cursor = afterNonCode
        continue
      }

      if (source[cursor] === '{') {
        depth++
      }

      if (source[cursor] === '}') {
        if (depth === 0) {
          return cursor + 1
        }

        depth--
      }

      cursor++
    }

    return source.length
  }

  private skipIdentifier(source: string, position: number): number {
    let cursor = position

    while (
      cursor < source.length &&
      this.isIdentifierCharacter(source[cursor])
    ) {
      cursor++
    }

    return cursor
  }

  private isIdentifierCharacter(character: string): boolean {
    return IDENTIFIER_CHARACTER.test(character)
  }
}
