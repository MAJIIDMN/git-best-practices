---
name: pushing-changes
description: Pushes commits, branches and tags safely by checking what will be sent, setting the upstream, handling rejected pushes, and using --force-with-lease instead of --force. Use when the user asks to push, publish a branch, force push, fix a rejected or non-fast-forward push, push a tag, delete a remote branch, or asks why a push was blocked by the host.
license: MIT
compatibility: Requires git 2.30 or later, and Node.js 20 or later for the preflight script.
metadata:
  version: "0.1.0"
---

# Pushing changes

A push is the moment local work becomes visible to others and starts CI, deployments and
notifications. Check what leaves the machine first, and push only when the user asked for it.

## Workflow

1. **Preflight.** Run the bundled check from the repository root:

   ```bash
   node scripts/preflight-push.mjs
   ```

   It reports the branch, its upstream, how far ahead and behind it is, the commits that would
   be pushed, and problems: pushing straight to a default or release branch, a diverged branch,
   leftover `fixup!` or WIP commits, files over the host's size limits, and file names that
   usually hold secrets. Exit code 1 means a blocker; fix it before pushing.

   Without Node.js, do the same by hand:

   ```bash
   git status -sb
   git fetch origin
   git log --oneline @{u}..HEAD        # no upstream yet? use origin/main..HEAD
   git diff --stat @{u}..HEAD
   ```

2. **Run the project's tests and linters** if they have not run since the last change. CI will
   run them too, but a red pipeline costs everyone more time than a local run.
3. **Push.**

   ```bash
   git push -u origin HEAD             # first push of a branch: creates it and sets the upstream
   git push                            # afterwards
   ```

   `HEAD` pushes the current branch under its own name, which avoids typing the wrong one.
4. **Confirm.** `git status -sb` shows no `ahead`. Report the branch and, when the host prints
   one, the link for opening a pull request.

## When the push is rejected

| Message | Meaning | What to do |
| --- | --- | --- |
| `! [rejected] ... (fetch first)` or `(non-fast-forward)` | The remote has commits the local branch lacks | `git fetch`, integrate (below), push again |
| `! [rejected] ... (stale info)` | `--force-with-lease` saw a remote tip it did not expect | Someone else pushed. Fetch and look before deciding anything |
| `GH006: Protected branch update failed` / `You are not allowed to push code to protected branches` | Branch rules require a pull request | Push a topic branch and open a pull request |
| `GH013: Repository rule violations` with a secret listed / `PUSH BLOCKED: secret detected` | Push protection found a credential | Remove it from the commits; do not bypass |
| `GH001: Large files detected` / `file ... exceeds` | A file is over the size limit | Remove it from the commits or move it to Git LFS |
| `pre-receive hook declined` | A server-side rule failed | Read the hook's output above the error; it names the rule |

To integrate remote commits on a branch only you work on:

```bash
git pull --rebase            # replay local commits on top of the remote ones
```

On a branch other people also push to, use `git pull` (merge) or follow the team convention,
and never resolve a rejection with a force push. The full table of host messages and fixes is
in [references/rejected-pushes.md](references/rejected-pushes.md).

## Force pushing

Needed only after rewriting commits that were already pushed (amend, rebase, squash).

```bash
git push --force-with-lease --force-if-includes
```

- `--force-with-lease` refuses to overwrite the remote branch if it moved since the last fetch.
- `--force-if-includes` additionally requires that the remote tip was actually integrated
  locally. Without it, a background `git fetch` (IDEs run them) silently defeats the lease.
- Plain `--force` and `-f` overwrite whatever is there, including a colleague's commits.

Force push only a branch the user owns. For default, release, or shared branches, stop and ask:
the right fix there is almost always a new commit (`git revert`), not a rewrite. Tell the user
when a force push will discard remote commits, and which ones
(`git log --oneline HEAD..@{u}`).

## Tags, deletions and several refs

```bash
git push origin v1.4.0                 # one tag, by name
git push --follow-tags                 # commits plus annotated tags that point at them
git push origin --delete old-branch    # delete a remote branch
git push --atomic origin main v1.4.0   # all refs update, or none
```

Avoid `git push --tags`: it publishes every local tag, including experiments and stale ones.

## Rules

- **Check the destination.** `git remote -v` and `git rev-parse --abbrev-ref @{push}` show where
  a push goes. In a fork setup `origin` and `upstream` are easy to confuse.
- **Never `--no-verify`** to skip a failing `pre-push` hook unless the user asks for exactly that.
- **Push finished work.** A branch with `fixup!`, `WIP` or "debug" commits is fine as a draft
  for backup, but say so; clean it up before asking for review.
- **Push options** (`git push -o ...`) can create a GitLab merge request or skip CI in the same
  command: see [references/push-options.md](references/push-options.md).
