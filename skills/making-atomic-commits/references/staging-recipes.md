# Staging recipes

Non-interactive ways to put exactly the right changes in the index. Every recipe ends with
`git diff --staged` to confirm the result.

## Contents

- Stage whole files
- Stage some hunks of a file
- Stage part of a new (untracked) file
- Answer `git add -p` from a pipe
- Unstage
- Stop tracking a file without deleting it
- Renames and deletions
- Check what a commit will contain
- Test only the staged content
- Commit some staged paths and leave the rest staged

## Stage whole files

```bash
git add -- path/one path/two        # named files
git add -u -- src/                  # modified and deleted tracked files under src/, no new files
git add -- '*.md'                   # quoted so git expands the pattern, not the shell
```

## Stage some hunks of a file

Edit a patch and apply it to the index only:

```bash
git diff -- path/file > /tmp/part.patch
# remove unwanted hunks from /tmp/part.patch
git apply --cached --recount /tmp/part.patch
```

- A hunk starts at a line beginning with `@@` and runs to the next `@@` or the next
  `diff --git` line. Delete whole hunks; keep the file header (`diff --git`, `index`, `---`,
  `+++`).
- `--recount` lets git fix the line counts in hunk headers after editing.
- To drop single lines inside a hunk: delete an added line (`+...`) entirely, and change a
  removed line's leading `-` to a space. Then apply with `--recount`.
- If `git apply` reports "patch does not apply", the file changed since the patch was made.
  Regenerate the patch.

Smaller hunks make this easier. `git diff -U1 -- path/file` produces hunks with one line of
context, which separates changes that sit close together.

## Stage part of a new (untracked) file

An untracked file does not appear in `git diff`. Register it first:

```bash
git add -N -- path/new-file         # "intent to add": tracked, but with empty staged content
git diff -- path/new-file > /tmp/new.patch
# edit the patch, then:
git apply --cached --recount /tmp/new.patch
```

## Answer `git add -p` from a pipe

`git add -p` reads its answers from standard input, so a known sequence can be scripted:

```bash
printf 'y\nn\ny\n' | git add -p -- path/file
```

Use this only when the number and order of hunks is known (check with
`git diff -- path/file | grep -c '^@@'`). The patch-editing recipe above is more predictable.
Useful answers: `y` stage, `n` skip, `s` split the hunk into smaller ones, `q` quit.

## Unstage

```bash
git restore --staged -- path/file   # unstage the whole file, keep the working-tree changes
git diff --staged -- path/file > /tmp/un.patch
# keep only the hunks to unstage, then:
git apply --cached --reverse --recount /tmp/un.patch
```

## Stop tracking a file without deleting it

```bash
git rm --cached -- path/file        # then add the path to .gitignore
```

## Renames and deletions

```bash
git mv old/path new/path            # stages the rename
git rm -- path/file                 # stages the deletion
git add -A -- old/dir new/dir       # stages a move done outside git, limited to those paths
```

Commit a rename before editing the moved file. Git records no rename metadata; it infers
renames from content similarity (50% by default), so a moved and heavily edited file shows up
as a delete plus an add, and `git log --follow` loses its history.

## Check what a commit will contain

```bash
git diff --staged --stat            # files
git diff --staged                   # content
git diff                            # what stays behind
git status --short                  # column 1 = staged, column 2 = not staged
```

## Test only the staged content

```bash
git stash push --keep-index --include-untracked -m "atomic-check"
# build and test
git stash pop
```

This round-trips cleanly when the build leaves tracked files untouched. `git stash pop` reports
a conflict in two cases: a **new** file is only partly staged, or the build step rewrote a file
(a formatter, a snapshot update). After a conflicted pop the stash is kept and everything it
held ends up staged, so the split is lost. Recover the full working tree and start staging
again:

```bash
git checkout --theirs -- path/file  # take the stashed (complete) version of each conflicted file
git stash drop
git reset                           # unstage everything; working-tree content is unchanged
```

To avoid the round trip entirely, export the staged content to a scratch directory and test it
there. The working tree and index are not touched:

```bash
git checkout-index --all --prefix=/tmp/staged-tree/    # the trailing slash is required
# install dependencies, build and test inside /tmp/staged-tree
```

## Commit some staged paths and leave the rest staged

```bash
git commit -F /tmp/commit-msg.txt -- path/one path/two
```

With paths given, git commits the current working-tree content of those paths only, ignoring
what is staged for other files.
