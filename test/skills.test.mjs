// Checks the skills this repository publishes. Kept in skill repositories made from the template.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { discoverSkills, validateRepo, validateSkill } from '../scripts/lib/skill.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the repo manifests agree and every bundled skill passes', () => {
  assert.deepEqual(validateRepo(repoRoot), []);
  for (const container of ['skills', '.claude/skills']) {
    for (const dir of discoverSkills(join(repoRoot, container)).found) {
      const result = validateSkill(dir);
      assert.deepEqual(result.errors, [], dir);
      assert.deepEqual(result.warnings, [], dir);
    }
  }
});

test('every published skill has at least three evals', () => {
  for (const dir of discoverSkills(join(repoRoot, 'skills')).found) {
    const file = join(dir, 'evals', 'evals.json');
    assert.ok(existsSync(file), `${dir} has no evals/evals.json`);
    const { evals } = JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(evals.length >= 3, `${dir} has ${evals.length} eval(s)`);
  }
});
