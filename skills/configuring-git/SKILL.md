---
name: configuring-git
description: Sets up git and repositories with sensible configuration, including identity, recommended global settings, .gitignore and .gitattributes, line endings, Git LFS for large files, hooks (pre-commit, commit-msg, pre-push, config-based hooks) and authentication to GitHub or GitLab over SSH or HTTPS. Use when the user asks to set up or configure git, write a .gitignore, fix line ending (CRLF) problems, track large files with LFS, add git hooks, change their commit author email, or fix authentication or permission denied errors.
license: MIT
compatibility: Requires git 2.37 or later for every recommended setting.
metadata:
  version: "0.1.0"
---

# Configuring git

Configuration has three scopes: `--system` (machine), `--global` (user, `~/.gitconfig`) and
`--local` (one repository, `.git/config`). Personal preferences go in global; anything the
whole team must share goes into files committed to the repository (`.gitignore`,
`.gitattributes`, hook configuration), because `.git/config` is never committed.

Changing someone's global configuration changes every repository they work in: propose the
settings, and apply them only when the user agrees.

## Inspect first

```bash
git config --list --show-origin --show-scope    # every setting and the file it comes from
git config --get user.email                     # one value
git --version
```

## Identity

```bash
git config --global user.name "Ada Lovelace"
git config --global user.email "ada@example.com"
```

- The email must be one registered (and verified) on the host account, or commits are not
  linked to the user. GitHub's private address `ID+username@users.noreply.github.com` keeps the
  real email out of public history.
- A different identity for work repositories, chosen by folder:

  ```ini
  # ~/.gitconfig
  [includeIf "gitdir:~/work/"]
      path = ~/.gitconfig-work
  ```

- Fixing the author of commits that were already made is a history rewrite: the rewriting-history
  skill covers it.

## Recommended global settings

```bash
git config --global init.defaultBranch main
git config --global pull.ff only               # never create surprise merge commits on pull
git config --global push.autoSetupRemote true  # first push creates the upstream
git config --global fetch.prune true           # drop remote branches deleted on the server
git config --global rebase.autoStash true
git config --global rebase.updateRefs true     # keep stacked branches together on rebase
git config --global rerere.enabled true        # remember conflict resolutions
git config --global merge.conflictStyle zdiff3 # show the common ancestor in conflicts
git config --global diff.algorithm histogram
git config --global diff.colorMoved plain
git config --global commit.verbose true        # show the diff while writing the message
git config --global branch.sort -committerdate
git config --global tag.sort version:refname
git config --global help.autocorrect prompt
```

The reason for each, and the optional ones (fsmonitor for large repositories, aliases), are in
[references/recommended-config.md](references/recommended-config.md).

## .gitignore

Start from the project's language and framework, plus OS and editor files. Keep machine-specific
noise (`.DS_Store`, `.idea/`) in the user's global ignore file
(`git config --global core.excludesFile ~/.gitignore_global`) when the team prefers a lean
repository file.

```gitignore
# dependencies and build output
node_modules/
dist/
build/
coverage/

# environment and secrets
.env
.env.*
!.env.example
*.pem
*.key

# logs and caches
*.log
.cache/
```

- A pattern with a trailing `/` matches directories only; a leading `/` anchors it to the
  repository root; `!` re-includes.
- Already-tracked files are not affected by `.gitignore`. Stop tracking them without deleting:
  `git rm --cached -r path/` and commit.
- Debug a pattern: `git check-ignore -v path/to/file`.
- Lockfiles (`package-lock.json`, `poetry.lock`, `Cargo.lock` for applications) are committed,
  not ignored.

## .gitattributes and line endings

Normalize line endings in the repository, not on each machine:

```gitattributes
* text=auto eol=lf
*.{cmd,bat,ps1} text eol=crlf
*.{png,jpg,gif,ico,pdf,zip,jar,woff2} binary
package-lock.json -diff linguist-generated=true
```

After adding or changing it, renormalize once and commit:

```bash
git add --renormalize .
git commit -m "chore: normalize line endings"
```

Leave `core.autocrlf` unset (or `input` on macOS and Linux) once `.gitattributes` exists; a
`true` on Windows without attributes is the usual source of whole-file diffs.

## Large files: Git LFS

GitHub blocks files over 100 MiB and warns over 50 MiB; every binary version bloats every clone
forever. Track large binaries that must be versioned with LFS **before** committing them:

```bash
git lfs install                     # once per machine
git lfs track "*.psd" "assets/video/**"
git add .gitattributes
git add assets/ && git commit -m "build: track design assets with Git LFS"
git lfs ls-files
```

Files already committed must be migrated, which rewrites history:
`git lfs migrate import --include="*.psd" --everything`, coordinated like any rewrite. Build
outputs, datasets and release binaries belong in artifact storage or release assets, not LFS.

## Hooks

Hooks run local checks at commit and push time. Configuration in `.git/hooks` is not shared, so
teams use a committed hook manager:

| Project | Default |
| --- | --- |
| JavaScript / TypeScript | Husky + lint-staged |
| Python or polyglot | `pre-commit` framework (`.pre-commit-config.yaml`) |
| Any, no dependencies | `git config core.hooksPath .githooks` with committed scripts |

Git 2.54 and later can also define hooks in configuration, several per event:

```bash
git config --global hook.gitleaks.event pre-commit
git config --global hook.gitleaks.command "gitleaks git --staged --redact"
git hook list pre-commit
```

Setup recipes for each option and what belongs in which hook:
[references/hooks.md](references/hooks.md). Hooks are a convenience; CI is the enforcement,
because anyone can skip hooks with `--no-verify`.

## Authentication

```bash
gh auth login        # GitHub: browser login, configures git credentials for HTTPS
glab auth login      # GitLab
ssh -T git@github.com            # tests SSH: "Hi <user>! You've successfully authenticated"
ssh -T git@gitlab.com
git remote -v                    # which protocol and account the remote uses
```

| Error | Fix |
| --- | --- |
| `Permission denied (publickey)` | No key loaded or not registered: `ssh-add -l`; add the public key to the host account |
| `remote: Support for password authentication was removed` | Use a token or `gh auth login`, not the account password |
| `403` / `Permission to owner/repo denied to other-user` | Wrong cached credential: `gh auth status`, or clear the credential helper entry; check the remote URL |
| `Host key verification failed` | Add the host's published key: `ssh-keyscan github.com >> ~/.ssh/known_hosts`, after checking it against the host's documented fingerprints |

Never put tokens in remote URLs (`https://token@github.com/...`); they end up in shell history
and `.git/config`. Use the credential helper (`git config --global credential.helper` with
`osxkeychain`, `manager`, or `libsecret`).
