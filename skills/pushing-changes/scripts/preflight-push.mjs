#!/usr/bin/env node
// Reports what `git push` would send from the current branch and flags common problems.
//
// Usage (from inside the repository):
//   node scripts/preflight-push.mjs            human-readable report
//   node scripts/preflight-push.mjs --json     machine-readable report
//   node scripts/preflight-push.mjs --remote upstream
//
// Exit codes: 0 no blockers (warnings may be printed), 1 at least one blocker,
//             2 not a git repository or git is missing.
// The script only reads; it never fetches, pushes or changes the repository.

import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

// GitHub prints a warning for files above 50 MiB and rejects files above 100 MiB.
// Other hosts differ, so the lower number is a warning and the higher one a blocker.
const WARN_FILE_BYTES = 50 * 1024 * 1024;
const BLOCK_FILE_BYTES = 100 * 1024 * 1024;
// Branches that normally receive changes through pull requests, not direct pushes.
const PROTECTED_BRANCH = /^(main|master|trunk|develop|development|production|staging|release[/-].+)$/;
// Commit subjects that mark unfinished work or commits meant to be squashed before sharing.
const UNFINISHED_SUBJECT = /^(fixup!|squash!|amend!|wip\b|tmp\b|temp\b|debug\b|do not merge|dnm\b)/i;
// File names that usually hold credentials. Matching is on the name only, not the content.
const SECRET_FILE = /(^|\/)(\.env(\.(?!example$|sample$|template$|dist$)[^/]+)?|id_(rsa|dsa|ecdsa|ed25519)|.*\.(pem|p12|pfx|keystore|jks)|\.npmrc|\.pypirc|\.netrc|credentials(\.json)?|secrets?\.(json|ya?ml)|service-account.*\.json)$/i;
// Listing every commit of a large push would bury the warnings.
const MAX_COMMITS_LISTED = 30;

const { values } = parseArgs({
  options: { json: { type: 'boolean' }, remote: { type: 'string' } },
});

function git(args, { allowFailure = false } = {}) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).trim();
  } catch (error) {
    if (allowFailure) return null;
    throw error;
  }
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

try {
  execFileSync('git', ['--version'], { stdio: 'ignore' });
} catch {
  fail('git is not installed or not on PATH.');
}
if (git(['rev-parse', '--is-inside-work-tree'], { allowFailure: true }) !== 'true') {
  fail('Not inside a git working tree. Run this from the repository to be pushed.');
}
if (git(['rev-parse', '--verify', '--quiet', 'HEAD'], { allowFailure: true }) === null) {
  fail('This repository has no commits yet, so there is nothing to push. Commit first.');
}

const blockers = [];
const warnings = [];

const branch = git(['branch', '--show-current']);
if (!branch) {
  blockers.push('HEAD is detached, so there is no branch to push. Create one: git switch -c <branch-name>.');
}

const remotes = (git(['remote']) || '').split('\n').filter(Boolean);
const remote =
  values.remote ??
  git(['config', '--get', `branch.${branch}.pushRemote`], { allowFailure: true }) ??
  git(['config', '--get', 'remote.pushDefault'], { allowFailure: true }) ??
  git(['config', '--get', `branch.${branch}.remote`], { allowFailure: true }) ??
  (remotes.includes('origin') ? 'origin' : remotes[0]);

if (remotes.length === 0) {
  blockers.push('No remote is configured. Add one: git remote add origin <url>.');
} else if (!remotes.includes(remote)) {
  blockers.push(`Remote "${remote}" does not exist. Configured remotes: ${remotes.join(', ')}.`);
}

const upstream = branch ? git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], { allowFailure: true }) : null;

// The default branch of the remote, used as the comparison base for a branch never pushed before.
function remoteDefaultBranch() {
  const head = git(['symbolic-ref', '--quiet', '--short', `refs/remotes/${remote}/HEAD`], { allowFailure: true });
  if (head) return head;
  for (const name of ['main', 'master', 'trunk', 'develop']) {
    if (git(['rev-parse', '--verify', '--quiet', `refs/remotes/${remote}/${name}`], { allowFailure: true })) {
      return `${remote}/${name}`;
    }
  }
  return null;
}

const sameNameRemote = branch && git(['rev-parse', '--verify', '--quiet', `refs/remotes/${remote}/${branch}`], { allowFailure: true })
  ? `${remote}/${branch}`
  : null;
const base = upstream ?? sameNameRemote ?? remoteDefaultBranch();
const baseIsOwnBranch = Boolean(upstream ?? sameNameRemote);

let ahead = null;
let behind = null;
let commits = [];
let files = [];

