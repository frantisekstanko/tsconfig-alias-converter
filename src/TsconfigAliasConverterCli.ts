#!/usr/bin/env node

import { Cli } from './Cli.js'

process.exitCode = new Cli(console).run(process.argv.slice(2))
