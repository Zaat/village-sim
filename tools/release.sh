#!/bin/bash
# Release helper: tools/release.sh v0.17 "commit message"
# Runs the headless regression tests, builds the zip, syncs the repo clone, commits and pushes.
# Refuses to release unless a full green run exists for this exact code; SKIP_TESTS=1 only skips re-running when that is already true.
# Publishing the artifact and sending the zip are done separately.
set -e
V="$1"; MSG="$2"; [ -z "$V" ] && { echo "usage: tools/release.sh vX.Y \"message\""; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; PARENT="$(dirname "$ROOT")"; REPO="$PARENT/village-claudia"; cd "$ROOT"
# Clone preflight (v0.47 lesson: the clone was based on v0.43 while GitHub was at v0.46, so the push was rejected after the milestone had been closed)
git -C "$REPO" remote get-url origin | grep -q 'Zaat/village-sim' || { echo "REFUSED: $REPO origin is not Zaat/village-sim (village-claudia is archived). Fix: git -C $REPO remote set-url origin https://github.com/Zaat/village-sim"; exit 1; }
git -C "$REPO" fetch -q origin main || { echo "REFUSED: cannot fetch origin in $REPO"; exit 1; }
git -C "$REPO" merge-base --is-ancestor origin/main HEAD || { echo "REFUSED: $REPO is behind or diverged from GitHub main. Fix first: git -C $REPO stash -u; git -C $REPO merge origin/main -X ours; git -C $REPO stash pop (then check docs/releases and docs/screenshots are all present)"; exit 1; }
grep -q "APP_VERSION = '${V#v}'" src/debug.js || { echo "src/debug.js APP_VERSION does not match $V"; exit 1; }
# Release checklist (v0.35.1): the things that were forgotten once must now stop the release
grep -q "<sub>v${V#v} " README.md || { echo "REFUSED: README.md <sub> line does not say v${V#v} (bump it)"; exit 1; }
grep -q "version: '${V#v}'" src/helpui.js || { echo "REFUSED: ABOUT.version in src/helpui.js is not ${V#v}"; exit 1; }
[ -f "$REPO/docs/releases/$V.md" ] && grep -q "^### $V " "$REPO/CHANGELOG.md" || { echo "REFUSED: $REPO needs docs/releases/$V.md and a '### $V' entry in CHANGELOG.md"; exit 1; }
grep -q "(new in ${V#v})" "$REPO/docs/FEATURES.md" || { echo "REFUSED: $REPO/docs/FEATURES.md has no section marked (new in ${V#v}). Add what this release changes for the player."; exit 1; }
# Docs and GitHub cohesion (v0.39.1): the release must be recorded where people look for it
grep -q "^## ${V}[: ]" "$REPO/docs/ROADMAP.md" 2>/dev/null && { echo "REFUSED: docs/ROADMAP.md still lists $V as planned. Remove it (shipped work belongs in FEATURES and the changelog)."; exit 1; }
awk -v v="### $V " 'index($0,v)==1{f=1;next} /^### /{f=0} f' "$REPO/CHANGELOG.md" | grep -Eq "^Issues: .*#[0-9]+" || { echo "REFUSED: the '### $V' changelog entry needs a line 'Issues: #n, #m' naming the GitHub issues it closes."; exit 1; }
for L in $(grep -o '](\(docs/\|CHANGELOG\|LICENSE\)[^)#]*' README.md | sed 's/^](//' | sort -u); do [ -e "$REPO/$L" ] || [ -e "$ROOT/$L" ] || { echo "REFUSED: README.md links to $L, which does not exist."; exit 1; }; done
# Release screenshot (v0.47, Albert: the release pages stopped showing pictures around v0.30): x.y releases must show one on the GitHub release page.
# The release notes need an ABSOLUTE raw.githubusercontent.com link (a relative ../screenshots path does not render on a release page, as in v0.46) to a file that exists in docs/screenshots.
SHOT=$(grep -o 'https://raw.githubusercontent.com/Zaat/village-sim/main/docs/screenshots/[^) ]*' "$REPO/docs/releases/$V.md" | head -1)
case "$V" in v*.*.*) [ -n "$SHOT" ] || echo "note: $V has no screenshot in its release notes (patch releases may skip it)";; *)
  [ -n "$SHOT" ] || { echo "REFUSED: docs/releases/$V.md has no screenshot: add a line '![caption](https://raw.githubusercontent.com/Zaat/village-sim/main/docs/screenshots/$V-feature.png)' under the title and put the file in docs/screenshots (absolute link; relative links do not show on the release page)"; exit 1; }
  [ -f "$REPO/docs/screenshots/${SHOT##*/}" ] || [ -f "$ROOT/docs/screenshots/${SHOT##*/}" ] || { echo "REFUSED: the screenshot ${SHOT##*/} named in docs/releases/$V.md is not in docs/screenshots"; exit 1; };; esac
