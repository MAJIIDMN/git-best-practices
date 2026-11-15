# Rolling back a release or deployment

The goal of a rollback is to restore service quickly. Fixing the cause comes after.

## Order of operations

1. **Stop the bleeding with the deploy system, not git.** Redeploy the last known good build
   artifact or image (by tag or digest), or flip the feature flag off. That takes minutes and
   needs no new build.
2. **Make the repository agree with production.** Revert the offending change on the default
   branch so the next deploy does not reintroduce it.
3. **Fix forward** on a branch, with a test that reproduces the failure, and re-land through
   the normal pull request flow.
4. **Write it down**: what broke, which commit, how it was detected, what stops it recurring.

## Reverting on the default branch

```bash
git fetch origin
git switch -c revert/pr-512 --no-track origin/main
git revert -m 1 --no-edit <merge-sha>        # merge-commit pull request
# or: git revert --no-edit <squash-sha>      # squash-merged pull request
git push -u origin HEAD
gh pr create --title "revert: feat(billing): proration (#512)" --body "Reverts #512: invoices doubled for annual plans. Fix tracked in #520."
```

Or use the Revert button on the merged pull request (GitHub, GitLab), which creates the same
branch and pull request.

Several pull requests landed after the bad one? Revert only the bad one when the later ones do
not depend on it. Revert them newest first when they do.

## Hotfix versus revert

| Use a revert when | Use a hotfix when |
| --- | --- |
| The change can be removed cleanly | Removing it breaks something else (data already written in a new format) |
| The fix needs investigation | The fix is small, obvious, and testable now |
| It is outside working hours | A revert would remove a security fix |

## Database migrations

A code rollback does not undo a schema change. Before reverting code that shipped a migration:

- If the migration was **additive** (new column, new table), old code usually runs fine against
  the new schema: roll back the code and leave the schema.
- If it was **destructive** (dropped or renamed column), old code will fail. Roll forward with
  a fix, or run the down migration only after confirming it does not lose data written since.
- Prevent the problem: expand and contract. Add the new schema, deploy code that handles both,
  migrate data, then remove the old schema in a later release.

## Versioned releases (libraries, apps people install)

- Do not delete or move the published tag; caches, mirrors and lockfiles already reference it.
- Publish a new patch version with the revert (`1.4.1` after a bad `1.4.0`).
- Mark the bad version: `npm deprecate pkg@1.4.0 "Broken invoices, use 1.4.1"`,
  `gh release edit v1.4.0 --prerelease` or a note in its release notes, `yank` on crates.io and
  PyPI.
- Unpublishing is a last resort for leaked secrets or malware, and registries restrict it.

## Release branches

The fix or revert lands on the default branch first, then is cherry-picked to each supported
release branch:

```bash
git switch release/1.4
git cherry-pick -x <sha-on-main>    # -x records "(cherry picked from commit ...)"
```

This keeps the next release from silently bringing the bug back.
