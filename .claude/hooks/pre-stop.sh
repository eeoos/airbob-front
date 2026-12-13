#!/bin/sh
# Claude Code Stop hook.
# Runs `npm test` only when post-edit.sh left this session's marker in the checkout
# the session is in. On failure it writes the output to stderr and exits 2, which
# keeps Claude working.

input=$(cat)
session=$(printf '%s' "$input" | jq -r '.session_id // empty')
if [ -z "$session" ]; then
  # Exit 1 is a non-blocking error: Claude Code shows it and lets the session stop.
  echo "pre-stop hook: cannot read session_id from the hook input (is jq installed?)" >&2
  exit 1
fi
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')
root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || exit 0
marker="$(git -C "$root" rev-parse --absolute-git-dir)/claude-test-pending-$session"
[ -e "$marker" ] || exit 0
cd "$root" || exit 1

# The sandbox blocks writes outside this checkout, and Vitest writes temporary files
# into the nearest node_modules folder. A worktree without a node_modules folder of
# its own (none, or a link to another checkout) fails at startup, so say what to do.
if [ ! -d node_modules ] || [ -L node_modules ]; then
  echo "pre-stop hook: this checkout has no node_modules folder of its own, so the sandboxed test run cannot write its temporary files. Run npm ci in this checkout." >&2
fi

# Hooks run outside the sandbox and the tests are code the agent can edit. Run them
# under the Codex permission profile that mirrors the sandbox settings.
if codex sandbox -P airbob-front -- npm test 1>&2; then
  rm -f "$marker"
  exit 0
fi

# With an empty stdout, Claude Code takes exit 2 for a missing hook script when
# stderr contains "No such file" or "can't open", and does not block. Test output
# can contain those words, so keep stdout non-empty.
echo "pre-stop hook: the test command failed; the tests have not passed"
exit 2
