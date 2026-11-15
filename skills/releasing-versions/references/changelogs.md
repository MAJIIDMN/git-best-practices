# Changelogs

Default format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), a `CHANGELOG.md` at
the repository root, newest release first.

```markdown
# Changelog

All notable changes to this project are documented in this file.
The format follows Keep a Changelog, and this project adheres to Semantic Versioning.

## [Unreleased]

## [1.5.0] - 2026-11-15

### Added
- CSV export on the reports page (#482).

### Changed
- **Breaking:** the `--out` flag is renamed to `--output`.

### Fixed
- Invoice totals no longer drift by a cent on multi-line orders (#231).

## [1.4.2] - 2026-10-30
...

[Unreleased]: https://github.com/owner/repo/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/owner/repo/compare/v1.4.2...v1.5.0
[1.4.2]: https://github.com/owner/repo/compare/v1.4.1...v1.4.2
```

Section headings, in this order, only those that have entries: `Added`, `Changed`,
`Deprecated`, `Removed`, `Fixed`, `Security`.

## Writing entries

- Written for the people who use the software: the effect, not the implementation.
  "Exports no longer time out for reports over 10,000 rows", not "Refactor ExportService to
  stream".
- Breaking changes are marked and say what to do.
- Link the PR or issue.
- Leave out internal changes users cannot observe (refactors, CI, tests), unless the audience is
  other developers of the project.
- Dates in ISO 8601 (`2026-11-15`).

## Keeping it current

Two workable approaches:

1. **Entry per pull request.** Each PR adds a line under `[Unreleased]`. At release time, rename
   `[Unreleased]` to the version and date, and add a new empty `[Unreleased]`. Conflicts in the
   changelog are common; tools such as `changesets` avoid them by storing one file per change.
2. **Generated from commits.** With Conventional Commits, a tool builds the changelog from the
   history (`release-please`, `semantic-release`, `git-cliff`, `conventional-changelog`). The
   quality of the changelog is then the quality of the commit subjects (or PR titles, when
   squash merging), so lint them in CI.

Drafting from history by hand:

```bash
git log --no-merges --format='- %s (%h)' v1.4.2..HEAD
```

Then group, rewrite for users, and drop internal entries.

## Generated host notes

GitHub can generate notes from merged pull requests (`gh release create --generate-notes`).
Categories come from `.github/release.yml`:

```yaml
changelog:
  exclude:
    labels: [skip-changelog]
  categories:
    - title: Breaking changes
      labels: [breaking-change]
    - title: Features
      labels: [enhancement, feature]
    - title: Fixes
      labels: [bug]
    - title: Other changes
      labels: ["*"]
```

Generated notes list PR titles; still put upgrade steps and breaking changes at the top by
hand.
