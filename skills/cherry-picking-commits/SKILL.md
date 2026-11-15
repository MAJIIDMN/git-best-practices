---
name: cherry-picking-commits
description: Copies specific commits between branches with git cherry-pick, mainly to backport fixes to release or maintenance branches and to rescue commits made on the wrong branch, recording the source and avoiding duplicate or conflicting history. Use when the user asks to cherry-pick, backport, port a fix to a release branch, apply a hotfix to an older version, move a commit to another branch, or copy a commit from a pull request.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Cherry-picking commits

`git cherry-pick` re-applies the changes of a commit as a new commit with a new hash. It is the
right tool for **backports** (a fix that landed on main, needed on `release/1.4`) and for moving
a few commits. It is the wrong tool for routinely syncing branches; merge them instead, or the
same change ends up twice with different hashes and conflicts later.

## Direction: upstream first

Fixes land on the default branch first, through the normal pull request, and are then picked
onto release branches. Fixing a release branch first and forgetting main means the next release
ships the bug again.

## Backport workflow

```bash
git fetch origin
git switch -c backport/1.4/fix-invoice-rounding --no-track origin/release/1.4
git cherry-pick -x <sha-on-main>                # -x appends "(cherry picked from commit <sha>)"
# run the tests for the release branch
git push -u origin HEAD
gh pr create --base release/1.4 \
  --title "[1.4] fix(billing): round invoice totals once (#231)" \
  --body "Backport of #231 (<sha-on-main>) to release/1.4."
```

- **`-x` every time** for backports to public branches: it records where the change came from,
  which makes "is this fix in 1.4?" answerable later.
- **Through a pull request** when the release branch is protected, so CI runs on the release
  branch's own dependencies and code.
- **Squash-merged PR**: pick the single squash commit on main.
- **Merge-commit PR**: pick the merge with its mainline, `git cherry-pick -x -m 1 <merge-sha>`,
  or pick the PR's individual commits in order, `git cherry-pick -x <first>^..<last>`.
- Several commits: list them oldest first, or use a range `A^..B` (includes A).

Many projects automate this with a label (`backport release/1.4`) and a bot or workflow that
opens the backport PR; check for one before doing it by hand.

## Moving commits to the right branch

```bash
git switch correct-branch
git cherry-pick <sha1> <sha2>
git switch wrong-branch
git reset --keep HEAD~2              # only if those commits were not pushed; otherwise revert them
```

When the commits are the tip of the wrong branch and the right branch does not exist yet,
`git switch -c right-branch` followed by resetting the wrong one is simpler than picking.

## Conflicts

The release branch differs from main, so conflicts are normal. Resolve them for the release
branch's code (not by copying main's version of the file), then:

```bash
git add <files>
GIT_EDITOR=true git cherry-pick --continue
```

`git cherry-pick --abort` returns to the state before the pick, `--skip` drops the current
commit in a series. A conflict that requires porting other commits first means the fix depends
on them: find them (`git log main -- <file>`), and decide with the user whether they also belong
on the release branch.

## Useful options

| Option | Effect |
| --- | --- |
| `-x` | Record the source commit in the message |
| `-n`, `--no-commit` | Apply the changes without committing, to combine several picks into one commit |
| `-m 1` | Pick a merge commit relative to its first parent |
| `-s` | Add `Signed-off-by` (DCO projects) |
| `--empty=drop` | Drop picks that turn out to be already applied (git 2.45+) |
| `-e` | Edit the message (needs an editor; prefer amending with `-F` afterwards) |

## Rules

- **Check the fix is not already there** under another hash before picking:
  `git log --oneline --grep='cherry picked from commit <sha>' origin/release/1.4`, or
  `git cherry -v origin/release/1.4 <sha> <sha>^` (checks just that commit; a `-` prefix means
  an equivalent patch is already on the release branch, `+` means it is not).
- **Do not cherry-pick between branches that will later be merged into each other** (feature
  into main, and main into the same feature). Merge instead.
- **Keep the original message** and add a short note on what differed in the backport when the
  code had to change.
- **Test on the target branch.** A clean pick is not proof; the surrounding code differs.
