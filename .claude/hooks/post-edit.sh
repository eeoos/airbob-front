#!/bin/sh
# Claude Code PostToolUse hook for Edit and Write.
# Leaves a per-session marker in the checkout that holds the edited file, then runs
# ESLint on the file. On failure it writes the errors to stderr and exits 2, which
# Claude Code feeds back to the model.

input=$(cat)
session=$(printf '%s' "$input" | jq -r '.session_id // empty')
if [ -z "$session" ]; then
  echo "post-edit hook: cannot read session_id from the hook input (is jq installed?)" >&2
  exit 2
fi
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')
[ -n "$file" ] || exit 0

# Use the checkout that holds the file, and only when it belongs to this repository.
# CLAUDE_PROJECT_DIR stays at the directory the session started in, even after the
# session enters a worktree.
common_dir() { git -C "$1" rev-parse --path-format=absolute --git-common-dir 2>/dev/null; }
root=$(git -C "$(dirname "$file")" rev-parse --show-toplevel 2>/dev/null) || exit 0
[ "$(common_dir "$root")" = "$(common_dir "$CLAUDE_PROJECT_DIR")" ] || exit 0

touch "$(git -C "$root" rev-parse --absolute-git-dir)/claude-test-pending-$session" || exit 2
cd "$root" || exit 2

# Hooks run outside the sandbox and ESLint executes the repository's config, which
# the agent can edit. Run it under the Codex permission profile that mirrors the
# sandbox settings (.codex/config.toml).
codex sandbox -P airbob-front -- \
  npx --no-install eslint --no-warn-ignored --max-warnings=0 "$file" 1>&2 || exit 2
