---
name: managing-branches
description: Creates, names, renames, tracks and cleans up git branches, and helps choose a branching strategy such as trunk-based development, GitHub flow, GitLab flow or git-flow. Use when the user asks to create or switch a branch, name a branch, rename master to main, delete merged or stale branches, list or compare branches, or decide on a branching model for a team.
license: MIT
compatibility: Requires git 2.23 or later.
metadata:
  version: "0.1.0"
---

# Managing branches

Default to short-lived topic branches cut from an up-to-date default branch and merged back
through a pull request within days. Long-lived branches drift, and the drift is paid for in
merge conflicts.

## Create a branch

```bash
git fetch origin
git switch -c feat/482-csv-export --no-track origin/main
```

- Starting from `origin/main` rather than the local `main` avoids building on a stale base.
- `--no-track` matters: without it the new branch tracks `origin/main`, so `git status`
  compares against main and a bare `git push` targets the wrong name. Set the real upstream on
  first push with `git push -u origin HEAD`.
- Uncommitted changes come along to the new branch. If they belong to the old branch, commit or
  stash them first.

## Name a branch

Follow the repository's existing pattern (`git branch -r --sort=-committerdate | head -20`).
Where there is none, use `<type>/<issue>-<short-description>`:

| Prefix | For |
| --- | --- |
| `feat/` | New functionality |
| `fix/` | Bug fixes |
| `hotfix/` | Urgent fixes to a released version |
| `chore/`, `docs/`, `refactor/`, `test/` | Matching the commit type |
| `release/` | Release stabilization, e.g. `release/1.4` |

Rules that prevent real problems:

- Lower case, digits and hyphens; `/` only as the type separator. No spaces, `~ ^ : ? * [ \`,
  no `..`, no trailing `.lock`, no leading `-`.
- Keep it under about 50 characters; it appears in URLs, CI job names and deploy previews.
- A branch named `feat` blocks every `feat/...` branch (and the reverse), because refs are stored
  as paths. Never create a branch whose name is a prefix directory of others.
- Include the issue key when the tracker links by branch name (`fix/PROJ-123-null-invoice`).

## Switch and inspect

```bash
git switch main                     # switch; "git switch -" returns to the previous branch
git branch -vv                      # local branches with upstream and ahead/behind
git branch -a --sort=-committerdate # all branches, newest first
git log --oneline main..feat/x      # commits on feat/x that main lacks
git diff main...feat/x              # what feat/x changed since it left main (three dots)
```

## Rename

```bash
git branch -m old-name new-name               # local
git push origin -u new-name                   # publish under the new name
git push origin --delete old-name             # remove the old one
```

Open pull requests from the old name close when it is deleted, so rename before opening one or
retarget afterwards. Renaming a default branch (`master` to `main`) has host-side steps: see
[references/renaming-the-default-branch.md](references/renaming-the-default-branch.md).

## Clean up

```bash
git fetch --prune                             # forget remote branches deleted on the server
git branch --merged origin/main               # local branches fully contained in main
git branch -d feat/482-csv-export             # delete; refuses if the branch has unmerged commits
git branch -vv | grep ': gone]'               # local branches whose remote branch was deleted
```

- Squash-merged and rebase-merged branches never appear under `--merged`, because main holds
  new commits, not theirs. The `: gone]` marker (upstream deleted after the pull request
  merged) is the reliable sign. Confirm the pull request state before forcing:
  `gh pr view <branch> --json state,mergedAt`.
- `git branch -D` discards unmerged commits. Print the tip first
  (`git rev-parse --short <branch>`) and tell the user, so it can be restored with
  `git branch <branch> <sha>`.
- git 2.56 or later: `git branch --delete-merged 'origin/*' --dry-run` lists branches whose
  tips are reachable from their upstream; drop `--dry-run` to delete them.
- Remote branches: `git push origin --delete <branch>`, one at a time, and only the user's own
  or with the owner's agreement. Deleting other people's branches is not housekeeping.
- Prefer the host setting that deletes head branches automatically after merge.

Stale remote branches, oldest first, with the last author:

```bash
git for-each-ref --sort=committerdate \
  --format='%(committerdate:short) %(authorname) %(refname:short)' refs/remotes/origin | head -30
```

## Choosing a strategy

Recommend the simplest model that fits the release process:

- **One deployable version, continuous delivery**: trunk-based development or GitHub flow.
- **Several supported versions, or scheduled releases**: add `release/x.y` branches.
- **Environments promoted in order**: GitLab flow with environment branches.

The comparison, including when git-flow still makes sense, is in
[references/branching-strategies.md](references/branching-strategies.md).

## Rules

- Do not commit to the default branch directly; branch even for one-line fixes so they pass CI
  and review.
- One purpose per branch. A second idea gets a second branch from `origin/main`, not a ride on
  the first.
- Do not check out a branch that is in use by another worktree; `git worktree list` shows them.
