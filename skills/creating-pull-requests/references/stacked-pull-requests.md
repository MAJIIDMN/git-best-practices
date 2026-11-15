# Stacked pull requests

A stack is a chain of pull requests where each one builds on the one below:
`main ← feat/model ← feat/api ← feat/ui`. Each PR shows only its own layer's diff, so a large
feature is reviewed in small pieces while work continues on top.

Keep stacks short (about three layers) and about one effort. Every layer adds a branch to
rebase, a CI run, and a review to coordinate.

## GitHub stacked pull requests (`gh stack`)

GitHub supports stacks natively: the PR header shows the stack, reviewers move between layers,
and merging a layer merges every unmerged layer below it in one atomic operation (or one merge
queue group).

```bash
gh extension install github/gh-stack
git switch main && git pull --ff-only
gh stack init feat/model          # first layer; commit to it
gh stack add feat/api             # next layer on top; commit
gh stack add feat/ui              # commit
gh stack view
gh stack submit                   # push all layers, create or update the PRs, link them
```

Changing a lower layer during review:

```bash
gh stack checkout feat/model      # or: gh stack down
# commit the fix
gh stack rebase --upstack         # rebase the layers above
gh stack push                     # force-with-lease per branch
```

Keeping current and landing:

```bash
gh stack sync                     # fetch, update trunk, rebase the stack, push
gh stack merge                    # merge part or all of the stack
gh stack sync --prune             # after a partial merge: drop merged local branches
```

Behavior to know:

- A middle PR cannot merge while a lower one is open; merging a PR merges everything below it.
- The "Rebase stack" button on GitHub rebases server-side, signs the new commits, and keeps
  approvals on unchanged code. It is unavailable when conflicts need manual resolution.
- Each layer runs CI against the final base, so expensive workflows run once per layer.
- CODEOWNERS is evaluated from the stack base.
- Stacks across forks are not supported. Stack metadata lives in `.git/gh-stack`, uncommitted.

## Plain git (any host)

```bash
git switch -c feat/model --no-track origin/main      # layer 1, commit
git push -u origin HEAD
gh pr create --base main --title "..." --body-file /tmp/1.md

git switch -c feat/api                               # layer 2 starts from layer 1, commit
git push -u origin HEAD
gh pr create --base feat/model --title "..." --body-file /tmp/2.md
```

In each description, list the stack and the order to review and merge:

```markdown
Stack: #101 (model) → **#102 (api, this PR)** → #103 (ui). Merge in order.
```

Updating a lower layer, then the ones above, in one command (git 2.38 or later):

```bash
git switch feat/ui                                   # the top of the stack
git rebase --update-refs origin/main                 # moves feat/model and feat/api too
git push --force-with-lease --force-if-includes origin feat/model feat/api feat/ui
```

After the bottom PR is **squash-merged**, its commits are no longer ancestors of main, so the
next layer must drop them explicitly:

```bash
git fetch origin
git rebase --onto origin/main feat/model feat/api    # replay only the commits after feat/model
git push --force-with-lease --force-if-includes
gh pr edit 102 --base main                           # GitHub retargets automatically when the base branch is deleted
```

On GitLab, set each merge request's target branch to the layer below and use "Merge request
dependencies" to block merging out of order.
