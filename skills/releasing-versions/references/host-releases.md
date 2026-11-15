# Host releases

## GitHub (`gh release`)

```bash
gh release create v1.5.0 --verify-tag --draft \
  --title "v1.5.0" --notes-file /tmp/notes.md \
  ./dist/app-linux-amd64.tar.gz ./dist/app-darwin-arm64.tar.gz ./dist/checksums.txt
gh release edit v1.5.0 --draft=false
```

| Flag | Purpose |
| --- | --- |
| `--verify-tag` | Fail if the tag does not already exist on the remote, instead of creating one from the default branch |
| `--target <branch-or-sha>` | Where to create the tag when it does not exist (prefer pushing the tag yourself) |
| `-d, --draft` | Create unpublished |
| `-p, --prerelease` | Mark as pre-release (use for `-rc`, `-beta` versions) |
| `--latest=false` | Do not mark as latest (for maintenance releases of older lines) |
| `-n, --notes`, `-F, --notes-file` | Release notes |
| `--generate-notes` | Notes from merged PRs since the previous release; combines with `--notes-file` (yours first) |
| `--notes-start-tag v1.4.2` | Base for generated notes |
| `--discussion-category` | Open a discussion for the release |

Other commands: `gh release list`, `gh release view v1.5.0`, `gh release upload v1.5.0 file
--clobber` (drafts only once immutable), `gh release download v1.5.0`.

### Immutable releases

When immutable releases are enabled for the repository or organization, a published release's
tag cannot be moved or deleted and its assets cannot be changed or removed; title, notes and
pre-release/latest flags stay editable. The tag name cannot be reused even after the release is
deleted. GitHub also attaches a release attestation.

Consequences:

- Always draft, attach every asset, then publish.
- A mistake means a new version, not an edit.
- Verify: `gh release verify v1.5.0` and `gh release verify-asset v1.5.0 ./app.tar.gz`.

## GitLab (`glab release`)

```bash
glab release create v1.5.0 --name "v1.5.0" --notes-file /tmp/notes.md \
  ./dist/app.tar.gz --ref main --milestone "1.5"
```

- `--ref` creates the tag from a branch or commit when it does not exist; pushing the tag first
  is clearer.
- Asset links to packages or external storage: `--assets-links='[{"name":"app","url":"https://...","link_type":"package"}]'`.
- Releases can also be created from CI with the `release:` keyword in `.gitlab-ci.yml`, on tag
  pipelines (`rules: - if: $CI_COMMIT_TAG`).
- Protected tags (Settings > Repository > Protected tags) restrict who can create `v*` tags.

## Releasing from CI on tag push

The robust pattern: a human (or a release tool) pushes the tag; CI builds, tests, publishes the
package, and creates the release. Nobody uploads binaries from a laptop.

```yaml
# .github/workflows/release.yml
on:
  push:
    tags: ['v*']
permissions:
  contents: write      # create the release
  id-token: write      # npm provenance / attestations
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: make dist
      - run: gh release create "$GITHUB_REF_NAME" --verify-tag --generate-notes dist/*
        env:
          GH_TOKEN: ${{ github.token }}
```

Check that the tag matches the version in the manifest before publishing, so a mistyped tag
fails the job rather than publishing the wrong version.

## Pre-releases and release candidates

- Tag `v2.0.0-rc.1`, publish with `--prerelease`, and publish packages under a non-default dist
  tag (`npm publish --tag next`) so `npm install pkg` does not pick it up.
- Semantic versioning orders `2.0.0-rc.1 < 2.0.0-rc.2 < 2.0.0`.
- Sort tags correctly in git: `git tag --sort=-v:refname`; set
  `git config versionsort.suffix -` so `-rc` versions sort before the final release.
