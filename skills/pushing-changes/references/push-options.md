# Push options

`git push -o <option>` (long form `--push-option`) sends a string to the server along with the
push. Each host defines its own options; an option the host does not know is ignored or
rejected. Repeat `-o` for several options.

## GitLab

Merge requests:

| Option | Effect |
| --- | --- |
| `merge_request.create` | Create a merge request for the pushed branch |
| `merge_request.target=<branch>` | Target branch (required when pushing from the default branch) |
| `merge_request.target_project=<path>` | Target an upstream project, for forks |
| `merge_request.title="<text>"` | Title |
| `merge_request.description="<text>"` | Description |
| `merge_request.draft` | Mark as draft |
| `merge_request.label="<label>"` / `merge_request.unlabel="<label>"` | Add or remove a label; missing labels are created |
| `merge_request.assign="<user>"` / `merge_request.unassign="<user>"` | Assign or unassign |
| `merge_request.milestone="<name>"` | Set the milestone |
| `merge_request.auto_merge` | Merge automatically when checks pass |
| `merge_request.remove_source_branch` | Delete the source branch on merge |
| `merge_request.squash` | Squash on merge |

CI/CD:

| Option | Effect |
| --- | --- |
| `ci.skip` | No branch pipeline for this push (merge request pipelines still run) |
| `ci.no_pipeline` | No pipeline of any kind for this push |
| `ci.variable="<name>=<value>"` | Set a CI/CD variable for the branch pipeline |
| `ci.input='<name>=<value>'` | Pass a pipeline input |
| `integrations.skip_ci` | Skip push events for external CI integrations |

Security:

| Option | Effect |
| --- | --- |
| `secret_push_protection.skip_all` | Skip secret push protection for this push (false positives only) |
| `security_policy.bypass_reason="<text>"` | Record a reason when bypassing a security policy |

Example, push a new branch and open a draft merge request in one step:

```bash
git push -u origin HEAD \
  -o merge_request.create \
  -o merge_request.target=main \
  -o merge_request.draft \
  -o merge_request.title="fix(http): retry requests that time out" \
  -o merge_request.remove_source_branch
```

Push options carry short strings only. For a multi-paragraph description, create the merge
request with `glab mr create` instead.

## GitHub

GitHub does not use push options for pull requests. After the push, create one with
`gh pr create`. To skip workflow runs for a push, put `[skip ci]` (or `[ci skip]`,
`[no ci]`, `[skip actions]`, `[actions skip]`) in the head commit's message; this skips
workflows triggered by `push` and `pull_request` only, and a skipped required check leaves the
pull request blocked.

## Gitea and Forgejo

| Option | Effect |
| --- | --- |
| `repo.private=true` / `repo.template=true` | Set visibility or template status when pushing creates the repository |

Pull requests can also be opened by pushing to the special ref
`refs/for/<target-branch>` with `-o topic=<name> -o title="..." -o description="..."`
(the AGit workflow).

## Gerrit

Changes are created by pushing to `refs/for/<branch>`; options follow a `%`:
`git push origin HEAD:refs/for/main%topic=retry,r=reviewer@example.com`.

## Making an option the default

```bash
git config push.pushOption ci.skip     # sent with every push from this repository
```

Use this sparingly: a default `ci.skip` is easy to forget and hides broken builds.
