# Pull request commands by host

Write the description to a file and pass it with a file flag: multi-line text, backticks and
quotes survive intact, and nothing waits for an editor.

## Contents

- GitHub (`gh`)
- GitLab (`glab`)
- Bitbucket Cloud
- Azure DevOps (`az repos`)
- Gitea and Forgejo (`tea`)
- Choosing the base branch

## GitHub (`gh`)

```bash
gh auth status
gh pr create --base main --head feat/x --title "..." --body-file /tmp/pr.md \
  --draft --reviewer alice,org/backend --assignee @me --label bug
```

| Flag | Purpose |
| --- | --- |
| `-B, --base` | Target branch (defaults to `branch.<name>.gh-merge-base`, then the default branch) |
| `-H, --head` | Source branch; `user:branch` for a fork |
| `-t, --title`, `-F, --body-file` | Title and description (`-b, --body` for short text) |
| `-f, --fill` / `--fill-first` / `--fill-verbose` | Title and body from commits; explicit `--title`/`--body` override |
| `-T, --template` | Start the body from a template file |
| `-d, --draft` | Open as draft |
| `-r, --reviewer`, `-a, --assignee`, `-l, --label`, `-m, --milestone`, `-p, --project` | Metadata |
| `--attach file#alt text` | Upload images or video into the body |
| `--no-maintainer-edit` | Stop base-repository maintainers from pushing to the branch |
| `--dry-run` | Print what would be created |

Follow-up commands:

```bash
gh pr view --web                   # open in the browser
gh pr edit --title "..." --body-file /tmp/pr.md --add-reviewer bob --add-label ready
gh pr ready                        # draft to ready; "gh pr ready --undo" back to draft
gh pr checks --watch               # wait for CI
gh pr comment --body "..."         # comment
gh pr list --author @me            # your open PRs
```

## GitLab (`glab`)

```bash
glab auth status
glab mr create --source-branch feat/x --target-branch main --title "..." \
  --description-file /tmp/pr.md --draft --reviewer alice --assignee @me \
  --label bug --remove-source-branch --squash-before-merge --yes
```

| Flag | Purpose |
| --- | --- |
| `-s, --source-branch`, `-b, --target-branch` | Branches |
| `-t, --title`, `--description-file` | Title and description (`-d, --description` for short text) |
| `-f, --fill` (+ `--fill-commit-body`) | Title and description from commits; pushes the branch |
| `--draft` | Open as draft |
| `--reviewer`, `-a, --assignee`, `-l, --label`, `-m, --milestone` | Metadata |
| `-i, --related-issue` | Create for an issue (title taken from it) |
| `--remove-source-branch`, `--squash-before-merge` | Merge-time behavior |
| `--auto-merge` | Merge when all checks pass |
| `--template` | Description template name or path |
| `-y, --yes` | Skip the confirmation prompt (needed in non-interactive sessions) |

Follow-up: `glab mr view --web`, `glab mr update <id> --ready`, `glab mr update <id> --draft`,
`glab mr note <id> -m "..."`, `glab ci status --live`.

Without `glab`, push options create the merge request during the push:
`git push -u origin HEAD -o merge_request.create -o merge_request.target=main -o merge_request.draft`.

Draft titles: GitLab also treats a title starting with `Draft:` as a draft.

## Bitbucket Cloud

No official CLI. After pushing, git prints a "Create pull request" link; or use the REST API:

```bash
curl -sS -u "$BB_USER:$BB_APP_PASSWORD" -H 'Content-Type: application/json' \
  https://api.bitbucket.org/2.0/repositories/<workspace>/<repo>/pullrequests \
  -d '{"title":"...","source":{"branch":{"name":"feat/x"}},"destination":{"branch":{"name":"main"}},"close_source_branch":true,"description":"..."}'
```

Use an API token from the user's environment; never ask the user to paste a password into the
chat.

## Azure DevOps (`az repos`)

```bash
az repos pr create --source-branch feat/x --target-branch main --title "..." \
  --description "$(cat /tmp/pr.md)" --draft true --work-items 123 --auto-complete false
```

Link work items with `--work-items`, or `AB#123` in the description.

## Gitea and Forgejo (`tea`)

```bash
tea pulls create --base main --head feat/x --title "..." --description "$(cat /tmp/pr.md)"
```

Forgejo and Gitea also accept AGit pushes: `git push origin HEAD:refs/for/main -o topic=x -o title="..."`.

## Choosing the base branch

- Default: the repository's default branch.
- Release fixes: the release branch (`--base release/1.4`), with a separate PR or cherry-pick to
  the default branch per the team's backport rule.
- Stacked work: the branch directly below in the stack.
