// Skill validation rules. Sources:
// - https://agentskills.io/specification (the open Agent Skills format)
// - https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
// - https://code.claude.com/docs/en/skills (extra fields specific to Claude Code)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { parse as parseYaml } from 'yaml';

/** Fields accepted by every agent that follows the specification. */
export const SPEC_FIELDS = new Set([
  'name',
  'description',
  'license',
  'compatibility',
  'metadata',
  'allowed-tools',
]);

/** Fields only Claude Code understands. Uploads to claude.ai and the Skills API reject them. */
export const CLAUDE_CODE_FIELDS = new Set([
  'when_to_use',
  'argument-hint',
  'arguments',
  'disable-model-invocation',
  'user-invocable',
  'disallowed-tools',
  'model',
  'effort',
  'context',
  'agent',
  'background',
  'hooks',
  'paths',
  'shell',
]);

export const LIMITS = {
  name: 64,
  description: 1024,
  compatibility: 500,
  // Combined cap for description + when_to_use in the Claude Code skill listing.
  listing: 1536,
  bodyLines: 500,
  // Reference files longer than this should start with a table of contents.
  tocLines: 100,
};

export const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// The package name of the template itself. Every other repository is a skill repository.
export const TEMPLATE_PACKAGE = 'skill-creation';

// Files that exist only to build skills inside the template: guides, scaffolding, the example
// skill, and the template's own agent instructions and tooling tests. A skill repository made
// from the template must not contain them; `npm run setup` deletes them, and validateRepo
// reports any that remain.
export const TEMPLATE_ONLY_PATHS = [
  'docs',
  'templates',
  'AGENTS.md',
  'CONTRIBUTING.md',
  '.claude/CLAUDE.md',
  '.claude/skills/authoring-skills',
  'skills/writing-conventional-commits',
  'scripts/new-skill.mjs',
  'scripts/setup.mjs',
  'scripts/link.mjs',
  'scripts/lib/template.mjs',
  'test/tooling.test.mjs',
];

// package.json scripts that call the template-only files above.
export const TEMPLATE_ONLY_SCRIPTS = ['new', 'link', 'unlink', 'setup'];
const RESERVED_WORDS = ['anthropic', 'claude'];

/** Returns the problems with a skill name (empty when valid). */
export function checkName(name) {
  const problems = [];
  if (typeof name !== 'string' || name.length === 0) {
    return ['`name` is required.'];
  }
  if (name.length > LIMITS.name) {
    problems.push(`\`name\` has ${name.length} characters; the limit is ${LIMITS.name}.`);
  }
  if (!NAME_PATTERN.test(name)) {
    problems.push(
      '`name` may only contain lowercase letters, digits, and single hyphens, and must not start or end with a hyphen.',
    );
  }
  for (const word of RESERVED_WORDS) {
    if (name.includes(word)) {
      problems.push(`\`name\` contains the reserved word "${word}" (rejected by claude.ai and the Skills API).`);
    }
  }
  return problems;
}

/** Splits YAML frontmatter from the body. Null when the file does not start with `---`. */
export function splitFrontmatter(text) {
  const match = /^---\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!match) return null;
  return { raw: match[1] ?? '', body: text.slice(match[0].length) };
}

