# Commit signing

## Which key type

| Type | Choose when |
| --- | --- |
| SSH | Default. Reuses a key people already have; supported by GitHub, GitLab, Bitbucket, Gitea |
| GPG | The organization already uses GPG, or keys need expiry and revocation |
| S/MIME (X.509) | Required by the organization's certificate authority |
| Keyless (gitsign / Sigstore) | Signing tied to an identity provider instead of a long-lived key; GitHub and GitLab do not show these as verified by default |

## SSH signing

```bash
ssh-keygen -t ed25519 -C "you@example.com" -f ~/.ssh/id_ed25519_signing   # or reuse an existing key
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

Register the public key on the host **as a signing key**. Local verification needs an allowed
signers file (see SKILL.md).

## GPG signing

```bash
gpg --full-generate-key                                  # ed25519 or RSA 4096; use the commit email
gpg --list-secret-keys --keyid-format=long               # sec   ed25519/3AA5C34371567BD2
git config --global user.signingkey 3AA5C34371567BD2
git config --global commit.gpgsign true
gpg --armor --export 3AA5C34371567BD2                    # paste into the host's GPG keys page
```

If signing fails with `gpg failed to sign the data`: `export GPG_TTY=$(tty)` in the shell
profile, and make sure `gpg-agent` is running and a pinentry program is installed.

## Why a commit shows "Unverified"

| Cause | Fix |
| --- | --- |
| The key is not registered on the host, or registered only for authentication | Add it as a signing key |
| The commit email is not a verified email on the account | Add and verify the email, or commit with the account's email (`git config user.email`) |
| GPG key email does not match the commit email | Add the email as a UID to the GPG key and re-upload it |
| The key expired or was revoked before the commit was first verified | Extend expiry and re-upload; GitHub keeps verification records for commits verified before expiry |
| Commit was rebased or squashed by the host (GitHub's "Rebase and merge") | The host cannot sign as the author; squash merges are signed by the host, rebase merges are not. Rebase locally and push |
| Someone else's commit in the branch | Each author signs their own commits |

GitHub's vigilant mode marks unsigned commits attributed to the user as "Unverified", which
exposes commits made by others impersonating them.

## Re-signing commits that are not pushed yet

```bash
git rebase --exec 'git commit --amend --no-edit -S' origin/main
```

For commits already pushed to the user's own branch, follow with
`git push --force-with-lease --force-if-includes`. Never re-sign shared history.

## Signed tags

```bash
git tag -s v1.5.0 -m "v1.5.0"
git tag -v v1.5.0
```

## Requiring signatures

GitHub: ruleset rule `required_signatures` (or "Require signed commits" in branch protection).
GitLab: push rule "Reject unsigned commits" (Premium and above). Commits created by the host
(web edits, squash merges) are signed by the host's own key and count as verified.
