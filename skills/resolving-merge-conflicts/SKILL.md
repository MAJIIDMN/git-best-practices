---
name: resolving-merge-conflicts
description: Resolves merge, rebase, cherry-pick, revert and stash conflicts by reading both sides, combining their intent, and verifying the result before continuing. Use when the user reports a merge conflict, conflict markers in a file, "CONFLICT (content)", a paused rebase or cherry-pick, a pull request that cannot merge because of conflicts, a conflicted lockfile, or asks to abort or redo a merge.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Resolving merge conflicts

A conflict means two changes touched the same lines and git will not guess which wins. The job
is to produce the content that satisfies the intent of both changes, which requires knowing
what each side was trying to do.

## Workflow

Copy this checklist and tick each item as it is completed:

```
- [ ] 1. Identify the operation and which side is which
- [ ] 2. List the conflicted files
- [ ] 3. Understand both changes, per file
- [ ] 4. Resolve and stage each file
- [ ] 5. Check no markers remain; build and test
- [ ] 6. Continue the operation
- [ ] 7. Report what was resolved and how
```

1. **Identify the operation.** `git status` names it (merge, rebase, cherry-pick, revert) and
   prints the continue and abort commands. Then fix the meaning of the two sides:

   | Operation | `ours` (HEAD, `<<<<<<<`) | `theirs` (`>>>>>>>`) |
   | --- | --- | --- |
   | `git merge X` | The current branch | Branch X being merged in |
   | `git rebase X` | X plus the commits already replayed | **The user's own commit** being replayed |
   | `git cherry-pick C` / `git revert C` | The current branch | Commit C (or its reverse) |
   | `git stash pop` | The current working tree's base | The stashed changes |

   During a rebase the sides are swapped compared to a merge. Choosing "ours" there throws away
   the user's work.
2. **List the files.** `git diff --name-only --diff-filter=U`. In `git status --short`: `UU`
   both modified, `AA` both added, `DU`/`UD` deleted on one side and modified on the other.
3. **Understand both changes.**

   ```bash
   git diff                                   # combined diff of the conflicted regions
   git log --merge --oneline -- path/file     # commits from both sides touching this file (merge only)
   git show :1:path/file                      # common ancestor
   git show :2:path/file                      # ours
   git show :3:path/file                      # theirs
   ```

   Seeing the common ancestor inside the markers makes most conflicts obvious:

   ```bash
   git checkout --conflict=zdiff3 -- path/file   # rewrite the markers with a "|||||||" base section
   ```

   (`zdiff3` needs git 2.35; use `diff3` on older versions. To make it permanent:
   `git config --global merge.conflictStyle zdiff3`.)
4. **Resolve.** Edit the file so it contains the right final content and no markers, then
   `git add path/file`. Usually that means keeping both changes; sometimes one side supersedes
   the other. See the special cases below for files that must not be edited by hand.
5. **Check.**

   ```bash
   git diff --check            # leftover markers in files not staged yet
   git diff --cached --check   # leftover markers in files already staged with git add
   ```

   Both are needed: once a file is staged, plain `git diff --check` no longer sees it.

   Then build and run the tests. Git can merge two changes cleanly that are wrong together (one
   side renames a function, the other adds a call to the old name), so a clean merge is not a
   correct merge.
6. **Continue.** Editors cannot open in a non-interactive session, so keep the default message:

   ```bash
   GIT_EDITOR=true git merge --continue          # or: git rebase --continue
                                                 #     git cherry-pick --continue
                                                 #     git revert --continue
   ```

   A rebase stops again at each later commit that conflicts; repeat from step 2.
7. **Report.** Tell the user which files conflicted and, wherever a judgment call was made,
   what was kept and why. Conflicts resolved silently are where bugs hide.

## Special cases

| File | Resolution |
| --- | --- |
| Lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `Cargo.lock`, `poetry.lock`, `go.sum`) | Never hand-merge. Resolve the manifest first, take one side of the lockfile (`git checkout --theirs -- <lockfile>`), then regenerate with the package manager (`npm install`, `pnpm install`, `cargo build`, and so on) and `git add` |
| Generated files (compiled assets, snapshots, API clients, migrations state) | Resolve the sources, regenerate, `git add` |
| Binary files | Pick a side: `git checkout --ours -- file` or `--theirs`, then `git add` |
| Deleted on one side, modified on the other | Decide whether the deletion stands: `git rm file`, or keep it with `git add file`. Check whether the modification must move to wherever the code went |
| Both added the same path (`AA`) | Usually two different files that need different names, or one that supersedes the other |
| Renamed on one side, edited on the other | Git normally follows the rename; if not, apply the edit to the new path |

## Backing out

```bash
git merge --abort          # or rebase / cherry-pick / revert --abort: back to before the operation
git checkout -m -- file    # redo one file: discard the resolution, restore the conflict markers
git rebase --skip          # drop the commit being replayed (only when it is truly obsolete)
```

After the operation has finished, `git reset --hard ORIG_HEAD` undoes a merge or rebase.
It discards uncommitted changes, so confirm with the user first.

## Rules

- **Do not pick a whole side to make the conflict go away.** `-X ours`, `-X theirs`, and
  `git checkout --ours .` across source files silently delete someone's change. Use whole-side
  resolution only for the special cases above, or when the user says one side wins.
- **Ask when intent is unclear.** If both sides changed the same logic differently and nothing
  in the commit messages or pull requests says which is right, show the user both versions.
- **Many commits conflicting in one rebase**: abort, and either squash the branch's commits
  first (one conflict resolution instead of many) or merge instead of rebasing.
- **The same conflict keeps returning** (long-lived branch, repeated rebases): enable
  `git config rerere.enabled true` so git replays recorded resolutions.
- **A pull request shows conflicts on the host**: resolve locally by updating the branch from
  its base, then push. The host's web editor is fine for one or two trivial hunks only, because
  nothing can be built or tested there.
- git 2.56 or later: `git add --resolved` stages every resolved path and refuses if any still
  contains markers.
