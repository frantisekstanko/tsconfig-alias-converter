const WHITESPACE = /\s/
const CLOSING_BRACKETS = new Set(['}', ']'])
const BYTE_ORDER_MARK = '\uFEFF'

export class JsoncParser {
  parse(text: string): unknown {
    return JSON.parse(this.toJson(text))
  }

  private toJson(text: string): string {
    let json = ''
    let position = text.startsWith(BYTE_ORDER_MARK) ? 1 : 0

    while (position < text.length) {
      const afterComment = this.skipComment(text, position)

      if (afterComment !== position) {
        json += ' '
        position = afterComment
        continue
      }

      if (text[position] === '"') {
        const afterString = this.skipString(text, position)
        json += text.slice(position, afterString)
        position = afterString
        continue
      }

      if (text[position] === ',' && this.isTrailingComma(text, position + 1)) {
        position++
        continue
      }

      json += text[position]
      position++
    }

    return json
  }

  private isTrailingComma(text: string, position: number): boolean {
    let cursor = position

    while (cursor < text.length) {
      const afterComment = this.skipComment(text, cursor)

      if (afterComment !== cursor) {
        cursor = afterComment
        continue
      }

      if (!WHITESPACE.test(text[cursor])) {
        return CLOSING_BRACKETS.has(text[cursor])
      }

      cursor++
    }

    return false
  }

  private skipComment(text: string, position: number): number {
    if (text.startsWith('//', position)) {
      const lineEnd = text.indexOf('\n', position)

      return lineEnd === -1 ? text.length : lineEnd
    }

    if (text.startsWith('/*', position)) {
      const commentEnd = text.indexOf('*/', position + 2)

      return commentEnd === -1 ? text.length : commentEnd + 2
    }

    return position
  }

  private skipString(text: string, position: number): number {
    let cursor = position + 1

    while (cursor < text.length) {
      if (text[cursor] === '\\') {
        cursor += 2
        continue
      }

      if (text[cursor] === '"') {
        return cursor + 1
      }

      cursor++
    }

    return text.length
  }
}
