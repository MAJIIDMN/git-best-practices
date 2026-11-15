#!/usr/bin/env node
// Validates every skill in the repo.
//   node scripts/validate.mjs                 -> skills/ and .claude/skills/
//   node scripts/validate.mjs skills/my-skill -> one skill
//   --strict  warnings count as failures (used in CI)
//   --json    JSON output

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { discoverSkills, displayPath, validateRepo, validateSkill } from './lib/skill.mjs';

const { values, positionals } = parseArgs({
  options: { strict: { type: 'boolean' }, json: { type: 'boolean' } },
  allowPositionals: true,
});

const targets = positionals.length > 0 ? positionals : ['skills', '.claude/skills'].filter(existsSync);
const repoErrors = validateRepo(process.cwd());
const results = [];

for (const target of targets) {
  if (!existsSync(target)) {
    repoErrors.push(`${target}: path not found.`);
  } else if (existsSync(join(target, 'SKILL.md'))) {
    results.push(validateSkill(target));
  } else {
    const { found, problems } = discoverSkills(target);
    repoErrors.push(...problems);
    results.push(...found.map(validateSkill));
  }
}

const seen = new Map();
for (const result of results) {
  if (seen.has(result.name)) {
    result.errors.push(`Duplicate skill name; also used by ${displayPath(seen.get(result.name))}.`);
  } else {
    seen.set(result.name, result.dir);
  }
}

const errorCount = repoErrors.length + results.reduce((sum, r) => sum + r.errors.length, 0);
const warningCount = results.reduce((sum, r) => sum + r.warnings.length, 0);
const failed = errorCount > 0 || (values.strict && warningCount > 0);

if (values.json) {
  console.log(JSON.stringify({ ok: !failed, repoErrors, skills: results }, null, 2));
} else {
  for (const message of repoErrors) console.log(`✖ ${message}`);
  for (const result of results) {
    const mark = result.errors.length > 0 ? '✖' : result.warnings.length > 0 ? '⚠' : '✔';
    console.log(`${mark} ${displayPath(result.dir)}`);
    for (const message of result.errors) console.log(`    error    ${message}`);
    for (const message of result.warnings) console.log(`    warning  ${message}`);
    for (const message of result.notes) console.log(`    note     ${message}`);
  }
  if (results.length === 0) console.log('No skills found. Add a skill folder with a SKILL.md under skills/.');
  console.log(`\n${results.length} skill(s) checked: ${errorCount} error(s), ${warningCount} warning(s).`);
  if (values.strict && errorCount === 0 && warningCount > 0) {
    console.log('--strict mode: warnings count as failures.');
  }
}

process.exit(failed ? 1 : 0);
