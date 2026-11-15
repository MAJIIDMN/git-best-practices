# Conventional Commits

Based on the Conventional Commits 1.0.0 specification.

## All types

| Type | Use for | Version bump with semantic-release defaults |
| --- | --- | --- |
| `feat` | A new capability for users | Minor |
| `fix` | A bug fix | Patch |
| `perf` | A change that only improves performance | Patch |
| `docs` | Documentation only | None |
| `refactor` | Code change with no behavior change | None |
| `test` | Adding or correcting tests | None |
| `build` | Build system or dependencies | None |
| `ci` | CI configuration and scripts | None |
| `style` | Formatting with no change in meaning | None |
| `chore` | Maintenance that fits nothing else | None |
| `revert` | Reverting an earlier commit | Depends on the reverted commit |

Only `feat` and `fix` are defined by the specification itself; the rest come from the widely
used Angular convention and `@commitlint/config-conventional`. A repository may allow more or
fewer: read its commitlint config before using an unusual type.

A commit with `!` or a `BREAKING CHANGE:` footer is a major bump whatever its type.

## Scope

- Optional noun naming the area: `feat(parser): ...`, `fix(api/users): ...`.
- Use a scope only when the repository's history already does, and reuse existing scopes
  (`git log --format=%s | sed -n 's/^[a-z]*(\([^)]*\)).*/\1/p' | sort | uniq -c | sort -rn`).
- In a monorepo the scope is usually the package name.

## Breaking changes

Both markers together are the most widely understood form:

```
feat(api)!: drop v1 user endpoints

BREAKING CHANGE: /v1/users is removed. Call /v2/users, which returns
the same fields plus `created_at`.
```

- The footer token is `BREAKING CHANGE:` in capitals (`BREAKING-CHANGE:` is also valid).
- The footer text tells the consumer what to do, not just what broke.
- Before 1.0.0 (`0.y.z`), release tools usually treat a breaking change as a minor bump.

## Close calls

- **`fix` or `refactor`**: if a user could observe the old behavior as wrong, it is `fix`.
- **`feat` or `fix`**: handling a case that used to crash is `fix`; an option nobody had before
  is `feat`.
- **`build` or `chore`**: dependency updates are `build`; editing `.gitignore` is `chore`.
- **`docs` or `feat`**: documentation shipped with a feature goes in the `feat` commit; a
  standalone documentation change is `docs`.
- **Tests added with a fix**: keep them in the `fix` commit.
- **`perf` or `refactor`**: measurable speed or memory improvement is `perf`.
- **`style`** is for whitespace and formatting, never for CSS changes (those are `feat` or `fix`).

## Reverts

```
revert: feat(auth): add token refresh

This reverts commit 1a2b3c4d. The refresh loop locked out users whose
clocks were skewed by more than 30 seconds.
```

Say why. `git revert` writes the "This reverts commit" line; keep it, because tools use it to
pair the revert with the original.

## Squash merges

When a pull request is squash-merged, its title becomes the commit subject on the default
branch. On such repositories the PR title must follow this format, and the individual branch
commits matter less.
