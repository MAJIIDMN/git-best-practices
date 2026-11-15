# Branching strategies

## Comparison

| Strategy | Long-lived branches | Release from | Fits |
| --- | --- | --- | --- |
| Trunk-based development | `main` | `main`, or short release branches cut from it | Teams with strong CI, feature flags, frequent deploys |
| GitHub flow | `main` | `main`, deployed after (or just before) merge | Web apps and services with one live version |
| GitLab flow | `main` plus environment or release branches | `production`, or `x-y-stable` branches | Staged environments, or several supported versions |
| git-flow | `main`, `develop`, plus `release/*`, `hotfix/*` | `main`, tagged after a release branch merges | Versioned software shipped on a schedule to users who install it |

## Trunk-based development

- Everyone integrates into `main` at least daily, through branches that live hours to a couple
  of days, or directly with pair review.
- Unfinished work ships dark behind feature flags instead of living on a branch.
- `main` is always releasable; a broken build is fixed or reverted immediately.
- Release branches, when used, are cut from `main` and receive only cherry-picked fixes that
  landed on `main` first.

Requires fast, trustworthy CI. Without it, trunk-based development just moves the breakage to
`main`.

## GitHub flow

1. Branch from `main`.
2. Commit and push; open a pull request early (as a draft).
3. Review, with CI running on every push.
4. Merge to `main`; deploy.
5. Delete the branch.

The simplest model that still has review. It has no answer for maintaining an old version; add
release branches when that need appears.

## GitLab flow

Adds a direction of travel for changes.

- **Environment branches**: `main` → `staging` → `production`. A merge into each branch deploys
  to that environment. Changes only ever flow downstream; a hotfix goes to `main` first and is
  then promoted.
- **Release branches**: `2-3-stable`, `2-4-stable`. Fixes land on `main` and are cherry-picked
  to the stable branches ("upstream first"), which keeps a fix from being lost in the next
  release.

## git-flow

- `develop` collects features; `main` holds released versions.
- `release/x.y` branches off `develop` to stabilize; when ready it merges into `main` (tagged)
  and back into `develop`.
- `hotfix/x.y.z` branches off `main` and merges into both.

Its author later noted that teams doing continuous delivery of web software should prefer a
simpler workflow. It still fits products with explicit versions, multiple versions in the wild,
and release stabilization periods. Costs: two long-lived branches to keep in sync, merge
commits that add no information, and slower feedback because features wait on `develop`.

## Choosing

1. **Is there exactly one version in production, deployed continuously?** GitHub flow, moving
   toward trunk-based development as CI and flags mature.
2. **Must a released version receive fixes while newer work continues?** Add release branches
   (GitLab flow's release variant, or trunk-based release branches).
3. **Do changes pass through gated environments?** Environment branches, or better, one branch
   with a deployment pipeline that promotes the same build artifact.
4. **Is there a formal release train with stabilization and multiple maintained versions?**
   git-flow is defensible; so is trunk-based with release branches, which has less merging.

Whatever the model:

- Protect the long-lived branches and require pull requests into them.
- Keep topic branches short. Measure branch age; anything older than a week deserves a look.
- Decide the direction fixes travel (default branch first, then backport) and write it down.
- Document the model in `CONTRIBUTING.md`: branch names, base branch for each kind of work,
  merge method, who releases.

## Release branch mechanics

```bash
git switch -c release/1.4 --no-track origin/main    # cut
git push -u origin HEAD
# fixes: merge to main first, then on the release branch:
git cherry-pick -x <sha-from-main>
git tag -a v1.4.1 -m "v1.4.1" && git push origin v1.4.1
```

Name release branches so they do not collide with tags (`release/1.4` and tag `v1.4.0`), since
an identical branch and tag name makes `git checkout <name>` ambiguous.
