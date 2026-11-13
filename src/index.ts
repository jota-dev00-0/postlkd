#!/usr/bin/env node
import { Command } from 'commander';
import { readmeCommand } from './cli/readme.js';
import { askCommand } from './cli/ask.js';
import { providersCommand } from './cli/providers.js';

const program = new Command();

program
  .name('ghdoc')
  .description(
    'CLI tool to consume GitHub API and get README files from repositories',
  )
  .version('1.0.0')
  .addCommand(readmeCommand)
  .addCommand(askCommand)
  .addCommand(providersCommand);

program.parse(process.argv);
