#!/bin/sh
# Codex PostToolUse hook for apply_patch edits.
# Runs ESLint on the files the patch touched. On failure it writes the errors to
# stderr and exits 2, which Codex feeds back to the model.
# It also leaves a per-session marker so pre-stop.sh knows this session edited files.

input=$(cat)
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')
session=$(printf '%s' "$input" | jq -r '.session_id')

# tool_input.command is the patch text; its headers name the files, relative to cwd.
changed=
set --
while IFS= read -r file; do
  [ -n "$file" ] || continue
  case "$file" in
    /*) ;;
    *) file="$cwd/$file" ;;
  esac
  case "$file" in
    "$root"/*)
      changed=1
      if [ -f "$file" ]; then set -- "$@" "$file"; fi
      ;;
  esac
done <<EOF
$(printf '%s' "$input" | jq -r '.tool_input.command // empty' |
  sed -n -E 's/^\*\*\* (Add File|Update File|Delete File|Move to): //p')
EOF

[ -n "$changed" ] || exit 0
touch "$(git rev-parse --absolute-git-dir)/codex-test-pending-$session"

[ "$#" -gt 0 ] || exit 0
cd "$root" || exit 0
npx --no-install eslint --no-warn-ignored --max-warnings=0 "$@" 1>&2 || exit 2
