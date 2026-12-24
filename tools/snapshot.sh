#!/bin/bash
# tools/snapshot.sh [check.sh arguments...]   run tests on a copy of the tree, so work can go on meanwhile (#410).
# The copy's timings and run log are written back here when it ends, so no run goes unmeasured.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SNAP="$(mktemp -d /tmp/snap.XXXXXX)"
cp -r "$ROOT/." "$SNAP/"
N=$(cat "$SNAP/tests/runlog.jsonl" 2>/dev/null | wc -l)
echo "snapshot in $SNAP (commit $(git -C "$ROOT" rev-parse --short HEAD))"
"$SNAP/tools/check.sh" "${@:-full}"; R=$?
tail -n +$((N + 1)) "$SNAP/tests/runlog.jsonl" >> "$ROOT/tests/runlog.jsonl"
cp "$SNAP/tests/timings.json" "$ROOT/tests/timings.json"
rm -rf "$SNAP"
exit $R