# What's new and the version lists (v0.41: v0.39.3 and v0.40 shipped without them)
grep -q "^\*\*\[${V} " README.md || { echo "REFUSED: README.md 'What's new' has no entry starting **[${V} (add one line for this release)"; exit 1; }
grep -qF "| [${V}](docs/releases/${V}.md) |" README.md || { echo "REFUSED: README.md release-history table has no row for ${V}"; exit 1; }
grep -qF "Current version: **${V}**" "$REPO/docs/ROADMAP.md" || { echo "REFUSED: $REPO/docs/ROADMAP.md does not say 'Current version: **${V}**'"; exit 1; }
grep -q "^${V}," "$ROOT/docs/dev-stats.csv" || { echo "REFUSED: docs/dev-stats.csv has no row for ${V} (node tools/devstats.js finish ${V})"; exit 1; }
grep -nE "Planned for ${V}( |\||$)|\*\*Planned\*\* ${V}( |$)|planned for ${V}( |\||$)" "$REPO/docs/KNOWN-ISSUES.md" "$REPO/docs/DESIGN.md" | head -3 | grep . && { echo "REFUSED: the lines above still say a shipped item is planned for ${V} (update KNOWN-ISSUES and DESIGN)"; exit 1; }
MSN=$(gh api "repos/Zaat/village-sim/milestones?state=all&per_page=100" --jq ".[] | select(.title|startswith(\"$V \")) | .number" 2>/dev/null | head -1)
[ -n "$MSN" ] || { echo "REFUSED: GitHub has no milestone starting with '$V '. Create it and put this release's issues in it (see docs/DEVELOPMENT.md)."; exit 1; }
[ "$(gh api repos/Zaat/village-sim/milestones/$MSN --jq '.open_issues + .closed_issues')" -ge 1 ] || { echo "REFUSED: milestone $V has no issues."; exit 1; }
git -C "$REPO" remote get-url origin 2>/dev/null | grep -q "Zaat/village-sim" || { echo "origin of $REPO was not Zaat/village-sim (it had reverted to the old repo once): setting it"; git -C "$REPO" remote set-url origin https://github.com/Zaat/village-sim; }
# Gate: the exact code being released must have a full green run on record (tools/run.js writes the stamp).
# Any source or test edit since then changes the hash, so SKIP_TESTS only works right after a green full run.
NOW=$(node tools/run.js hash); GREEN=$(node -e "try{console.log(require('./tests/.stamp.json').hash)}catch(e){console.log('none')}")
if [ "$NOW" != "$GREEN" ]; then
  if [ -n "$SKIP_TESTS" ]; then echo "REFUSED: SKIP_TESTS is set but the last green full run ($GREEN) is not this code ($NOW). Run tools/check.sh full first."; exit 1; fi
  node tools/run.js full || { echo "REFUSED: a suite failed. Fix it and release again."; exit 1; }
else echo "full run already green for this exact code ($NOW)"; fi
# x.y releases (not x.y.z) also need the browser page tests green for this source
case "$V" in v*.*.*) ;; *)
  PG=$(node -e "try{console.log(require('./tests/.stamp.json').pagesHash)}catch(e){console.log('none')}"); SH=$(node tools/run.js simhash)
  if [ "$PG" != "$SH" ]; then node tools/run.js pages || { echo "REFUSED: a page test failed."; exit 1; }; fi;; esac
# GitHub shows the release title as a heading, so the notes must not start with their own "# " heading (it appeared twice in v0.38.1, v0.38.2 and v0.39)
sed '1{/^# /d}' "$REPO/docs/releases/$V.md" | sed '1{/^[[:space:]]*$/d}' > "$PARENT/release-notes-$V.md"; echo "release notes without a duplicate heading: $PARENT/release-notes-$V.md"
rm -f "$PARENT/village-sim-$V.zip"; (cd "$PARENT" && zip -rq "village-sim-$V.zip" village-sim -x "*.png" "village-sim/node_modules/*"); echo "zip: $PARENT/village-sim-$V.zip"
if [ -d "$REPO/.git" ]; then
  tar cf - --exclude=node_modules --exclude='*.png' . | (cd "$REPO" && tar xf -)
  cd "$REPO" && git add -A && git commit -q -m "$V: $MSG

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01EvsuWaMaRoMJQAB9iM4xPe" && git push -q origin main && git log --oneline | head -1
  # record the release commit (the file lives in the sim folder too, so the next release cannot overwrite the line), then push that as a follow-up
  SHA=$(git rev-parse --short HEAD); cd "$ROOT"; grep -q "^$V " tools/release-commits.txt || echo "$V $SHA" >> tools/release-commits.txt; cp tools/release-commits.txt "$REPO/tools/release-commits.txt"
  # close this release's issues and milestone, naming the commit
  for N in $(gh api "repos/Zaat/village-sim/issues?milestone=$MSN&state=open&per_page=100" --jq '.[].number'); do
    gh api --method POST repos/Zaat/village-sim/issues/$N/comments -f body="Shipped in $V (commit $SHA). Release page: https://github.com/Zaat/village-sim/blob/main/docs/releases/$V.md" >/dev/null
    gh api --method PATCH repos/Zaat/village-sim/issues/$N -f state=closed -f state_reason=completed >/dev/null
    gh api --method POST repos/Zaat/village-sim/issues/$N/labels -f 'labels[]=done' >/dev/null; done
  gh api --method PATCH repos/Zaat/village-sim/milestones/$MSN -f state=closed >/dev/null
  cd "$REPO" && git add -A && git commit -q -m "$V: record release commit

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01EvsuWaMaRoMJQAB9iM4xPe" && git push -q origin main
fi
