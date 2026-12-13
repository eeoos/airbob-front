#!/bin/sh
# Codex Stop hook.
# Runs `npm test` only when post-edit.sh left this session's marker (it edited files). On
# failure it writes the output to stderr and exits 2, which makes Codex keep working.
# Nothing may go to stdout: Codex treats non-JSON stdout from a Stop hook as an error.

session=$(jq -r '.session_id')
marker="$(git rev-parse --absolute-git-dir 2>/dev/null)/codex-test-pending-$session"
[ -e "$marker" ] || exit 0
cd "$(git rev-parse --show-toplevel)" || exit 0

if npm test 1>&2; then
  rm -f "$marker"
  exit 0
fi

# Codex has no limit on Stop-hook continuations, so stop blocking after three
# failed runs. The marker stays, so the next turn runs the tests again.
tries=$(cat "$marker")
tries=$((${tries:-0} + 1))
if [ "$tries" -ge 3 ]; then
  : >"$marker"
  exit 0
fi
echo "$tries" >"$marker"
exit 2
