/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   jobs.js — v0.57 (#380): what a person's work is called, and which of eight fields it belongs to.
   Only names. What people do, how many do it and what it earns stay with the roles (config.js) and trades (livelihoods.js): older jobs take a newer name as the ages pass (a healer
   becomes a doctor, a watchman a police officer), and in the later ages one kind of work is told apart into several by the person's own number. Nothing here changes the world or draws a random number.
   ========================================================================== */
const JOB_FIELDS = ['Land', 'Making', 'Engineering', 'Shops and offices', 'Care and safety', 'Learning and science', 'Arts', 'Space'];
const LAND = 0, MAKE = 1, ENG = 2, SHOP = 3, CARE = 4, LEARN = 5, ARTS = 6, SPACEF = 7;
/* each row: the field and name, then steps [from age, [[name, field], ...]] in rising order; ages: 7 industrial, 8 modern, 9 atomic, 10 information. Names stay within 18 characters. */
const JOB_AGES = {
  builder: [MAKE, 'Builder', [8, [['Builder', MAKE], ['Crane operator', MAKE], ['Architect', ENG]]]],
  farmer: [LAND, 'Farmer', [8, [['Farmer', LAND], ['Farmer', LAND], ['Agronomist', LEARN]]]],
  hunter: [LAND, 'Hunter', [7, [['Gamekeeper', LAND]]], [9, [['Park ranger', LAND]]]],
  fisher: [LAND, 'Fisher', [8, [['Fisher', LAND], ['Trawler hand', LAND], ['Marine biologist', LEARN]]]],
  woodcutter: [LAND, 'Woodcutter', [7, [['Forester', LAND]]]],
  miner: [MAKE, 'Miner', [8, [['Miner', MAKE], ['Drill operator', MAKE], ['Geologist', LEARN], ['Mining engineer', ENG]]]],
  minder: [CARE, 'Childminder', [8, [['Nursery worker', CARE]]]],
  helper: [CARE, 'Helper', [8, [['Care worker', CARE]]]],
  porter: [MAKE, 'Porter', [7, [['Dock worker', MAKE]]], [8, [['Warehouse worker', MAKE]]]],
  waterer: [MAKE, 'Water carrier', [7, [['Waterworks hand', MAKE]]], [8, [['Plumber', MAKE]]]],
  mender: [MAKE, 'Mender', [7, [['Repairer', MAKE]]], [8, [['Mechanic', ENG], ['Electrician', ENG]]]],
  gardener: [LAND, 'Kitchen gardener', [8, [['Gardener', LAND]]]],
  washer: [SHOP, 'Launderer', [8, [['Dry cleaner', SHOP]]]],
  basketmaker: [MAKE, 'Basketmaker', [8, [['Designer', ARTS]]]],
  potter: [MAKE, 'Potter', [8, [['Ceramic artist', ARTS]]]],
  weaver: [MAKE, 'Weaver', [7, [['Textile worker', MAKE]]], [9, [['Textile worker', MAKE], ['Fashion designer', ARTS]]]],
  tailor: [MAKE, 'Tailor'],
  cobbler: [MAKE, 'Cobbler', [7, [['Shoemaker', MAKE]]]],
  tanner: [MAKE, 'Tanner', [7, [['Leather worker', MAKE]]]],
  carpenter: [MAKE, 'Carpenter', [8, [['Carpenter', MAKE], ['Furniture maker', MAKE], ['Designer', ARTS]]]],
  cooper: [MAKE, 'Cooper', [7, [['Packer', MAKE]]]],
  smith: [MAKE, 'Smith', [7, [['Machinist', ENG]]], [9, [['Machinist', ENG], ['Engineer', ENG]]]],
  mason: [MAKE, 'Stonecutter', [8, [['Civil engineer', ENG]]]],
  baker: [MAKE, 'Baker'],
  miller: [MAKE, 'Miller', [7, [['Mill operator', MAKE]]]],
  brewer: [MAKE, 'Brewer'],
  chandler: [MAKE, 'Chandler', [7, [['Electrician', ENG]]]],
  jeweller: [ARTS, 'Jeweller'],
  perfumer: [ARTS, 'Perfumer', [8, [['Chemist', LEARN]]]],
  glassblower: [ARTS, 'Glassblower', [8, [['Lab technician', LEARN]]]],
  healer: [CARE, 'Healer', [7, [['Doctor', CARE]]]],
  midwife: [CARE, 'Midwife', [7, [['Nurse', CARE]]]],
  barber: [CARE, 'Barber-surgeon', [7, [['Surgeon', CARE]]]],
  teacher: [LEARN, 'Teacher'],
  scribe: [LEARN, 'Scribe', [7, [['Secretary', SHOP]]], [10, [['Secretary', SHOP], ['Programmer', ENG], ['Network technician', ENG]]]],
  scholar: [LEARN, 'Scholar', [7, [['Scientist', LEARN], ['Physicist', LEARN], ['Chemist', LEARN], ['Biologist', LEARN]]]],
  innkeeper: [SHOP, 'Innkeeper', [8, [['Hotel manager', SHOP]]]],
  musician: [ARTS, 'Musician'],
  storyteller: [ARTS, 'Storyteller', [7, [['Writer', ARTS], ['Actor', ARTS], ['Painter', ARTS]]]],
  guard: [CARE, 'Watchman', [7, [['Police officer', CARE]]]],
  courier: [SHOP, 'Courier', [8, [['Courier', SHOP], ['Driver', SHOP]]], [9, [['Courier', SHOP], ['Driver', SHOP], ['Pilot', ENG]]]],
  shopkeeper: [SHOP, 'Shopkeeper', [8, [['Shop manager', SHOP]]]],
  merchant: [SHOP, 'Merchant', [8, [['Trader', SHOP]]]],
  banker: [SHOP, 'Banker'],
  clerk: [SHOP, 'Accountant']
};
const JOB_SPACE = ['Astronaut', 'Rocket engineer', 'Flight controller', 'Satellite operator'];
const JOB_SPACE_FROM = new Set(['miner', 'builder', 'smith', 'mender', 'courier', 'scholar']);      // once there is spaceflight, one in five of these works on the space programme
const JOB_IDEA_FIELD = { goods: MAKE, bread: LAND, heal: CARE, know: LEARN, cheer: ARTS, social: ARTS, carry: MAKE, service: SHOP };
/* the name and field of one kind of work (a role or trade id) for a person with number n, in this village's age */
function jobNamed(w, id, n) {
  const r = JOB_AGES[id];
  if (!r) { const t = tradeOf(w, id); if (!t) return null; const iv = LIV(w).inv.find(x => x.id === id); return { name: t.name, field: JOB_FIELDS[iv ? JOB_IDEA_FIELD[iv.fx] ?? MAKE : MAKE] } }
  const h = hash2(n | 0, 9176) >>> 0;
  if (w.has('spaceflight') && JOB_SPACE_FROM.has(id) && h % 5 === 0) return { name: JOB_SPACE[(h >>> 3) % JOB_SPACE.length], field: JOB_FIELDS[SPACEF] };
  const era = techEra(w); let pick = [r[1], r[0]];
  for (let i = 2; i < r.length; i++) if (era >= r[i][0]) { const list = r[i][1]; pick = list[(h >>> 7) % list.length] }
  return { name: pick[0], field: JOB_FIELDS[pick[1]] };
}
/* a villager's job: the role if they have one, else the trade (or side job). Null for children and the idle. */
function jobOf(w, v) {
  if (!v.isAdult()) return null;
  const id = v.role || v.trade || v.side; return id ? jobNamed(w, id, v.id) : null;
}
/* "to become a master ...": the craft as the age would call it */
const JOB_MASTER = { wood: ['woodcutter', 'forester'], stone: ['stonecutter', 'stone engineer'], farm: ['farmer', 'agronomist'], build: ['builder', 'architect'], hunt: ['hunter', 'ranger'], fish: ['fisher', 'sea captain'] };
const jobMaster = (w, skill) => (JOB_MASTER[skill] || ['craftsperson', 'specialist'])[techEra(w) >= 8 ? 1 : 0];
