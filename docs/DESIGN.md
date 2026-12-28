# Design notes

Why Village Sim works the way it does. Each entry records a decision, the reason, the date it was made and where it shipped. For what the game does, see [FEATURES.md](FEATURES.md); for how the code is organised, see [ARCHITECTURE.md](ARCHITECTURE.md); for what comes next, see [ROADMAP.md](ROADMAP.md).

Entries are added when a decision is made and updated when it changes. An entry that is later reversed is kept, with the reversal noted, so the reasoning is not lost.

---

## 1. Most of a big town is a crowd kept as numbers
**Decided** 2026-11-24 · **Shipped** v0.34 (`a61462f`), extended in v0.37

Every villager is simulated in full (needs, routes, relationships, memories) up to a focus of 160 people. Beyond that, residents are a crowd: counts by age group and by kind of work, with the same food, housing and work rules as the named villagers, but no individual routes.

*Why.* Per-person cost grows with the number of villagers, and a town of a few thousand people cannot be simulated person by person on a phone. The focus group keeps the people you can click on, follow and name fully alive; the crowd keeps the town's economy honest.

*Consequences.* The crowd is drawn at the doors of its houses. Making it walk is a rendering change only and must not touch the simulation (see entry 5). Deaths in the crowd are counted by cause and shown with the others.

## 2. Pace: a year is a season-length story, and growth is slow on purpose
**Decided** 2026-11-25 · **Shipped** v0.38

A day is 1,200 ticks, a year is 32 days, and 1× is 20 ticks a second. Early versions doubled the population every year. The accepted curve is about 1,000 people by year 25 on Gentle, 35 on Normal and 50 on Harsh, with immigration gated by land, technology and order.

*Why.* A metropolis should feel earned. Fast early growth made the middle of the game feel empty.

## 3. One birth model for villagers and crowd: measured, not adopted
**Decided** 2026-11-27 · **Tooling** v0.38.2 (`c5b0b73`)

Villagers use family rules (couples, gaps between children, long childhood). The crowd uses a flat birth rate per adult scaled by order. This causes a visible jump in growth near 160 people. A single birth rule for both was designed and built only inside a developer tool (`tools/pace_lab.js`) that compares population curves across maps, hardship levels and the survival switch.

The tool found that the crowd's birth rate began with a one-day spike when the crowd formed; a candidate fix did not smooth growth enough to adopt.

*Decision.* The shipped game keeps two models for now. With the survival switch off the pace was judged acceptable, and the settings study (entry 6) showed that survival, not the birth model, was the main brake on growth. Changing the model would also change every saved world and every baseline. The candidate stays in the tool and can be adopted later if the jump near 160 people becomes a problem in play.

---

## 4. Determinism: the same seed gives the same village
**Standing rule** · reload behaviour documented v0.34.1

Everything in the simulation runs from a seeded generator and a tick counter. Rendering, sound, panels and anything else the player sees must never draw from that generator or change simulation state. A golden file records the exact outcome of reference worlds, and any release that changes it must say why.

*Why.* Reproducible worlds make bugs reportable (a world line is enough to rebuild a village) and make the test suite meaningful.

*Known limit.* A reloaded save continues identically from then on, but not exactly like an uninterrupted run, because villagers come back idle.

