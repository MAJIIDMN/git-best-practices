# Recommended configuration

## Contents

- Core recommendations
- Optional settings
- Aliases
- Large repositories
- Settings to avoid

## Core recommendations

```ini
[init]
    defaultBranch = main          # matches every major host; git 3.0's built-in default
[pull]
    ff = only                     # "git pull" fast-forwards or stops and says why
[push]
    default = simple              # push the current branch to its same-named upstream
    autoSetupRemote = true        # first "git push" creates the upstream (git 2.37+)
    followTags = true             # push annotated tags that point at pushed commits
[fetch]
    prune = true                  # remove remote-tracking branches deleted on the server
    pruneTags = true              # same for tags (does not delete local-only tags you created)
[rebase]
    autoStash = true              # stash and restore around rebase
    autoSquash = true             # fixup!/squash! commits are arranged automatically
    updateRefs = true             # move stacked branches along with a rebase (git 2.38+)
[rerere]
    enabled = true                # record conflict resolutions and replay them
    autoUpdate = true             # stage replayed resolutions
[merge]
    conflictStyle = zdiff3        # conflicts include the common ancestor (git 2.35+)
[diff]
    algorithm = histogram         # clearer diffs for moved and reordered code
    colorMoved = plain            # moved lines colored differently from added/removed
    renames = true
[commit]
    verbose = true                # diff shown under the message in the editor
[branch]
    sort = -committerdate         # most recently used branches first
[tag]
    sort = version:refname        # v1.10 after v1.9
[column]
    ui = auto                     # branch and tag lists in columns
[help]
    autocorrect = prompt          # "git stauts" asks before running "git status"
```

`fetch.pruneTags` deletes local tags that no longer exist on the remote when fetching from it.
Leave it off for people who keep local-only tags.

## Optional settings

```ini
[pull]
    rebase = true                 # instead of ff = only, for people who always rebase their own branches
[core]
    excludesFile = ~/.gitignore_global
    editor = code --wait          # or vim, nano; "git config core.editor"
[log]
    date = iso
[status]
    showUntrackedFiles = all      # list files inside new folders individually
[gpg]
    format = ssh                  # see the securing-repositories skill for signing
[url "git@github.com:"]
    insteadOf = https://github.com/   # use SSH for every GitHub URL
```

## Aliases

Useful without being cryptic:

```ini
[alias]
    st = status -sb
    lg = log --oneline --graph --decorate -20
    last = log -1 --stat
    unstage = restore --staged --
    amend = commit --amend --no-edit
    gone = !git branch -vv | awk '/: gone]/{print $1}'
```

Aliases are personal. Do not write scripts or instructions that depend on them.

## Large repositories

```ini
[core]
    fsmonitor = true              # background file watcher (macOS, Windows; Linux via Watchman)
    untrackedCache = true
[feature]
    manyFiles = true              # index version 4 and untracked cache
[fetch]
    writeCommitGraph = true
```

Also: `git maintenance start` schedules background maintenance (commit graph, prefetch,
incremental repack). Partial clones reduce clone size: `git clone --filter=blob:none <url>`
(blobs fetched on demand), and sparse checkout limits the working tree:
`git sparse-checkout set apps/web packages/ui`.

## Settings to avoid

| Setting | Problem |
| --- | --- |
| `core.autocrlf = true` with a `.gitattributes` that sets `eol` | Conflicting conversions, whole-file diffs |
| `push.default = matching` | Pushes every branch with a matching name, including stale ones |
| `pull.rebase = true` for someone working on shared branches | Rewrites local merges unexpectedly; teach `--rebase` per branch instead |
| `core.fileMode = false` as a fix for noisy diffs | Hides real permission changes; fix the files instead (`git update-index --chmod=+x`) |
| `http.sslVerify = false` | Disables TLS verification for every remote |
| `user.email` set per repository by tools without the user knowing | Commits attributed to the wrong account |
