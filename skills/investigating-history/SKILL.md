---
name: investigating-history
description: Answers questions about a codebase's past with git log, blame, pickaxe search, range comparisons and git bisect, such as when and why a line changed, who introduced a bug, which commit broke a test, what changed between two releases, or whether a fix is in a branch. Use when the user asks who changed something, why code looks the way it does, when a bug was introduced, to bisect a regression, compare branches or tags, find a deleted file or function, or check if a commit is included in a release.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Investigating history

History answers "why", which the code alone cannot. The goal is usually a commit, and through
it the pull request, issue and discussion that explain a decision.

## Pick the tool

| Question | Command |
| --- | --- |
| Who last changed these lines, and in which commit? | `git blame -w -C -L 40,60 -- path/file` |
| When did this string appear or disappear? | `git log -S 'retryLimit' --oneline -- path/` |
| When did lines matching a regex change? | `git log -G 'retry(Limit\|Count)' --oneline` |
| How did this function evolve? | `git log -L :parseAmount:src/money.ts` |
| History of a file, across renames | `git log --follow --oneline -- path/file` |
| Where did a deleted file go? | `git log --diff-filter=D --oneline -- '**/name.ts'`, then `git show <sha>^:path` |
| What changed between two releases? | `git log --oneline v1.4.0..v1.5.0` and `git diff --stat v1.4.0 v1.5.0` |
| What is on this branch but not on main? | `git log --oneline main..feature` |
| Is this commit in that branch or release? | `git merge-base --is-ancestor <sha> v1.5.0 && echo yes`; `git tag --contains <sha>` |
| Was this fix cherry-picked under a different hash? | `git log --cherry-mark --oneline main...release/1.4`, or search `-x` lines: `git log --grep='cherry picked from commit <sha>'` |
| Which commit broke this? | `git bisect` (below) |
| Which PR introduced a commit? | `gh pr list --search <sha> --state merged`, or `glab mr list --search <sha>` |
| Commits by message or author | `git log --grep='PROJ-123' -i`, `git log --author='alice' --since='2 weeks ago'` |

Two dots versus three: `git log A..B` lists commits in B not in A. `git diff A...B` shows what B
changed since it diverged from A, which is what a pull request shows; `git diff A..B` compares
the two tips directly and includes A's newer changes reversed.

## Blame that finds the real author

Plain blame often lands on formatting commits and moves.

```bash
git blame -w -C -C -M -L 40,60 -- src/money.ts    # ignore whitespace, follow moves and copies
git blame --ignore-revs-file .git-blame-ignore-revs -- src/money.ts
```

Commit a `.git-blame-ignore-revs` file listing bulk-formatting commits (one full SHA per line,
with a comment) and set `git config blame.ignoreRevsFile .git-blame-ignore-revs`; GitHub's blame
view honors it automatically.

To go further back than the blamed commit: `git blame <sha>^ -L 40,60 -- src/money.ts`.

## Bisect

Binary search through history for the commit that introduced a behavior. With N commits it needs
about log2(N) tests: 1,000 commits take 10 steps.

1. **Find a good and a bad commit.** Bad is usually `HEAD`. Good is a tag or commit known to
   work; verify it really works before starting.
2. **Write a test command** that exits 0 when good, 1 to 124 or 126 to 127 when bad, and 125
   when the commit cannot be tested (build broken for unrelated reasons). A focused test is
   faster and more reliable than the full suite.
3. **Run it automatically:**

   ```bash
   git status --short                          # must be clean; bisect checks out commits
   git bisect start HEAD v1.4.0                # bad first, then good
   git bisect run sh -c 'npm ci --silent && npx vitest run test/limits.test.ts'
   git bisect log > /tmp/bisect.log            # keep the record
   git bisect reset                            # back to where you started
   ```

   When the test file itself is new (not in older commits), keep a copy outside the repository
   and run that copy in each step.
4. **Read the result.** `git show <first-bad-sha>`, then find its pull request for context.

Useful variations:

- `git bisect skip` for a commit that cannot be tested; `git bisect run` does it on exit 125.
- `git bisect start --first-parent` tests only the merge commits on main, so the answer is a
  pull request rather than a commit inside one.
- `git bisect start --term-old=fast --term-new=slow` when hunting a change rather than a bug
  (performance, output differences).
- git 2.56 or later: `git bisect run --reset-when-found=found` ends the session with the culprit
  checked out.

## Explaining "why"

1. Find the commit (`blame`, `log -S`, `log -L`).
2. Read the full message: `git show --stat <sha>`.
3. Find the pull request and its discussion (`gh pr list --search <sha> --state merged` or the
   "Merge pull request #N" / `(#N)` in the subject), and the linked issue.
4. Report: the commit, the PR, the stated reason, and anything in the discussion that the
   current code depends on. Say so plainly when history does not explain it.

## Rules

- **Blame is for finding context, not people.** Report commits and pull requests; leave out
  judgments about who made a mistake.
- **Bisect needs a clean tree** and ends with `git bisect reset`. If interrupted, `git bisect
  reset` restores the original branch.
- **Shallow clones hide history.** `git rev-parse --is-shallow-repository` returning `true`
  (common in CI) means older commits are missing: `git fetch --unshallow`.
- **Squash merges compress history.** On squash-merging repositories the trail inside a feature
  lives in the pull request, not in git.
