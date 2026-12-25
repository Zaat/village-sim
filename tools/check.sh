#!/bin/bash
# tools/check.sh [quick|full|pages|hash|suite...] [--bail]
#  (none)/quick  only the suites the changed files can affect since the last full green run (UI-only edits need none)
#  full          every node suite AND every browser page test; writes both green stamps when everything passes
#  pages         browser page tests (playwright); run before every x.y release
#  suite names   just those suites, e.g.  tools/check.sh regime_events strife_events
D="$(cd "$(dirname "$0")" && pwd)"
node "$D/undef.js" || exit 1      # undefined names, a few seconds
if [ "$1" = full ]; then       # "full" means full: the page tests are part of it
  shift; node "$D/run.js" full "$@"; a=$?; node "$D/run.js" pages "$@"; b=$?; exit $((a || b))
fi
exec node "$D/run.js" "$@"
