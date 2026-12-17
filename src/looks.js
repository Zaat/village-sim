/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   looks.js (v0.41): how the age shows on the map. Data only, no page access.
     AGE_LOOK     a palette for each age: the haze laid over the land (an old, warm, smoky or cool light) and the colours the newer building arts draw with
     BUILD_LOOK   a table of building variants by the age they were BUILT in: a building keeps the look of its age, so a workshop raised in the Bronze Age
                  stays timber when the town learns about factories
     eraBuilt(w,b)  which age a building belongs to (saves from before v0.41 fall back to the age they were first seen in)
     variantOf(type, era)  the variant id for a building type built in an age
   The art functions in render.js read these; tests/looks.js checks the table is complete and ordered.
   ========================================================================== */
const AGE_LOOK = [
  { name: 'Stone Age',       haze: [255, 226, 160, 0.045], wall: '#a88a5a', roof: '#6b5a4a', glass: '#9fc4d8' },
  { name: 'Bronze Age',      haze: [255, 214, 140, 0.04],  wall: '#b09060', roof: '#7a5a3a', glass: '#9fc4d8' },
  { name: 'Iron Age',        haze: [240, 214, 160, 0.035], wall: '#a39270', roof: '#6a5a48', glass: '#9fc4d8' },
  { name: 'Classical Age',   haze: [250, 232, 190, 0.03],  wall: '#d8cfb8', roof: '#a8553a', glass: '#9fc4d8' },
  { name: 'Medieval Age',    haze: [226, 214, 190, 0.03],  wall: '#c9b182', roof: '#8b4a3a', glass: '#9fc4d8' },
  { name: 'Renaissance',     haze: [236, 218, 190, 0.025], wall: '#e0d2b4', roof: '#b4553a', glass: '#a9c8d8' },
  { name: 'Gunpowder Age',   haze: [220, 206, 190, 0.03],  wall: '#c8b8a0', roof: '#7a4a3a', glass: '#a9c8d8' },
  { name: 'Industrial Age',  haze: [150, 140, 128, 0.06],  wall: '#a65a3e', roof: '#4c5a69', glass: '#a9c8d8' },
  { name: 'Modern Age',      haze: [180, 188, 196, 0.04],  wall: '#a9adb1', roof: '#5f656a', glass: '#a9d0e6' },
  { name: 'Atomic Age',      haze: [190, 200, 205, 0.035], wall: '#b4b9bd', roof: '#59636d', glass: '#a9d0e6' },
  { name: 'Information Age', haze: [176, 204, 226, 0.04],  wall: '#c4cdd4', roof: '#4f6b7a', glass: '#b8e0f2' }
];
/* variants by the age built: each row is [first age, id]; the last row whose age is reached wins */
const BUILD_LOOK = {
  workshop: [[0, 'timber'], [3, 'stone'], [7, 'factory'], [9, 'works']],
  tavern:   [[0, 'timber'], [3, 'stone']],
  store:    [[0, 'timber'], [4, 'frame'], [7, 'brick'], [8, 'glass']],
  power:    [[0, 'steam'], [8, 'plant'], [10, 'modern']],
  airport:  [[8, 'airfield'], [9, 'terminal'], [10, 'hub']],
  datacentre: [[9, 'machine room'], [10, 'campus']]
};
function variantOf(type, era) {
  const rows = BUILD_LOOK[type]; if (!rows) return ''; let id = rows[0][1]; for (const [from, v] of rows) if (era >= from) id = v; return id;
}
/* the age a building was raised in; an older save without it counts as the present age, which is how it was drawn before */
const eraBuilt = (w, b) => b.builtEra !== undefined ? b.builtEra : b.era !== undefined ? b.era : (typeof techEra === 'function' ? techEra(w) : 0);
/* v0.47/v0.52: the four looks of a field by the age it was laid out: plain furrows, fenced, hedged with a ditch, modern (sprinkler line, greenhouses, tractors) */
const farmTier = era => era < 3 ? 0 : era < 5 ? 1 : era < 8 ? 2 : 3;
const ageHaze = era => (AGE_LOOK[Math.max(0, Math.min(AGE_LOOK.length - 1, era))]).haze;
