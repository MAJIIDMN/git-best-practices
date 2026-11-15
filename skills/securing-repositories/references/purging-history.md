# Purging sensitive data from history

## Contents

- Before starting
- Install git-filter-repo
- Rewrite
- Verify
- Publish
- Host-side cleanup
- Every collaborator
- Why not just delete the file in a new commit

## Before starting

1. **The credential is already revoked.** Purging is clean-up, not containment.
2. **Everyone agrees.** Every open pull request will need rebasing or recreating; every clone
   must be replaced or carefully cleaned. Announce a freeze on pushes.
3. **Merge or close open pull requests** where possible. Rewritten history orphans them.
4. **Back up**: `git clone --mirror <url> repo-backup.git`, kept somewhere private, deleted once
   the rewrite is confirmed (it still contains the secret).

## Install git-filter-repo

```bash
brew install git-filter-repo          # macOS
pipx install git-filter-repo          # anywhere with Python 3
apt install git-filter-repo           # recent Debian and Ubuntu
git filter-repo --version             # 2.47 or later for --sensitive-data-removal
```

## Rewrite

Work in a fresh mirror clone, which has every branch and tag:

```bash
git clone --mirror git@github.com:owner/repo.git repo-clean
cd repo-clean
```

Remove files everywhere in history:

```bash
git filter-repo --sensitive-data-removal --invert-paths \
  --path config/secrets.yml --path .env
git filter-repo --sensitive-data-removal --invert-paths --path-glob '*.pem'
```

Replace secret values but keep the files:

```bash
cat > ../replacements.txt <<'EOF'
sk_live_51Hxxxxxxxxxxxxxxxx==>REMOVED_STRIPE_KEY
regex:AKIA[0-9A-Z]{16}==>REMOVED_AWS_KEY_ID
EOF
git filter-repo --sensitive-data-removal --replace-text ../replacements.txt
```

`--sensitive-data-removal` makes filter-repo fetch every ref (including `refs/pull/*` on
GitHub), report which commits changed, and print the "first changed commit" that the host
support team needs. Delete `../replacements.txt` afterwards; it contains the secret.

## Verify

```bash
git log --all --oneline -S 'sk_live_51H' | head       # must print nothing
git grep -n 'sk_live_51H' $(git rev-list --all) | head # must print nothing
git log --all --oneline -- .env | head                 # must print nothing for removed paths
```

## Publish

```bash
git push --force --mirror origin
```

Protected branches and tags reject this. An administrator temporarily allows force pushes (or
adds a bypass) for the duration, then restores the rules immediately.

Pushes of `refs/pull/*` are rejected by GitHub; that is expected, and why the support step below
exists.

## Host-side cleanup

**GitHub:**

- Old commits stay reachable through cached pull request views and by SHA until garbage
  collected. Contact GitHub Support with the repository, the "first changed commit" SHAs
  reported by filter-repo, and the affected pull requests; they remove cached views and run
  garbage collection. Support helps only when rotating the credential cannot mitigate the risk.
- Forks keep their own copies; ask fork owners to delete or clean them.
- Re-run secret scanning and close the alert as revoked.

**GitLab:**

- Settings > Repository > Repository maintenance > "Remove blobs" accepts a list of blob IDs
  (from `git filter-repo --analyze` or `git rev-list --objects --all`), then run housekeeping
  ("Prune unreachable objects").
- Alternatively export the project, run filter-repo on the bundle, and import with the
  repository cleanup tool (`commit-map` file from filter-repo).

**Everywhere:** CI caches and artifacts, container images built from the old commits, package
tarballs, wikis, issue attachments, and chat messages may also hold the secret.

## Every collaborator

The safest instruction: **delete the old clone and clone again.** Old clones still contain the
secret and, pushed again, reintroduce the old history.

For someone with unpushed work:

```bash
git fetch origin
git switch -c rescue
git rebase --onto origin/main <old-base-sha> rescue   # replay only their own commits
# never merge an old branch into the rewritten history
```

Then delete the old clone. Branches based on pre-rewrite commits must be rebased, never merged.

## Why not just delete the file in a new commit

A new commit removes the file from the current version only. Every earlier commit still
contains it, and `git log -p`, the host's history view, and every clone still show it. That is
why containment is revocation, and purging is a separate, coordinated rewrite.
