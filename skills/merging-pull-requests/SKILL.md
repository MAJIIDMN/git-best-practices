---
name: merging-pull-requests
description: Merges pull requests and merge requests safely by confirming approvals and checks, choosing the merge method (merge commit, squash, rebase or fast-forward), and using auto-merge, merge queues or merge trains, then cleaning up the branch. Use when the user asks to merge a PR or MR, pick between squash and merge commits, enable auto-merge, add a PR to the merge queue, land a stack, or understand why a PR cannot be merged.
license: MIT
compatibility: Requires git; uses the GitHub CLI (gh) or GitLab CLI (glab) when available.
metadata:
  version: "0.1.0"
---

# Merging pull requests

Merging puts code on a branch other people build on and that may deploy automatically. Merge
through the host (not a local merge plus push) so its rules, checks and records apply, and only
when the user asked for the merge.

## Workflow

1. **Check mergeability.**

   ```bash
   gh pr view 512 --json state,isDraft,mergeable,mergeStateStatus,reviewDecision,baseRefName,headRefOid
   gh pr checks 512
   ```

   GitLab: `glab mr view 512` (approvals, pipeline, "can be merged") and `glab ci status`.

   Ready means: not a draft, required approvals present, required checks green, no conflicts,
   and no unresolved blocking conversations. `mergeStateStatus` values: `CLEAN` ready,
   `BLOCKED` missing review or check, `BEHIND` base moved and the branch must be updated,
   `DIRTY` conflicts, `UNSTABLE` non-required checks failing, `HAS_HOOKS` ready with hooks.
2. **Pick the merge method** the repository allows (table below). When the repository allows
   several, follow its history (`git log --oneline --graph -20 origin/main`).
3. **Merge**, pinning the reviewed commit so nothing pushed after the review sneaks in:

   ```bash
   gh pr merge 512 --squash --delete-branch --match-head-commit <headRefOid>
   glab mr merge 512 --squash --remove-source-branch --sha <head-sha> --yes
   ```

   For a squash, check the resulting commit message: it defaults to the PR title plus the list
   of branch commits. Supply a proper one with `--subject` and `--body-file` (gh) or
   `--squash-message` (glab).
4. **Clean up locally.**

   ```bash
   git switch main && git pull --ff-only
   git branch -d feat/x        # -D is needed after a squash or rebase merge; the PR shows it merged
   git fetch --prune
   ```

5. **Report** the merge commit and anything that follows from it (deploy, release, issue
   closed).

## Merge methods

| Method | History on main | Choose when |
| --- | --- | --- |
| **Squash** | One commit per PR | Default for most teams: clean, bisectable history; branch commits can be messy |
| **Merge commit** | Branch commits plus a merge commit | Branch commits are curated and worth keeping; or the branch merges between long-lived branches (release into main) |
| **Rebase** (GitHub) / **Fast-forward** (GitLab) | Branch commits replayed, linear, no merge commit | Curated commits and a linear history are both required |
| **Semi-linear** (GitLab) | Merge commit, but only when the branch is up to date | Linear-looking history with a merge marker per MR |

Notes:

- Squash and rebase on the host create **new** commits, so the branch's commits are never
  "merged" in git's eyes. Delete the branch afterwards; reusing it causes conflicts.
- GitHub's rebase merge drops commit signatures (it cannot sign as the author). Teams that
  require signed commits squash, or rebase locally and push.
- Do not squash a merge between long-lived branches (release to main, main to develop); it
  breaks the ancestry that later merges rely on, and the same conflicts return.

## Auto-merge

Merges by itself once requirements pass, so nobody waits for CI to finish:

```bash
gh pr merge 512 --auto --squash --delete-branch     # --disable-auto to cancel
glab mr merge 512 --auto-merge --squash --yes       # the default when a pipeline is running
```

Auto-merge must be allowed in the repository settings. It is cancelled on GitHub when someone
without write access pushes to the branch.

## Merge queues and merge trains

When the base branch requires a queue, merging means joining the queue: the host tests the PR
combined with main and with the PRs ahead of it, then merges in order. This prevents two PRs
that pass separately from breaking main together.

```bash
gh pr merge 512                 # with a required merge queue: queues, or enables auto-merge until checks pass
```

On GitLab, a merge train starts when "Set to auto-merge" is used on a project with merge trains
enabled. CI must run on the queue's branches: GitHub Actions workflows need a `merge_group:`
trigger, otherwise the queued PR waits for checks that never report. Setup details are covered
by the protecting-branches skill.

`--admin` (gh) bypasses the queue and branch rules. Use it only when the user explicitly asks,
and say what it skipped.

## Stacked pull requests

Merge from the bottom. On GitHub, merging any PR in a native stack merges every unmerged PR
below it atomically, and a stack enters the merge queue as one group:

```bash
gh stack merge              # interactive: choose how far up the stack to merge
gh stack sync --prune       # afterwards
```

For a manual stack, merge the bottom PR, then retarget the next one to main and rebase it onto
main (`git rebase --onto origin/main <old-base-branch> <branch>`) before merging it.

## Why a PR cannot be merged

| Symptom | Fix |
| --- | --- |
| "Review required" / approvals missing | Request review from the required reviewers or code owners |
| "Required status check is expected" and never runs | The check name in the rule no longer matches the workflow job, or the workflow does not trigger for this event (`merge_group`, path filters) |
| "This branch is out-of-date with the base branch" | `gh pr update-branch 512` (`--rebase` to rebase), or update locally and push |
| "Merge conflicts" / `DIRTY` | Resolve locally (update from base), push |
| "Commits must have verified signatures" | Sign the commits (rebase with signing configured), force push with lease |
| "Changes must be made through the merge queue" | Use `gh pr merge` without a method, or the queue button |
| GitLab "Merge blocked: pipeline must succeed" | Fix the pipeline; "skipped" pipelines count only if the project allows it |
| Draft | `gh pr ready 512` / `glab mr update 512 --ready`, after confirming it is finished |

## Rules

- **Do not merge your own PR without the required review**, or with bypass permissions, unless
  the user explicitly asks and the repository allows it.
- **Do not merge with failing required checks**, even when you believe the failure is flaky:
  re-run the check (`gh run rerun <run-id> --failed`) and merge once it passes.
- **Merging is a release decision in continuous-deployment repositories.** Check for a deploy
  freeze or an incident in progress if the team announces them.
- **Delete the branch after merging** (or enable automatic deletion in settings).