*Across engines (v0.39.3).* "The same seed" has to hold in every browser, not only on one machine. It did not: six places sorted a list with a random comparator, and engines call a comparator in different orders and a different number of times, so Node and Chromium built different villages from about day 12 (the first sign was a Midsummer Games winner's mood differing by exactly 15). The rule is now: never sort with a random comparator; use `shuffled(list, rnd)`, which draws a fixed number of numbers; and the simulation reads no clock. `tests/determinism.js` guards both, and `tools/mathcheck.js` builds the same worlds in Node, Chromium, Firefox and WebKit and compares them bit for bit (CI runs it). Separately, `Math.sin` and `Math.cos` differ by one unit in the last place between some engine builds (about 3% of values between Node 22 and Chromium 153); no result depends on that so far (48 maps and 10 days agree exactly), and the check will say when one does. The fix changed what the seeded worlds do, so the golden file was regenerated in v0.39.3.

## 5. Display-only changes keep the simulation identical
**Standing rule** · applied in v0.39.1

Anything that is only a label (for example the split of deaths into fever season, plague and everyday illness) is added as a separate display key. The keys that game logic reads are not renamed, so the golden file stays unchanged.

## 6. Risk switches: survival, disasters, crime and raids
**Switches shipped** over several releases (raids in v0.30) · **Settings study and fixes** 2026-11-27, v0.39 (`adc1ba5`)

Four switches in Settings turn the hardest parts of the game on or off. A matrix of worlds with each switch alone and all together showed that survival (hunger and cold) is the main brake on growth, about three times fewer people after twenty years.

*Why.* People should be able to choose between a calm sandbox and a harsh one, and know what each costs. Hardship (Gentle, Normal, Harsh) tunes difficulty inside whichever set of switches is on.

## 7. Deaths are shown by cause, and illness is split three ways
**Decided** 2026-11-27 · **Shipped** v0.39.1

The Society tab keeps the Causes of death card. The Stats tab has a Deaths chart preset with old age, hunger, cold, illness and other. Illness is split into fever season (a seasonal sickness), plague (a spreading outbreak) and everyday illness, in the card, the series and the event counters.

*Why.* "Died of fever" hid whether people were dying of the yearly sickness, an epidemic, or ordinary illness, and these call for different responses (food and warmth, quarantine, medicine).

## 8. Culture: what it is today, and what it should become
**Shipped** v0.31 · **Rebuilt** v0.41

Today culture is one score from 0 to 100. Weddings add 0.8, each person honoured at a funeral adds 0.4 and a story night adds 0.6; it fades by about 5% of a point plus 0.11% a day. It slightly speeds research and nudges the regime. In a village of 160 or more people, gatherings are frequent enough that it saturates at 100, which makes the number uninformative.

*Built in v0.41.* One overall figure, with four plainly named parts always visible: **Traditions** (weddings, funerals and story nights), **Learning** (scholars, schools and discoveries), **Heritage** (old and kept buildings, monuments) and **Togetherness** (festivals, shared meals, few quarrels), plus a "known for" line. Each part is measured per person, so a large town does not automatically max out. A camp younger than 30 days or under 8 people has no culture score yet. Old saves work the parts out from the village as it is and then follow events.

## 9. Layout modes: Docked, with a Clean view for play and screenshots
**Decided** 2026-11-28 · **Shipped** v0.39.1

*Docked* (the side panel beside the map) is the default and always available. *Clean* hides the panel and most controls, leaves a play bar and a few counters, and has a corner button and the L key to return. The choice is remembered per device.

*Tried and removed.* An *Overlay* mode (panel sliding over the map) was built and tested, and dropped the same day: it added buttons and saved little space. Narrow screens keep their own stacked layout.

## 10. City design and transport planning come as commissions
**Decided** 2026-11-27 · **First version built** v0.40 · **Rest built** v0.41

Beauty and street layout become the work of a council commission, with a visible beauty score per district and a project ledger: every idea, proposal and project listed with its state, proposer, cost and progress. Projects are slow and expensive, and depend on regime, culture and technology. In Watch the council decides; in Play the player can approve, change or reject, with auto-approve rules and a cap on how many proposals appear at fast speeds. Transport planning (roads, rail, stations) shares the same engine and needs the transport ladder first.

*Why.* A remodelled street pattern is a long project in a real city. Treating it as a project with a ledger keeps it understandable and keeps the player in control without needing constant clicks.

## 11. Long lists are compact, not scrolling
**Decided** 2026-11-28 · **Shipped** v0.39.1

Chronicle, expeditions, trade and defence show the recent few entries and an "Earlier (N)" block that opens in place, up to about thirty rows, without an inner scrollbar. Dates in lists are written "Y53 D7" (day 7 of year 53, the year having 32 days); the hover text gives the full form.

*Why.* Relative wording such as "yesterday" and "three days ago" is vague in a game that runs at many speeds. Many small scrolling boxes inside a scrolling panel are hard to use, especially on a phone.

---

## 12. Game over is rare and mostly luck, and always avoidable by play
**Decided** 2026-11-24 · **Shipped** v0.35 (end screen), v0.37 (Hardship scorecard)

Since v0.57 a village ends only when its last villager is gone (or a rival takes it); being small is a warning, not an ending. A watch-only village can die on Harsh (roughly one in four to six), rarely on Normal (one in fifteen to twenty) and essentially never on Gentle. Failure comes from stacked bad luck (poor land, a hard winter or wolves while small, an early hostile neighbour), mostly in the first 10 to 15 years; big villages are resilient. The end screen names the main causes, and "Check this world" warns about poor land. Any switch that makes the game much harder must leave the player something to do that almost always avoids defeat. Risky switches are marked in Settings.

*Why.* A simulation that is also a game should be able to end, but it should not feel unfair. Targets are set by feel and measured: a scorecard in the coverage report checks that Gentle passes 1,000 people, Harsh is hard but survivable and Normal sits between them.

## 13. How releases are tested
**Decided** 2026-11-24 · **Shipped** v0.34.1 and later

Every release must have a full green run for the exact code being released (the release script refuses otherwise). Regular releases run the affected suites, the browser page tests and one full run; milestone releases (a major public release, a large feature set) add a deeper batch of worlds across all maps and difficulty levels. Early-game worlds are saved as checkpoints so suites load them instead of simulating the start. Balance settings move only when two releases in a row agree, and by at most 10 to 15 percent.

*Why.* A full run takes about eleven minutes, which is cheap next to shipping a broken build, and checkpoints keep the suite fast enough to run every time.

## 14. Play: a click only ever selects
**Decided** 2026-11-24 · **Shipped** v0.35 and v0.35.1

Watch is the village on its own; Play lets the player lead as much or as little as they like, and the two switch back and forth seamlessly. In Play a plain click or tap only selects and inspects; orders need a deliberate action (right-click, or an order button on touch devices). Orders go to the "group" of selected villagers, never by accident. Everything the player does is plain data on the world, so it saves, tests and replays like the rest of the simulation. The first time a player enters Play, a tip explains that the council stops building and that they are in charge.

## 15. The big-town view is an overlay, and orders go to groups
**Decided** 2026-11-24 · **Shipped** v0.37

A district is a 16x16 block of tiles with homes. The districts overlay tints the map (by density, mood or shortage) and names each district with its head count; clicking one opens a card with people, mood, homes, jobs, food and wood. It is not a separate screen. At far zoom the map shows districts, nearer it shows buildings and small figures, nearest it shows individuals. At scale, orders go to groups and districts ("put 40 more on wood"), with each district's plan set to Auto or Mine.

## 16. Resources are a table, not code
**Decided** 2026-11-24 · **Shipped** v0.37

Each resource has a source, a stock, its consumers, a shortage concern and substitutes by technology. New materials can be added by age (metals, cloth and wool, luxury goods, salt, then uranium and rare earths, later space materials) without touching the rest. Research stays "knowledge" and coins stay "wealth".

## 17. Transport: abstract before visible
**Decided** 2026-11-24 · **Transport ladder shipped** v0.42 (carts, trucks, cars on crowd routes); transport planning and rail later

Transport grows from feet and loads through pack animals, carts, horses, ships (done), bicycles, rail, cars and aviation. The first step is a transport level, derived from technologies and roads, that sets haul speed, how far depots and districts can lean on each other and commute times; vehicles on the map come later. Distance should matter for any resource: stock on the far side of water is not available as if connected, unless a bridge is built or a route opened, and goods can be carried. Today overseas outposts, bridges, sea and river routes and wood by boat exist; a general distance cost on stockpiles does not.

## 18. Language: English text is the key
**Decided** 2026-11-27 · **Shipped** v0.39

The game detects the browser language and offers a switch in Settings that overrides it and is remembered. A lookup function takes the English text and returns the Spanish line, or the English text if a translation is missing, so an untranslated string never breaks anything and new text can be written in English first. Saves and the world line are language-neutral. The main screens, menus and Settings are translated; the rest follows release by release.

## 19. Full screen is a menu item and a key
**Decided** 2026-11-27 · **Shipped** v0.39

Full screen is Menu > Full screen, or the X key, where the browser allows it. iPhone Safari does not allow it for a page, and that is accepted: no web app manifest and no "Add to Home Screen" prompt until the game is bigger.

## 20. The code is public and open
**Decided** 2026-11-24 · **Shipped** v0.36

The repository is public under the MIT licence, with GitHub Pages hosting the game, issue templates and a README. A safety scan before the switch found no secrets.

## 21. Performance work must not change results
**Decided** 2026-11-27 · **Crowd part built** v0.39.3 · **Simulation part built** v0.40

Profile first. Then exact path caching with invalidation when the map changes (the golden file confirms nothing changed), a per-tick search budget and a spatial grid for neighbour scans (results sorted by id so they stay identical). Flow fields are used only if tiny changes to trajectories are acceptable. A change to how often villagers decide is undecided and will be judged from the profile. Walking crowd figures reuse the cached routes and are drawn only; they do not touch the simulation or saves.

*Built in v0.39.3 (the crowd).* The living crowd runs its own flood over walkable tiles (it never calls the simulation's search, so it cannot spend the simulation's search budget), at most 3 searches a frame, keeps every route for about 24 days, and finds the nearest workplaces through a coarse grid. In the largest saved village (2,770 townsfolk, 711 houses) it costs 0 to 4 ms a frame. The simulation side (staggered decisions, path and neighbour caches) changes the order of events, so it moved to v0.40 with its own golden review rather than joining the shuffle fix, which already changed the golden file.

## 22. Late-game interest: goals and scale problems, not busywork
**Direction decided** 2026-11-27 · **First part built** v0.41

After the population plateaus the game can feel static. The direction is new problems that scale with size (factions, energy, pollution), then a simple loop players can follow without effort: ranks with a celebration from hamlet to metropolis, an Ambitions list of next great works and goals with visible rewards, and scale crises tied to the energy ladder. A second village on a neighbouring map is a bigger idea for later.

## 23. Saves: compressed, in IndexedDB, ten named
**Decided** 2026-11-28 (after the first large saves reached 1.4 MB) · **Built** v0.39.2

Browser localStorage holds about 5 MB per site and blocks the page while it writes, so a year-56 village (1.4 MB) plus its backup and undo copy was already near the limit. Saves are gzip-compressed (about 4.4 times smaller) and kept in IndexedDB: an autosave, a backup of the village left behind when a new one starts, and up to ten named saves; the time-travel Undo copy lives there too. The world format is unchanged, and plain older saves and files still load. Alternatives considered: compressed text in localStorage (works for 3 to 5 saves but meets the 5 MB limit as worlds grow, and the compressor is asynchronous either way) and unlimited named saves (ten keeps the screen tidy). Where the browser has no compressor, records are stored as plain text. A known limit: a tab closed mid-write can lose up to about a minute of play, which autosaves every minute, at each season and when the tab is hidden keep small. Export writes `.json.gz` and Import accepts both forms. The saves code is isolated in `src/saves.js`, so the store can change without touching the world format.

## 24. Drawing is limited to what the village can afford
**Decided** 2026-11-28 · **Built** v0.39.2

Reports from the Claude app's built-in browser showed the frame loop called about 255 times a second, with one draw of a 1,900-person town taking about 3.8 ms: drawing used about 98% of the time, so the simulation ran at 0.64× at 1× speed. Safari and Chrome stop at 60 frames a second, which hid it. Drawing is now at most 60 a second, and at most about a third of the time when a draw is expensive (down to about 10 a second); the simulation takes the rest. The simulation itself is unchanged, so results and saves are identical. The report says what limits the speed (a verdict line plus busy and draw percentages and the last 30 seconds), so a future slow-run report can be read at once.

## 25. Events: what is happening now, what mattered, what each year was
**Decided** 2026-11-28 · **Built** v0.39.3

The old Events tab was one growing list of lines, hard to read at high speed and silent about where things happened. It is now three cards. **Now** is the live picture: season and day, what the villagers in play are doing (a bar of working, sleeping, socialising, free time), the top concern and the last eight days in numbers. **Events** is the feed, ranked: every event has a group (People, Hardships, Society, Progress, World) and a size (small, medium, big), and chips filter by group or show only the important ones. At fast speeds the feed shows only medium and big lines and says how many small ones are folded away. **Years** has a row per year (people at the start and end, births, deaths, arrivals, a sparkline, the big events and a tale), the older years folded into decades.

*The event record.* The simulation now keeps its own list next to the log: `w.ev = { v: 1, next, list: [{ i, d, g, t, s, x?, y?, v? }] }`, with an id, the day, group, size, text and, where there is one, a map position (or `v` for the whole village: storms, fever). It is trimmed by size (1,200 big, 700 medium, 150 small) when it passes 2,600 and when it is saved; saves from before are rebuilt from the log. Recording is wrapped so it can never stop a tick, and it uses no random numbers.

*Pins.* An event with a place has a 📍 that moves the camera there, and a new event shows a short ring on the map (about 5 seconds, at most 8 at once, bigger for the big ones). A village-wide event has a 🏘️ instead. Pins are drawn only.

*Selecting things.* Boats, visiting ships and wagons, and trees, rocks, bushes and building sites can now be selected and show a panel (what a boat is doing, its crew and dock; where visitors are from and when they leave). Single fish tiles are not selectable, because every click on water would select something.

*Why this shape.* One list cannot be both a live view and a history; three cards with a shared record can. The record carries a position because "where" was the question asked most, and ranking by size is what makes fast speeds readable. Alternatives considered: toasts for every event (too noisy at any speed above 1x; pins on the map are enough) and a separate chronicle screen (the Years card is the chronicle).

## 26. Look follows the age: a table, not scattered code
**Decided** 2026-11-27 · **Built** v0.41

Each of the eleven ages has a palette (`AGE_LOOK` in `src/looks.js`): a faint haze laid over the land (warm and smoky in the early ages, grey with chimneys in the Industrial Age, cool in the Information Age) and the wall, roof and glass colours the newer building arts use. A building keeps the look of the age it was **built** in (`builtEra`; a save from before v0.41 counts the building as the present age, which is how it was drawn), so a workshop raised in the Bronze Age stays timber when the town learns about factories, and a home that is rebuilt takes the new look. Variants come from one table (`BUILD_LOOK`), and `tests/looks_events.js` checks that it is complete and ordered.

| Building | From age | Variant |
|---|---|---|
| Workshop | Stone Age / Classical / Industrial / Atomic | timber / stone / factory / works |
| Tavern | Stone Age / Classical | timber / stone |
| Store | Stone Age / Medieval / Industrial / Modern | timber / frame / brick / glass |
| Power station | Stone Age / Modern / Information | steam / plant / modern |
| Airport | Modern / Atomic / Information | airfield / terminal / hub |
| Data centre | Atomic / Information | machine room / campus |

*Why a table.* Adding a variant, or another building type, is one row, and the test fails if a row is missing or out of order. *Not done yet.* Farms, docks and civic buildings keep one look; they follow with the transport ladder (v0.42).

## 27. Deliberately not in Village Sim
Things we considered and chose not to build, so they are not re-proposed by accident:
- A wall-clock pacing target for research: pace is set per age in game days and measured, not tuned to how long a player waits.
- A separate coach or advisor: concerns are ranked and something super urgent is flagged; the optional AI council arrives with generative minds (v0.50).
- Council self-correction on by default: it exists as a setting, off by default, and a weak council acts later and worse.
- Hidden hard caps: limits come from stocks, seams and costs the player can see.


## 28. Decisions you answer, and how big changes are grown (v0.45)
**Decided** 2026-12-07 · **Built** v0.45 (`decisions.js`, `questions.js`)

*Questions.* Until v0.45 the council answered every neighbour question; the player could only watch. Now a question flagged for the player waits on a card in Play, one at a time, with a breather after each answer and a game year to answer; if nobody does, the council decides and says so. "Just notify" in the Alerts and decisions setting is the uninterrupted mode (the default): nothing asks and nothing pauses. Neighbour moves (gift, demand tribute, spy, steal) and villagers' questions (shelter, a wedding across a feud, a feast, a shrine, a craftsman's method) use the same card. Both draw from random streams of their own, so adding them did not move any existing world.

