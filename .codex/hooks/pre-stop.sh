#!/bin/sh
# Codex Stop hook.
# Runs `npm test` only when post-edit.sh left this session's marker (it edited files). On
# failure it writes the output to stderr and exits 2, which makes Codex keep working.
# Only JSON may go to stdout: Codex treats other stdout from a Stop hook as an error.

session=$(jq -r '.session_id // empty')
if [ -z "$session" ]; then
  # Warn instead of blocking: Codex has no limit on Stop-hook continuations.
  echo '{"systemMessage":"pre-stop hook: cannot read session_id from the hook input (is jq installed?). npm test did not run."}'
  exit 0
fi
marker="$(git rev-parse --absolute-git-dir 2>/dev/null)/codex-test-pending-$session"
[ -e "$marker" ] || exit 0
cd "$(git rev-parse --show-toplevel)" || exit 0

# The sandbox blocks writes outside this checkout, and Vitest writes temporary files
# into the nearest node_modules folder. A worktree without a node_modules folder of
# its own (none, or a link to another checkout) fails at startup, so say what to do.
if [ ! -d node_modules ] || [ -L node_modules ]; then
  echo "pre-stop hook: this checkout has no node_modules folder of its own, so the sandboxed test run cannot write its temporary files. Run npm ci in this checkout." >&2
fi

# Hooks run outside the sandbox and the tests are code the agent can edit. Run them
# under this repository's permission profile.
if codex sandbox -P airbob-front -- npm test 1>&2; then
  rm -f "$marker"
  exit 0
fi

# Codex has no limit on Stop-hook continuations, so stop blocking after three
# failed runs and warn the user instead. The marker stays, so the next turn runs
# the tests again.
tries=$(cat "$marker")
tries=$((${tries:-0} + 1))
if [ "$tries" -ge 3 ]; then
  : >"$marker"
  echo '{"systemMessage":"pre-stop hook: the test command failed three times in a row, so the hook stopped blocking. The tests have not passed."}'
  exit 0
fi
echo "$tries" >"$marker"
exit 2
