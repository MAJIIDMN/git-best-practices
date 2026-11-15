# GitHub rulesets

## Contents

- Baseline ruleset for the default branch
- Tag protection ruleset
- Push ruleset
- Bypass actors
- Applying, updating and checking
- Classic branch protection

## Baseline ruleset for the default branch

```json
{
  "name": "default-branch-baseline",
  "target": "branch",
  "enforcement": "active",
  "conditions": {
    "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] }
  },
  "bypass_actors": [],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": true,
        "require_last_push_approval": true,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["squash"]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "build" },
          { "context": "test" }
        ]
      }
    }
  ]
}
```

- `~DEFAULT_BRANCH` follows the default branch even if it is renamed. `~ALL` matches every
  branch; patterns use fnmatch syntax, e.g. `refs/heads/release/**/*`.
- `non_fast_forward` blocks force pushes; `deletion` blocks deletion.
- `strict_required_status_checks_policy: true` requires the branch to be up to date with the
  base before merging. With a merge queue, set it to `false`: the queue tests the combined
  result instead.
- `context` must match the reported check name exactly. Add `"integration_id"` to accept the
  check only from a specific GitHub App (15368 is GitHub Actions).

Optional rules for the `rules` array:

```json
{ "type": "required_signatures" },
{ "type": "required_linear_history" },
{ "type": "merge_queue", "parameters": {
    "merge_method": "SQUASH", "max_entries_to_build": 5, "min_entries_to_merge": 1,
    "max_entries_to_merge": 5, "min_entries_to_merge_wait_minutes": 5,
    "grouping_strategy": "ALLGREEN", "check_response_timeout_minutes": 60 } },
{ "type": "required_deployments", "parameters": { "required_deployment_environments": ["staging"] } },
{ "type": "code_scanning", "parameters": { "code_scanning_tools": [
    { "tool": "CodeQL", "security_alerts_threshold": "high_or_higher", "alerts_threshold": "errors" } ] } }
```

## Tag protection ruleset

```json
{
  "name": "release-tags",
  "target": "tag",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/tags/v*"], "exclude": [] } },
  "bypass_actors": [
    { "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always" }
  ],
  "rules": [
    { "type": "creation" },
    { "type": "update", "parameters": { "update_allows_fetch_and_merge": false } },
    { "type": "deletion" }
  ]
}
```

Only the bypass actors (here the Admin role) can create release tags; nobody can move or delete
them.

## Push ruleset

Push rulesets block content anywhere in the repository and its forks (availability depends on
plan and repository visibility):

```json
{
  "name": "no-large-or-secret-files",
  "target": "push",
  "enforcement": "active",
  "bypass_actors": [],
  "rules": [
    { "type": "max_file_size", "parameters": { "max_file_size": 50 } },
    { "type": "file_extension_restriction", "parameters": { "restricted_file_extensions": ["*.pem", "*.p12", "*.pfx", "*.zip"] } },
    { "type": "file_path_restriction", "parameters": { "restricted_file_paths": [".env", ".env.*"] } }
  ]
}
```

`max_file_size` is in MB.

## Bypass actors

```json
{ "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always" }
{ "actor_id": 1234567, "actor_type": "Team", "bypass_mode": "pull_request" }
{ "actor_id": 123456, "actor_type": "Integration", "bypass_mode": "always" }
{ "actor_id": 1, "actor_type": "OrganizationAdmin", "bypass_mode": "always" }
```

Built-in repository role ids: 1 read, 2 triage, 3 write, 4 maintain, 5 admin. `actor_id` is
ignored for `OrganizationAdmin`. Other actor types: `User`, `DeployKey`. `bypass_mode:
"pull_request"` lets the actor merge a PR that fails the rules but not push directly; `exempt`
skips the rules silently, without a bypass record. Team ids:
`gh api orgs/{org}/teams/{team-slug} --jq .id`.

## Applying, updating and checking

```bash
gh api -X POST repos/{owner}/{repo}/rulesets --input ruleset.json          # create
gh api repos/{owner}/{repo}/rulesets --jq '.[] | [.id, .name, .enforcement] | @tsv'
gh api -X PUT repos/{owner}/{repo}/rulesets/<id> --input ruleset.json      # replace
gh api repos/{owner}/{repo}/rules/branches/main                            # effective rules on main
gh api "repos/{owner}/{repo}/rulesets/rule-suites?ref=refs/heads/main"     # recent evaluations
```

Organization-wide rulesets: the same JSON at `orgs/{org}/rulesets`, with an extra
`"repository_name": {"include": ["~ALL"], "exclude": []}` (or `repository_property`) condition.

## Classic branch protection

Still common in existing repositories. Read it with:

```bash
gh api repos/{owner}/{repo}/branches/main/protection
```

Classic protection and rulesets combine: the most restrictive rule wins. Migrate by creating
an equivalent ruleset in evaluate mode, confirming it matches, activating it, then deleting the
classic rule. Admins bypass classic protection unless "Do not allow bypassing the above
settings" is enabled.