*Fields move out of dear ground.* The soft layout (centre homes and trade, a trade quarter on cheaper ground, fields in blocks on the edge) already existed; v0.45 lets a field in the dear middle of a grown town be given up for one at the edge, as workshops already did, never in a lean year.

*How bigger changes are grown (Albert, 2026-12-07).* A change that is not ready is built in the game behind an off switch, kept dormant, and tested and tuned across releases without touching saves or the golden baseline; it is switched on when it is ready. Simplifications that make the game more coherent and realistic are welcome. First candidate: the single birth model (entry 3), which still lives only in the pace-lab tool and moves into the game behind a switch in a later release.

## 29. The second world, the race to it, and how a city's growth is limited (v0.50)
*The colony is seen, not yet played.* A colony keeps its light record (people, self-sufficiency, losses), and v0.50 adds a map made from the seed, the body and the colony number, so a save grows only by the finds made so far. One terrain style with three palettes (Moon, Mars, ice moon) keeps the art small; the base is laid out in a fixed spiral so nothing moves as it grows. Switching worlds is like loading another village with the same interface; the world not shown keeps simulating without drawing, and the village runs itself while you are away. A playable colony needs its own ruleset and comes later (Albert, 2026-12-13).

*The colony's look (Albert, 2026-12-16; #304).* The first terrain looked bad, so the release was held for a redesign agreed through mock-ups. Everything is pixel art at one pixel size, like the village: flat organic zones with a warm light and cool shadows per world, and one height system for every drop (mesas, crater rims, canyon): a lit edge, a banded cliff face as tall as the drop, a soft shadow at its foot. Craters have a raised rim that thins to a low point, the way in; the canyon comes in pieces with narrow natural crossings, no ramps or bridges. The base is a set of pixel sprites lit from the same sun as the ground, in each world's own shadow colour, with warm light on the ground at night; finds are small icons whose names show on hover. Each world has a signature (the Moon's bright rayed crater, the ice moon's geysers and reddish cracks, Mars's canyon). Rule for anything added later: every landmark is placed from its own named random stream and clear of the bases, so adding a new kind (the volcano, #305) moves none of the old ones; tests/colony_map.js pins today's maps and checks that every find and both bases can be reached on foot. Drawing only: nothing in a save or a rule changed.

*Rivals race for real, and nothing is rigged (Albert, 2026-12-16).* A rival colony follows the same win rule as the village's (120 people, 64 days feeding itself), at a pace set by its people's strength, with accidents and one more try after a failure. The rivals' last technologies come sooner for big and trading neighbours, but there is no scripted finish date: measured across worlds, a rival stands alone around year 180 at the earliest and year 275 typically, so a quick village is usually first. Being beaten is news and a title, never a game over or a war; the village's colony still wins, as second.

*One real victory, lighter tiers, and achievements from what is already counted.* Only the colony gets the full victory screen. All knowledge and First to the stars are a Moment, an achievement and a line in the ending report, and play goes on. Achievements are tests over counts the game already keeps, so they cost nothing to simulate and an old save can be credited quietly on load. Their notices are small, fade by themselves and can be turned off: they never pause play (rule 12).

*Growth is limited by order, softly (Albert, 2026-12-13).* A big town grows at a pace set by how many people it can keep in order: a base, times defence knowledge, government and police coverage. There is no fixed pace and no floor: the further past the limit, the slower the growth, and building watch houses or police stations brings it back. The figure "about doubling in 15 to 20 years" is only a tuning check for a well-served city, not a target. When a town is held back, one card says why and what could change it, rather than a concern with buttons, because often nothing can be done at once.

*An island colony is for an island that can hold one (#299).* An islet under about 300 tiles can host an outpost but is never settled; among real islands, size and nearness decide.

*A city has quarters, from land value (Albert, 2026-12-16; #295).* Quarters are read from the same land-value map the city already builds, not painted: Old Town, Inner ring, Row houses, Suburbs, Farmland, The Works and The Harbour. They show only on the Districts overlay and card (tint and name), so there is no new panel; Watch has no zones and Play keeps its own painting. Thresholds are quantiles of the built ground, so a small town and a big city both get a core. Suburbs with garden lots appear only where land is plentiful; where it is short, homes pack tight. New homes may spread to outposts early and consolidate with age (the compact weight shifts with the village's age).

*Park, office block and stadium (#295).* Three services that earn their place by effect: the park calms and cleans, the office adds research and pulls to Old Town, the stadium lifts mood and sits on the outskirts. An amusement park comes later.

*Scouts and island size (#302, #303).* "Look for new ground" sends scouts that reveal land and report it. Islands are weighed by size, greenness, richness and distance; only islets under about 60 tiles are skipped, instead of a hard 300-tile limit.

## 30. Cities on every terrain (v0.52)
*Ground that is not grass (Albert, 2026-12-11 to 2026-12-17; #230).* When the dry ground round the town is full, homes may stand on piles over shallow water or on terraces cut into bare rock. Nothing about the terrain changes: a plank walk is a saved flag on a shallow tile (`w.deck`) that makes it walkable, so the fish stay, no farmland is used, and the maps and checkpoints stay as they were. The fallbacks only run when the close ground is full, draw no random numbers, and are chosen by distance, so ordinary worlds are untouched. A stilt home costs half as much wood again; a terrace needs more stone and the foundation gives some back. Terraces never go on rock the quarry works, and a view from a hillside lifts land value a little. The council says once which it chose and why, in place of a vote.

*The Harbour grows onto the water.* The fish market is a small dock service (striped awning, three stalls, a hanging fish for a sign, no text). Quays and the market may stand on piles over the shallows next to a dock, but never over the water in front of one, and boats stop at a pier or a stilt home.

*District halls and one amusement park.* A district hall for each quarter of about 400 people adds 10% to the number of people the town can keep in order, up to five halls, and the limit concern names them. One amusement park for the whole city from the electric age lifts mood.

*Fields keep up with the age (#236).* A field keeps the look of the age it was laid out in; the council re-lays the oldest a few every season for a little wood. Hedges only on the outer edge of a group, a snow cap in winter, plain when zoomed out. New services keep their distance from one of the same kind (#275).

*Orders have a price (Albert, 2026-12-17; #324).* Work orders and the muster cost a little mood while they are in force, like rationing and all hands. There is no hidden "tired of orders" value: a plain concern for low mood names the orders in force, and low mood already feeds strikes and unrest.

*Moments (#312).* Titled stories with a small date, one why line and at most one quote, about 40 kept by significance, curiosities once per world, protected moments never dropped.

## 31. Transport and the shape of the city (v0.53)

*Links that change real trips, not a delivery economy (H38).* A ferry or a railway is a record with a fixed, tick-based timetable. Villagers wait at the pier or station and really ride, and route-finding counts a link as an extra edge, so a link is used only when it is quicker than walking round. Goods still move the abstract way (entry 17); ships and barges carrying goods are logged as #349. Links are planned one at a time, fourteen days apart, from day 20, on their own days, so they never crowd the daily round.

*Looks (H39).* Track is built from straight and 45 degree pieces only, with tunnels through hills; trains and ferries look like the age. A station always stands with its platform and the track in front (south) of the building, so the train stops in front of it; the building is never drawn upside down.

*Concerns are for things worth dealing with (H41).* A concern needs something at stake and a fix that can work; with no working fix it becomes a notice. A metal shortage that blocks nothing is silent, and metal can be traded for or recovered from scrap.

*A city that fits its ground.* Services keep their distance from one of the same kind and go to the weakest quarter first; a hamlet that the streets have grown around becomes a named district and keeps its name; the council says whether it terraformed or built on the slope; hills of larger cities get quarry pits, reservoirs and masts.

*Dates (H40).* Dated entries read Y280 D23; the season only where it matters and in the clock; the overall day number only in the hover and in Diagnostics.

*Run-to-run noise.* Links shift the random stream, so a city with links is a different run, not a worse one: on the late test save four perturbed runs spread about plus or minus 4% around the mean, and v0.53 sits 2 to 3% below v0.52 on average. No growth rule was changed to compensate.

## 32. Spectacle and screens (v0.55)
- **Display and interface only.** Nothing the simulation reads changed in this release; the golden hashes are exactly those of v0.54. New code does not use the world's random streams: variety comes from display-only hashes. The film, the statistics window, the age looks and the sound are browser-only files that the headless runner never loads.
- **The launch film plays when the event happens.** Skipping is deliberate (the Space key); a stray click or touch must never skip it; there is no setting to turn it off, to keep Settings uncluttered.
- **Looks follow the age a building was raised in** (not the village's age today), so an old market stays old; before the stone age the old drawings are untouched.
- **Sound effects use the music's switch and volume**, are off by default, and are silent at fast speeds and off screen. Everyday sounds (steps, hammering, crowds) were left out on purpose.
- **The statistics window is a curated best-of, not a second Stats tab.** Its graphs, sections and key numbers are data lists (`SW_KPIS`, `SW_SECTIONS`) so they can be reordered or changed. Nothing is hover-only: a tap shows the value. The Game tab shows only readings the game or browser really gives, and samples nothing while closed. A tidy that added extra key numbers was tried and removed: they repeated the graphs.
- **Calmer lines are a display choice.** Policy lines on the Stats chart are drawn as a one-year average; the stored numbers are untouched.
- **Art must match.** Ferries, piers, huts and the quarry were redrawn to the game's own pixel style; a ferry on a north-south crossing is seen from above and faces its heading.

## 33. The second land (v0.56)

The first land took its mountains straight from the high ground of one smooth noise field: too much rock on some seeds, straight island edges, some poor starts. The second land (`src/landgen2.js`, #248) builds one height field instead: a coast, bent mountain ranges pushed up away from a valley chosen for the village, then rain and rivers carving it. Rivers, foothills, rock and snow are all read from those heights, so they fit each other.

- **Old worlds never change.** Neither saves nor seeds store the land, so every load rebuilds it. `settings.genV` says which land a world has (missing means the first). Both are frozen: a better one would be a third, beside them. `tests/land.js` keeps a fingerprint of both.
- **Who gets which land.** New worlds get the newest. The New world dialog has a Land row under Advanced (New, Classic) that is not remembered; a pasted world line without "terrain" selects Classic. "Same world again" keeps the world's own, and the ready-made Scenarios stay Classic.
- **Every start is checked** where the camp really stands (grass, rock, shallow water, a shore). A poor one is drawn again, up to three times, each milder.
- **The same land in every browser.** Sine, cosine, arctangent and powers are our own, because browsers may differ in the last digit (Chromium and Node do). `tools/mathcheck.js` compares them.
- **Brooks** are ford tiles (walkable, a little slower, not buildable). `brookPass` in render.js draws them as narrow curved streams; that is display only and can change at any time.
- **Tools:** `node tools/land_check.js` checks many worlds; `node tools/terrain_scan.js --genv=2` lists shares.

## 34. Victory in stages and a tidier game (v0.56)
- **Winning comes in steps** (founded, standing on its own, independent). Each pauses the game with a screen that says what happened and what comes next.
- **The final victory is a bar, not a timer or a head count.** It fills while every system runs with food in store and falls when something stops, so it can go backwards. A well run colony takes roughly 22 to 24 years from landing.
- **One screen for the big victory:** key numbers, a timeline, a few tales. No tabs. After a smaller victory the game goes back to its earlier speed; after the big one it stays paused.
- **Films never need attention.** A film can be watched again from the colony's card.
- **Remove what is not useful** rather than moving it elsewhere. Cards fit their contents and have no inner scroll boxes; details go to a hover or a fold.


## 35. Colony and space age (v0.57)
- **Every mission and launch has its own film** with its own story and ending; they share the look of the rocket film, not one script.
- **Films are sound and picture only:** they never change the world, and Space skips them.
- **A colony has named people and buildings you can open**, and each new colony gets its own world and layout.
- **One Find box** (key /) covers people, buildings and jobs.
- **The top bar keeps the date with the season,** one of the few places a player can read it without looking at the land.
- **The bar is called Hunger:** a state reads better than "food", which is a thing.

## 36. Rewind and disasters (v0.58)
- **Going back keeps the world's dice.** What nature was going to do still happens after going back; a disaster the player started does not. Points live in the browser's save store: ten years, three villages.
- **A disaster is announced, strikes and is worked off.** Strength decides harm. Hand-made disasters stay out of the score. The button is in the bar in Watch and in Play (v0.58.1): starting one is an event in the world, not an order to the village. On a very narrow screen the music button gives up its place for it. Natural ones come about once in fifteen to twenty years, never in the first three, and can end a village.
- **People react from where they stand.** Named villagers are simulated (`src/panic.js`); the counted crowd is display only (`src/crowdpanic.js`) and never jumps to a new place. Reactions come from a hash, not from the world's random stream, so a loaded save does the same.
- **Real rescue, not decoration.** The trapped lose strength until they are dug out, the hurt recover or die, and the dead are buried. Children are never shown. Overall danger was kept close to v0.57 by measuring deaths before and after.
- **Picture and sound hit together.** The blow is booked a moment ahead so it is heard when it is seen. The heavy music stays until the fires are out and nobody is trapped; only then comes the light piece.
- **Music for a moment, not a mood.** The colony song starts with the film of a founding and plays on over the new colony. It is written in code like all other sound.
- **The same seed gives the same village in every browser.** Powers, roots and angles in the simulation use our own maths (`src/detmath.js`).
- **Remove what a key already does.** The one-day button left the control bar; Run to has Next day for phones.

## 37. The living city (v0.59)
- **Need decides, not a date.** Fields go when the harvest does not need them, offices come when there is desk work, homes stop when there are beds enough. Nothing appears because a year has come.
- **One stock for the whole town stays.** Loads on carts, trucks and ships are the picture of work that is really done; there is no delivery economy per building.
- **A healthy home is almost never taken** for a public building: worn-out homes and spare fields first.
- **Harm follows the circumstances (`calBrace` in `src/calamity.js`).** There is no target for how many die. Warning, sleep, the building, and what the village has learned decide it. Measured on a town of 529, six strong tornadoes by day: 23 deaths before, 11 now, 4 with Civil defence.
- **One card, one order.** The player reads one short card and closes it. How to rebuild is asked in the concern, not on the card (v0.60): Homes back fast, Rebuild stronger, or nothing, each with its own price.

## 38. A second way to look at the same village (v0.60)
- **3D is a view, not a second game.** It reads the village and never writes to it, so the same seed gives the same life in pixels and in 3D. The pixel map stays, and any fault leads back to it with one message.
- **One library, loaded on demand.** three.js is the first third-party code in the project. Nobody who stays with pixels downloads it.
- **Auto looks for the best balance; a choice by hand is respected.** Whoever picks Ultra gets Ultra, also on a phone.
- **What is on the screen should be true.** People stand where the simulation has them, only people in sight speak, and nobody says the same words twice at once.
- **The bar never moves.** Controls keep their place at every width; the date makes room.
- **The simulation speaks one language.** Spanish is put in when a sentence is shown, whole sentences only, so saves and results stay the same in every language.
- **Danger in a disaster (`calBrace`)** is centred on the risk from before v0.59. Six strong tornadoes on a town of 529, by day and night: 65 and 73 deaths in v0.58, 35 and 43 in v0.59, 56 and 58 now.
