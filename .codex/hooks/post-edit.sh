#!/bin/sh
# Codex PostToolUse hook for apply_patch edits.
# Runs ESLint on the files the patch touched. On failure it writes the errors to
# stderr and exits 2, which Codex feeds back to the model.
# It also leaves a per-session marker so pre-stop.sh knows this session edited files.

input=$(cat)
session=$(printf '%s' "$input" | jq -r '.session_id // empty')
if [ -z "$session" ]; then
  echo "post-edit hook: cannot read session_id from the hook input (is jq installed?)" >&2
  exit 2
fi
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')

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
touch "$(git rev-parse --absolute-git-dir)/codex-test-pending-$session" || exit 2

[ "$#" -gt 0 ] || exit 0
cd "$root" || exit 2

# Hooks run outside the sandbox and ESLint executes the repository's config, which
# the agent can edit. Run it under this repository's permission profile.
codex sandbox -P airbob-front -- \
  npx --no-install eslint --no-warn-ignored --max-warnings=0 "$@" 1>&2 || exit 2
