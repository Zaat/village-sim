#!/bin/bash
# Release helper (v0.49 rewrite: the dev tree IS the git clone, so there is no second copy to sync).
#   tools/release.sh check vX.Y                 preflight only: lists EVERY problem at once, changes nothing
#   tools/release.sh ship  vX.Y "message"       check, tests (node and pages), commit, push, verify, close issues, prepare the release page and the artifact list
#   tools/release.sh ship  vX.Y "message" --dry everything except commit, push and closing issues (to try the script)
#   tools/release.sh vX.Y "message"             same as ship
# After "ship" the person doing the release only has to: run the generated Mac script (GitHub release page), publish the artifact file list, send the zip.
# Nothing is closed or recorded unless the push really reached GitHub.
set -u
MODE="ship"; case "${1:-}" in check|ship) MODE="$1"; shift;; esac
V="${1:-}"; MSG="${2:-}"; DRY=""; [ "${3:-}" = "--dry" ] && DRY=1
[ -z "$V" ] && { echo "usage: tools/release.sh check vX.Y | ship vX.Y \"message\" [--dry]"; exit 1; }
[ "$MODE" = ship ] && [ -z "$MSG" ] && { echo "usage: tools/release.sh ship vX.Y \"message\""; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; PARENT="$(dirname "$ROOT")"; OUT="$PARENT/release-$V"; cd "$ROOT"
N="${V#v}"; PROBS=(); bad() { PROBS+=("$1"); }
say() { printf '%s\n' "$*"; }
die() { say "STOPPED: $*"; exit 1; }

# ---- 1. the git repository: repair what the environment resets, then refuse only what cannot be repaired ----
[ -d .git ] || die "$ROOT is not a git repository. Clone Zaat/village-sim here first."
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/Zaat/village-sim
git remote get-url origin | grep -q 'Zaat/village-sim' || { say "origin was not Zaat/village-sim (an old repo it fell back to once): setting it"; git remote set-url origin https://github.com/Zaat/village-sim; }
git fetch -q origin main || die "cannot fetch origin (GitHub). Check the network and try again."
git checkout -q main 2>/dev/null || true
if ! git merge-base --is-ancestor origin/main HEAD; then
  if git merge-base --is-ancestor HEAD origin/main; then say "this copy is behind GitHub main: fast-forwarding (your uncommitted files are kept)"; git merge -q --ff-only origin/main || die "could not fast-forward; commit or stash the files that clash, then try again."
  else die "this copy and GitHub main have diverged. Look at: git log --oneline origin/main..HEAD ; git log --oneline HEAD..origin/main. Never force-push."; fi
fi

# ---- 2. the checklist: every problem is collected, then shown together ----
grep -q "APP_VERSION = '$N'" src/debug.js || bad "src/debug.js APP_VERSION is not $N"
grep -q "version: '$N'" src/helpui.js || bad "ABOUT.version in src/helpui.js is not $N"
grep -q "<sub>v$N " README.md || bad "README.md <sub> line does not say v$N"
[ -f "docs/releases/$V.md" ] || bad "docs/releases/$V.md is missing"
grep -q "^### $V " CHANGELOG.md || bad "CHANGELOG.md has no '### $V' entry"
awk -v v="### $V " 'index($0,v)==1{f=1;next} /^### /{f=0} f' CHANGELOG.md | grep -Eq "^Issues: .*#[0-9]+" || bad "the '### $V' changelog entry needs a line 'Issues: #n, #m'"
grep -q "(new in $N)" docs/FEATURES.md || bad "docs/FEATURES.md has no section marked (new in $N)"
grep -q "^## ${V}[: ]" docs/ROADMAP.md 2>/dev/null && bad "docs/ROADMAP.md still lists $V as planned"
grep -qF "Current version: **$V**" docs/ROADMAP.md || bad "docs/ROADMAP.md does not say 'Current version: **$V**'"
grep -q "^\*\*\[$V " README.md || bad "README.md 'What's new' has no entry starting **[$V"
grep -qF "| [$V](docs/releases/$V.md) |" README.md || bad "README.md release-history table has no row for $V"
grep -q "^$V," docs/dev-stats.csv || bad "docs/dev-stats.csv has no row for $V (node tools/devstats.js finish $V)"
for L in $(grep -o '](\(docs/\|CHANGELOG\|LICENSE\)[^)#]*' README.md | sed 's/^](//' | sort -u); do [ -e "$ROOT/$L" ] || bad "README.md links to $L, which does not exist"; done
PL=$(grep -nE "Planned for ${V}( |\||$)|\*\*Planned\*\* ${V}( |$)|planned for ${V}( |\||$)" docs/KNOWN-ISSUES.md docs/DESIGN.md 2>/dev/null | head -3); [ -z "$PL" ] || bad "these lines still say an item is planned for $V: $PL"
SHOT=$(grep -o 'https://raw.githubusercontent.com/Zaat/village-sim/main/docs/screenshots/[^) ]*' "docs/releases/$V.md" 2>/dev/null | head -1)
case "$V" in v*.*.*) ;; *)
  if [ -z "$SHOT" ]; then bad "docs/releases/$V.md has no screenshot (absolute raw.githubusercontent.com link to a file in docs/screenshots)"
  elif [ ! -f "docs/screenshots/${SHOT##*/}" ]; then bad "the screenshot ${SHOT##*/} named in docs/releases/$V.md is not in docs/screenshots"; fi;; esac
