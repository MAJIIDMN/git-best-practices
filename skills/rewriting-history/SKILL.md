---
name: rewriting-history
description: Cleans up commits before review or merge by squashing, rewording, reordering, splitting, dropping and fixing up commits with non-interactive rebase, autosquash and git history, while keeping a backup and never rewriting shared branches. Use when the user asks to squash commits, clean up history, reword an old commit message, combine fixup commits, remove a commit from a branch, split a commit, change commit author, or run git rebase -i.
license: MIT
compatibility: Requires git 2.26 or later; the git history command needs git 2.54 or later.
metadata:
  version: "0.1.0"
---

# Rewriting history

Rewriting replaces commits with new ones that have new hashes. It is a cleanup tool for commits
only the user has. On anything others have fetched, it breaks their clones.

## Before rewriting

```
- [ ] 1. The branch is the user's own, or everyone on it agreed
- [ ] 2. Working tree is clean (git status --short is empty)
- [ ] 3. Backup branch created
- [ ] 4. Base commit identified
```

```bash
git branch backup/$(git branch --show-current)-$(date +%Y%m%d%H%M)
git merge-base HEAD origin/main          # the base: commits after it are the branch's own
git log --oneline origin/main..HEAD      # the commits that may be rewritten
```

Never rewrite `main`, release branches, or tags that are published.

## Non-interactive rebase

`git rebase -i` opens an editor, which an agent session cannot drive. Supply the todo list
through `GIT_SEQUENCE_EDITOR` instead:

```bash
git log --reverse --format='pick %h %s' origin/main..HEAD > /tmp/todo.txt
# edit /tmp/todo.txt: change "pick" to squash / fixup / reword / drop / edit, reorder lines
GIT_SEQUENCE_EDITOR="cp /tmp/todo.txt" git rebase -i origin/main
```

| Todo word | Effect |
| --- | --- |
| `pick` | Keep the commit |
| `reword` | Keep, change the message (opens an editor: see below) |
| `squash` | Meld into the previous commit, combining messages |
| `fixup` | Meld into the previous commit, discarding this message |
| `fixup -C` | Meld, keeping this commit's message instead |
| `drop` | Remove the commit |
| `edit` | Stop after applying, to amend or split it |
| `exec <cmd>` | Run a command; a failure stops the rebase |

Messages for `reword` and `squash` open `GIT_EDITOR`. To keep messages unchanged, prefix the
rebase with `GIT_EDITOR=true`; to set a new message, use `edit` and then
`git commit --amend -F /tmp/msg.txt` followed by `git rebase --continue`.

Verify every commit still builds:

```bash
git rebase -x "npm test" origin/main     # runs the command after each commit
```

## Common recipes

**Squash the whole branch into one commit:**

```bash
git reset --soft $(git merge-base HEAD origin/main)
git commit -F /tmp/msg.txt
```

**Fixups during review**, folded in automatically before merge:

```bash
git commit --fixup=<sha>                 # creates "fixup! <subject of sha>"
GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash origin/main
```

**Reword the last commit:** `git commit --amend -F /tmp/msg.txt`.

**Fix the author of commits** (wrong email):

```bash
git rebase origin/main -x 'git commit --amend --no-edit --reset-author'
```

`--reset-author` uses the current `user.name` and `user.email`; set those first.

**Split a commit:** mark it `edit`, then when the rebase stops:

```bash
git reset HEAD~1        # the commit's changes return to the working tree
# stage and commit in pieces
git rebase --continue
```

## `git history` (git 2.54 or later, experimental)

Targeted rewrites with no todo list and no stateful rebase. It refuses histories with merge
commits and any operation that would conflict, so it fails safely.

```bash
git history reword <sha>                 # change a message (opens an editor)
git history split <sha>                  # pick hunks into a new parent commit (interactive)
git history fixup <sha>                  # fold the staged changes into <sha> (2.55+)
git history drop <sha>                   # remove a commit (2.56+)
```

Add `--dry-run` to print the ref updates without applying them. Descendant branches are updated
too (`--update-refs=head` limits it to the current branch).

## After rewriting

```bash
git range-diff backup/<name>...HEAD      # what changed, commit by commit
git diff backup/<name> HEAD              # must be empty for a pure squash or reorder
git push --force-with-lease --force-if-includes
```

When everything is confirmed, delete the backup: `git branch -D backup/<name>`.

## Stacked branches

`git rebase --update-refs` (or `git config rebase.updateRefs true`) moves every branch that
points into the rewritten range, so a stack of dependent branches stays intact.

## When to stop

- Conflicts in many commits: `git rebase --abort`, then squash first and rebase once.
- Reviewers have already commented on specific commits: prefer adding commits and squashing at
  merge time (the host's squash merge) over rewriting under them.
- Removing a file or secret from **all** history is a different, coordinated job (all branches,
  all clones, host caches) and is covered by the securing-repositories skill.
