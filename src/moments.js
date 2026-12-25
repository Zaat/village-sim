/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   moments.js — v0.43: Moments, the day digest and the run-to targets (no DOM, no random numbers).
   It only READS the event record (events.js) and the villagers, and keeps its own small
   list in w.moments, so the simulation (and the golden hash) is untouched.
     Moment   one scene the village will want to remember: a catchline, a short story,
              what two villagers said (their own voices, voices.js thinkOf) and where it
              happened (the camera jumps there). Big events (tier 2) become Moments.
     Digest   the lines of one day, most significant first: about six, the rest folded
              into one count, so a long fast-forward reads as a story and not a flood.
     Summary  what happened between two days (people, births, deaths, the Moments).
     Target   what "run to…" waits for: the next season, year, decade, milestone or finding.
   ========================================================================== */
const MOM_KEEP = 40, MOM_DIGEST = 6, MOM_QUOTE = 100;
/* v0.52 (#312, H37): a Moment is a turning point of THIS village (a first, a new age, village to town to city, a costly disaster, a war, a great work, a launch, a victory), or a curious one only this game would tell. About 40 are kept, ranked by significance (firsts, ages and victories are never dropped). The name is built from what happened; one short line says why it matters; at most one villager quote. Moments never pop up and never score points: achievements are a fixed list of goals, moments are this village's story. */
const MOM_CATCH = {
  people: ['A day to remember', 'The village gathers', 'A turn in a life'], hard: ['A hard day', 'The village holds together', 'A day nobody forgets'],
  society: ['The village decides', 'A new order', 'Voices raised'], progress: ['Something new', 'A step forward', 'Hands that built'], world: ['News from beyond', 'Strangers at the edge', 'The world looks in']
};
const MOM_SMALL = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'with', 'by', 'from', 'into', 'or']);
const momTitle = s => String(s).trim().replace(/\s+/g, ' ').split(' ').map((x, i) => i && MOM_SMALL.has(x.toLowerCase()) ? x.toLowerCase() : x.charAt(0).toUpperCase() + x.slice(1)).join(' ');
const momSent = (s, k) => String(((String(s || '').match(/[^.!?]+[.!?]+(?:\s|$)/g)) || [String(s || '')]).slice(0, k).join(' ')).trim();
const momShort = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const cut = s.slice(0, n - 1), i = cut.lastIndexOf(' '); return (i > 40 ? cut.slice(0, i) : cut).replace(/[,;:.\s]+$/, '') + '…' };
const momA = s => /^[aeiou]/i.test(s) ? 'an' : 'a';
function initMoments(w) { w.moments = { v: 2, last: 0, list: [], keys: {} } }
function momEnsure(w) { if (!w.moments || !Array.isArray(w.moments.list)) initMoments(w); const M = w.moments; if (!M.keys) M.keys = {}; if (M.v !== 2) momUpgrade(w, M); return M }
const momHash = (a, b) => { let h = (Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f) >>> 0; return (h ^ (h >>> 15)) >>> 0 };
/* one living villager (adults first) who says something about it: chosen from the event number, so the same record gives the same scene. Only a short line is kept. */
function momVoices(w, e) {
  const pool = w.vills.filter(v => v.alive !== false && v.age >= CFG.INFANT_DAYS), adults = pool.filter(v => v.isAdult && v.isAdult()), src = adults.length >= 2 ? adults : pool;
  if (!src.length) return [];
  const i0 = momHash(e.i, 1) % src.length, n = Math.min(3, src.length);
  for (let k = 0; k < n; k++) {
    const v = src[(i0 + k * (1 + momHash(e.i, 2) % Math.max(1, src.length - 1))) % src.length];
    let t = null; try { t = typeof thinkOf === 'function' ? thinkOf(w, v, momHash(e.i, 9 + k) & 0xffff) : null } catch (_) { t = null }
    if (t && t.long && String(t.long).length <= MOM_QUOTE) return [{ id: v.id, who: v.name, say: String(t.long) }];
  }
  return [];
}
/* what an event means as a Moment: {c: name, y: why it matters, sig: 0-100, key/once: curiosities told once, first: the first of its kind is never dropped, p: never dropped}, or null when it is not a turning point */
function momDescribe(w, e) {
  const s = String(e.s || ''), R = (c, y, sig, o) => Object.assign({ c: momTitle(c), y: momShort(String(y).replace(/^./, ch => ch.toUpperCase()), 100), sig }, o); let m;
  if ((m = /^The villagers gather to choose their first council\. (.+?) is chosen (\w+)\./.exec(s))) return R('The First Council', `${m[1]} is chosen ${m[2]} by the first vote.`, 100, { key: 'first_council', once: true, p: 1 });
  if ((m = /A new age dawns: the (.+?)\./.exec(s))) return R(`The ${m[1]} Dawns`, 'The village enters a new age.', 100, { key: 'age:' + m[1], once: true, p: 1 });
  if ((m = /^The settlement is now an? (.+?): (.*)$/.exec(s))) return R(`The Settlement Becomes ${momA(m[1])} ${m[1]}`, momSent(m[2].replace(/^an? [a-z ]+: /, ''), 1), 95, { key: 'rank:' + m[1], once: true, p: 1 });
  if ((m = /^(.+?) has grown into an? (hamlet|village|town|city): (\d+) souls/.exec(s))) return R(`${m[1]} Becomes a ${m[2]}`, `${m[3]} souls now live there.`, { hamlet: 25, village: 40, town: 60, city: 92 }[m[2]], { first: 'grow:' + m[2], key: 'grow:' + m[1] + ':' + m[2], once: true });
  if ((m = /^The (.+?) is finished!\s*(.*)$/.exec(s))) return R(`The ${m[1]} Finished`, m[2].replace(/^.*?proud of their work\.\s*/, '') || 'A great work of the village.', 80, { first: 'wonder' });
  if (/^Work begins on/.test(s)) return null;
  if ((m = /have learned (.+?)\.\s*(.*?)(?:\s*It opens:.*)?$/.exec(s)) && /^Discovery/.test(s)) return R(`${m[1]} Learned`, momSent(m[2], 1), 30);
  if ((m = /^(.+?), [^,]+, seizes power with (\d+) supporters/.exec(s))) return R(`${m[1]} Seizes Power`, `With ${m[2]} supporters. The old council is dismissed.`, 80);
  if ((m = /^The term ends, but (.+?) does not stand to be judged/.exec(s))) return R('The Chief Skips the Vote', 'A council of loyal supporters is named and no one objects.', 65, { key: 'cur:skipvote', once: true, p: 1 });
  if ((m = /^The council term ends and the villagers vote\. (.+?) is chosen .+?\. Votes: (.+?)\.?$/.exec(s))) {
    const v = m[2].split(', ').map(x => { const q = /^(.*\S)\s+(\d+)$/.exec(x); return q ? { n: q[1], c: +q[2] } : null }).filter(Boolean).sort((a, b) => b.c - a.c);
    if (v.length >= 2 && v[0].c >= 2 && v[0].c - v[1].c === 1) return R('Elected by One Vote', `${m[1]} wins ${v[0].c} to ${v[1].c}.`, 55, { key: 'cur:onevote', once: true, p: 1 });
    if (v.length >= 3 && v.every(x => x.c === v[0].c)) return R('A Perfectly Split Vote', `Every candidate gets ${v[0].c}; ${m[1]} is chosen.`, 40, { key: 'cur:split', once: true, p: 1 });
    return null;
  }
  if (/now leads the council with|No single circle holds the council|is chosen by the villagers to join the council|takes a seat on the council|A feud begins between/.test(s)) return null;
  if ((m = /^The feud between the kin of (.+?) and (.+?) has faded\./.exec(s))) {
    const b = (w.ev && w.ev.list || []).find(x => /feud begins/.test(x.s) && x.s.indexOf(`kin of ${m[1]} and ${m[2]}`) >= 0), yrs = b ? Math.round((e.d - b.d) / (CFG.DPS * 4)) : 0;
    return yrs >= 2 ? R(`A Feud Ends After ${yrs} Years`, `The kin of ${m[1]} and ${m[2]} make peace at last.`, 45, { key: 'cur:feud', once: true, p: 1 }) : null;
  }
  if ((m = /^The village has become an? (.+?)\.\s*(.*)$/.exec(s))) return R(`The Village Becomes ${momA(m[1])} ${m[1]}`, momSent(m[2], 1), 70, { key: 'reg:' + m[1], once: true });
  if ((m = /^(.+?) begins to preach of a higher meaning\. (\d+) listen/.exec(s))) return R(`${m[1]} Begins to Preach`, `${m[2]} listen and take it to heart.`, 40, { key: 'preach', once: true });
  if ((m = /^(.+?) founds a movement, the (.+?)\.\s*(.*)$/.exec(s))) return R(`${m[1]} Founds the ${m[2]}`, momSent(m[3], 1), 55);
  if (/pray under one roof/.test(s)) return R('Two Faiths, One Roof', 'The rift between them narrows.', 60, { key: 'cur:oneroof', once: true, p: 1 });
  if ((m = /^(.+?) has found a settlement.*?: (.+?), home to (.+?)\./.exec(s))) return R(`A New Neighbour: ${m[2]}`, `Home to ${m[3]}.`, 50);
  if ((m = /^First contact with (.+?):\s*(.*)$/.exec(s))) return R(`First Contact with ${m[1]}`, m[2] ? m[2].replace(/\.$/, '') + '.' : 'A new people.', 45, { first: 'contact' });
  if ((m = /^An? (.+?) is sealed with (.+?)\./.exec(s))) return R(`The ${m[1]} with ${m[2]}`, /friend/.test(m[1]) ? 'A bond between two peoples.' : 'Agreed between the two settlements.', /friend/.test(m[1]) ? 50 : 45);
  if ((m = /^(.+?) leads (\d+) settlers .*?found (.+?),/.exec(s))) return R(`Settlers Set Out for ${m[3]}`, `${m[2]} settlers, led by ${m[1]}.`, 40);
  if ((m = /^The settlers reach (.+?) and begin to build\.\s*(.*)$/.exec(s))) return R(`${m[1]} Is Founded`, momSent(m[2], 1), 60, { first: 'colony' });
  if ((m = /^(.+?) chooses (.+?) to lead its own council/.exec(s))) return R(`${m[1]} Chooses Its Own Chief`, `${m[2]} takes the lead.`, 35);
  if ((m = /^(.+?) has died out/.exec(s))) return R(`${m[1]} Dies Out`, 'Its fields and huts are empty.', 55);
  if ((m = /settlers bound for (.+?)\./.exec(s))) return R(`The Settlers for ${m[1]} Are Lost`, 'The party never arrived.', 55);
  if (/sail away with the council/.test(s)) return R('Settlers Sail Away', momSent(s, 1), 65);
  if ((m = /^(\d+) soldiers set out against (.+?)\./.exec(s))) return R(`The March on ${m[2]}`, `${m[1]} soldiers set out.`, 60);
  if ((m = /^The army returns from (.+?) victorious/.exec(s))) return R(`Victory over ${m[1]}`, momSent(s, 1), 90, { first: 'victory', p: 1 });
  if ((m = /^The campaign against (.+?) fails\.\s*(.*)$/.exec(s))) return R(`The Campaign Against ${m[1]} Fails`, m[2] || 'The army comes home beaten.', 70);
  if ((m = /^Attackers from (.+?) strike (.+?): (\d+) of its people are lost/.exec(s))) return R(`Attack by ${m[1]}`, `${m[3]} of ${m[2]}'s people are lost.`, 65);
  if (/drives off attackers/.test(s)) return R('Attackers Driven Off', momSent(s, 1), 55);
  if (/is overrun by/.test(s)) return R('A Settlement Is Overrun', momSent(s, 1), 70);
  if (/^The army fights/.test(s)) return R('The Army Fights', momSent(s, 1), 50);
  if ((m = /lifts off from the launch site to found (.+?) on (.+?)[.,]/.exec(s))) return R(`Launch to ${m[2]}`, `A crew sets out to found ${m[1]}.`, 100, { first: 'launch', p: 0 });
  if (/self-sustaining civilization on another world/.test(s)) return R('A Civilization Beyond the World', momSent(s, 1), 100, { key: 'space:selfsustain', once: true, p: 1 });
  if (/has sent a second crew/.test(s)) return R('A Second Crew Departs', momSent(s, 1), 80);
  if ((m = /^(.+?) can feed itself now/.exec(s))) return R(`${m[1]} Feeds Itself`, 'No more supply ships are needed.', 75);
  if ((m = /^An accident at (.+?) costs (\d+) lives/.exec(s))) return R(`Disaster at ${m[1]}`, `${m[2]} lives are lost.`, 75);
  if ((m = /^Contact with (.+?) is lost/.exec(s))) return R(`Contact with ${m[1]} Is Lost`, 'The colony has failed.', 85);
  if (/has founded a colony on/.test(s)) return R('A Rival Reaches Space', momSent(s, 2), 70);
  if (e.g === 'progress' && /launch|lifts off|rocket|orbit/i.test(s)) return R('A Step into Space', momSent(s, 1), 85);
  if ((m = /^A new record: the village raises its first (.+?)\./.exec(s))) return R(`The First ${m[1]}`, 'The tallest thing the village has built.', 60, { key: 'rec:' + m[1], once: true });
  if ((m = /^A new record: (.*)$/.exec(s))) return R('A New Record', m[1], 30);
  if ((m = /^Ambition won: (.+?)\.\s*(.*)$/.exec(s))) return R(`Ambition Won: ${m[1]}`, momSent(m[2], 1), 50);
  if (/bridge at .+ is finished/.test(s)) return R('A Bridge Is Finished', 'People cross the water on foot.', 45, { first: 'bridge' });
  if ((m = /forgets how to (.+?)\./.exec(s))) return R(`The Village Forgets ${m[1]}`, momSent(s, 2).replace(/^.*?\.\s*/, '') || 'What was learned must be learned again.', 65);
  if (/Fire! An? .+ has caught fire/.test(s)) return R('Fire in the Village', momSent(s, 1), 45);
  if (/burned to the ground/.test(s)) return R('A Building Burns Down', momSent(s, 1), 45);
  if (/The summer is dry/.test(s)) return R('A Dry Summer', 'The crops grow slowly.', 40);
  if (/flood/i.test(s) && e.g === 'hard') return R('A Flood', momSent(s, 1), 55);
  if (/sickness spreads from/.test(s)) return R('A Sickness Spreads', momSent(s, 1), 60);
  if (/is closing in\./.test(s)) return R('A Rival Closes In', momSent(s, 1), 75);
  if (/is at the gates/.test(s)) return R('At the Gates', momSent(s, 1), 80);
  if (/takes the village\. Its people are absorbed/.test(s)) return R('The Village Is Taken In', 'Its people are absorbed and the old ways end.', 100, { key: 'absorbed', once: true, p: 1 });
  if (/^Quiet streets/.test(s)) return R('Quiet Streets', momSent(s, 1), 35);
  if ((m = /^(.+?) (passed away peacefully of old age|was killed by .+|died of wounds from .+|died trapped in .+|was mauled by .+|froze to death|succumbed to the fever|was lost at sea|starved|fell in battle|was killed in .+?)\.?$/.exec(s)) && e.g === 'people') return R(`The Death of ${m[1]}`, `A leader of the village ${m[2].replace(/^(was|were) /, '').replace(/\.+$/, '')}.`, 50);
  const cs = MOM_CATCH[e.g] || MOM_CATCH.people;
  return R(cs[momHash(e.i, 3) % cs.length], momSent(s, 1), 30);
}
const momTrim = M => { while (M.list.length > MOM_KEEP) { let k = -1; for (let i = 0; i < M.list.length; i++) { const m = M.list[i]; if (m.p) continue; if (k < 0 || m.sig < M.list[k].sig) k = i } if (k < 0) break; M.list.splice(k, 1) } };
/* one event -> one Moment (or null); `lines` are the quotes it already has (old saves) */
function momMake(w, M, e, lines) {
  const D = momDescribe(w, e); if (!D) return null;
  if (D.once && D.key) { if (M.keys[D.key]) return null; M.keys[D.key] = 1 }
  let p = D.p ? 1 : 0; if (D.first && !M.keys[D.first]) { M.keys[D.first] = 1; p = 1 }
  const m = { i: e.i, d: e.d, g: e.g, c: D.c, y: D.y, s: e.s, sig: D.sig, pop: w.pop, season: Math.floor((e.d - 1) / CFG.DPS) % 4, lines: D.sig >= 70 ? (lines || momVoices(w, e)) : [] };
  if (p) m.p = 1; if (e.x !== undefined) { m.x = e.x; m.y2 = e.y } else if (e.v) m.v = 1; return m;
}
/* old saves (before v0.52) held up to 400 long scenes with random catchlines: sort them again by what they were */
function momUpgrade(w, M) {
  const old = M.list || []; M.list = []; M.keys = { 'cur:fire50': 1 }; M.v = 2;
  for (const o of old) { const m = momMake(w, M, { i: o.i, d: o.d, g: o.g, s: o.s, x: o.x, y: o.y, v: o.v }, (o.lines || []).filter(l => String(l.say).length <= MOM_QUOTE).slice(0, 1)); if (m) { if (o.x !== undefined) { m.x = o.x; m.y2 = o.y } M.list.push(m) } }
  momTrim(M);
}
/* turn the new big events into Moments (called from the screen and from tests; harmless to call often) */
function momentsUpdate(w) {
  const M = momEnsure(w), E = w.ev; if (!E || !Array.isArray(E.list)) return 0; let made = 0;
  for (const e of E.list) {
    if (e.i <= M.last) continue; M.last = Math.max(M.last, e.i);
    if (e.t !== 2 || /^Concern:/.test(e.s)) continue;
    if (/caught fire|burned to the ground/.test(e.s)) M.lastFire = e.d;
    const m = momMake(w, M, e); if (m) { M.list.push(m); made++ }
  }
  const FY = 50 * CFG.DPS * 4, from = M.lastFire || 0;      // a curiosity: fifty years with no fire in the village
  if (!M.keys['cur:fire50'] && w.day - from >= FY && w.pop >= 12) { M.keys['cur:fire50'] = 1; M.list.push({ i: -1, d: from + FY, g: 'society', c: 'Fifty Years Without a Fire', y: 'Not one home has burned in half a century.', s: 'Fifty years without a fire.', sig: 55, p: 1, pop: w.pop, season: Math.floor((from + FY - 1) / CFG.DPS) % 4, lines: [] }); made++ }
  momTrim(M);
  return made;
}
const momentsList = w => momEnsure(w).list.slice().reverse();
/* the lines of one day, most significant first; the small ones are counted, not listed */
function evDayLines(w, day, max) {
  const E = w.ev; if (!E || !Array.isArray(E.list)) return { lines: [], folded: 0 }; max = max || MOM_DIGEST;
  const day0 = E.list.filter(e => e.d === day), ranked = day0.map((e, k) => [e, k]).sort((a, b) => b[0].t - a[0].t || a[1] - b[1]).slice(0, max).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  return { lines: ranked, folded: day0.length - ranked.length };
}
/* every day from a to b (inclusive) in order, each with its digest; days with nothing are left out */
function evDigest(w, a, b, max) { const out = []; for (let d = a; d <= b; d++) { const r = evDayLines(w, d, max); if (r.lines.length) out.push({ day: d, lines: r.lines, folded: r.folded }) } return out }
/* a short report of what happened from day a to day b */
function periodSummary(w, a, b) {
  const E = w.ev && w.ev.list || [], S = w.stats, big = E.filter(e => e.d >= a && e.d <= b && e.t === 2), mom = momEnsure(w).list.filter(m => m.d >= a && m.d <= b);
  let born = 0, died = 0, arr = 0, left = 0;
  const L = CFG.DPS * 4, y0 = Math.floor((a - 1) / L), y1 = Math.floor((b - 1) / L), yv = k => (S && S.ev && S.ev[k] && S.ev[k].y) || [];
  for (let y = y0; y <= y1; y++) { born += yv('born')[y] || 0; died += yv('died')[y] || 0; arr += yv('arrivals')[y] || 0; left += yv('left')[y] || 0 }
  const popAt = day => { if (!S || !S.s || !S.s.pop || !S.days || !S.days.length) return null; let best = null; for (let i = 0; i < S.days.length; i++) { if (S.days[i] <= day) best = S.s.pop[i]; else break } return best == null ? S.s.pop[0] : best };
  return { a, b, start: popAt(a), end: b >= w.day ? w.pop : popAt(b), births: born, deaths: died, arrivals: arr, left, big: big.slice(-10), moments: mom.slice(-6) };
}
/* what "run to…" waits for. Returns {kind, day?, from} to be tested by runToHit; 'milestone' is the next big event, 'finding' the next progress line */
const RUNTO_KINDS = [['season', 'Next season'], ['year', 'Next year'], ['decade', 'Next decade'], ['milestone', 'Next milestone'], ['finding', 'Next discovery']];
function runToMake(w, kind) {
  const S = CFG.DPS, Y = CFG.DPS * 4, d = w.day, E = w.ev, top = E && E.next ? E.next - 1 : 0, o = { kind, from: d, top };
  if (kind === 'season') o.day = (Math.floor((d - 1) / S) + 1) * S + 1;
  else if (kind === 'year') o.day = (Math.floor((d - 1) / Y) + 1) * Y + 1;
  else if (kind === 'decade') o.day = (Math.floor((d - 1) / (Y * 10)) + 1) * Y * 10 + 1;
  return o;
}
function runToHit(w, o) {
  if (!o) return false;
  if (o.day) return w.day >= o.day;
  const E = w.ev; if (!E) return false;
  for (let i = E.list.length - 1; i >= 0; i--) { const e = E.list[i]; if (e.i <= o.top) break; if (o.kind === 'milestone' ? e.t === 2 : e.g === 'progress' && e.t >= 1) return true }
  return false;
}
