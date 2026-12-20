# tsconfig-alias-converter

[![CI](https://github.com/frantisekstanko/tsconfig-alias-converter/actions/workflows/ci.yml/badge.svg)](https://github.com/frantisekstanko/tsconfig-alias-converter/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@frantisekstanko/tsconfig-alias-converter.svg)](https://www.npmjs.com/package/@frantisekstanko/tsconfig-alias-converter)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![codecov](https://codecov.io/gh/frantisekstanko/tsconfig-alias-converter/branch/main/graph/badge.svg)](https://codecov.io/gh/frantisekstanko/tsconfig-alias-converter)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/@frantisekstanko/tsconfig-alias-converter)](https://bundlephobia.com/package/@frantisekstanko/tsconfig-alias-converter)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)

Convert relative imports to TypeScript path aliases automatically, based on your `tsconfig.json` configuration.

## Features

- 🎯 **Zero configuration** - Reads path aliases directly from `tsconfig.json`,
  comments and trailing commas included, following `extends` into local files,
  arrays of configs and packages such as `@tsconfig/node22`
- 🚀 **CLI tool** - Easy to integrate into your workflow
- 📦 **Programmatic API** - Use it in your own tools
- 🔒 **Type-safe** - Full TypeScript support
- 🏗️ **Clean architecture** - Well-structured and maintainable code

## Installation

```bash
npm install --save-dev @frantisekstanko/tsconfig-alias-converter
```

## Usage

### CLI

Check which files need fixing. Nothing is written:

```bash
npx tsconfig-alias-converter src/
```

Fix them:

```bash
npx tsconfig-alias-converter src/ --write
```

A pattern can be a file, a directory (ending in `/`, or `.` for the current
one: every `.ts` and `.tsx` file below it, skipping `node_modules`) or a quoted
glob:

```bash
npx tsconfig-alias-converter 'src/**/*.ts' 'tests/**/*.ts' --write
```

Read the aliases from another tsconfig:

```bash
npx tsconfig-alias-converter src/ --tsconfig ./tsconfig.build.json
```

Run `npx tsconfig-alias-converter --help` for all options.

#### Exit codes

| Code | Meaning                                                      |
| ---- | ------------------------------------------------------------ |
| `0`  | All imports are correct, or the files were fixed (`--write`) |
| `1`  | Some files need fixing (without `--write`)                   |
| `2`  | Usage or runtime error, such as a missing tsconfig           |

### Programmatic API

```typescript
import { createConverter } from '@frantisekstanko/tsconfig-alias-converter'

const converter = createConverter({
  tsconfigPath: './tsconfig.json',
  dryRun: false,
})
const result = converter.processFiles(['src/file1.ts', 'src/file2.ts'])

console.log(`Modified ${result.modifiedCount} of ${result.totalCount} files`)
```

### Advanced Usage

Wire the components yourself for more control:

```typescript
import {
  TsconfigReader,
  ImportRewriter,
  FileProcessor,
  TsconfigAliasConverter,
} from '@frantisekstanko/tsconfig-alias-converter'

const aliasConfigs = new TsconfigReader().readAliasConfigurations(
  './tsconfig.json',
)
const rewriter = new ImportRewriter(aliasConfigs)
const processor = new FileProcessor(rewriter, false)

const wasModified = processor.processFile('./src/example.ts')
const result = new TsconfigAliasConverter(processor).processFiles([
  './src/example.ts',
])
```

## How It Works

Given a `tsconfig.json` with path aliases:

```json
{
  "compilerOptions": {
    "baseUrl": "./",
    "paths": {
      "@/*": ["src/*"],
      "@tests/*": ["tests/*"]
    }
  }
}
```

The tool will convert relative imports:

```typescript
import { helper } from '../../../utils/helper.js'
import { config } from '../../config.js'
```

To alias imports:

```typescript
import { helper } from '@/utils/helper.js'
import { config } from '@/config.js'
```

When an import falls under more than one alias, the most specific one wins:
with both `@/*` → `src/*` and `@components/*` → `src/components/*`, an import
of `src/components/Button.js` becomes `@components/Button.js`.

## Integration

### With package.json scripts

```json
{
  "scripts": {
    "check-imports": "tsconfig-alias-converter src/ tests/",
    "fix-imports": "tsconfig-alias-converter src/ tests/ --write"
  }
}
```

### With git hooks (using husky)

```bash
npx husky add .husky/pre-commit "npm run fix-imports"
```

### With lint-staged

```json
{
  "lint-staged": {
    "*.ts": ["tsconfig-alias-converter --write"]
  }
}
```

## API

### `createConverter(options)`

Build a `TsconfigAliasConverter` from a tsconfig.

- `options.tsconfigPath`: path to the tsconfig to read the aliases from
- `options.dryRun`: `true` to only count the files that need changes,
  `false` to rewrite them
- Returns: `TsconfigAliasConverter`
- Throws when the tsconfig cannot be read

### `new TsconfigAliasConverter(fileProcessor)`

#### `processFiles(filePaths)`

Process every file with the given `FileProcessor`.

- `filePaths`: file paths, relative to the working directory or absolute
- Returns: `{ modifiedCount: number, totalCount: number }`

### `new TsconfigReader()`

#### `readAliasConfigurations(tsconfigPath)`

Read the path aliases of a tsconfig, following `extends`.

- `tsconfigPath`: path to the tsconfig
- Returns: `AliasConfiguration[]`, each `{ prefix: string, path: string }`

### `new ImportRewriter(aliasConfigurations)`

Rewrite imports in file content.

```typescript
const rewriter = new ImportRewriter(aliasConfigurations)
const { modified, content } = rewriter.rewriteImportsInFile(
  filePath,
  fileContent,
)
```

### `new FileProcessor(importRewriter, dryRun)`

Process files on disk. With `dryRun` set to `true`, files are only checked,
never written.

```typescript
const processor = new FileProcessor(importRewriter, false)
const wasModified = processor.processFile(filePath)
```

## Requirements

- Node.js >= 20.0.0
- npm >= 10.0.0

## License

MIT © Frantisek Stanko
