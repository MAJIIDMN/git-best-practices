# Renaming the default branch

Rename on the host, not by pushing a new branch and deleting the old one. A host-side rename
retargets open pull requests, moves branch protection, and redirects old URLs.

## Before renaming

Search for the old name where a redirect cannot help:

```bash
git grep -n -E '\b(master)\b' -- '.github' '.gitlab-ci.yml' '*.yml' '*.yaml' '*.json' '*.md' 'Makefile' '*.sh'
```

Typical places: CI triggers (`branches: [master]`), deploy scripts, badges, documentation
links, dependency references (`git+https://...#master`), submodule `branch =` settings, and
external services such as package registries and documentation builders.

## GitHub

```bash
gh api -X POST "repos/{owner}/{repo}/branches/master/rename" -f new_name=main
```

Or **Settings > General > Default branch > Rename**. GitHub then retargets open pull requests,
updates branch protection rules that named the branch, redirects web URLs, and shows
contributors the commands to update their clones.

## GitLab

No single rename action exists:

1. Create the new branch from the old: `git push origin origin/master:refs/heads/main`.
2. **Settings > Repository > Branch defaults**: set `main` as the default branch.
3. **Settings > Repository > Protected branches**: protect `main` with the same rules.
4. Retarget open merge requests (`glab mr update <id> --target-branch main`).
5. Unprotect and delete `master`.

## Bitbucket and Azure DevOps

Create the new branch, set it as the main or default branch in the repository settings, move
branch permissions and policies, retarget open pull requests, then delete the old branch.

## Every existing clone

```bash
git branch -m master main
git fetch origin
git branch -u origin/main main
git remote set-head origin -a
```

`git remote set-head origin -a` updates `origin/HEAD`, which tools use to find the default
branch.

## New repositories

```bash
git config --global init.defaultBranch main
```

Git 3.0 makes `main` the built-in default for new repositories; hosts already create new
repositories with `main`.