function stripCode(markdown) {
  return markdown.replace(/^(`{3,}|~{3,})[\s\S]*?^\1[ \t]*$/gm, '').replace(/`[^`\n]*`/g, '');
}

/** Markdown link targets that point at local files (not URLs or anchors). */
export function localLinks(markdown) {
  const targets = new Set();
  const pattern = /\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  for (const [, target] of stripCode(markdown).matchAll(pattern)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) continue;
    targets.add(target.replace(/[#?].*$/, ''));
  }
  return [...targets].filter(Boolean);
}

function lineCount(text) {
  return text.replace(/\n+$/, '').split('\n').length;
}

const TOC_HEADING = /^#{1,3}\s*(contents|table of contents)\b/im;
const TRIGGER_HINT =
  /\buse (this |it )?(skill )?(when|whenever|for|if|to)\b|\bwhen (the user|working|asked)\b|\btriggers?\b/i;
const FIRST_OR_SECOND_PERSON = /\b(I can|I will|I help|you can use|helps you)\b/i;

/** Validates one skill directory. */
export function validateSkill(dir) {
  const root = resolve(dir);
  const result = { dir, name: basename(root), errors: [], warnings: [], notes: [] };
  const { errors, warnings, notes } = result;

  const skillFile = join(root, 'SKILL.md');
  if (!existsSync(skillFile) || !readdirSync(root).includes('SKILL.md')) {
    errors.push('No SKILL.md found (the file name must be exactly `SKILL.md`).');
    return result;
  }

  const text = readFileSync(skillFile, 'utf8');
  const parts = splitFrontmatter(text);
  if (!parts) {
    errors.push('YAML frontmatter must open with `---` on the first line and close with `---`.');
    return result;
  }

  let meta;
  try {
    meta = parseYaml(parts.raw) ?? {};
  } catch (error) {
    errors.push(`Frontmatter is not valid YAML: ${error.message.split('\n')[0]}`);
    return result;
  }
  if (typeof meta !== 'object' || Array.isArray(meta)) {
    errors.push('Frontmatter must be a set of key: value pairs.');
    return result;
  }

  // name
  errors.push(...checkName(meta.name));
  if (typeof meta.name === 'string' && meta.name !== basename(root)) {
    errors.push(`\`name: ${meta.name}\` must match the folder name \`${basename(root)}\`.`);
  }

  // description
  const description = typeof meta.description === 'string' ? meta.description.trim() : '';
  if (!description) {
    errors.push('`description` is required.');
  } else {
    if (description.length > LIMITS.description) {
      errors.push(`\`description\` has ${description.length} characters; the limit is ${LIMITS.description}.`);
    }
    if (/<[a-zA-Z/][^>]*>/.test(description)) {
      errors.push('`description` must not contain XML/HTML tags (use square brackets, e.g. [name]).');
    }
    if (/\bTODO\b/.test(description)) {
      errors.push('`description` still contains TODO.');
    }
    if (description.length < 50) {
      warnings.push('`description` is too short; say what the skill does and when to use it.');
    }
    if (!TRIGGER_HINT.test(description) && !meta.when_to_use) {
      warnings.push('`description` does not say when to use the skill (e.g. "Use when ...").');
    }
    if (FIRST_OR_SECOND_PERSON.test(description)) {
      warnings.push('Write `description` in the third person ("Processes ...", not "I can ..." or "You can ...").');
    }
    const listing = description.length + String(meta.when_to_use ?? '').length;
    if (listing > LIMITS.listing) {
      warnings.push(`description + when_to_use has ${listing} characters; Claude Code truncates at ${LIMITS.listing}.`);
    }
  }

  // optional fields
  if (meta.compatibility !== undefined) {
    const value = meta.compatibility;
    if (typeof value !== 'string' || value.length === 0 || value.length > LIMITS.compatibility) {
      errors.push(`\`compatibility\` must be a string of 1-${LIMITS.compatibility} characters.`);
    }
  }
  if (meta.metadata !== undefined) {
    if (typeof meta.metadata !== 'object' || meta.metadata === null || Array.isArray(meta.metadata)) {
      errors.push('`metadata` must be a key: value map.');
    } else {
      for (const [key, value] of Object.entries(meta.metadata)) {
        if (typeof value !== 'string') {
          warnings.push(`\`metadata.${key}\` should be a string; quote it (e.g. "${value}").`);
        }
      }
    }
  }
  if (Array.isArray(meta['allowed-tools'])) {
    notes.push('`allowed-tools` as a list is Claude Code only; the specification uses a space-separated string.');
  }
  for (const key of Object.keys(meta)) {
    if (SPEC_FIELDS.has(key)) continue;
    if (CLAUDE_CODE_FIELDS.has(key)) {
      notes.push(`\`${key}\` is Claude Code only; other agents ignore it and claude.ai/API uploads reject it.`);
    } else {
      warnings.push(`Unknown field \`${key}\`.`);
    }
  }

  // body
  const body = parts.body;
  if (!body.trim()) {
    warnings.push('The SKILL.md body is empty; the agent gets no instructions.');
  }
  const bodyLines = lineCount(body);
  if (bodyLines > LIMITS.bodyLines) {
    warnings.push(`The SKILL.md body has ${bodyLines} lines; move detail into reference files (limit ${LIMITS.bodyLines}).`);
  }
  if (/\bTODO\b/.test(stripCode(body))) {
    warnings.push('The SKILL.md body still contains TODO.');
  }

  // file links
  for (const target of localLinks(body)) {
    if (target.includes('\\')) {
      warnings.push(`Path \`${target}\` uses a backslash; use forward slashes (/).`);
      continue;
    }
    const file = resolve(root, decodeURI(target));
    if (file !== root && !file.startsWith(root + sep)) {
      errors.push(`Link \`${target}\` points outside the skill folder; a skill must be self-contained.`);
      continue;
    }
    if (!existsSync(file)) {
      errors.push(`Link \`${target}\` points to a file that does not exist.`);
      continue;
    }
    if (!file.endsWith('.md') || !statSync(file).isFile()) continue;

    const reference = readFileSync(file, 'utf8');
    if (lineCount(reference) > LIMITS.tocLines && !TOC_HEADING.test(reference)) {
      warnings.push(`\`${target}\` is over ${LIMITS.tocLines} lines with no table of contents ("## Contents") at the top.`);
    }
    const nested = localLinks(reference).filter((link) => link.endsWith('.md') && basename(link) !== 'SKILL.md');
    if (nested.length > 0) {
      warnings.push(`\`${target}\` links to other files (${nested.join(', ')}); keep references one level deep from SKILL.md.`);
    }
  }

  // evals
  const evalsFile = join(root, 'evals', 'evals.json');
  if (!existsSync(evalsFile)) {
    notes.push('No evals/evals.json yet; add at least 3 test scenarios.');
  } else {
    try {
      const evals = JSON.parse(readFileSync(evalsFile, 'utf8'));
      if (evals.skill_name !== meta.name) {
        warnings.push(`evals.json: \`skill_name\` (${evals.skill_name}) differs from the skill name.`);
      }
      if (!Array.isArray(evals.evals) || evals.evals.length === 0) {
        errors.push('evals.json: `evals` must be an array with at least one scenario.');
      } else {
        evals.evals.forEach((item, index) => {
          if (!item.prompt || !item.expected_output) {
            errors.push(`evals.json: scenario #${index + 1} needs both \`prompt\` and \`expected_output\`.`);
          }
          for (const input of item.files ?? []) {
            if (!existsSync(join(root, input))) {
              errors.push(`evals.json: file \`${input}\` in scenario #${index + 1} does not exist.`);
            }
          }
        });
        if (evals.evals.length < 3) {
          notes.push(`evals.json has ${evals.evals.length} scenario(s); at least 3 are recommended.`);
        }
      }
    } catch (error) {
      errors.push(`evals/evals.json is not valid JSON: ${error.message}`);
    }
  }

  return result;
}

/** Skill folders directly under a container (e.g. `skills/`). */
export function discoverSkills(container) {
  const found = [];
  const problems = [];
  if (!existsSync(container)) return { found, problems };
  for (const entry of readdirSync(container, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const dir = join(container, entry.name);
    if (existsSync(join(dir, 'SKILL.md'))) found.push(dir);
    else problems.push(`${dir}: folder has no SKILL.md.`);
  }
  return { found, problems };
}

function readJson(file) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

/** Checks that the root manifests (package.json, plugin.json, marketplace.json) agree. */
export function validateRepo(root) {
  const errors = [];
  let pkg, plugin, marketplace;
  try {
    pkg = readJson(join(root, 'package.json'));
    plugin = readJson(join(root, '.claude-plugin', 'plugin.json'));
    marketplace = readJson(join(root, '.claude-plugin', 'marketplace.json'));
  } catch (error) {
    return [`A manifest is not valid JSON: ${error.message}`];
  }
  if (plugin) {
    if (!NAME_PATTERN.test(plugin.name ?? '')) {
      errors.push('plugin.json: `name` is required and must be kebab-case.');
    }
    if (pkg && plugin.version !== pkg.version) {
      errors.push(
        `Versions are out of sync: package.json ${pkg.version}, plugin.json ${plugin.version}. Run \`npm version\` or \`node scripts/sync-version.mjs\`.`,
      );
    }
  }
  if (marketplace) {
    if (!marketplace.name || !marketplace.owner?.name || !Array.isArray(marketplace.plugins)) {
      errors.push('marketplace.json: `name`, `owner.name`, and a `plugins` array are required.');
    } else if (plugin && !marketplace.plugins.some((entry) => entry.name === plugin.name)) {
      errors.push(`marketplace.json: no plugin entry named \`${plugin.name}\` (it must match plugin.json).`);
    }
  }
  if (pkg && pkg.name !== TEMPLATE_PACKAGE) {
    const leftovers = TEMPLATE_ONLY_PATHS.filter((path) => existsSync(join(root, path)));
    if (leftovers.length > 0) {
      errors.push(
        `Template-only files are still present: ${leftovers.join(', ')}. Delete them; they belong to the skill-creation template, not to a skill repository.`,
      );
    }
    const scripts = TEMPLATE_ONLY_SCRIPTS.filter((name) => pkg.scripts?.[name]);
    if (scripts.length > 0) {
      errors.push(`package.json still has template-only scripts: ${scripts.join(', ')}. Remove them.`);
    }
  }
  return errors;
}

export function displayPath(path, from = process.cwd()) {
  return relative(from, resolve(path)) || '.';
}
