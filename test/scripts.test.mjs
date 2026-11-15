// Tests for the scripts bundled inside the skills. Each git-based test builds a throwaway
// repository in the OS temp folder, so nothing touches this repo.

import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_MESSAGE = join(repoRoot, 'skills/writing-commit-messages/scripts/check-message.mjs');
const PREFLIGHT = join(repoRoot, 'skills/pushing-changes/scripts/preflight-push.mjs');
const NEXT_VERSION = join(repoRoot, 'skills/releasing-versions/scripts/next-version.mjs');

function run(script, args, cwd = repoRoot) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

// Isolated identity and config so the tests do not depend on the developer's git setup.
const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, env: GIT_ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function newRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'gbp-test-'));
  git(dir, 'init', '-q', '-b', 'main');
  return dir;
}

function commit(dir, file, content, message) {
  writeFileSync(join(dir, file), content);
  git(dir, 'add', file);
  git(dir, 'commit', '-q', '-m', message);
}

function runIn(script, args, cwd) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, env: GIT_ENV, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

describe('check-message.mjs', () => {
  test('accepts valid conventional messages', () => {
    for (const message of [
      'feat(auth): add token refresh',
      'fix!: drop support for node 18',
      'docs: explain the release process',
      'feat(api)!: remove v1 endpoints\n\nBREAKING CHANGE: use /v2 instead.',
    ]) {
      const { code, out } = run(CHECK_MESSAGE, [message]);
      assert.equal(code, 0, message);
      assert.equal(out.trim(), 'OK');
    }
  });

  test('rejects common mistakes with a reason', () => {
    const cases = [
      ['Added stuff.', /does not match/],
      ['feat: Add login', /lower case/],
      ['feat: add login.', /period/],
      ['feature: add login', /Unknown type/],
      ['fix: fixed the bug', /imperative/],
      ['fix: update code', /does not say what changed/],
      [`feat: ${'a'.repeat(80)}`, /limit is 72/],
      ['feat: add login\nbody without blank line', /blank/],
      ['feat: add login\n\nbreaking change: lower case token', /capitals/],
    ];
    for (const [message, reason] of cases) {
      const { code, err } = run(CHECK_MESSAGE, [message]);
      assert.equal(code, 1, message);
      assert.match(err, reason, message);
    }
  });

  test('plain style wants a capitalized subject and no type', () => {
    assert.equal(run(CHECK_MESSAGE, ['--style', 'plain', 'Retry requests that time out']).code, 0);
    assert.match(run(CHECK_MESSAGE, ['--style', 'plain', 'retry requests']).err, /capital/);
  });

  test('wraps body lines but exempts URLs and trailers', () => {
    const longLine = 'word '.repeat(20).trim();
    assert.match(run(CHECK_MESSAGE, [`fix: handle timeouts\n\n${longLine}`]).err, /wrap at 72/);
    const exempt = `fix: handle timeouts\n\nSee https://example.com/${'x'.repeat(80)}\n\nSigned-off-by: A Very Long Name Indeed <someone.with.a.long.address@example.com>`;
    assert.equal(run(CHECK_MESSAGE, [exempt]).code, 0);
  });

  test('rejects co-author trailers in any capitalization', () => {
    for (const trailer of ['Co-authored-by: Dana <dana@example.com>', 'Co-Authored-By: Bot <noreply@example.com>']) {
      const { code, err } = run(CHECK_MESSAGE, [`fix: handle timeouts\n\n${trailer}`]);
      assert.equal(code, 1, trailer);
      assert.match(err, /Co-authored-by/);
    }
  });

  test('lets git-generated messages through', () => {
    assert.equal(run(CHECK_MESSAGE, ["Merge branch 'main' into feat/x"]).code, 0);
    assert.equal(run(CHECK_MESSAGE, ['fixup! feat: add login']).code, 0);
  });

  test('reads from a file and ignores comment lines', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gbp-msg-'));
    const file = join(dir, 'COMMIT_EDITMSG');
    writeFileSync(file, 'feat: add export\n\n# Please enter the commit message\n');
    assert.equal(run(CHECK_MESSAGE, ['--file', file]).code, 0);
  });

  test('usage errors exit with 2', () => {
    assert.equal(run(CHECK_MESSAGE, []).code, 2);
    assert.equal(run(CHECK_MESSAGE, ['--style', 'nope', 'feat: x']).code, 2);
    assert.equal(run(CHECK_MESSAGE, ['--file', '/does/not/exist']).code, 2);
  });
});

