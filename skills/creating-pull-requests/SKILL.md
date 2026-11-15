---
name: creating-pull-requests
description: Opens pull requests and merge requests that are small, focused and easy to review, with a clear title, a description of what and why, linked issues, the right reviewers and draft status, using gh, glab or the host's web flow. Use when the user asks to open, create, raise or submit a PR or MR, write a PR description or title, mark a PR as draft or ready, split a large PR, or stack dependent pull requests on GitHub, GitLab, Bitbucket, Azure DevOps or Gitea.
license: MIT
compatibility: Requires git; uses the GitHub CLI (gh) or GitLab CLI (glab) when available.
metadata:
  version: "0.1.0"
---

# Creating pull requests

A pull request (merge request on GitLab) asks someone to spend attention on a change. The
author's job is to make that cheap: one purpose, a size that fits one sitting, and a
description that answers the reviewer's first questions before they ask.

## Workflow

1. **Check the branch.**

   ```bash
   git fetch origin
   git log --oneline origin/main..HEAD          # the commits that will be in the PR
   git diff --stat origin/main...HEAD           # files and size
   ```

   Over roughly 400 changed lines of hand-written code, or mixing unrelated changes, propose
   splitting it (see "Size" below) before opening it.
2. **Self-review the diff** (`git diff origin/main...HEAD`) as a reviewer would: debug output,
   commented-out code, unrelated formatting, secrets, missing tests. Run the tests and linters.
3. **Find the repository's conventions.**

   ```bash
   ls .github/pull_request_template.md .github/PULL_REQUEST_TEMPLATE/ docs/pull_request_template.md \
      .gitlab/merge_request_templates/ 2>/dev/null
   cat CONTRIBUTING.md 2>/dev/null | head -80
   ```

   A template in the repository wins over the one below; fill in every section it asks for.
4. **Push** the branch (`git push -u origin HEAD`).
5. **Write the title and description** to a file, then create the PR:

   ```bash
   gh pr create --base main --title "fix(http): retry requests that time out" --body-file /tmp/pr.md --draft
   glab mr create --target-branch main --title "fix(http): retry requests that time out" --description-file /tmp/pr.md --draft --remove-source-branch --yes
   ```

   Other hosts and every useful flag: [references/host-commands.md](references/host-commands.md).
6. **Report the URL** to the user. Mark the PR ready (`gh pr ready`, `glab mr update --ready`)
   once CI is green and the description is complete, unless the user wants that themselves.

## Title

- Says what the change does, in the imperative, under about 72 characters.
- When the repository squash-merges, the title becomes the commit subject on main, so follow the
  commit convention (Conventional Commits if the history uses it).
- Include the ticket key if the team does (`PROJ-123: ...` or in the branch name).
- Not "Update file.js", "Fixes", "WIP", or the branch name.

## Description

Default template (adapt the headings to the repository's template):

```markdown
## What
One or two sentences: what this PR changes, from the user's or system's point of view.

## Why
The problem or goal. Link the issue: "Closes #482" closes it on merge; "Refs #482" only links it.

## How
Only what the diff does not make obvious: the approach, alternatives rejected, trade-offs.

## Testing
How this was verified: tests added, commands run, manual steps with results.
Screenshots or recordings for UI changes (before and after).

## Notes for reviewers
Where to start, what needs the most scrutiny, what is intentionally out of scope.
Risk: migrations, config or feature flags, rollout or rollback steps.
```

Keep it as long as needed and no longer. A one-line fix gets a one-line "What" and a "Testing"
line. Never pad a description with a list of changed files, which the diff already shows.

## Size

Small pull requests get reviewed faster and more carefully, and they revert cleanly. To split
a large change:

- **Preparatory refactoring first**, as its own PR with no behavior change.
- **Vertical slices** that each work end to end, behind a feature flag if they are not ready to
  be visible.
- **Mechanical changes separately** (renames, formatting, generated code), labeled as such so
  reviewers can skim.
- **Stacked pull requests** when the pieces depend on each other: each PR targets the branch
  below it. See [references/stacked-pull-requests.md](references/stacked-pull-requests.md).

## Draft or ready

Open as a draft when CI has not passed, the description is unfinished, or early feedback on the
approach is wanted (say so in the description). Drafts do not request reviews from code owners
and cannot be merged. Mark ready only when you would be happy for it to merge as is.

## Reviewers and metadata

- Code owners are requested automatically when a `CODEOWNERS` file covers the changed paths.
  Add others only when they hold context (`--reviewer alice,org/team`).
- Assign yourself (`--assignee @me`) when the team uses assignees for ownership.
- Add labels the repository already uses (`gh label list`); do not invent new ones unasked.

## After opening

- Watch the checks: `gh pr checks --watch` or `glab ci status --live`. Fix failures before
  pinging reviewers.
- Answer every review comment, with a change or a reason. Push fixes as new commits during
  review so reviewers can see what changed since their last pass (`git commit --fixup` keeps
  them easy to squash later).
- Keep the description current when the approach changes.
- Do not request review from more people to speed things up; it diffuses responsibility.

## Rules

- **One PR, one purpose.** Unrelated fixes found on the way get their own PRs.
- **Never open a PR from the default branch.** Create a topic branch first.
- **Forks**: push to the fork, target the upstream repository
  (`gh pr create --repo upstream-owner/repo --head your-user:branch`). Keep "Allow edits by
  maintainers" on so maintainers can push small fixes.
- **Do not paste secrets, customer data or internal hostnames** into descriptions of public
  repositories; descriptions are as public as the code.
