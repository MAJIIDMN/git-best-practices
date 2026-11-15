# Recovering lost work

Git rarely deletes objects immediately. Unreachable objects survive until garbage collection
prunes them (reflog entries expire after 90 days, unreachable ones after 30, loose objects after
two weeks by default). Do not run `git gc` or `git prune` while recovering.

## A commit or branch

```bash
git reflog                               # every HEAD movement
git reflog show --date=iso <branch>      # a branch's movements with timestamps
git log -g --grep="part of the message"  # search reflog entries by commit message
git branch recovered <sha>
```

A branch deleted with `git branch -D` prints its last sha (`Deleted branch x (was 1a2b3c4)`);
`git branch x 1a2b3c4` restores it.

A branch deleted on the host: GitHub shows a "Restore branch" button on its closed pull
request; GitLab and others need the sha from the pull request page or from any clone.

## A dropped or cleared stash

```bash
git fsck --no-reflog --unreachable | awk '/commit/ {print $3}' \
  | xargs git log --no-walk --format='%h %cd %s' --date=iso | grep -i 'WIP on\|On '
git stash apply <sha>
```

Stash commits have subjects starting with `WIP on <branch>` or `On <branch>: <message>`.

## Staged but never committed

`git add` writes a blob, so content that was staged and then lost (for example by
`git reset --hard`) still exists as an unreachable blob:

```bash
git fsck --lost-found                    # writes dangling blobs to .git/lost-found/other/
grep -rl "a line you remember" .git/lost-found/other/
```

File names are not stored with blobs; identify files by content.

## Never staged

Changes that were never added to the index are not in git at all. Look at editor local history
(VS Code Timeline, JetBrains Local History), backups, or the terminal scrollback of a previous
`git diff`.

## After a bad force push

- The overwritten commits still exist in the clone of whoever pushed them last; their reflog
  for the remote-tracking branch (`git reflog show origin/<branch>`) has the old tip.
- GitHub keeps the old tip visible in the pull request timeline ("force-pushed from abc to def")
  and the Activity view of the repository; `git fetch origin <old-sha>` often still works.
- Restore with `git push --force-with-lease=<branch>:<current-bad-sha> origin <old-sha>:refs/heads/<branch>`,
  after agreeing with whoever else uses the branch.

## Make recovery easier next time

```bash
git config --global gc.reflogExpire 180.days
git config --global gc.reflogExpireUnreachable 90.days
```
