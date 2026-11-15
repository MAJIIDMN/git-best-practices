# Trailers, issue keywords and commit templates

## Trailers

Trailers are `Key: value` lines in the last paragraph of the message. Git parses them
(`git log --format='%(trailers:key=Signed-off-by)'`), and hosts act on some of them.

| Trailer | Meaning |
| --- | --- |
| `Co-authored-by: Name <email>` | **Not allowed by this skill.** Do not add it for agents, tools, or people, even when asked by a default template; see the SKILL.md rule. |
| `Signed-off-by: Name <email>` | Developer Certificate of Origin sign-off. Add it with `git commit -s`; projects that require DCO reject commits without it. |
| `Reviewed-by:`, `Acked-by:`, `Tested-by:` | Review credit, used by mailing-list projects such as Git and Linux. |
| `Refs: #123` | Mentions an issue without closing it. |
| `BREAKING CHANGE: text` | Conventional Commits breaking-change footer. |

Add trailers without editing the message by hand:

```bash
git commit --trailer "Refs: #123" -F /tmp/commit-msg.txt
```

Keep all trailers in one final paragraph with no blank lines between them, otherwise Git stops
recognizing the earlier ones.

## Keywords that close issues

Hosts close an issue when a commit carrying a keyword reaches the **default branch**.

| Host | Keywords | Example |
| --- | --- | --- |
| GitHub | close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved | `Fixes #123`, `Closes owner/repo#45` |
| GitLab | Same family, plus `implement`/`implements`; pattern is configurable per instance | `Closes #123`, `Closes group/project#45` |
| Bitbucket | close, closes, closed, closing, fix, fixed, fixes, fixing, resolve, resolves, resolved, resolving | `Fixes #123` |
| Azure DevOps | `Fixes AB#123` (in commits pushed to GitHub), or `#123` to link a work item | `Fixes AB#123` |
| Jira (any host) | The issue key anywhere in the message | `PROJ-123 Add retry` |

One keyword per issue: `Closes #1, closes #2`. `Closes #1, #2` closes only the first on GitHub.

Prefer putting the closing keyword in the pull request description when the team squash-merges:
the squash commit takes its message from the pull request.

## Commit message template

A template pre-fills the editor for humans who commit by hand:

```bash
git config commit.template .gitmessage     # per repository
```

```
# <type>(<scope>): <subject, imperative, max 72 chars>

# Why is this change needed? What does it change?

# Closes #
```

Lines starting with `#` are stripped from the final message.

## Enforcing the format

Checks in a `commit-msg` hook give fast feedback; the same check in CI is what actually
enforces it, because hooks can be skipped.

```bash
npm install --save-dev @commitlint/cli @commitlint/config-conventional
echo "export default { extends: ['@commitlint/config-conventional'] };" > commitlint.config.js
```

- Hook (Husky): `echo 'npx --no -- commitlint --edit "$1"' > .husky/commit-msg`
- CI: `npx commitlint --from origin/main --to HEAD --verbose`
- Squash-merging teams lint the pull request title instead of every commit.

## Rewording an existing message

- Last commit, not pushed: `git commit --amend -F /tmp/commit-msg.txt`
- Older or already pushed commits change history; that belongs to a history-rewriting
  workflow and needs the user's agreement first.
