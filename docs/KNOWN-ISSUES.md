# Known issues and limits

What is known to be wrong, missing or deliberately limited, with the GitHub issue that tracks it where there is one. Report something new through the [bug report form](https://github.com/Zaat/village-sim/issues/new/choose); pasting the world line and the Diagnostics report (Menu > Settings > Diagnostics > Copy) makes it much easier to fix. The current version is v0.39.2. Planned work is in the [roadmap](ROADMAP.md).

## Bugs and open questions
| What | Status | Issue |
|---|---|---|
| The game ran at about 0.6× at 1× in the Claude app's built-in browser, which redraws 255 times a second; the drawing cap (v0.39.2) should have fixed it, and a slow run could not be reproduced at 1× or Max with the same save (it started paused because of the "resume automatically" setting) | Closed; a new Diagnostics report can reopen it | [#137](https://github.com/Zaat/village-sim/issues/137), [#171](https://github.com/Zaat/village-sim/issues/171) |
| In the Claude app's built-in browser in full screen, the first two tabs show no hand cursor and do not respond | Not reproduced elsewhere. Diagnostics (v0.39.3) now report what sits on top of each tab and the cursor there; it stays open until a report shows the cause | [#174](https://github.com/Zaat/village-sim/issues/174), [#177](https://github.com/Zaat/village-sim/issues/177) |
| Housing stalled at 54 homes in one early run | Not reproduced; the housing diagnostic exists | [#6](https://github.com/Zaat/village-sim/issues/6) |

## Missing or unfinished
| What | Status | Issue |
|---|---|---|
| The crowd figures are decoration: they have no names, cannot be selected, and above 30× speed they stand at their doors instead of walking | By design (entry 21) | [#136](https://github.com/Zaat/village-sim/issues/136) |
| A village loaded from an older save starts with low Traditions until events accrue, because the four culture parts did not exist before v0.41 | By design; the parts are worked out from the village as it is and then follow events | [#140](https://github.com/Zaat/village-sim/issues/140) |
| Spanish covers the main screens, menus, Settings, the Events tab and the Play panels; the inspector panels, event texts, thoughts and technology names are English | Ongoing, finished with the interface sweep before 1.0 | [#150](https://github.com/Zaat/village-sim/issues/150) |
| Date display has no panel behind it | Backlog; needs a discussion first | [#3](https://github.com/Zaat/village-sim/issues/3) |
| Farms, docks and civic buildings look the same in every age; workshops, taverns, stores and power stations keep the look of the age they were built in | Partly done in v0.41; the rest follows with the transport ladder | [#141](https://github.com/Zaat/village-sim/issues/141) |
| Iron, clay and gas are seams that run down by use, not stocks the villagers dig; a spent seam raises stone costs by half | By design (entry 16) | [#184](https://github.com/Zaat/village-sim/issues/184) |
| The colony has no factions yet | Backlog | [#320](https://github.com/Zaat/village-sim/issues/320) |
| Things in the colony cannot be clicked to inspect, and can overlap each other | Planned for the colony release | [#373](https://github.com/Zaat/village-sim/issues/373), [#374](https://github.com/Zaat/village-sim/issues/374) |
| The colony panel, the manual and the keys overlay are in English only | Ongoing, with the interface sweep before 1.0 | [#150](https://github.com/Zaat/village-sim/issues/150) |
| Cargo boats rarely make visible voyages, and ships do not carry goods across the water (v0.53 added ferries for people and ships that sail in from farther out) | Backlog; needs a design talk | [#349](https://github.com/Zaat/village-sim/issues/349) |
| No cruise ships, buses or bus stops, trucks or barges yet (v0.53 added ferries, a first railway, trains, and planes that land and take off) | Backlog; needs a design talk | [#350](https://github.com/Zaat/village-sim/issues/350) |
| Offices and Old Town only get ground where there is free ground: nothing is cleared for them, so a packed core stays as it is. (v0.53 added quarry pits, reservoirs and telecom masts on the hills of larger cities; floating districts are not built, #348) | Parked in the backlog | [#230](https://github.com/Zaat/village-sim/issues/230) |

## By design
- **Sine and cosine can differ by one unit in the last place between browser builds** (about 3% of values between Node 22 and Chromium 153). No result depends on it so far; `tools/mathcheck.js` compares engines and says when one does. See entry 4.
- **A seed started again after v0.39.3 can give a different village than it did before**, because six random sorts were replaced by a proper shuffle (the continent coast layout and events from the first games and strife onward can differ). Saves are not affected: they keep their state and load as before. See entry 4.
- **A reloaded save continues identically from then on, but not exactly like an uninterrupted run**, because villagers come back idle. See [DESIGN](DESIGN.md) entry 4.
- **No full screen on iPhone Safari**: the browser does not allow it for a page. See entry 19.
- **Two birth rules** (family rules for the 160 simulated villagers, a rate for the crowd) cause a visible change in growth near 160 people. See entry 3 and [#152](https://github.com/Zaat/village-sim/issues/152).
- **Survival, disasters, crime and raids can make a village very hard or end it**, especially on Harsh. They are marked in Settings and can be turned off. See entry 12.
