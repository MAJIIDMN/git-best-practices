#!/usr/bin/env node
// Copies the version from package.json into plugin.json.
// Called automatically by `npm version <patch|minor|major>`.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const pluginFile = '.claude-plugin/plugin.json';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));

if (existsSync(pluginFile)) {
  const plugin = JSON.parse(readFileSync(pluginFile, 'utf8'));
  plugin.version = version;
  writeFileSync(pluginFile, `${JSON.stringify(plugin, null, 2)}\n`);
  console.log(`${pluginFile} -> ${version}`);
}
