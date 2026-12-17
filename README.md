<p align="center"><img src="docs/icon-512.png" width="112" alt="Village Sim icon"></p>
<h1 align="center">Village Sim</h1>
<p align="center"><b>A watch-mostly village that grows into a civilization.</b><br>Pixel art drawn in code · a deterministic seeded simulation · plain script tags: no build step, no dependencies<br><sub>v0.51 · MIT license · <a href="CHANGELOG.md">Changelog</a> · <a href="docs/FEATURES.md">All features</a> · <a href="docs/ARCHITECTURE.md">How it works</a></sub></p>

<h2 align="center"><a href="https://zaat.github.io/village-sim/">▶&nbsp; Play it now in your browser</a></h2>
<p align="center"><b>One click. No install, no account.</b> Works on a computer, a tablet or a phone.<br><sub>Start a world, then watch it live, or switch to Play and take the lead. <a href="https://zaat.github.io/village-sim/">zaat.github.io/village-sim</a></sub></p>

<p align="center"><a href="https://zaat.github.io/village-sim/"><img src="docs/village-timelapse.gif" width="760" alt="Five years of one village, a frame every four days. Click to play."></a></p>
<p align="center"><sub>Five years of one village in 44 frames. Nobody is steering: the people plan, build, trade, argue and grow.</sub></p>

