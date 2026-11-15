---
name: making-atomic-commits
description: Splits working-tree changes into small, self-contained commits, staging by file or by hunk without interactive prompts and keeping unrelated, generated or secret files out. Use when the user asks to commit a messy or large set of changes, separate or split changes into several commits, stage only part of a file, use git add -p, decide what belongs in one commit, or commit only some files.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Making atomic commits

An atomic commit holds one logical change that builds and passes tests on its own. Such commits
can be reviewed in isolation, reverted without collateral damage, cherry-picked to a release
branch, and located by `git bisect`.

## Workflow

Copy this checklist and tick each item as it is completed:

```
- [ ] 1. Inventory every change, including untracked files
- [ ] 2. Group the changes and agree the plan
- [ ] 3. Stage one group
- [ ] 4. Verify the staged content
- [ ] 5. Commit, then repeat from 3
- [ ] 6. Confirm nothing is left behind
```

1. **Inventory.** Read everything before staging anything:

   ```bash
   git status --short
   git diff --stat && git diff
   git diff --staged
   ```

   For each untracked file decide: belongs in a commit, should be ignored (build output, editor
   files, dependencies), or must never be committed (`.env`, keys, dumps). Report the last kind
   to the user instead of staging it.
2. **Group.** Sort the hunks into logical changes and show the user the plan when there is more
   than one group. Order them so every commit builds:

   | Order | Group | Why separate |
   | --- | --- | --- |
   | 1 | Renames and moves, with no content edits | Git detects a rename only while the content stays similar |
   | 2 | Formatting and lint-only changes | Hides nothing inside a noisy diff |
   | 3 | Refactoring that prepares the change | Reviewable as "no behavior change" |
   | 4 | The behavior change, with its tests and docs | Tests prove the change in the same commit |
   | 5 | Dependency updates, manifest and lockfile together | Easy to revert or bisect |

3. **Stage one group.** Name paths explicitly:

   ```bash
   git add -- src/retry.ts test/retry.test.ts
   ```

   When one file holds hunks for two groups, stage part of it without the interactive prompt:

   ```bash
   git diff -- src/client.ts > /tmp/client.patch
   # Edit /tmp/client.patch: delete the hunks (from "@@" to the next "@@") that belong to
   # another group. Keep the "diff --git", "---" and "+++" header lines.
   git apply --cached --recount /tmp/client.patch
   ```

   More recipes (new files, unstaging, deletions, answering `git add -p` from a pipe) are in
   [references/staging-recipes.md](references/staging-recipes.md).
4. **Verify.** `git diff --staged` must show this group and nothing else. To build and test
   exactly what will be committed, hide the rest first:

   ```bash
   git stash push --keep-index --include-untracked -m "atomic-check"
   # run the build and tests here
   git stash pop
   ```

   Skip this round trip when a new file is only partly staged or the build rewrites tracked
   files: the pop then conflicts. The reference above has a recipe that exports the staged
   content to a scratch directory instead.
5. **Commit** with a message for this one change, then return to step 3.
6. **Finish.** `git status --short` shows only files that are intentionally left out, and
   `git log --oneline -n <count>` reads as a sequence of complete steps.

## Rules

- **No `git add -A`, `git add .` or `git commit -a` before reading `git status`.** These sweep
  in secrets, build output and half-finished experiments.
- **Do not split below the point where a commit stops building.** A commit that adds a call to a
  function introduced in the next commit breaks bisect. When two changes cannot stand alone,
  they are one commit.
- **A bug fix found on the way is its own commit**, placed before the feature that depends on it
  so it can be backported alone.
- **Generated files** (lockfiles, snapshots, compiled assets the repo tracks) go in the same
  commit as the source change that produced them. Regenerate them; do not edit them by hand.
- **Leave unrelated working-tree changes alone.** If the user has other work in progress, stage
  around it rather than stashing or discarding it without asking.

## Sizing

A useful test: can the subject line describe the commit without "and"? If not, split. A commit
that touches 30 files for one mechanical rename is fine; a commit that touches 3 files for two
purposes is not.

## Already committed?

- Last commit, not pushed, needs splitting: `git reset --mixed HEAD~1` returns its changes to
  the working tree; then follow the workflow above.
- An older commit, or anything already pushed, means rewriting history. Get the user's
  agreement first and use a history-rewriting workflow (`git rebase -i` with `edit`, or
  `git history split` on git 2.54 or later).