if (base) {
  const counts = git(['rev-list', '--left-right', '--count', `${base}...HEAD`]).split(/\s+/).map(Number);
  [behind, ahead] = counts;
  commits = (git(['log', '--format=%h%x09%s', `${base}..HEAD`]) || '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [hash, ...rest] = line.split('\t');
      return { hash, subject: rest.join('\t') };
    });
  files = (git(['diff', '--name-only', '--diff-filter=AMR', `${base}...HEAD`]) || '').split('\n').filter(Boolean);
} else if (remotes.length > 0) {
  warnings.push(`No remote-tracking branch found to compare with. Run "git fetch ${remote}" and rerun, or review "git log --oneline" by hand.`);
  commits = (git(['log', '--format=%h%x09%s', `-${MAX_COMMITS_LISTED}`]) || '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [hash, ...rest] = line.split('\t');
      return { hash, subject: rest.join('\t') };
    });
}

if (branch && PROTECTED_BRANCH.test(branch) && (ahead ?? commits.length) > 0) {
  warnings.push(`You are pushing directly to "${branch}". Most repositories require a pull request for this branch; confirm that a direct push is intended.`);
}
if (branch && !upstream) {
  warnings.push(`Branch "${branch}" has no upstream. First push: git push -u ${remote ?? 'origin'} HEAD.`);
}
if (baseIsOwnBranch && behind > 0 && ahead > 0) {
  blockers.push(
    `Branch has diverged from ${base}: ${ahead} local commit(s), ${behind} remote commit(s). A plain push will be rejected. ` +
      `Inspect with "git log --oneline --left-right HEAD...${base}", then rebase, merge, or (after a deliberate rewrite) push with --force-with-lease --force-if-includes.`,
  );
} else if (baseIsOwnBranch && behind > 0) {
  blockers.push(`Branch is ${behind} commit(s) behind ${base} and has nothing new to push. Update it: git merge --ff-only ${base}.`);
} else if (baseIsOwnBranch && ahead === 0) {
  warnings.push(`Nothing to push: ${branch} is up to date with ${base}.`);
}

for (const commit of commits) {
  if (UNFINISHED_SUBJECT.test(commit.subject)) {
    warnings.push(`Commit ${commit.hash} looks unfinished: "${commit.subject}". Squash or reword it before asking for review.`);
  }
}

for (const file of files) {
  if (SECRET_FILE.test(file)) {
    blockers.push(`"${file}" has a name that usually holds credentials. Remove it from the commits (not just in a new commit) or confirm it is safe.`);
  }
  const size = Number(git(['cat-file', '-s', `HEAD:${file}`], { allowFailure: true }));
  if (size > BLOCK_FILE_BYTES) {
    blockers.push(`"${file}" is ${(size / 1024 / 1024).toFixed(1)} MiB. GitHub rejects files over 100 MiB; remove it from the commits or track it with Git LFS.`);
  } else if (size > WARN_FILE_BYTES) {
    warnings.push(`"${file}" is ${(size / 1024 / 1024).toFixed(1)} MiB. Large binaries bloat every clone; consider Git LFS or release assets.`);
  }
}

const dirty = (git(['status', '--porcelain']) || '').split('\n').filter(Boolean).length;
if (dirty > 0) {
  warnings.push(`${dirty} uncommitted change(s) in the working tree will not be pushed.`);
}

const report = {
  ok: blockers.length === 0,
  branch: branch || null,
  remote: remote ?? null,
  upstream,
  comparedWith: base,
  ahead,
  behind,
  commits,
  blockers,
  warnings,
};

if (values.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Branch:    ${branch || '(detached HEAD)'}`);
  console.log(`Remote:    ${remote ?? '(none)'}`);
  console.log(`Upstream:  ${upstream ?? '(not set)'}`);
  if (base) console.log(`Compared:  ${base}  (ahead ${ahead}, behind ${behind})`);
  console.log(`\nCommits to push (${commits.length}):`);
  for (const commit of commits.slice(0, MAX_COMMITS_LISTED)) console.log(`  ${commit.hash} ${commit.subject}`);
  if (commits.length > MAX_COMMITS_LISTED) console.log(`  ... and ${commits.length - MAX_COMMITS_LISTED} more`);
  if (commits.length === 0) console.log('  (none)');
  if (blockers.length > 0) {
    console.log('\nBlockers:');
    for (const message of blockers) console.log(`  ✖ ${message}`);
  }
  if (warnings.length > 0) {
    console.log('\nWarnings:');
    for (const message of warnings) console.log(`  ⚠ ${message}`);
  }
  console.log(blockers.length === 0 ? '\nOK to push.' : '\nFix the blockers before pushing.');
}

process.exit(blockers.length === 0 ? 0 : 1);
