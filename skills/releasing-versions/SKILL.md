---
name: releasing-versions
description: Cuts software releases with git tags and host releases, choosing the next semantic version from the commits, writing release notes and changelogs, and publishing GitHub or GitLab releases with immutable tags and assets. Use when the user asks to tag a version, cut or publish a release, bump the version, write a changelog or release notes, decide between a major, minor or patch bump, fix a wrong tag, or set up automated releases.
license: MIT
compatibility: Requires git, and Node.js 20 or later for the version script; uses gh or glab for host releases.
metadata:
  version: "0.1.0"
---

# Releasing versions

A release is a promise: this exact commit, under this name, forever. Tags and published
releases are consumed by package managers, caches, mirrors and lockfiles, so they are created
deliberately and never moved.

## Workflow

Copy this checklist and tick each item as it is completed:

```
- [ ] 1. Release from an up-to-date, green default (or release) branch
- [ ] 2. Determine the next version
- [ ] 3. Update version files and the changelog in one commit
- [ ] 4. Create an annotated (or signed) tag
- [ ] 5. Push the commit and the tag
- [ ] 6. Publish the host release with notes and assets
- [ ] 7. Verify
```

1. **Start clean.**

   ```bash
   git switch main && git pull --ff-only
   git status --short                         # must be empty
   gh run list --branch main --limit 3        # or: glab ci status — the commit must be green
   git describe --tags --abbrev=0             # the previous release tag
   ```

   When a release tool already manages the repository (`semantic-release`, `release-please`,
   `changesets`, `goreleaser`, a `release.yml` workflow that runs on tags), use it instead of
   tagging by hand: look for its config and its workflow first.
2. **Determine the version.** Read the commits since the last tag and apply semantic
   versioning:

   ```bash
   node scripts/next-version.mjs              # suggests the bump from Conventional Commits
   ```

   It prints the current version, the bump with the commits that caused it, and the next
   version. Without Conventional Commits, decide from the changes:

   | Change since the last release | Bump |
   | --- | --- |
   | Anything that breaks existing users (removed or renamed API, changed behavior, dropped platform) | Major |
   | New backwards-compatible functionality | Minor |
   | Only backwards-compatible fixes | Patch |

   Before 1.0.0, breaking changes bump the minor version. Pre-releases look like
   `2.0.0-rc.1`, `2.0.0-beta.3`.
3. **Update version files and the changelog**, then commit:

   ```bash
   npm version 1.5.0 --no-git-tag-version     # or edit pyproject.toml, Cargo.toml, ...
   git commit -am "chore(release): 1.5.0"
   ```

   Changelog format and how to write entries: [references/changelogs.md](references/changelogs.md).
4. **Tag.** Annotated tags record who tagged, when, and why; lightweight tags record nothing and
   `git describe` and `--follow-tags` ignore them.

   ```bash
   git tag -a v1.5.0 -m "v1.5.0"
   git tag -s v1.5.0 -m "v1.5.0"              # signed, when signing is configured
   ```

   Use the repository's existing tag format (`git tag --sort=-v:refname | head`); `v1.5.0` is
   the common default.
5. **Push the commit and that one tag together:**

   ```bash
   git push --atomic origin main v1.5.0
   ```

   On a protected main, the release commit goes through a pull request; tag the merge commit
   after it lands.
6. **Publish the host release.** Create it as a draft, attach every asset, then publish, so it
   is complete before it becomes visible and, with immutable releases, before it locks:

   ```bash
   gh release create v1.5.0 --verify-tag --draft --title "v1.5.0" --notes-file /tmp/notes.md ./dist/*.tar.gz
   gh release edit v1.5.0 --draft=false
   ```

   GitLab: `glab release create v1.5.0 --name "v1.5.0" --notes-file /tmp/notes.md ./dist/app.tar.gz`.
   More options, generated notes, and pre-releases: [references/host-releases.md](references/host-releases.md).
7. **Verify.** `git ls-remote --tags origin v1.5.0`, the release page, the package registry
   if publishing happens on tag. With immutable releases: `gh release verify v1.5.0`.

## Release notes

Written for users, not for the team: what they get, what they must do, what broke.

```markdown
## Highlights
- CSV export on the reports page (#482)

## Breaking changes
- `--out` is now `--output`. Update scripts that pass `--out`.

## Fixes
- Invoice totals no longer drift by a cent on multi-line orders (#231)

**Full changelog:** https://github.com/owner/repo/compare/v1.4.2...v1.5.0
```

`gh release create --generate-notes` drafts notes from merged PRs; edit them so breaking
changes and upgrade steps come first.

## A tag is wrong

- **Not pushed yet:** `git tag -d v1.5.0`, tag again.
- **Pushed but nothing consumed it** (minutes ago, no release published, no registry publish):
  with the user's agreement, `git push origin :refs/tags/v1.5.0`, re-tag, push. Anyone who
  fetched keeps the old tag (git does not update existing tags on fetch).
- **Published or consumed:** leave it. Fix forward with `v1.5.1`, and mark the bad release in
  its notes, as a pre-release, or deprecate it in the registry.

## Rules

- **Never move or reuse a published tag** (`git tag -f`, `git push --force` of tags). Consumers
  who already have it will silently disagree with those who fetch it fresh.
- **Avoid `git push --tags`**: it publishes every local tag, including experiments.
- **Tag from the default or release branch**, a commit that passed CI, never from a topic
  branch or an unpushed commit.
- **Do not build release assets on a developer machine** when CI can do it; CI builds are
  reproducible and can carry provenance attestations.
- **Maintenance releases** (`1.4.3` while `1.5` exists) come from a `release/1.4` branch with
  the fix cherry-picked from main.
