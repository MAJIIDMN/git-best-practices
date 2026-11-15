#!/usr/bin/env node
// Suggests the next semantic version from Conventional Commits since the last release tag.
//
// Usage (from inside the repository):
//   node scripts/next-version.mjs                 compare HEAD with the latest semver tag
//   node scripts/next-version.mjs --from v1.4.2   compare with a specific tag or commit
//   node scripts/next-version.mjs --pre rc        produce a pre-release such as 1.5.0-rc.1
//   node scripts/next-version.mjs --json          machine-readable output
//
// Exit codes: 0 a release is suggested, 1 nothing releasable since the last tag,
//             2 usage error, not a repository, or no commits.
// The script only reads the repository.

import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

// Strict semver 2.0.0 with an optional leading "v" (the most common tag prefix).
const SEMVER_TAG = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const HEADER = /^(?<type>[a-z]+)(?:\([^)]*\))?(?<breaking>!)?: .+/;
// Types that ship user-visible changes worth a release under the common convention.
const PATCH_TYPES = new Set(['fix', 'perf', 'revert']);
const RANK = { none: 0, patch: 1, minor: 2, major: 3 };
// Unit separator and record separator: characters that never appear in commit messages.
const FIELD = '\x1f';
const RECORD = '\x1e';

let parsed;
try {
  parsed = parseArgs({ options: { from: { type: 'string' }, pre: { type: 'string' }, json: { type: 'boolean' } } });
} catch (error) {
  console.error(`${error.message}\nUsage: node scripts/next-version.mjs [--from <tag>] [--pre <id>] [--json]`);
  process.exit(2);
}
const { values } = parsed;

function git(args, allowFailure = false) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).trim();
  } catch (error) {
    if (allowFailure) return null;
    console.error(`git ${args.join(' ')} failed: ${error.stderr?.toString().trim() || error.message}`);
    process.exit(2);
  }
}

if (git(['rev-parse', '--is-inside-work-tree'], true) !== 'true') {
  console.error('Not inside a git working tree. Run this from the repository being released.');
  process.exit(2);
}
if (git(['rev-parse', '--verify', '--quiet', 'HEAD'], true) === null) {
  console.error('The repository has no commits yet.');
  process.exit(2);
}

function parseVersion(text) {
  const match = SEMVER_TAG.exec(text ?? '');
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), pre: match[4] ?? null };
}

// Latest semver tag reachable from HEAD; pre-release tags count only when nothing else exists.
function latestTag() {
  const tags = (git(['tag', '--merged', 'HEAD', '--sort=-v:refname']) || '').split('\n').filter(Boolean);
  const semver = tags.filter((tag) => parseVersion(tag));
  return semver.find((tag) => !parseVersion(tag).pre) ?? semver[0] ?? null;
}

const fromRef = values.from ?? latestTag();
if (values.from && git(['rev-parse', '--verify', '--quiet', `${values.from}^{commit}`], true) === null) {
  console.error(`"${values.from}" is not a tag or commit in this repository.`);
  process.exit(2);
}
const current = parseVersion(fromRef) ?? { major: 0, minor: 0, patch: 0, pre: null };
const prefix = fromRef && /^v/.test(fromRef) ? 'v' : fromRef ? '' : 'v';
const range = fromRef ? `${fromRef}..HEAD` : 'HEAD';

const raw = git(['log', '--no-merges', `--format=%h${FIELD}%s${FIELD}%b${RECORD}`, range]) || '';
const commits = raw
  .split(RECORD)
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => {
    const [hash, subject, body = ''] = entry.split(FIELD);
    return { hash, subject, body };
  });

let bump = 'none';
const reasons = { major: [], minor: [], patch: [] };
const unconventional = [];

for (const commit of commits) {
  const match = HEADER.exec(commit.subject);
  if (!match) {
    unconventional.push(commit);
    continue;
  }
  const breaking = Boolean(match.groups.breaking) || /^BREAKING[ -]CHANGE:/m.test(commit.body);
  const level = breaking ? 'major' : match.groups.type === 'feat' ? 'minor' : PATCH_TYPES.has(match.groups.type) ? 'patch' : 'none';
  if (level !== 'none') reasons[level].push(commit);
  if (RANK[level] > RANK[bump]) bump = level;
}

// Semver: while major is 0, breaking changes bump the minor version and features the patch.
let effective = bump;
if (current.major === 0 && bump === 'major') effective = 'minor';
else if (current.major === 0 && bump === 'minor') effective = 'patch';

function nextVersion() {
  let { major, minor, patch } = current;
  if (current.pre) {
    // Releasing from a pre-release: 1.5.0-rc.2 becomes 1.5.0 (or the next rc).
    if (values.pre) {
      const [id, n] = current.pre.split('.');
      const count = id === values.pre && /^\d+$/.test(n ?? '') ? Number(n) + 1 : 1;
      return `${major}.${minor}.${patch}-${values.pre}.${count}`;
    }
    return `${major}.${minor}.${patch}`;
  }
  if (effective === 'major') [major, minor, patch] = [major + 1, 0, 0];
  else if (effective === 'minor') [minor, patch] = [minor + 1, 0];
  else if (effective === 'patch') patch += 1;
  else return null;
  return values.pre ? `${major}.${minor}.${patch}-${values.pre}.1` : `${major}.${minor}.${patch}`;
}

const next = nextVersion();
const result = {
  previousTag: fromRef,
  current: `${current.major}.${current.minor}.${current.patch}${current.pre ? `-${current.pre}` : ''}`,
  bump: current.pre ? 'pre-release' : effective,
  next,
  nextTag: next ? `${prefix}${next}` : null,
  commitCount: commits.length,
  reasons: Object.fromEntries(Object.entries(reasons).map(([key, list]) => [key, list.map((c) => `${c.hash} ${c.subject}`)])),
  unconventional: unconventional.map((c) => `${c.hash} ${c.subject}`),
};

if (values.json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`Previous release: ${fromRef ?? '(none, starting from 0.0.0)'}`);
  console.log(`Commits since:    ${commits.length}`);
  for (const level of ['major', 'minor', 'patch']) {
    if (reasons[level].length === 0) continue;
    console.log(`\n${level} (${reasons[level].length}):`);
    for (const commit of reasons[level]) console.log(`  ${commit.hash} ${commit.subject}`);
  }
  if (unconventional.length > 0) {
    console.log(`\nNot in Conventional Commits format (${unconventional.length}); review them by hand:`);
    for (const commit of unconventional.slice(0, 20)) console.log(`  ${commit.hash} ${commit.subject}`);
    if (unconventional.length > 20) console.log(`  ... and ${unconventional.length - 20} more`);
  }
  if (current.major === 0 && bump !== effective) {
    console.log(`\nVersion is 0.x, so a ${bump} change bumps ${effective} (semver: anything may change before 1.0.0).`);
  }
  console.log(next ? `\nSuggested: ${result.nextTag} (${result.bump})` : '\nNothing releasable since the last tag (no feat, fix, perf, revert or breaking commits).');
}

process.exit(next ? 0 : 1);
