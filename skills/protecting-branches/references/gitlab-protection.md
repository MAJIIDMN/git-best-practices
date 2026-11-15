# GitLab protection

## Protected branches

```bash
glab api projects/:id/protected_branches
glab api -X POST projects/:id/protected_branches \
  -f name=main \
  -f push_access_level=0 \
  -f merge_access_level=40 \
  -f unprotect_access_level=40 \
  -f allow_force_push=false \
  -f code_owner_approval_required=true
```

- `name` accepts wildcards: `release/*`.
- Access levels: `0` no one, `30` developers and maintainers, `40` maintainers, `60` admins.
- `push_access_level=0` with `merge_access_level=30` or `40` means every change arrives through
  a merge request.
- Change an existing rule: `glab api -X PATCH projects/:id/protected_branches/main -f allow_force_push=false`.

## Protected tags

```bash
glab api -X POST projects/:id/protected_tags -f name='v*' -f create_access_level=40
```

## Merge request settings

```bash
glab api -X PUT projects/:id \
  -f only_allow_merge_if_pipeline_succeeds=true \
  -f allow_merge_on_skipped_pipeline=false \
  -f only_allow_merge_if_all_discussions_are_resolved=true \
  -f remove_source_branch_after_merge=true \
  -f merge_method=ff \
  -f squash_option=default_on
```

| Setting | Values |
| --- | --- |
| `merge_method` | `merge` (merge commit), `rebase_merge` (semi-linear), `ff` (fast-forward) |
| `squash_option` | `never`, `always`, `default_on` (encourage), `default_off` (allow) |
| `merge_pipelines_enabled` | Run pipelines on the merged result |
| `merge_trains_enabled` | Merge trains (requires merged results pipelines; not with fast-forward or semi-linear) |

## Approval rules (Premium and above)

```bash
glab api -X POST projects/:id/approval_rules \
  -f name="Backend" -f approvals_required=1 \
  -F "group_ids[]=123" -F "protected_branch_ids[]=456"
glab api -X POST projects/:id/approvals \
  -f reset_approvals_on_push=true \
  -f merge_requests_author_approval=false \
  -f merge_requests_disable_committers_approval=true
```

- `reset_approvals_on_push`: approvals are removed when new commits arrive.
- Authors and committers cannot approve their own merge requests.
- CODEOWNERS sections (`[Backend][2] @group`) can require a number of approvals per section.

## Push rules (Premium and above)

```bash
glab api -X PUT projects/:id/push_rule \
  -f deny_delete_tag=true \
  -f member_check=true \
  -f prevent_secrets=true \
  -f max_file_size=50 \
  -f commit_message_regex='^(feat|fix|docs|refactor|test|chore|perf|build|ci|revert)(\(.+\))?!?: .+'
```

Use `POST` the first time if no push rule exists yet.

## Merge trains

1. Enable merged results pipelines and merge trains in **Settings > Merge requests**.
2. CI jobs must run for merge request pipelines (`rules: - if: $CI_PIPELINE_SOURCE == "merge_request_event"`).
3. "Set to auto-merge" on a merge request adds it to the train; each train runs up to 20
   pipelines in parallel.
