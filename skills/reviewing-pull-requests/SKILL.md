---
name: reviewing-pull-requests
description: Reviews pull requests and merge requests by checking out the change, reading it against its stated purpose, and leaving prioritized, actionable comments with a clear verdict through gh, glab or the host UI. Use when the user asks to review a PR or MR, look at someone's changes, leave review comments, approve or request changes, respond to review feedback on their own PR, or check a PR before merging.
license: MIT
compatibility: Requires git; uses the GitHub CLI (gh) or GitLab CLI (glab) when available.
metadata:
  version: "0.1.0"
---

# Reviewing pull requests

The point of review is to catch what the author could not see, and to share knowledge of the
code. Correctness and design come first; style is the linter's job.

## Workflow

1. **Read the context first:** title, description, linked issue, and CI status.

   ```bash
   gh pr view 512 --comments
   gh pr checks 512
   gh pr diff 512 --name-only
   ```

   (GitLab: `glab mr view 512 --comments`, `glab mr diff 512`, `glab ci status`.)

   Without a description saying what the change is for, a review can only check that the code
   does what the code does. Ask the author for the purpose before reviewing in depth.
2. **Get the code locally** when the change is more than trivial, so it can be run, searched
   and tested:

   ```bash
   gh pr checkout 512          # or: glab mr checkout 512
   git diff origin/main...HEAD
   ```

   Without the CLIs: `git fetch origin pull/512/head:pr-512` (GitHub) or
   `git fetch origin merge-requests/512/head:mr-512` (GitLab).
3. **Review in passes**, in this order, stopping to report a blocker early rather than
   polishing details on a change whose approach is wrong:
   1. **Purpose and approach.** Does it solve the stated problem? Is this the right place and
      the right size? Anything simpler?
   2. **Correctness.** Edge cases, error handling, concurrency, data migrations, backwards
      compatibility of APIs and stored data.
   3. **Security.** Input validation, authorization checks, secrets, injection, new dependencies
      and what they pull in, workflow permission changes.
   4. **Tests.** Do they fail without the change? Do they cover the failure mode that motivated
      it?
   5. **Readability.** Names, structure, comments that explain why. Only after the above.

   The detailed checklist is in [references/review-checklist.md](references/review-checklist.md).
4. **Run it.** Build, run the tests, and exercise the changed behavior where practical. Say in
   the review what was run.
5. **Write comments** with a severity prefix (below) on the exact lines, then a summary with
   the verdict.
6. **Submit** (only when the user asked to post the review; otherwise show it to them):

   ```bash
   gh pr review 512 --approve --body-file /tmp/review.md
   gh pr review 512 --request-changes --body-file /tmp/review.md
   gh pr review 512 --comment --body-file /tmp/review.md
   glab mr approve 512                       # GitLab: approve
   glab mr note 512 --message "$(cat /tmp/review.md)"
   ```

   Line comments through the API are in the checklist reference.

## Comment severity

Prefix each comment so the author knows what blocks the merge:

| Prefix | Meaning | Blocks? |
| --- | --- | --- |
| `blocking:` | Bug, security problem, data loss, broken contract | Yes |
| `issue:` | A real problem that should be fixed here, open to discussion | Usually |
| `suggestion:` | Better approach; author decides | No |
| `question:` | Reviewer needs to understand something | Until answered |
| `nit:` | Small style or naming point | No |
| `praise:` | Something done well, worth saying | No |

## Writing comments

- **Specific and actionable.** Point at the line, say what is wrong, and why it matters:
  "`blocking:` `parseAmount` returns `NaN` for `"1,000"`, and `NaN > limit` is false, so this
  check passes for any comma-formatted amount."
- **Offer a fix when you have one.** On GitHub, a ```` ```suggestion ```` block lets the author
  apply it in one click.
- **Ask, do not assume.** "What happens when `items` is empty?" invites an answer; "This breaks
  on empty input" may be wrong.
- **About the code, not the person.** "This function" rather than "you".
- **One round.** Collect everything in a single review rather than drip-feeding comments.

## The verdict

- **Approve** when nothing blocking remains, even with open suggestions and nits. Holding a PR
  hostage over preferences slows everyone.
- **Request changes** only for `blocking:` or `issue:` items, and say what would make it
  approvable.
- **Comment** when the review is partial (only some files, or only the approach).

Summary format:

```markdown
**Verdict:** Request changes — one blocking issue.

- blocking: amount parsing accepts NaN (src/limits.ts:42)
- suggestion: extract the retry policy into a constant
- Ran: `npm test` (pass), manual check of the limits page with "1,000" (fails)

Nice cleanup of the error types.
```

## Responding to review on the user's own PR

- Address every comment: fix it, or reply with the reason it stays.
- Push fixes as new commits (`git commit --fixup=<sha>` keeps them easy to squash), so reviewers
  see the delta since their last pass. Do not force push in the middle of a review unless the
  team prefers it.
- Resolve a thread only after the reviewer's concern is handled; on many teams the reviewer
  resolves it.
- Re-request review when done (`gh pr edit 512 --add-reviewer alice`).

## Rules

- Review what the PR claims to do. Out-of-scope improvements go in a follow-up issue, not in a
  request for changes.
- A large PR that cannot be reviewed well is a valid reason to ask for it to be split.
- Do not approve code you did not read or a PR whose required checks are failing, and do not
  approve your own PR through a second account or bypass.
- Generated files, lockfiles and vendored code: check they were regenerated, not hand-edited;
  do not review them line by line.
