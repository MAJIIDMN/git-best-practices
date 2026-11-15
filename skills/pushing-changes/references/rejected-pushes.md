# Rejected pushes

Read the whole output of a failed push. The lines starting with `remote:` come from the host and
usually name the exact rule.

## The remote is ahead (`fetch first`, `non-fast-forward`)

```bash
git fetch origin
git log --oneline --graph --left-right HEAD...@{u}   # "<" local only, ">" remote only
```

- Remote-only commits are someone's work, or commits made in the host's web editor, or a
  "suggested change" applied on a pull request.
- Private branch: `git pull --rebase`, then push.
- Shared branch: `git pull` (merge) or the team's convention, then push.
- The local branch was rewritten on purpose (amend, rebase): `git push --force-with-lease
  --force-if-includes`, after checking that the remote-only commits are the old versions of
  the local ones and not new work.

## The branch name is wrong or has no upstream

| Message | Fix |
| --- | --- |
| `The current branch X has no upstream branch` | `git push -u origin HEAD` |
| `src refspec X does not match any` | The branch or tag does not exist locally. Check `git branch --show-current`; a new repository with no commit has no branch to push |
| `The upstream branch of your current branch does not match the name` | `git push origin HEAD`, or set `git config push.default current` |

Setting `git config --global push.autoSetupRemote true` (git 2.37 or later) makes a plain
`git push` create the upstream on first push.

## Protected branch

- GitHub: `GH006: Protected branch update failed` or `GH013: Repository rule violations found`,
  followed by the failing rule ("Changes must be made through a pull request", "Required status
  check ... is expected", "Commits must have verified signatures").
- GitLab: `You are not allowed to push code to protected branches on this project`.
- Bitbucket: `Branch refs/heads/main can only be modified through pull requests`.

Move the commits to a topic branch and open a pull request:

```bash
git switch -c fix/describe-the-change      # the commits come along
git push -u origin HEAD
git switch main && git reset --hard origin/main   # only after confirming the commits are on the new branch
```

Asking an administrator for a bypass is the user's decision, never a default.

## Secret detected

- GitHub push protection: `GH013` listing the secret type, the commit and the file.
- GitLab secret push protection: `PUSH BLOCKED: Secrets detected in code changes`.

The secret is in a commit, so deleting it in a new commit does not help: the old commit still
contains it. Remove it from the commit itself.

```bash
# secret is in the last commit
git rm --cached path/to/file      # or edit the file to remove the value
git commit --amend --no-edit
git push
```

For an older commit, rewrite the branch so that commit no longer adds the secret, then push.
If the secret was ever pushed anywhere (another branch, a fork), revoke it: removing it from
history does not make it secret again. Bypass links (`.../secret-scanning/unblock-secret/...`)
and the GitLab `secret_push_protection.skip_all` push option exist for false positives and test
fixtures only, and using them is the user's call.

## File too large

- GitHub warns above 50 MiB and blocks above 100 MiB (`GH001: Large files detected`).
- GitLab and Bitbucket block according to instance or plan limits.

```bash
git rev-list --objects @{u}..HEAD | git cat-file --batch-check='%(objecttype) %(objectsize) %(rest)' | sort -k2 -n -r | head
```

Remove the file from the commits that introduced it (amend or rebase), then either leave it out
(build output, archives, datasets belong elsewhere) or track it with Git LFS and commit again.
A later commit that deletes the file is not enough; the push still contains the blob.

## Other rules

| Message | Cause | Fix |
| --- | --- | --- |
| `GH007: Your push would publish a private email address` | The commit email is private on GitHub | Set `user.email` to the account's `noreply` address and `git commit --amend --reset-author --no-edit` |
| `Commits must have verified signatures` | Unsigned commits on a branch that requires signing | Configure commit signing, then re-sign the unpushed commits |
| `commit message does not follow the pattern` (GitLab push rule) | Message regex rule | Reword the commits to match |
| `Permission to X denied` / `403` | Wrong account, token without write scope, or no write access | `gh auth status` / `glab auth status`; check `git remote -v` points at a repository the user can write to |
| `remote: Repository not found` | Wrong URL, or a private repository the credential cannot see | Check the remote URL and the active account |
| `RPC failed; HTTP 413` or `curl 55/56` on a big push | Request too large or connection dropped | Push in smaller batches (`git push origin <older-sha>:refs/heads/branch`, then the rest), or use SSH |
| `refusing to update checked out branch` | Pushing to a non-bare repository | Push to a bare repository or a different branch |
| `failed to push some refs` with a hook's output above it | Local `pre-push` hook failed | Fix what the hook reports; it ran the project's own checks |

## After a rejection is fixed

Run the preflight again. A fix that rewrites commits (amend, rebase) changes their hashes, so
anything already pushed from the old versions now needs `--force-with-lease`.
