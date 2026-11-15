---
name: securing-repositories
description: Keeps secrets and sensitive data out of git, responds when a secret has been committed or pushed (revoke, then purge history with git filter-repo and coordinate clones), and sets up commit signing with SSH or GPG keys, secret scanning and push protection. Use when the user committed or pushed a password, API key, token or .env file, asks to remove a file from git history, scrub sensitive data, sign commits, fix an unverified commit, or harden a repository on GitHub or GitLab.
license: MIT
compatibility: Requires git 2.34 or later for SSH signing; history purging requires git-filter-repo 2.47 or later.
metadata:
  version: "0.1.0"
---

# Securing repositories

Git keeps everything forever and copies it to every clone, fork, CI cache and backup. A secret
that reaches a pushed commit must be treated as public, whatever happens to the history
afterwards.

## A secret was committed

Work out where it is first; the response depends on it.

```bash
git log --all --oneline -S 'the-secret-or-a-unique-part' --   # which commits contain it
git branch -r --contains <sha>                                 # pushed? to which branches
```

**Only in local, unpushed commits:** remove it from those commits and move on.

```bash
# in the last commit
git rm --cached .env && echo ".env" >> .gitignore
git commit --amend --no-edit
# in an older unpushed commit: interactive rebase with "edit" on that commit, same fix
```

Then check: `git log --all -S '<secret>'` returns nothing reachable. Consider revoking anyway if
the key is powerful; it sat on disk in a file that may have synced elsewhere.

**Pushed anywhere (any branch, a fork, a PR, CI logs):**

```
- [ ] 1. Revoke or rotate the credential at its provider, now
- [ ] 2. Check the provider's access logs for use since the push
- [ ] 3. Replace it in the code with configuration (environment variable, secret manager)
- [ ] 4. Decide with the user whether to purge history (below)
- [ ] 5. Add guards so it does not happen again
```

Step 1 comes first and is not optional: bots scrape public pushes within minutes, and purging
history does not reach clones, forks or caches that already have it. Rewriting history is the
user's decision and needs everyone who works on the repository; on its own it is never the fix.

## Purging history

Use `git filter-repo` (not `git filter-branch`, which is slow and error-prone, and not BFG for
new work). The full, coordinated procedure, including host-side cleanup (cached PR views,
forks, support requests) and what every collaborator must do, is in
[references/purging-history.md](references/purging-history.md). Summary:

```bash
git clone --mirror git@github.com:owner/repo.git repo-clean && cd repo-clean
git filter-repo --sensitive-data-removal --invert-paths --path config/secrets.yml
#   or replace values everywhere:  --replace-text ../replacements.txt
git push --force --mirror origin
```

## Prevent it

- **`.gitignore` before the first commit**: `.env`, `.env.*` (with `!.env.example`), `*.pem`,
  `*.key`, credentials files, local config. Commit a `.env.example` with placeholder values.
- **Push protection** blocks known secret formats at push time: GitHub secret scanning push
  protection (free for public repositories, part of Secret Protection for private ones), GitLab
  secret push protection (Ultimate). Enable it on the repository or organization.
- **A pre-commit scanner** catches secrets before they are even committed:

  ```bash
  gitleaks git --staged --redact          # in a pre-commit hook
  gitleaks git --redact                   # scan the whole history once
  ```

  `trufflehog git file://. --only-verified` is the alternative that checks whether found
  secrets are live.
- **Short-lived credentials in CI**: OIDC federation to cloud providers instead of long-lived
  keys stored as repository secrets.
- Never put secrets in commit messages, branch names, PR descriptions or issue comments; those
  are as public as the code and harder to scrub.

## Signing commits

Signed commits prove that a commit was made by the holder of a key registered on the host, and
some branch rules require them. SSH signing reuses an SSH key and is the simplest:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

Then add the **same public key as a signing key** on the host (GitHub: Settings > SSH and GPG
keys > New SSH key > Key type "Signing key"; GitLab: Preferences > SSH keys, usage type "Signing"
or "Authentication & Signing"). An authentication-only key does not verify signatures.

Check locally:

```bash
echo "$(git config user.email) namespaces=\"git\" $(cat ~/.ssh/id_ed25519.pub)" >> ~/.ssh/allowed_signers
git config --global gpg.ssh.allowedSignersFile ~/.ssh/allowed_signers
git log --show-signature -1
```

GPG keys, S/MIME, re-signing existing commits, and why commits show "Unverified":
[references/commit-signing.md](references/commit-signing.md).

## Repository hardening checklist

- [ ] Default branch protected (pull requests, reviews, required checks, no force push).
- [ ] Secret scanning and push protection enabled.
- [ ] Dependency alerts and automated security updates enabled (Dependabot, Renovate, GitLab
      dependency scanning).
- [ ] CI workflows: minimal `permissions:`, third-party actions pinned to a full commit SHA,
      no untrusted input interpolated into shell steps, `pull_request_target` not checking out
      PR code.
- [ ] `SECURITY.md` explains how to report a vulnerability; private vulnerability reporting on.
- [ ] Collaborators reviewed; least privilege; deploy keys read-only unless they must push.
- [ ] Two-factor authentication required for the organization.

## Rules

- **Never print a found secret in full** in output, commit messages or PRs; show a prefix and
  the location.
- **Never bypass push protection** to get a real secret through. Bypass is for false positives
  and test fixtures, and it is the user's decision.
- **Do not rewrite shared history without the user's explicit go-ahead**, and only after the
  credential is revoked.
