#!/usr/bin/env node
// Dependency-free installer: copies the skills in this npm package into an agent's skill folder.
//   npx <package>                 -> ./.claude/skills (current project)
//   npx <package> -g              -> ~/.claude/skills (all projects)
//   npx <package> --agents        -> .agents/skills (Codex, Cursor, and other agents)
//   npx <package> skill-name ...  -> only the named skills

import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const source = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills');
const available = readdirSync(source, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(source, entry.name, 'SKILL.md')))
  .map((entry) => entry.name);

const { values, positionals } = parseArgs({
  options: {
    global: { type: 'boolean', short: 'g' },
    agents: { type: 'boolean' },
    dir: { type: 'string' },
    list: { type: 'boolean', short: 'l' },
    force: { type: 'boolean', short: 'f' },
    help: { type: 'boolean', short: 'h' },
  },
  allowPositionals: true,
});

if (values.help) {
  console.log(`Usage: npx <package> [skill-name ...] [options]

  -g, --global   Install into the home folder (~/.claude/skills) instead of the current project
      --agents   Use the .agents/skills folder instead of .claude/skills
      --dir <p>  Install into another folder
  -l, --list     List the available skills
  -f, --force    Overwrite skills that are already installed`);
  process.exit(0);
}
if (values.list) {
  console.log(available.join('\n'));
  process.exit(0);
}

const selected = positionals.length > 0 ? positionals : available;
const unknown = selected.filter((name) => !available.includes(name));
if (unknown.length > 0) {
  console.error(`Skill not found: ${unknown.join(', ')}\nAvailable: ${available.join(', ')}`);
  process.exit(1);
}

const base = values.global ? homedir() : process.cwd();
const targetDir = resolve(values.dir ?? join(base, values.agents ? '.agents' : '.claude', 'skills'));
mkdirSync(targetDir, { recursive: true });

let skipped = 0;
for (const name of selected) {
  const destination = join(targetDir, name);
  if (existsSync(destination) && !values.force) {
    console.log(`skipped   ${destination} (already exists; use --force to overwrite)`);
    skipped += 1;
    continue;
  }
  cpSync(join(source, name), destination, { recursive: true, force: true });
  console.log(`installed ${destination}`);
}

console.log(`\n${selected.length - skipped} skill(s) installed in ${targetDir}. Open a new agent session to use them.`);
