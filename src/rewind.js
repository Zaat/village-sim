/* ===== rewind.js (v0.58, #250): going back. A point is kept at the start of every year (the last RW.KEEP), plus one before a skip ahead and one of where you were before
   going back, so going back can itself be undone. Points live in the browser's save store (saves.js) under 'rw:<village>:...', for the RW.VILLAGES villages played last.
   The save holds the dice, so what nature was going to do still happens after going back. No page access here: the buttons are in ui.js. */
const RW = { KEEP: 10, VILLAGES: 3, IDX: 'villagesim.rewind' };
const rwNewUid = () => Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);       // names a village; not drawn from the world's dice
const rwId = (uid, kind, day) => `rw:${uid}:${kind}` + (kind === 'y' ? ':' + String(day).padStart(8, '0') : '');
const rwKind = id => id.split(':')[2];
/* the yearly points to drop once one has been kept for `day`: later ones (a future that was left behind), then all but the newest RW.KEEP */
function rwDrop(ids, day) {
  const y = ids.filter(id => rwKind(id) === 'y').map(id => [+id.split(':')[3], id]).sort((a, b) => a[0] - b[0]), past = y.filter(q => q[0] <= day);
  return y.filter(q => q[0] > day).concat(past.slice(0, Math.max(0, past.length - RW.KEEP))).map(q => q[1]);
}
/* what the panel offers on day `day`: the yearly points up to now (newest first), the point before the last skip if it is not ahead of now, and where you were before going back */
function rwOffer(list, day) {
  const years = list.filter(r => r.kind === 'y' && r.meta.day <= day).sort((a, b) => b.meta.day - a.meta.day);
  return years.concat(list.filter(r => (r.kind === 'skip' || r.kind === 'launch') && r.meta.day <= day), list.filter(r => r.kind === 'back'));
}
const rwRange = uid => IDBKeyRange.bound('rw:' + uid + ':', 'rw:' + uid + ':\uffff');
/* keep a point of world w now. The world is copied before anything is awaited, so it is the world of this very moment. */
async function rwKeep(w, kind, extra) {
  if (!w.uid) return false; const uid = w.uid, day = w.day, meta = { ...saveMeta(w), ...extra }, json = JSON.stringify(serializeWorld(w));
  await savesPut(rwId(uid, kind, day), 'Rewind', meta, json);
  if (kind === 'y') for (const id of rwDrop(await idbDo('readonly', s => s.getAllKeys(rwRange(uid))), day)) await savesDelete(id);
  await rwForget(uid); return true;
}
/* only the villages played last keep their points */
async function rwForget(uid) {
  let idx = {}; try { idx = JSON.parse(localStorage.getItem(RW.IDX) || '{}') } catch (e) { }
  idx[uid] = Date.now();
  for (const u of Object.keys(idx).sort((a, b) => idx[b] - idx[a]).slice(RW.VILLAGES)) { await idbDo('readwrite', s => s.delete(rwRange(u))); delete idx[u] }
  try { localStorage.setItem(RW.IDX, JSON.stringify(idx)) } catch (e) { }
}
async function rwList(uid) {
  if (!uid) return []; const all = await idbDo('readonly', s => s.getAll(rwRange(uid)));
  return (all || []).map(r => ({ id: r.id, kind: rwKind(r.id), meta: r.meta || {} }));
}
