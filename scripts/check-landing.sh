#!/bin/sh
# Run from a card's worktree with sh scripts/check-landing.sh.
# Exit 0 for a clean branch, 1 for findings, or 2 if the check cannot run.

set -eu

target=origin/master
tool_names='claude|anthropic|cursor'
prefix='[[:space:]#>*/;-]*(<!--[[:space:]]*)?'
session="^${prefix}(${tool_names}|codex)-session:"
coauthor="^${prefix}co-authored-by:.*(${tool_names})"
# Quoted examples and ordinary mentions are allowed.
signoff="(^|[^\`\"'])generated[[:space:]]+with[[:space:]]+[[]?(${tool_names})"
attribution="${session}|${coauthor}|${signoff}"
conventional_subject='^(feat|fix|chore|docs|test|refactor|perf|build|ci|style|revert)([(][^()]+[)])?!?: [^[:space:]]'

cannot_check() {
  printf 'check-landing: %s\n' "$1" >&2
  exit 2
}

git rev-parse --show-toplevel >/dev/null 2>&1 || cannot_check 'run this from a Git worktree'
git rev-parse --verify --quiet "$target^{commit}" >/dev/null || \
  cannot_check "$target is missing (run git fetch origin first)"
base=$(git merge-base "$target" HEAD) || cannot_check "HEAD and $target have no common commit"
commits=$(git rev-list "$target..HEAD") || cannot_check 'could not list branch commits'

status=0
for commit in $commits; do
  # Read the parents and displayed subject before the full message. Merge
  # commits may keep their default subject, but their messages are checked.
  record=$(git log -1 --no-show-signature --no-notes --format='%P%n%s%n%B' "$commit" --) || \
    cannot_check "could not read commit $commit"
  hits=$(printf '%s\n' "$record" | awk -v commit="$commit" -v attribution="$attribution" \
    -v subject_pattern="$conventional_subject" '
      NR == 1 { merge = NF > 1; next }
      NR == 2 {
        if (!merge && $0 !~ subject_pattern)
          print "commit " commit ": subject is not a Conventional Commit: " $0
        next
      }
      tolower($0) ~ attribution {
        print "commit " commit ": message line " (NR - 2) ": " substr($0, 1, 160)
      }
    ') || cannot_check "could not scan commit $commit"
  if [ -n "$hits" ]; then
    printf '%s\n' "$hits"
    status=1
  fi
done

# Use the merge base so the patch only describes changes made on this branch.
patch=$(git diff --no-color --no-ext-diff --no-textconv --no-relative --no-prefix \
  --find-renames --unified=0 "$base" HEAD --) || cannot_check 'could not read the branch diff'
hits=$(printf '%s\n' "$patch" | awk -v attribution="$attribution" '
  /^diff --git / { in_hunk = 0; next }
  !in_hunk && /^\+\+\+ / { file = substr($0, 5); sub(/\t$/, "", file); next }
  /^@@ / {
    match($0, /\+[0-9]+/)
    line_number = substr($0, RSTART + 1, RLENGTH - 1) + 0
    in_hunk = 1
    next
  }
  in_hunk && /^\+/ && tolower(substr($0, 2)) ~ attribution {
    print file ":" line_number ": " substr($0, 2, 160)
  }
  in_hunk && /^[+ ]/ { line_number++ }
') || cannot_check 'could not scan the branch diff'
if [ -n "$hits" ]; then
  printf '%s\n' "$hits"
  status=1
fi

exit "$status"
