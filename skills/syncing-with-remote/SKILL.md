---
name: syncing-with-remote
description: Brings a local branch up to date with its remote or with the main branch using fetch, fast-forward pulls, rebase or merge, without losing local work. Use when the user asks to pull, fetch, update or sync a branch, rebase onto main, get the latest changes, fix "your branch is behind" or "have diverged", or keep a feature branch current while it is under review.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Syncing with the remote

Fetch first, look, then choose how to integrate. `git pull` is a fetch plus a merge or rebase
chosen by configuration, so running it blind means not knowing which of the two will happen.

## Workflow

1. **Protect local work.** `git status --short`. With uncommitted changes, commit them or set
   them aside (`git stash push -u -m "before sync"`); a rebase refuses to start on a dirty tree
   and a merge can tangle the two.
2. **Fetch and look.**

   ```bash
   git fetch --prune origin
   git status -sb                                        # ahead / behind counts
   git log --oneline --graph --left-right HEAD...@{u}    # "<" local only, ">" remote only
   ```

3. **Integrate** according to the table.
4. **Verify.** Build and run the tests. Integration can succeed textually and still break the
   code when two changes disagree in meaning.

## Choosing how to integrate

| State | Branch | Command |
| --- | --- | --- |
| Behind only | Any | `git merge --ff-only @{u}` (same as `git pull --ff-only`) |
| Ahead only | Any | Nothing to integrate; push when ready |
| Diverged | Only the user works on it | `git rebase @{u}` (same as `git pull --rebase`) |
| Diverged | Shared with others | `git merge @{u}` (same as `git pull --no-rebase`) |

A rebase rewrites the local commits, so it suits commits nobody else has. On a shared branch it
would rewrite other people's base and force everyone to repair their clones.

## Updating a feature branch from main

Check the team convention first (`CONTRIBUTING.md`, or how merged pull requests look in
`git log --oneline --graph -20 origin/main`).

**Rebase** gives a linear branch that reads as if it started from today's main:

```bash
git fetch origin
git rebase origin/main
git push --force-with-lease --force-if-includes    # the branch was rewritten
```

**Merge** keeps existing hashes, which matters once reviewers have commented on commits or
when someone else has the branch checked out:

```bash
git fetch origin
git merge origin/main
git push
```

Default: rebase a private branch before review starts; merge once the branch is shared or under
active review, unless the repository requires linear history. Either way, update when it is
needed (conflicts, a required up-to-date check, a dependency on new main) rather than on every
new commit to main: each update reruns CI and, with rebase, discards review context.

On the host: `gh pr update-branch <number>` (add `--rebase` to rebase) or the "Update branch"
button on GitHub; `glab mr rebase <id>` or the `/rebase` quick action on GitLab.

## Useful variations

```bash
git fetch origin main:main            # fast-forward local main without switching to it
git pull --rebase --autostash         # stash, rebase, unstash in one step
git rebase --update-refs origin/main  # also move stacked branches that point into this one (git 2.38+)
git rebase --onto origin/main old-base   # the branch was based on another branch that has since been squash-merged
```

`git fetch origin main:main` fails when `main` is checked out or cannot fast-forward, which is
the safe behavior.

## When it goes wrong

- **Conflicts** stop the rebase or merge. Resolve them file by file, `git add`, then
  `git rebase --continue` or `git merge --continue`. To back out: `git rebase --abort` or
  `git merge --abort` returns to the state before the command.
- **Finished but wrong** (tests fail, commits missing): `git reset --hard ORIG_HEAD` restores
  the branch tip from before the last rebase or merge. Confirm with the user first; it discards
  uncommitted changes.
- **`fatal: Need to specify how to reconcile divergent branches`**: git will not guess. Pick a
  row from the table above for this run, and offer the configuration below.
- **`fatal: refusing to merge unrelated histories`**: the two branches share no commits, usually
  because the remote was initialized with a README. For a new repository, rebase the local
  commits onto the remote branch: `git rebase origin/main`.

## Configuration worth offering

```bash
git config --global pull.ff only          # plain "git pull" only fast-forwards, and says so when it cannot
git config --global fetch.prune true      # drop remote-tracking branches deleted on the server
git config --global rebase.autoStash true # stash and restore around every rebase
```

`pull.rebase true` is the alternative to `pull.ff only` for people who always rebase their own
branches. These are the user's global settings: propose them, do not set them unasked.

## Rules

- Never rebase `main`, release branches, or any branch others pull from.
- Do not stack "Merge branch 'main' into feature" commits daily; they bury the branch's own
  changes. Update when there is a reason.
- After a rebase, compare before and after when the result matters:
  `git range-diff ORIG_HEAD...HEAD` shows which commits changed and how.