describe('preflight-push.mjs', () => {
  function repoWithRemote() {
    const remote = mkdtempSync(join(tmpdir(), 'gbp-remote-'));
    git(remote, 'init', '-q', '--bare', '-b', 'main');
    const dir = newRepo();
    commit(dir, 'README.md', '# test\n', 'docs: add readme');
    git(dir, 'remote', 'add', 'origin', remote);
    git(dir, 'push', '-q', '-u', 'origin', 'main');
    return dir;
  }

  test('fails outside a repository', () => {
    assert.equal(runIn(PREFLIGHT, [], mkdtempSync(join(tmpdir(), 'gbp-empty-'))).code, 2);
  });

  test('a clean topic branch passes and lists its commits', () => {
    const dir = repoWithRemote();
    git(dir, 'switch', '-q', '-c', 'feat/x');
    commit(dir, 'a.txt', 'a\n', 'feat: add a');
    const { code, out } = runIn(PREFLIGHT, ['--json'], dir);
    const report = JSON.parse(out);
    assert.equal(code, 0);
    assert.equal(report.comparedWith, 'origin/main');
    assert.equal(report.commits.length, 1);
    assert.ok(report.warnings.some((w) => /no upstream/.test(w)));
  });

  test('flags secrets, unfinished commits, and pushes to main', () => {
    const dir = repoWithRemote();
    commit(dir, '.env', 'TOKEN=abc\n', 'fixup! docs: add readme');
    const report = JSON.parse(runIn(PREFLIGHT, ['--json'], dir).out);
    assert.equal(report.ok, false);
    assert.ok(report.blockers.some((b) => /\.env/.test(b)));
    assert.ok(report.warnings.some((w) => /unfinished/.test(w)));
    assert.ok(report.warnings.some((w) => /directly to "main"/.test(w)));
  });

  test('.env.example is not treated as a secret', () => {
    const dir = repoWithRemote();
    git(dir, 'switch', '-q', '-c', 'feat/env');
    commit(dir, '.env.example', 'TOKEN=\n', 'docs: add env example');
    assert.equal(JSON.parse(runIn(PREFLIGHT, ['--json'], dir).out).ok, true);
  });

  test('a diverged branch is a blocker', () => {
    const dir = repoWithRemote();
    const other = mkdtempSync(join(tmpdir(), 'gbp-clone-'));
    git(other, 'clone', '-q', git(dir, 'remote', 'get-url', 'origin'), '.');
    commit(other, 'b.txt', 'b\n', 'feat: add b');
    git(other, 'push', '-q');
    commit(dir, 'c.txt', 'c\n', 'feat: add c');
    git(dir, 'fetch', '-q');
    const { code, out } = runIn(PREFLIGHT, ['--json'], dir);
    assert.equal(code, 1);
    assert.ok(JSON.parse(out).blockers.some((b) => /diverged/.test(b)));
  });

  test('detached HEAD is a blocker', () => {
    const dir = repoWithRemote();
    git(dir, 'switch', '-q', '--detach');
    assert.equal(runIn(PREFLIGHT, [], dir).code, 1);
  });
});

describe('next-version.mjs', () => {
  function versioned(tag, messages) {
    const dir = newRepo();
    commit(dir, 'f.txt', '0\n', 'chore: init');
    if (tag) git(dir, 'tag', '-a', tag, '-m', tag);
    messages.forEach((message, index) => commit(dir, 'f.txt', `${index + 1}\n`, message));
    return dir;
  }
  const next = (dir, args = []) => JSON.parse(runIn(NEXT_VERSION, ['--json', ...args], dir).out);

  test('feat bumps minor, fix bumps patch, breaking bumps major', () => {
    assert.equal(next(versioned('v1.4.2', ['fix: a', 'feat: b'])).nextTag, 'v1.5.0');
    assert.equal(next(versioned('v1.4.2', ['fix: a', 'perf: b'])).nextTag, 'v1.4.3');
    assert.equal(next(versioned('v1.4.2', ['feat!: drop x'])).nextTag, 'v2.0.0');
    assert.equal(next(versioned('v1.4.2', ['fix: a\n\nBREAKING CHANGE: b'])).nextTag, 'v2.0.0');
  });

  test('0.x versions shift bumps down one level', () => {
    assert.equal(next(versioned('v0.8.1', ['feat!: remove api'])).nextTag, 'v0.9.0');
    assert.equal(next(versioned('v0.8.1', ['feat: add api'])).nextTag, 'v0.8.2');
  });

  test('nothing releasable exits 1', () => {
    const dir = versioned('v1.0.0', ['docs: a', 'chore: b']);
    assert.equal(runIn(NEXT_VERSION, [], dir).code, 1);
  });

  test('pre-releases count up and finalize', () => {
    assert.equal(next(versioned('v1.4.2', ['feat: a']), ['--pre', 'rc']).nextTag, 'v1.5.0-rc.1');
    assert.equal(next(versioned('v1.5.0-rc.1', ['fix: a']), ['--pre', 'rc']).nextTag, 'v1.5.0-rc.2');
    assert.equal(next(versioned('v1.5.0-rc.2', ['fix: a'])).nextTag, 'v1.5.0');
  });

  test('keeps the tag prefix style and reports unconventional commits', () => {
    const result = next(versioned('2.0.0', ['fix: a', 'Update readme']));
    assert.equal(result.nextTag, '2.0.1');
    assert.equal(result.unconventional.length, 1);
  });

  test('no tags starts from 0.0.0', () => {
    assert.equal(next(versioned(null, ['feat: first'])).nextTag, 'v0.0.1');
  });

  test('an unknown --from ref is a usage error', () => {
    assert.equal(runIn(NEXT_VERSION, ['--from', 'v9.9.9'], versioned('v1.0.0', ['fix: a'])).code, 2);
  });
});
