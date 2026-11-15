---
name: undoing-changes
description: Undoes git mistakes and rolls back changes at every stage, from unstaged edits and staged files to local commits, pushed commits, merged pull requests and bad releases, choosing between restore, reset, revert and reflog, and recovers lost commits or deleted branches. Use when the user asks to undo, roll back, rollback, revert, discard, unstage, uncommit or reset something, back out a merge or deploy, or recover lost work.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Undoing changes

Two questions decide the right command: **where does the change live** (working tree, index,
local commit, pushed commit) and **has anyone else got it**. Changes others have are undone with
a new commit (`git revert`); changes only the user has can be removed outright.

## Before anything destructive

`git reset --hard`, `git clean`, `git restore` on a modified file, `git branch -D`,
`git stash drop` and force pushes destroy data. Committed work can almost always be recovered
from the reflog; **uncommitted work cannot**. So:

1. `git status --short` to see what is uncommitted.
2. Make a safety net: `git branch backup/<branch>-before-undo` for commits,
   `git stash push -u -m "before undo"` for uncommitted changes.
3. Tell the user exactly what will be lost, and wait for a yes.

## Pick the command

| Situation | Command | Notes |
| --- | --- | --- |
| Discard unstaged edits in a file | `git restore -- <file>` | Unrecoverable |
| Unstage a file, keep the edits | `git restore --staged -- <file>` | Safe |
| Discard all uncommitted changes | `git stash push -u -m "discarded"` | Recoverable; prefer this to `git reset --hard` plus `git clean -fd` |
| Remove untracked files | `git clean -nd`, then `git clean -fd` | `-n` previews. Add `-x` only to delete ignored files too |
| Fix the last commit (not pushed) | `git commit --amend` | Rewrites the commit |
| Undo the last commit, keep changes staged | `git reset --soft HEAD~1` | Not pushed |
| Undo the last commit, keep changes unstaged | `git reset HEAD~1` | Not pushed |
| Throw away the last N local commits | `git reset --hard HEAD~N` | After a backup branch |
| Undo a commit that is pushed to a shared branch | `git revert <sha>` | Adds a commit; history stays intact |
| Undo several pushed commits | `git revert --no-commit <oldest>^..<newest>`, then commit | One revert commit for the range |
| Undo a merge commit or merged pull request | `git revert -m 1 <merge-sha>` | See below |
| Undo a pushed commit on the user's own branch | Reset, then `git push --force-with-lease --force-if-includes` | Never on shared branches |
| Committed to the wrong branch (not pushed) | `git switch -c <right-branch>`, then reset the wrong one | Below |
| Stop tracking a file that should be ignored | `git rm --cached <file>` and add it to `.gitignore` | The file stays on disk |
| Undo a rebase, reset, amend or bad merge | `git reset --hard ORIG_HEAD` or a reflog entry | Below |
| Bring back a deleted branch or lost commit | `git branch <name> <sha>` from `git reflog` | Below |
| Get one file back from an older commit | `git restore --source=<sha> -- <file>` | Then commit |
| Abandon an operation in progress | `git merge --abort`, `git rebase --abort`, `git cherry-pick --abort`, `git revert --abort` | Back to the pre-operation state |

## `reset` modes

| Mode | Branch pointer | Index | Working tree |
| --- | --- | --- | --- |
| `--soft` | Moves | Unchanged | Unchanged |
| `--mixed` (default) | Moves | Reset | Unchanged |
| `--hard` | Moves | Reset | Reset; uncommitted changes are lost |
| `--keep` | Moves | Reset | Reset, but refuses if it would overwrite local changes |

Prefer `--keep` to `--hard` when local changes may exist.

## Reverting pushed work

```bash
git revert --no-edit <sha>            # one commit
git revert -m 1 --no-edit <merge-sha> # a merge commit: keep parent 1 (the branch merged into)
```

- **Squash-merged pull request**: it is a single ordinary commit; plain `git revert <sha>`.
- **Merge-commit pull request**: `-m 1`. Check the parents with `git show --no-patch --format='%P' <merge-sha>`.
- **On the host**: the pull request page has a Revert button on GitHub and GitLab that opens a
  new pull request containing the revert. Use that path when the branch is protected.
- **Re-landing later**: after reverting a merge, git still considers the original commits
  merged, so merging the branch again brings nothing back. Revert the revert
  (`git revert <revert-sha>`) and add the fix on top.
- Write why in the revert message. "Reverts X" with no reason helps nobody at 3 a.m.

Rolling back a release or deployment has more moving parts (redeploying the previous build,
database migrations, hotfix versus revert): see
[references/rolling-back-releases.md](references/rolling-back-releases.md).

## Recovering with the reflog

Git records every position of `HEAD` and of each branch for about 90 days.

```bash
git reflog -20                           # HEAD@{0} is now, HEAD@{1} one step ago ...
git reflog show <branch>                 # one branch's history
git reset --hard HEAD@{3}                # put the current branch back to that state
git branch recovered <sha>               # or just name the lost commit, changing nothing else
```

`ORIG_HEAD` holds the tip from before the last reset, rebase or merge, which makes
`git reset --hard ORIG_HEAD` the quick undo for those. Prefer `git branch recovered <sha>` when
unsure: it adds a name and moves nothing.

Dropped stashes, staged-but-never-committed files, and commits with no reflog entry can still be
found for a while: see [references/recovering-lost-work.md](references/recovering-lost-work.md).

## Committed to the wrong branch

```bash
git switch -c fix/right-branch           # new branch at the current commit, commits included
git switch main
git reset --keep origin/main             # put the wrong branch back where the remote is
```

If the commits belong on an existing branch instead: switch to it, `git cherry-pick <sha>...`,
then reset the wrong branch the same way.

## Rules

- **Shared history is append-only.** On `main`, release branches, and anything others have
  pulled, use `git revert`. A reset plus force push there removes commits from under everyone
  else and usually comes back with the next person's push anyway.
- **Do not use `git checkout <sha> .` or `git checkout -- <file>` for undoing**; `git restore`
  and `git switch` do one job each and are harder to misuse.
- **A secret that was pushed is not undone by any of this.** Revoke it first; removing it from
  history is a separate, coordinated rewrite.
- **Published tags stay.** If a release tag points at the wrong commit, publish a new version
  rather than moving the tag; consumers and caches already hold the old one.
