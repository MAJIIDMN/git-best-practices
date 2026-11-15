# git-best-practices

Agent Skills that teach coding agents to use git and git hosts (GitHub, GitLab, Bitbucket,
Azure DevOps, Gitea) the way experienced engineers do: atomic commits with clear messages, safe
pushes, rollbacks that do not lose work, pull requests that are easy to review, and releases
that can be trusted.

There is one skill per action, so an agent loads only what the current task needs. All of them
install with a single command.

The skills follow the [open Agent Skills format](https://agentskills.io/specification) and work
in Claude Code, Codex, Cursor, and any other agent that supports it.

## Install

Pick one. Each installs all 18 skills.

```bash
# npm: into the current project's .claude/skills
npx git-best-practices

# npm: for every project (~/.claude/skills)
npx git-best-practices -g

# any agent that supports Agent Skills (Claude Code, Codex, Cursor, ...)
npx skills add MAJIIDMN/git-best-practices
```

Claude Code plugin (type inside a session). The plugin is named `git-skill`, so its skills
appear with that prefix, such as `git-skill:undoing-changes` and `/git-skill:pushing-changes`:

```
/plugin marketplace add MAJIIDMN/git-best-practices
/plugin install git-skill@git-best-practices
```

The npm and `skills` installs copy plain skill folders, which have no prefix (skill names may
only contain lower-case letters, digits and hyphens), so there they are `/undoing-changes`.

Installer options: `npx git-best-practices --list` shows the skills,
`npx git-best-practices pushing-changes undoing-changes` installs only those, `--agents`
installs into `.agents/skills` (Codex, Cursor and others), `--force` overwrites an older install.

Open a new agent session afterwards. The skills trigger on their own when a request matches,
for example "push this branch", "undo my last commit", or "open a PR for this". In Claude Code
they can also be called directly, e.g. `/git-skill:undoing-changes` (plugin) or
`/undoing-changes` (npm or `skills` install).

## Skills

### Committing

| Skill | What it does |
| --- | --- |
| [`writing-commit-messages`](skills/writing-commit-messages/SKILL.md) | Writes commit messages in the repository's own convention (Conventional Commits or plain), never adds `Co-authored-by` trailers, with a bundled checker |
| [`making-atomic-commits`](skills/making-atomic-commits/SKILL.md) | Splits messy changes into small, self-contained commits, stages by hunk without interactive prompts, keeps secrets and build output out |

### Sharing and syncing

| Skill | What it does |
| --- | --- |
| [`pushing-changes`](skills/pushing-changes/SKILL.md) | Pushes safely: preflight script, upstream setup, rejected-push fixes, `--force-with-lease`, push options |
| [`syncing-with-remote`](skills/syncing-with-remote/SKILL.md) | Fetches and integrates with fast-forward, rebase or merge, and keeps feature branches current |
| [`managing-branches`](skills/managing-branches/SKILL.md) | Creates, names, renames and cleans up branches; chooses a branching strategy |
| [`switching-context`](skills/switching-context/SKILL.md) | Sets work aside with stash, WIP commits or worktrees, including worktrees for parallel agents |

### Fixing and rolling back

| Skill | What it does |
| --- | --- |
| [`undoing-changes`](skills/undoing-changes/SKILL.md) | Picks the right undo (restore, reset, revert, reflog) for every stage, rolls back merged PRs and releases, recovers lost work |
| [`resolving-merge-conflicts`](skills/resolving-merge-conflicts/SKILL.md) | Resolves merge, rebase and cherry-pick conflicts by intent, handles lockfiles and generated files, verifies before continuing |
| [`rewriting-history`](skills/rewriting-history/SKILL.md) | Squashes, rewords, splits and drops commits with non-interactive rebase and `git history`, with backups |
| [`cherry-picking-commits`](skills/cherry-picking-commits/SKILL.md) | Backports fixes to release branches with `-x`, upstream first, without duplicate history |
| [`investigating-history`](skills/investigating-history/SKILL.md) | Answers "who, when, why" with blame, pickaxe, `log -L`, and automated `git bisect` |

### Pull requests and releases

| Skill | What it does |
| --- | --- |
| [`creating-pull-requests`](skills/creating-pull-requests/SKILL.md) | Opens small, well-described PRs/MRs with `gh`, `glab` and others; drafts; stacked PRs |
| [`reviewing-pull-requests`](skills/reviewing-pull-requests/SKILL.md) | Reviews in priority order with severity-labelled comments and a clear verdict; responds to review |
| [`merging-pull-requests`](skills/merging-pull-requests/SKILL.md) | Chooses squash, merge or rebase; auto-merge, merge queues and merge trains; diagnoses blocked PRs |
| [`releasing-versions`](skills/releasing-versions/SKILL.md) | Computes the next semver from commits, writes changelogs and notes, tags and publishes releases |

### Repository setup and security

| Skill | What it does |
| --- | --- |
| [`configuring-git`](skills/configuring-git/SKILL.md) | Identity, recommended config, `.gitignore`, `.gitattributes`, line endings, Git LFS, hooks, authentication |
| [`protecting-branches`](skills/protecting-branches/SKILL.md) | GitHub rulesets, required checks, CODEOWNERS, merge queues; GitLab protected branches and approval rules |
| [`securing-repositories`](skills/securing-repositories/SKILL.md) | Responds to leaked secrets (revoke first, then `git filter-repo`), commit signing, push protection, hardening |

## Principles behind the skills

- **Look before acting.** Every workflow starts by reading state (`git status`, the diff, the
  outgoing commits, the PR checks) instead of guessing.
- **Never lose work.** Destructive commands get a backup branch or stash first, and the user is
  told exactly what will be discarded. Shared history is undone with `git revert`, not rewritten.
- **The repository's conventions win.** Commit style, branch names, PR templates and merge
  methods are read from the repository before falling back to defaults.
- **Non-interactive by design.** Agents cannot drive editors or `-i` prompts, so the skills use
  message files, patch files, `GIT_SEQUENCE_EDITOR`, and CLI flags that work unattended.
- **Ask before outward-facing actions.** Pushing, merging, force pushing, changing protection
  rules and publishing releases happen only when the user asked for them.

Bundled scripts (Node.js 20+, no dependencies):

| Script | Purpose |
| --- | --- |
| `writing-commit-messages/scripts/check-message.mjs` | Lints a commit message (Conventional Commits or plain style) |
| `pushing-changes/scripts/preflight-push.mjs` | Reports what a push would send and flags secrets, large files, divergence, pushes to main |
| `releasing-versions/scripts/next-version.mjs` | Suggests the next semantic version from Conventional Commits |

## Development

```bash
npm install
npm run check          # strict validation of every skill + tests
node bin/install.mjs   # try the local skills in the current project's .claude/skills
```

Each skill has `evals/evals.json` with scenarios for comparing agent output with and without
the skill. New skills are scaffolded in the
[skill-creation](https://github.com/MAJIIDMN/skill-creation) template and copied here as a
finished `skills/<name>/` folder.

## Sources

The skills are based on official documentation, current as of Git 2.56 (September 2026):

- Git: [reference manual](https://git-scm.com/docs), [Git 3.0 breaking changes](https://git-scm.com/docs/BreakingChanges),
  [git-history](https://git-scm.com/docs/git-history), release highlights for
  [2.54](https://github.blog/2026/04/23/highlights-from-git-2-54) and
  [2.56](https://github.blog/2026-09-28-highlights-from-git-2-56/)
- GitHub: [pull requests](https://docs.github.com/en/pull-requests), [rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets),
  [rules REST API](https://docs.github.com/en/rest/repos/rules), [merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue),
  [stacked pull requests](https://github.blog/changelog/2026-10-06-stacked-pull-requests-generally-available),
  [removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository),
  [commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification),
  [immutable releases](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/immutable-releases),
  [large files](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github),
  [GitHub CLI manual](https://cli.github.com/manual/)
- GitLab: [push options](https://docs.gitlab.com/topics/git/commit/), [merge methods](https://docs.gitlab.com/user/project/merge_requests/methods/),
  [GitLab CLI](https://docs.gitlab.com/cli/)
- [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/),
  [Semantic Versioning 2.0.0](https://semver.org/), [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)

## License

[MIT](LICENSE)