## Play
**[▶ Play it now](https://zaat.github.io/village-sim/)**: it runs in your browser, on a computer or a phone, with nothing to install. Pick a seed and a map in *New world* (islands, archipelago, continent, peninsula, lakeland, river land), watch, and click anyone or anything to find out why it is doing what it is doing. Flip *Watch* to *Play* to give orders, place buildings and lay roads yourself.

**Prefer to run it yourself?** Download the repository and open `index.html` in any browser. No build, no server, and it works straight from `file://`.

## Help test it
Village Sim is still growing, and every report makes it better. You do not need to know how to code.
- **Just play** and tell us what felt wrong, confusing or boring: an odd choice by the villagers, a screen that is hard to read on your phone, a number that does not add up, a town that stopped growing for no reason you can see.
- **Try the awkward things:** a Harsh world, a tiny island, a very long run, two different phones. Tell us what you tried and what happened.
- **Send what we need to see it too:** open **Diagnostics** and press **Copy report**, and copy the **world line** from Settings (it holds the seed, map and options in one paste). A save file (Menu, then Saves, then the download button) helps most of all.
- **Where:** [open a bug report or an idea](https://github.com/Zaat/village-sim/issues/new/choose). Check the [known issues](docs/KNOWN-ISSUES.md) first.
- Want to go further? [CONTRIBUTING](CONTRIBUTING.md) explains how reports are read and how the project is built.

## What you get
- **A town that decides for itself.** People with personalities, opinions, hobbies and families choose jobs, marry, quarrel, vote on a council and found hamlets and outposts. Their law, rulers and customs differ from seed to seed.
- **A world with weather and seasons.** Four seasons, wildlife, floods, fever, drought, harsh winters. Rivers, lakes, islands and neighbours across the water.
- **Ages of knowledge.** 148 technologies across eleven ages (now with an Atomic and an Information Age) change what gets built, how people work and how long they live. Knowledge can be lost.
- **An economy.** About 35 trades, markets, coins, taxes, caravans, harbours and trade routes.
- **A city with a shape.** Land value, density, suburbs and desire paths; thousands of people through a crowd model (up to about 2,800 at roughly 1 ms per tick).
- **A race to the stars.** Rockets, satellites and a colony on the Moon, Mars or an ice moon that you can switch to and watch, while rival peoples race you with colonies of their own. Achievements and victory tiers along the way.
- **Tools to understand it.** A Concerns panel that warns you, a Stats tab with charts and export, a chronicle, an inspector for every villager, animal and building.

## Gallery
<table>
<tr>
<td width="50%"><img src="docs/screenshots/v0.48-space.png" alt="A crewed launch"><br><sub><b>The space age (0.48):</b> five visible launches and a city that looks new.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.46-services.png" alt="A real city"><br><sub><b>A real city (0.46):</b> schools, hospitals, fire stations, and fires that spread and are fought.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/v0.44-space.png" alt="A new world"><br><sub><b>A new world (0.44):</b> colonies on another world and a victory screen.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.41-feature.png" alt="A living city"><br><sub><b>A living city (0.41):</b> a treasury, ranks and ambitions, and old quarters rebuilt.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/v0.27-feature.png" alt="Research"><br><sub><b>Research (0.27):</b> every technology says what it gives and what it needs.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.33-feature.png" alt="City structure"><br><sub><b>City structure (0.33):</b> land value, density, hamlets and workshops.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/v0.28-feature.png" alt="Expeditions"><br><sub><b>Expeditions (0.28):</b> ruins, caves, wrecks and fishing grounds to find.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.31-feature.png" alt="Culture"><br><sub><b>Culture (0.31):</b> weddings, funerals and winter story nights shape a village.</sub></td>
</tr>
</table>

Every release has its own page with a screenshot of that version: see the table below.

## What's new
<a href="docs/releases/v0.51.md"><img src="docs/screenshots/v0.51-quarters.png" width="560" alt="A big city by quarters: Old Town, Inner ring, Row houses, Suburbs, The Works, The Harbour and Farmland tinted on the Districts view"></a>

**[v0.51 City form](docs/releases/v0.51.md)**

- **A city with quarters**: a big town now has a shape. Land value sorts the ground into Old Town (towers and offices around the square), an Inner ring, Row houses, Suburbs, Farmland, The Works (foundries, workshops, power) and The Harbour (quays, docks, lighthouse). They show on the Districts view as a tint and a name, and the Districts card lists the colours. Nothing new to paint: Watch has no zones and Play keeps its own painting.
- **Suburbs with room to breathe**: where land is plentiful, detached homes get garden lots with a tree or a bush beside them; where land is short, homes pack into tight row houses and towers. A design commission that favours gardens makes bigger lots. Fields stay out of the dense core, and the works cluster on cheap ground.
- **Spread early, consolidate late**: in the young village new homes may go to outposts and hamlets; as the town ages the core fills first, like a real city.
- **Three new places**: a park (calms the neighbourhood and cleans it), an office block that becomes an office tower in the late ages (adds research), and a stadium on the outskirts (a big lift to mood). Each has its own pixel art, hover name and Spanish name.
- **Island colonies weigh size**: no hard 300-tile limit any more. Islets under about 60 tiles are skipped; otherwise bigger, greener, richer and nearer islands win.
- **"Look for new ground" really scouts**: for the 12 days of the order scouts walk or sail out, reveal unseen land every second day and report what they found ("The scouts are back: 214 tiles of new land were found, mostly to the north").
- And more: see the [release page](docs/releases/v0.51.md).

<a href="docs/releases/v0.50.md"><img src="docs/screenshots/v0.50-colony.png" width="560" alt="The colony New Hope on Mars in pixel art, with a rival people's base across the plain"></a>

**[v0.50 The second world](docs/releases/v0.50.md)**

- **See the new world**: once a colony ship lands, the colony has its own map: the Moon, Mars or an ice moon, made from the seed, with craters, mountains, canyons, ice and cracks. Its base grows with it (landing pad, hubs, domes, tubes, greenhouses, solar fields), its colours change as it matures, and its nights are lit only by its own lights. Four hidden finds (ice, a lava tube or ice cavern, metal-rich ground, a relic) turn up over time, each with a small effect on the colony.
- **Switch worlds**: a world button appears in the control bar after the first landing (key C), and the landing notice takes you there. The colony view has its own panel (people, stats, events, concerns); the village runs itself while you are away, and both keep going whichever one you watch. Saves hold both.
- **A real space race**: a rival people's colony grows by the same rule as yours (120 people, feeding itself for 64 days) at a pace set by that people's strength, can lose people or fail and try once more, and shows as a base on your colony's map. The first colony to stand alone is first to the stars; the other is second. Rivals reach their last technologies sooner when they are big or trade a lot with you.
- **Victory tiers**: the off-world colony is still the one real victory, now worded first or second to the stars. Knowing every technology (All knowledge) and being first to the stars are lighter wins: a Moment, an achievement and a line in the ending report, and play goes on.
- **Achievements**: 24 of them, from the village's own record (growth, ages, hardship lived through, the wider world, space, knowledge), listed in Stats and saved with each world. A new one shows a small notice that never pauses the game; a switch in Settings turns these off. An older save starts with what it has already earned, without a flurry of notices.
- **How big a city can grow**: a large town grows at a pace set by how well it keeps order. The limit rises with watch houses and police stations that reach the homes, a firmer government and defence knowledge, so a well-kept city keeps growing (about doubling in 20 years) and a neglected one slows. There is no fixed pace and no floor.
- And more: see the [release page](docs/releases/v0.50.md).

<a href="docs/releases/v0.49.md"><img src="docs/screenshots/v0.49-expansion.png" width="560" alt="A village that has spread over two shores, joined by a bridge to new farmland"></a>

**[v0.49 A wider world](docs/releases/v0.49.md)**

- **Towns grow outward**: new homes are placed from the edge of the built-up area, along valleys and passes, instead of only around the first camp. A town that used to stall at about 50 homes now keeps growing while there is land to build on.
- **Satellite towns**: when the home ground is full and a good, reachable site exists, the council founds a real settlement there, with its own homes, fields and store. It shares the village's one stock, and families move between settlements.
- **Island colonies**: an outpost on another island can grow into a real settlement with its own people, homes and store, built by the villagers who live there. Islands that are cut off no longer leave a village stuck at its shore.
- **Bridges toward new land**: when the town is out of room, the council looks further along the shore for crossings that open new ground.
- **A "Look for new ground" order**: for 12 days the council weighs a new settlement, an island or a bridge sooner. It is offered where the village has run out of room.
- **Four new concerns**: no room left to build, research held up, the next age held back, and a colony ship that cannot launch. Each says what is in the way and what could open it, and works like every other concern. When nothing can be done about it, it is one plain notice in the feed instead.
- And more: see the [release page](docs/releases/v0.49.md).

**[v0.48.1 Small fixes](docs/releases/v0.48.1.md)**

- A shorter **growth message** with at most two causes, a **click-to-copy world line**, and a **Locate** button only where a concern has a place.

<a href="docs/releases/v0.48.md"><img src="docs/screenshots/v0.48-space.png" width="560" alt="A crewed launch at dusk with the sky strip in the Space card"></a>

**[v0.48 The space age](docs/releases/v0.48.md)**

- A **space programme**: five missions with visible launches (rocket, satellite, crewed flight, station, survey probe), weather satellites that warn of storms, and a sky strip in the Space card.
- A **late-age city that looks new**: street lamps, solar roofs, glass towers, delivery drones and a maglev train.
- **World records** in the Stats tab, with a Moment for the first tower.

**Recent releases**

**[v0.47 A living city, and the end of a village](docs/releases/v0.47.md)**: an ending report that says why, absorption by a rival, rubble and empty homes, one menu for saves.

**[v0.46 A real city](docs/releases/v0.46.md)**: schools, hospitals, theatres, baths, fire and police stations; fires that spread and are fought; lighthouses.

**[v0.45 Neighbours and cities](docs/releases/v0.45.md)**: decisions you answer in Play, gifts, tribute and spies, villagers who ask questions, uranium.

**[v0.44 Space](docs/releases/v0.44.md)**: last-age technologies, colonies on another world, a victory screen and a difficulty estimate.

<details>
<summary>Older releases (v0.35 to v0.43)</summary>

**[v0.43 Moments and beauty](docs/releases/v0.43.md)**: big events kept as scenes, a Run to… menu, photo mode, a nicer zoomed-out town.

**[v0.42 Economy and transport](docs/releases/v0.42.md)**: stone, wood, metal and carried goods, a transport ladder, and an Orders section in Concerns.

**[v0.41 A living city](docs/releases/v0.41.md)**: a council treasury, ranks and ambitions, rebuilt old quarters, culture, age looks and new wildlife.

**[v0.40 Farming, energy, reach and City design](docs/releases/v0.40.md)**: finite stone, coal and oil, power, explorers, and a layout style for the town.

**[v0.39.3 Events, performance and polish](docs/releases/v0.39.3.md)**: a redesigned Events tab with map pins and a living crowd.

**[v0.39.2 Saves and steadier speed](docs/releases/v0.39.2.md)**: ten named compressed saves, an autosave and a smaller export.

**[v0.39.1 Tidier panels and clearer deaths](docs/releases/v0.39.1.md)**: a Deaths chart, shorter lists, a Clean layout and one Diagnostics card.

**[v0.39 Late ages and language](docs/releases/v0.39.md)**: Atomic and Information ages, Spanish, full screen.

**[v0.38 Pace](docs/releases/v0.38.md), [v0.37 Metropolis](docs/releases/v0.37.md) and [v0.35 Play](docs/releases/v0.35.md)**: a realistic growth pace, big towns as a crowd, and a Watch / Play switch.

</details>

Full details of every release are in the [changelog](CHANGELOG.md) and the release table below. What is planned next is in the [roadmap](docs/ROADMAP.md).

## Controls
Drag to pan · wheel to zoom · click a villager, animal or building · WASD/arrows pan · Space pause · 1–6 speed (6 is Max) · F follow selected · G settings drawer · L layout (Docked or Clean) · X full screen · M music · minimap click to jump.

## Saving
- **Autosave** every minute to this browser, plus when you leave the page. Next visit, a prompt offers to **Resume**. **Start fresh** keeps the old save as a backup.
- **Export file / Import file** writes a .json save you can keep, share or move to another device.
- Jobs in progress are not saved: after loading, villagers simply decide again.

## Claude counsel (optional)
Off by default, and only available on the published page. When on, the council and courts hand Claude a short list of concrete options and it picks one based on each member's personality and what worked before; the choice is validated and the village's own rules decide when it is off, slow or invalid. Limited to 40 deliberations per session.

## Documentation
| To find out | Read |
|---|---|
| [v0.51](docs/releases/v0.51.md) | City form |
| [v0.50](docs/releases/v0.50.md) | The second world |
| What the game does, release by release | [FEATURES](docs/FEATURES.md) and the [changelog](CHANGELOG.md) |
| Why it works the way it does | [DESIGN notes](docs/DESIGN.md) |
| What is planned next | [ROADMAP](docs/ROADMAP.md), with each item linked to an [issue](https://github.com/Zaat/village-sim/issues) and a [milestone](https://github.com/Zaat/village-sim/milestones) |
| What is known to be wrong or missing | [Known issues and limits](docs/KNOWN-ISSUES.md) |
| How the code is organised | [ARCHITECTURE](docs/ARCHITECTURE.md) |
| How to report a problem or help | [CONTRIBUTING](CONTRIBUTING.md) |
| How it is tested | [TESTING](docs/TESTING.md) and the [coverage report](docs/coverage.md) |
| What a word in the game means | [Glossary](docs/GLOSSARY.md) |
| How the project is built, and how to rebuild it | [DEVELOPMENT](docs/DEVELOPMENT.md) |
| One page per release, with a screenshot | [docs/releases](docs/releases/) |

## If something goes wrong
Open the **Diagnostics** panel and use **Copy report**. It holds timings, state counts and errors with stack traces. Send that report with the world line shown in Settings (it sets the seed, map and options in one paste). Check the [known issues](docs/KNOWN-ISSUES.md) first, then [open an issue](https://github.com/Zaat/village-sim/issues/new/choose).

<details>
<summary><b>Release history</b> (every version, one page each)</summary>

| Version | Title |
|---|---|
| [v0.49](docs/releases/v0.49.md) | A wider world |
| [v0.48.1](docs/releases/v0.48.1.md) | Small fixes |
| [v0.48](docs/releases/v0.48.md) | The space age |
| [v0.47](docs/releases/v0.47.md) | A living city, and the end of a village |
| [v0.46](docs/releases/v0.46.md) | A real city |
| [v0.45](docs/releases/v0.45.md) | Neighbours and cities |
| [v0.44](docs/releases/v0.44.md) | Space |
| [v0.43](docs/releases/v0.43.md) | Moments and beauty |
| [v0.42](docs/releases/v0.42.md) | Economy and transport |
| [v0.41](docs/releases/v0.41.md) | A living city |
| [v0.40](docs/releases/v0.40.md) | Farming, energy, reach and City design |
| [v0.39.3](docs/releases/v0.39.3.md) | Events, performance and polish |
| [v0.39.2](docs/releases/v0.39.2.md) | Saves and steadier speed |
| [v0.39.1](docs/releases/v0.39.1.md) | Tidier panels and clearer deaths |
| [v0.39](docs/releases/v0.39.md) | Late ages and language |
| [v0.38.2](docs/releases/v0.38.2.md) | Diagnostics you can copy, and the pace lab |
| [v0.38.1](docs/releases/v0.38.1.md) | Fixes and polish |
| [v0.38](docs/releases/v0.38.md) | Pace |
| [v0.37](docs/releases/v0.37.md) | Metropolis |
| [v0.36](docs/releases/v0.36.md) | Insight, look and sound |
| [v0.35.1](docs/releases/v0.35.1.md) | Play fixes |
| [v0.35](docs/releases/v0.35.md) | Play |
| [v0.34.1](docs/releases/v0.34.1.md) | Faster and launch-ready |
| [v0.34](docs/releases/v0.34.md) | Crowds |
| [v0.33](docs/releases/v0.33.md) | City structure |
| [v0.32](docs/releases/v0.32.md) | Settlements, causes of death and housing |
| [v0.31](docs/releases/v0.31.md) | Society depth |
| [v0.30](docs/releases/v0.30.md) | Conflict |
| [v0.29.2](docs/releases/v0.29.2.md) | Varied bubbles and quicker tests |
| [v0.29.1](docs/releases/v0.29.1.md) | Test suite overhaul |
| [v0.29](docs/releases/v0.29.md) | Voices and thoughts |
| [v0.28.1](docs/releases/v0.28.1.md) | Scarcer materials, new discoveries and a world check |
| [v0.28](docs/releases/v0.28.md) | Expeditions, discovery and a living sea |
| [v0.27](docs/releases/v0.27.md) | Unlocks, research limits and a shaped land |
| [v0.26](docs/releases/v0.26.md) | Growth and housing |
| [v0.25](docs/releases/v0.25.md) | Livelihoods |
| [v0.24.2a](docs/releases/v0.24.2a.md) | Concern tracker |
| [v0.24.1](docs/releases/v0.24.1.md) | Concerns |
| [v0.24](docs/releases/v0.24.md) | Technology and ages |
| [v0.23](docs/releases/v0.23.md) | Statistics and insight |
| [v0.22](docs/releases/v0.22.md) | Lives and society depth |
| [v0.21](docs/releases/v0.21.md) | Settlements and expansion |
| [v0.20](docs/releases/v0.20.md) | Maritime and river commerce |
| [v0.19](docs/releases/v0.19.md) | Map types |
| [v0.18](docs/releases/v0.18.md) | Movement and population |
| [v0.17](docs/releases/v0.17.md) | A living world |
| [v0.16](docs/releases/v0.16.md) | Inspector overhaul |
| [v0.15](docs/releases/v0.15.md) | Divided villages |
| [v0.14](docs/releases/v0.14.md) | Divergent societies |
| [v0.13](docs/releases/v0.13.md) | Tabbed side panel |
| [v0.12](docs/releases/v0.12.md) | Building stats |
| [v0.11](docs/releases/v0.11.md) | Diplomacy and trade with neighbours |
| [v0.10](docs/releases/v0.10.md) | The wider sea |
| [v0.9.1](docs/releases/v0.9.1.md) | Gathering places |
| [v0.9](docs/releases/v0.9.md) | Time travel and more projects |
| [v0.8](docs/releases/v0.8.md) | Factions and history |
| [v0.7](docs/releases/v0.7.md) | Great projects |
| [v0.6](docs/releases/v0.6.md) | Trade, money and taxes |
| [v0.5](docs/releases/v0.5.md) | Technology, boats and camps |
| [v0.4](docs/releases/v0.4.md) | Saving |
| [v0.3](docs/releases/v0.3.md) | Lives, opinions and a council |
| [v0.2](docs/releases/v0.2.md) | First playable village |

</details>

## Roadmap
See the full [roadmap](docs/ROADMAP.md): a living city (a treasury that pays for public works, ranks and ambitions, a city that keeps changing) in v0.41, then getting around, space and generative minds, and a full interface sweep before 1.0. Every item is linked to a GitHub issue and milestone.

## License
[MIT](LICENSE). © 2026 Zaat. No third-party code, fonts, images or audio are included: the art is drawn in code and the music is generated live.
