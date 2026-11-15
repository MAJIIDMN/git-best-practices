# Review checklist

## Contents

- Correctness
- Security
- Data and compatibility
- Tests
- Performance
- Readability and maintainability
- Repository hygiene
- Posting line comments through the API

## Correctness

- [ ] The change does what the description and linked issue say, and nothing unexplained.
- [ ] Boundaries: empty, one, many; zero and negative; null or missing; maximum sizes; unicode.
- [ ] Errors are handled or deliberately propagated; nothing is silently swallowed.
- [ ] Resources are released (files, connections, locks, subscriptions), including on error.
- [ ] Concurrency: shared state, ordering, retries that may run twice (idempotency).
- [ ] Time: time zones, daylight saving, clocks that differ between machines.
- [ ] Feature flags: both the on and the off paths work; the flag has an owner and an end.

## Security

- [ ] Untrusted input is validated and encoded for where it goes (SQL, HTML, shell, paths, URLs).
- [ ] Authorization is checked on the server for every new endpoint or action, not just hidden
      in the UI.
- [ ] No secrets, tokens, or credentials in code, config, tests, fixtures or logs.
- [ ] Logs and error messages do not leak personal data or internals.
- [ ] New dependencies: maintained, licensed compatibly, necessary, and pinned via the lockfile.
- [ ] CI workflow changes: `permissions:` minimal, no untrusted input interpolated into `run:`
      steps, `pull_request_target` not checking out untrusted code, third-party actions pinned
      to a commit SHA.
- [ ] Crypto uses the platform's vetted libraries; no home-made schemes.

## Data and compatibility

- [ ] Database migrations are reversible or safe to roll forward; large tables are not locked.
- [ ] Old code can run against the new schema during the deploy (expand, then contract).
- [ ] Public API, CLI flags, config keys, events and file formats remain compatible, or the
      break is intentional, documented, and versioned.
- [ ] Stored data written by the old version is still readable.

## Tests

- [ ] New behavior has tests; a bug fix has a test that fails without the fix.
- [ ] Tests assert outcomes, not implementation details; no sleeps used for synchronization.
- [ ] Test names describe the behavior.
- [ ] No tests deleted or skipped to make CI pass without an explanation.

## Performance

- [ ] No queries or network calls inside loops (N+1).
- [ ] Unbounded growth: lists, caches and queues have limits; pagination on large results.
- [ ] Hot paths avoid needless allocation or repeated work; claims of speed-up are measured.

## Readability and maintainability

- [ ] Names say what things are; no misleading names left over from an earlier design.
- [ ] Functions do one thing; deep nesting and long parameter lists are justified.
- [ ] Comments explain why, not what; no commented-out code.
- [ ] Duplication is either removed or justified.
- [ ] Documentation and changelog updated where users will notice the change.

## Repository hygiene

- [ ] No unrelated changes, stray debug output, or formatting churn in untouched code.
- [ ] Generated files regenerated, not edited; lockfile changes match manifest changes.
- [ ] Commit messages follow the convention (when the repository keeps branch commits).
- [ ] No large binaries, build output, or editor files.

## Posting line comments through the API

GitHub (one review with several line comments; `side: RIGHT` is the new version):

```bash
cat > /tmp/review.json <<'EOF'
{
  "event": "REQUEST_CHANGES",
  "body": "**Verdict:** Request changes — one blocking issue.",
  "comments": [
    { "path": "src/limits.ts", "line": 42, "side": "RIGHT",
      "body": "blocking: `parseAmount(\"1,000\")` returns NaN, so this check always passes." }
  ]
}
EOF
gh api repos/{owner}/{repo}/pulls/512/reviews --input /tmp/review.json
```

`event` is `APPROVE`, `REQUEST_CHANGES`, or `COMMENT`. The line must be part of the diff.

GitLab (one discussion per line; the SHAs come from the merge request's `diff_refs`):

```bash
glab api projects/:id/merge_requests/512 | jq .diff_refs
glab api -X POST projects/:id/merge_requests/512/discussions \
  -f body="blocking: ..." \
  -f "position[position_type]=text" \
  -f "position[base_sha]=<base_sha>" -f "position[start_sha]=<start_sha>" -f "position[head_sha]=<head_sha>" \
  -f "position[new_path]=src/limits.ts" -f "position[new_line]=42"
```
