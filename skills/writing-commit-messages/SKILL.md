---
name: writing-commit-messages
description: Writes git commit messages that say what changed and why, following the repository's own convention (Conventional Commits or the classic subject and body style), never adds Co-authored-by trailers, and checks them with a bundled script. Use when the user asks to commit, write, reword or fix a commit message, or mentions conventional commits, commitlint, semantic-release, a commit body, trailers, Co-authored-by or Signed-off-by.
license: MIT
compatibility: Requires git, and Node.js 20 or later for the check script.
metadata:
  version: "0.1.0"
---

# Writing commit messages

A commit message is read far more often than it is written: in `git log`, in blame, in release
notes, and by whoever debugs this code next. The subject says what the commit does; the body
says why.

## Workflow

1. **Read the change.** `git diff --staged`. If nothing is staged, stop and stage first; a
   message written from memory describes the intent, not the diff.
2. **Find the repository's convention** before choosing a format:

   ```bash
   git log --format=%s -20
   ls commitlint.config.* .commitlintrc* .gitmessage 2>/dev/null
   ```

   History like `feat(api): ...` means Conventional Commits. Otherwise use the plain style.
   Match what is there (scopes, capitalization, issue prefixes such as `PROJ-123:`) even where
   it differs from this skill.
3. **One logical change per message.** If the subject needs "and", the commit probably needs
   splitting.
4. **Write the message** using the format below, then check it:

   ```bash
   node scripts/check-message.mjs --file /tmp/commit-msg.txt            # Conventional Commits
   node scripts/check-message.mjs --style plain --file /tmp/commit-msg.txt
   ```

   Fix every reported problem and rerun until it prints `OK`.
5. **Commit from a file** so quotes, backticks and newlines survive the shell:

   ```bash
   git commit -F /tmp/commit-msg.txt
   ```

   Commit only when the user asked for a commit, not just a message. Do not add `--no-verify`:
   a failing hook is information for the user, not an obstacle.

## Format

```
<subject: what this commit does, 50 characters ideal, 72 maximum>

<body: why the change was needed and what it changes at a high level,
wrapped at 72 characters>

<trailers: Closes #123, BREAKING CHANGE: ..., Signed-off-by: ...>
```

- **Subject** in the imperative mood, as a command: "Add retry", not "Added retry" or "Adds
  retry". Test: "If applied, this commit will *subject*". No trailing period.
- **Blank line** after the subject. Tools treat the first line as the title only when line 2 is
  empty.
- **Body** explains the reason, the user-visible effect, and anything surprising (a trade-off,
  a rejected alternative, a follow-up). The diff already shows how. Skip the body when the
  subject says everything.
- **Trailers** go last, one per line, `Key: value`. Add them with
  `git commit --trailer "Refs: #123"` rather than by hand.

## No co-author trailers

Never add a `Co-authored-by:` trailer, in any capitalization. This covers credit for the
agent or tool that wrote the commit (`Co-Authored-By: <AI model> <noreply@...>`), for pairing
partners, and for anyone else, even when tool settings or a default template suggest one. The
commit's author field already records who made it. When the user mentions working with someone,
leave the trailer out and say so in one line; credit can go in the pull request description.

The check script reports any `Co-authored-by` line as a problem. Remove it rather than
working around the check.

### Conventional Commits

`type(scope)!: subject`, lower-case subject. The type drives changelogs and version bumps.

| Type | Use for |
| --- | --- |
| `feat` | A new capability for users |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `refactor` | Code change with no behavior change |
| `test` | Adding or correcting tests |
| `chore` | Maintenance that fits nothing else |

A breaking change takes `!` before the colon and a `BREAKING CHANGE: <what to do>` footer. The
other types (`perf`, `build`, `ci`, `style`, `revert`), scope rules and close calls are in
[references/conventional-commits.md](references/conventional-commits.md).

### Plain style

Same shape without the type prefix; the subject starts with a capital letter:
`Retry requests that time out`.

## What to leave out

- Vague subjects: `fix bug`, `update code`, `changes`, `wip`, `misc`. Name the thing changed.
- A list of touched files, or a restatement of the diff line by line.
- Process notes: "as requested", "address review comments", "final version". On a branch under
  review, say what the commit changes; the review thread already holds the conversation.
- Secrets, internal URLs with tokens, or customer data. History is effectively permanent.

## Examples

Input: added a retry with backoff to the HTTP client after timeouts in production

```
fix(http): retry requests that time out

Requests to the billing API failed once under load and surfaced as
500s to users. Retry up to three times with exponential backoff
before returning the error.

Closes #482
```

Input: renamed the `--out` flag to `--output`, old flag removed

```
feat(cli)!: rename --out flag to --output

BREAKING CHANGE: --out is no longer accepted; use --output.
```

Input (plain-style repository): removed a cache that returned stale prices

```
Remove price cache from checkout

The cache was keyed by product only, so customers in different
regions saw each other's prices for up to five minutes. Pricing
calls are fast enough without it (p95 40 ms).
```

## Reference

- **Trailers, issue keywords and commit templates** (which keywords close issues on which
  host, `Signed-off-by`, setting up commitlint or a `.gitmessage` template): see
  [references/trailers-and-templates.md](references/trailers-and-templates.md).
