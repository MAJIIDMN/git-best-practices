---
name: protecting-branches
description: Configures branch and tag protection on git hosts, including GitHub rulesets and branch protection, required reviews and status checks, CODEOWNERS, merge queues, signed commits and linear history, and GitLab protected branches, approval rules and merge trains. Use when the user asks to protect main, require pull requests or reviews, block force pushes, require CI to pass, set up CODEOWNERS, configure a merge queue or merge train, or fix a required check that never reports.
license: MIT
compatibility: Uses the GitHub CLI (gh) or GitLab CLI (glab); changing settings requires admin or maintainer access.
metadata:
  version: "0.1.0"
---

# Protecting branches

Protection turns team agreements ("everything goes through review and CI") into rules the host
enforces. Changing it affects everyone on the repository, so show the user the exact rules
before applying them, and apply only what they approved.

## Baseline for the default branch

Recommend this unless the team has a reason to differ:

| Rule | Why |
| --- | --- |
| Require a pull request before merging | Every change gets review and CI |
| At least 1 approval (2 for high-risk code) | A second pair of eyes |
| Dismiss stale approvals when new commits are pushed | Approval covers the code that merges |
| Require review from code owners | Changes to sensitive paths reach the right people |
| Require conversation resolution | Review comments are not lost |
| Require status checks to pass, branch up to date (or a merge queue) | Main stays green |
| Block force pushes | History on main is never rewritten |
| Restrict deletions | Main cannot be deleted by accident |
| Allowed merge methods limited to the team's choice | Consistent history |

Optional: require signed commits, require linear history, require deployments to succeed, and
a merge queue once several PRs a day merge into a busy branch. Release branches (`release/*`)
and release tags (`v*`) usually get the same deletion and force-push protection.

## GitHub: rulesets

Prefer **rulesets** over classic branch protection: several rulesets can apply at once,
organizations can apply them across repositories, they cover tags and pushes, they can run in
"Evaluate" mode first, and bypass is explicit (nobody, admins included, bypasses unless listed).

```bash
gh api repos/{owner}/{repo}/rulesets                   # existing rulesets
gh api repos/{owner}/{repo}/rules/branches/main        # rules that apply to main, from all sources
gh api -X POST repos/{owner}/{repo}/rulesets --input ruleset.json
```

A ready-to-edit `ruleset.json` implementing the baseline, plus tag protection and push rules, is
in [references/github-rulesets.md](references/github-rulesets.md). Start with
`"enforcement": "evaluate"` when the plan supports it, review the insights, then switch to
`"active"`.

## Required status checks

The check name in the rule must equal the name the CI reports, exactly. For GitHub Actions that
is the **job name** (or `name:` of the job), not the workflow name; matrix jobs report one check
per combination (`test (20.x)`).

```bash
gh pr checks <pr-number>      # the names as reported
```

A required check that never runs blocks every PR with "Expected — Waiting for status to be
reported". Causes: the job was renamed, path filters (`paths:`) skipped the workflow, or the
workflow lacks the trigger for the event (for a merge queue, `merge_group`). Do not mark a
workflow with path filters as required; make the job always run and skip its steps instead.

## Merge queue

Requires a ruleset or protection rule "Require merge queue" on the branch, and CI that runs on
queue branches:

```yaml
on:
  pull_request:
  merge_group:
```

Settings worth explaining to the user: merge method, build concurrency, minimum and maximum
group size with a wait time, status-check timeout, and "only merge non-failing pull requests".
Merge queues cannot use branch name patterns with wildcards.

## CODEOWNERS

`.github/CODEOWNERS` (GitHub), `CODEOWNERS` or `.gitlab/CODEOWNERS` (GitLab). The **last**
matching pattern wins, so put general rules first and specific ones after:

```
*                       @org/maintainers
/docs/                  @org/docs
/src/billing/           @org/payments @alice
/.github/workflows/     @org/platform
CODEOWNERS              @org/maintainers
```

- Owners must have write access, or the rule is ignored (GitHub shows errors on the file page).
- Teams need explicit repository access.
- Owning `CODEOWNERS` itself and the CI workflows stops a PR from quietly removing protections.
- Code owner review is enforced only when "Require review from code owners" is on.

## GitLab

```bash
glab api projects/:id/protected_branches                       # list
glab api -X POST projects/:id/protected_branches \
  -f name=main -f push_access_level=0 -f merge_access_level=40 \
  -f allow_force_push=false -f code_owner_approval_required=true
```

Access levels: `0` no one, `30` developers and maintainers, `40` maintainers. Approval rules,
"Pipelines must succeed", merge methods and merge trains are project settings: see
[references/gitlab-protection.md](references/gitlab-protection.md).

## Rules

- **Read the current settings before changing them**, and show a before and after.
- **Keep a break-glass path**: a small bypass list (an admin role or a release app) rather than
  disabling protection during an incident.
- **Do not add the agent's own token or the user's personal account to bypass lists** unless the
  user asks for exactly that.
- **Protection is not a substitute for permissions**: limit who has write and admin access.
- **Test the rules** with a throwaway PR: a direct push to main should be rejected, and a PR
  without approval should be blocked.
