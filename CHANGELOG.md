# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[SemVer](https://semver.org/).

## [Unreleased]

## [0.1.0]

### Added

- 18 skills covering git and git hosting best practices:
  - Committing: `writing-commit-messages`, `making-atomic-commits`.
  - Sharing and syncing: `pushing-changes`, `syncing-with-remote`, `managing-branches`,
    `switching-context`.
  - Fixing and rolling back: `undoing-changes`, `resolving-merge-conflicts`,
    `rewriting-history`, `cherry-picking-commits`, `investigating-history`.
  - Pull requests and releases: `creating-pull-requests`, `reviewing-pull-requests`,
    `merging-pull-requests`, `releasing-versions`.
  - Repository setup and security: `configuring-git`, `protecting-branches`,
    `securing-repositories`.
- Bundled scripts: `check-message.mjs`, `preflight-push.mjs`, `next-version.mjs`, with tests.
- Commit messages never carry `Co-authored-by` trailers; `check-message.mjs` rejects them.
- Evaluation scenarios for every skill.
- One-command install through npm (`npx git-best-practices`), the `skills` CLI, and the Claude
  Code plugin marketplace.