MSN=$(gh api "repos/Zaat/village-sim/milestones?state=all&per_page=100" --jq ".[] | select(.title|startswith(\"$V \")) | .number" 2>/dev/null | head -1)
if [ -z "$MSN" ]; then bad "GitHub has no milestone starting with '$V ' (create it and put this release's issues in it)"
else [ "$(gh api repos/Zaat/village-sim/milestones/$MSN --jq '.open_issues + .closed_issues' 2>/dev/null)" -ge 1 ] 2>/dev/null || bad "milestone $V has no issues"; MTITLE=$(gh api repos/Zaat/village-sim/milestones/$MSN --jq .title); fi
# files about to be committed: nothing huge or private by accident
git add -A -n >/dev/null 2>&1
BIG=$(git status --porcelain | awk '{print $2}' | while read -r f; do [ -f "$f" ] && [ "$(stat -c %s "$f")" -gt 1500000 ] && echo "$f"; done | head -5)
[ -z "$BIG" ] || [ -n "${ALLOW_BIG:-}" ] || bad "files over 1.5 MB would be committed (set ALLOW_BIG=1 if intended): $(echo $BIG | tr '\n' ' ')"
# the tests: which stamps are current for this exact code
NOW=$(node tools/run.js hash); GREEN=$(node -e "try{console.log(require('./tests/.stamp.json').hash)}catch(e){console.log('none')}")
PG=$(node -e "try{console.log(require('./tests/.stamp.json').pagesHash)}catch(e){console.log('none')}"); SH=$(node tools/run.js simhash)
NEEDNODE=""; NEEDPAGES=""; PATCHQ=""; [ "$NOW" = "$GREEN" ] || NEEDNODE=1
case "$V" in v*.*.*) [ -z "$NEEDNODE" ] || { NEEDNODE=""; PATCHQ=1; };; *) [ "$PG" = "$SH" ] || NEEDPAGES=1;; esac       # v0.49 (#285): a patch (x.y.z) runs only the suites its changed files can affect plus the save/golden smoke; an x.y release runs everything
# v0.58 (#415): a red GitHub test run went unnoticed for several releases
CI=$(gh api "repos/Zaat/village-sim/actions/runs?branch=main&status=completed&per_page=20" --jq '[.workflow_runs[] | select(.name=="tests" and .conclusion!="cancelled")][0] | .conclusion + " " + .html_url' 2>/dev/null)
case "$CI" in success*) ;; *) [ -n "${ALLOW_RED:-}" ] || bad "the last GitHub test run on main did not pass: ${CI:-could not be read} (look at it; set ALLOW_RED=1 only if this release fixes it)";; esac
node tools/undef.js > /dev/null || PROBS+=("undefined names in src (node tools/undef.js lists them)")
if [ ${#PROBS[@]} -gt 0 ]; then say "NOT READY: ${#PROBS[@]} problem(s):"; for p in "${PROBS[@]}"; do say "  - $p"; done; exit 1; fi
say "checklist ok for $V (milestone $MSN: $MTITLE)"
[ -n "$PATCHQ" ] && say "tests: patch gate: only the suites the changed files can affect, plus the save and golden smoke (a few minutes)"
[ -n "$NEEDNODE" ] && say "tests: the node suites have not run green on this exact code (about 15 minutes)" || say "tests: node suites already green for this exact code (or a patch gate applies)"
[ -n "$NEEDPAGES" ] && say "tests: the page suites have not run green on this exact code (about 13 minutes)" || say "tests: page suites already green (or not needed for $V)"
[ "$MODE" = check ] && exit 0

# ---- 3. the gate: both test sets, before anything is changed ----
if [ -n "$DRY" ]; then say "dry run: tests skipped"; else
  [ -z "$NEEDNODE" ] || node tools/run.js full || die "a node suite failed. Fix it and ship again; nothing was committed."
  [ -z "$PATCHQ" ] || { node tools/run.js || die "a patch-gate suite failed. Fix it and ship again; nothing was committed."; node tools/run.js save golden || die "the save/golden smoke failed. Nothing was committed."; }
  [ -z "$NEEDPAGES" ] || node tools/run.js pages || die "a page test failed. Fix it and ship again; nothing was committed."
fi

# ---- 4. commit and push, then PROVE it reached GitHub before touching issues ----
TRAILER="Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01EvsuWaMaRoMJQAB9iM4xPe"
if [ -n "$DRY" ]; then SHA=$(git rev-parse --short HEAD); say "dry run: no commit, no push (using $SHA)"; else
  git add -A; git diff --cached --quiet || git commit -q -m "$V: $MSG

$TRAILER" || die "the commit failed"
  git push -q origin main || die "the push was rejected or failed. NOTHING was closed. Run: git fetch origin main; git log --oneline HEAD..origin/main (then merge or rebase by hand)."
  git fetch -q origin main; [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || die "GitHub main is not this commit after the push. NOTHING was closed."
  SHA=$(git rev-parse --short HEAD); say "pushed: $(git log --oneline -1)"
  grep -q "^$V " tools/release-commits.txt || echo "$V $SHA" >> tools/release-commits.txt
  git add -A && git commit -q -m "$V: record release commit

$TRAILER" && git push -q origin main || say "warning: the follow-up commit (release-commits.txt) was not pushed; push it by hand"
  for I in $(gh api "repos/Zaat/village-sim/issues?milestone=$MSN&state=open&per_page=100" --jq '.[].number'); do
    gh api --method POST repos/Zaat/village-sim/issues/$I/comments -f body="Shipped in $V (commit $SHA). Release page: https://github.com/Zaat/village-sim/blob/main/docs/releases/$V.md" >/dev/null
    gh api --method PATCH repos/Zaat/village-sim/issues/$I -f state=closed -f state_reason=completed >/dev/null
    gh api --method POST repos/Zaat/village-sim/issues/$I/labels -f 'labels[]=done' >/dev/null; done
  gh api --method PATCH repos/Zaat/village-sim/milestones/$MSN -f state=closed >/dev/null
fi

# ---- 5. what is left for the release is generated, not typed ----
mkdir -p "$OUT"
awk 'NR==1 && /^# /{next} NR==2 && /^[[:space:]]*$/{next} {print}' "docs/releases/$V.md" > "$OUT/release-notes.md"       # GitHub shows the title itself: no second heading
rm -f "$OUT/village-sim-$V.zip"; (cd "$PARENT" && zip -rq "$OUT/village-sim-$V.zip" "$(basename "$ROOT")" -x "*/.git/*" "*.png" "*/node_modules/*" "*/logs/*")
node -e "
const fs=require('fs'),cp=require('child_process');const fl=cp.execSync('git ls-files index.html style.css \"src/*.js\" \"lib/*\"',{cwd:'$ROOT'}).toString().trim().split('\n');
fs.writeFileSync('$OUT/artifact_files.json',JSON.stringify(fl.map(f=>({as:f,path:'$ROOT/'+f}))));console.log('artifact files: '+fl.length)"
cat > "$OUT/mac_release_page.sh" <<EOF
#!/bin/zsh
# Creates (or updates) the GitHub release page for $V from a fresh clone, with the zip. Safe to run twice. (macOS tools only: awk, not GNU sed.)
set -e
cd /tmp && rm -rf vs-$N && git clone -q https://github.com/Zaat/village-sim vs-$N && cd vs-$N && git checkout -q $SHA
awk 'NR==1 && /^# /{next} NR==2 && /^[[:space:]]*\$/{next} {print}' docs/releases/$V.md > /tmp/notes-$N.md
git archive --format=zip --prefix=village-sim-$V/ -o /tmp/village-sim-$V.zip HEAD
if gh release view $V --repo Zaat/village-sim >/dev/null 2>&1; then
  gh release edit $V --repo Zaat/village-sim --title "$MTITLE" --notes-file /tmp/notes-$N.md && gh release upload $V /tmp/village-sim-$V.zip --repo Zaat/village-sim --clobber && echo UPDATED
else
  gh release create $V /tmp/village-sim-$V.zip --repo Zaat/village-sim --title "$MTITLE" --notes-file /tmp/notes-$N.md --target main && echo CREATED
fi
EOF
chmod +x "$OUT/mac_release_page.sh"
say "ready in $OUT: village-sim-$V.zip, release-notes.md, artifact_files.json (publish with mode replace), mac_release_page.sh (run on the Mac)"
[ -n "$DRY" ] || say "after GitHub's test run finishes, check it passed: https://github.com/Zaat/village-sim/actions"
[ -n "$DRY" ] && say "dry run finished: nothing was committed, pushed or closed"
exit 0
