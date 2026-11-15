---
name: switching-context
description: Sets work in progress aside and juggles several tasks safely with git stash and git worktree, so an urgent fix, a review or a parallel agent can run without losing or mixing uncommitted changes. Use when the user needs to switch branches with uncommitted changes, stash or unstash work, recover a stash, review a PR without disturbing their work, work on two branches at once, or set up worktrees for parallel coding agents.
license: MIT
compatibility: Requires git 2.23 or later; worktree commands as used here need git 2.17 or later.
metadata:
  version: "0.1.0"
---

# Switching context

Uncommitted work is the only work git cannot recover. Choose the option that keeps it safest
for how long the interruption will last.

| Interruption | Use |
| --- | --- |
| Minutes, then back to the same branch | `git stash` |
| Hours or days, or the work is worth keeping | A WIP commit on the branch |
| Two branches needed at the same time (urgent fix, review, long build, parallel agents) | `git worktree` |

## Stash

```bash
git stash push -u -m "csv export: half-done parser"   # -u includes untracked files
git switch hotfix/... # do the other work
git switch -                                           # back
git stash pop                                          # reapply and drop the entry
```

- **Always name stashes** (`-m`). `stash@{3}: WIP on main: 1a2b3c4 ...` is unreadable a week
  later.
- **`-u`** matters: without it new files stay in the working tree and travel to the other
  branch.
- `git stash push -m "msg" -- path/a path/b` stashes only some files; `--staged` stashes only
  what is staged.
- `git stash list`, `git stash show -p stash@{1}` to inspect; `git stash apply stash@{1}` keeps
  the entry (safer when unsure), `git stash drop stash@{1}` removes it.
- A pop that conflicts keeps the stash entry. Resolve, `git add`, then `git stash drop`.
- Stash on the wrong branch: `git stash branch new-branch stash@{0}` creates a branch at the
  commit the stash was made from and applies it there, which avoids conflicts.
- Stashes are local only and easy to forget. Anything older than a day deserves a WIP commit or
  a branch.

Dropped a stash by mistake: the undoing-changes skill has the recovery recipe.

## WIP commit

```bash
git status --short                                                 # nothing secret or generated in the list?
git add -A && git commit -m "wip: csv export parser" --no-verify   # the user's own branch only
# later
git reset --soft HEAD~1      # back to uncommitted, staged
```

A WIP commit survives machine crashes, can be pushed as a backup to the user's own branch, and
shows up in `git log`. Squash or reset it before review. (`--no-verify` is acceptable here
because the commit is temporary and will be rewritten; mention it.)

## Worktrees

A worktree is a second working directory attached to the same repository: shared history,
objects and branches, separate files, index and checked-out branch. No stashing, no rebuild of
the main checkout, no mixing of changes.

```bash
git worktree add ../repo-hotfix -b hotfix/invoice-crash origin/main   # new branch from origin/main
git worktree add ../repo-review origin/feature-x                        # detached, for reading or testing
gh pr checkout 512 --detach   # inside a worktree: review a PR there

git worktree list
git worktree remove ../repo-hotfix         # refuses if it has uncommitted changes
git worktree prune                         # forget worktrees whose folders were deleted
```

- Put worktrees **outside** the main checkout (a sibling folder, or a dedicated
  `../repo.worktrees/` directory), so tools and globs do not pick them up. If they must live
  inside, add the folder to `.git/info/exclude`.
- **A branch can be checked out in only one worktree.** "fatal: 'main' is already used by
  worktree" means use a different branch or a detached checkout.
- Each worktree needs its own dependencies and build output (`npm ci` in the new folder), and
  untracked config like `.env` does not come along; copy what is needed.
- Deleting the folder by hand leaves stale metadata; use `git worktree remove`, or run
  `git worktree prune` afterwards.

## Parallel coding agents

Give each agent its own worktree and branch so they never edit the same files on disk or fight
over the index:

```bash
git fetch origin
for task in auth-refactor flaky-tests docs-update; do
  git worktree add "../repo.worktrees/$task" -b "agent/$task" origin/main
done
```

Each agent commits on its own branch and opens its own pull request. Clean up when done:
`git worktree remove ../repo.worktrees/<task>` and `git branch -d agent/<task>` after merge.
Agent tools that offer worktree isolation do the same thing; check their worktrees with
`git worktree list` before cleaning up by hand.

## Rules

- **Never switch branches with a dirty tree by forcing it** (`git switch -f`, `git checkout -f`
  discard changes). Stash, commit, or use a worktree.
- **Check `git stash list` before telling the user work is lost**; forgotten stashes are the
  most common "lost" work.
- **Do not leave stale worktrees with uncommitted work** when finishing a task; report them.
