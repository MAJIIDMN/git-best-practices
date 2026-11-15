# Git hooks

## Contents

- What belongs in which hook
- Husky and lint-staged (JavaScript)
- pre-commit framework (Python, polyglot)
- Plain scripts with core.hooksPath
- Config-based hooks (git 2.54+)
- Rules for hooks

## What belongs in which hook

| Hook | Runs | Good for | Keep under |
| --- | --- | --- | --- |
| `pre-commit` | Before a commit is created | Format and lint the **staged** files, secret scan | A few seconds |
| `commit-msg` | After the message is written | Message format (commitlint), required trailers | Instant |
| `pre-push` | Before a push | Unit tests, type check, preventing pushes to main | Under a minute |
| `post-checkout`, `post-merge` | After switching or pulling | Reinstall dependencies when the lockfile changed | |

Slow checks (full test suites, builds, end-to-end tests) belong in CI. A slow hook gets skipped
with `--no-verify`, and then it checks nothing.

## Husky and lint-staged (JavaScript)

```bash
npm install --save-dev husky lint-staged
npx husky init                         # creates .husky/pre-commit and a "prepare" script
echo "npx lint-staged" > .husky/pre-commit
```

```json
// package.json
"lint-staged": {
  "*.{js,ts,tsx}": ["eslint --fix", "prettier --write"],
  "*.{json,md,yml}": "prettier --write"
}
```

lint-staged runs the commands on staged files only and re-stages their fixes. Commit message
linting: `echo 'npx --no -- commitlint --edit "$1"' > .husky/commit-msg`.

## pre-commit framework (Python, polyglot)

```yaml
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v5.0.0
    hooks:
      - id: trailing-whitespace
      - id: end-of-file-fixer
      - id: check-merge-conflict
      - id: check-added-large-files
        args: ["--maxkb=1024"]
      - id: detect-private-key
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.0
    hooks:
      - id: gitleaks
```

```bash
pipx install pre-commit
pre-commit install                      # add --hook-type commit-msg for message hooks
pre-commit run --all-files              # first run over the whole repository
pre-commit autoupdate                   # bump the pinned revs
```

Pin `rev` to tags (or commit SHAs); hook repositories run code on every developer machine.

## Plain scripts with core.hooksPath

```bash
mkdir -p .githooks
cat > .githooks/pre-push <<'EOF'
#!/bin/sh
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" = "main" ]; then
  echo "Direct pushes to main are not allowed; open a pull request." >&2
  exit 1
fi
npm test --silent
EOF
chmod +x .githooks/pre-push
git config core.hooksPath .githooks     # each developer runs this once; document it in the README
```

## Config-based hooks (git 2.54+)

Hooks defined in any config file, several per event, run in the order they appear, before the
traditional script in `.git/hooks`:

```ini
[hook "lint"]
    event = pre-commit
    command = npx lint-staged
[hook "secrets"]
    event = pre-commit
    command = gitleaks git --staged --redact
```

- `git hook list pre-commit` shows the configured hooks and their scope.
- `hook.<name>.enabled = false` in a repository opts out of a hook set globally or system-wide.
- Useful for organization-wide hooks in `/etc/gitconfig` or a managed global config.

## Rules for hooks

- Hooks check; CI enforces. Mirror every hook in CI.
- Run on staged content, not the working tree, or the check passes on code that is not being
  committed.
- Print what failed and how to fix it, then exit non-zero.
- Never bypass a failing hook with `--no-verify` on the user's behalf; report the failure.
