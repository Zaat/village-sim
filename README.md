<p align="center"><img src="docs/icon-512.png" width="112" alt="Village Sim icon"></p>
<h1 align="center">Village Sim</h1>
<p align="center"><b>A watch-mostly village that grows into a civilization.</b><br>Pixel art and a 3D view, all drawn in code · a deterministic seeded simulation · plain script tags, no build step<br><sub>v0.60 · MIT license · <a href="CHANGELOG.md">Changelog</a> · <a href="docs/FEATURES.md">All features</a> · <a href="docs/ARCHITECTURE.md">How it works</a></sub></p>

<h2 align="center"><a href="https://zaat.github.io/village-sim/">▶&nbsp; Play it now in your browser</a></h2>
<p align="center"><b>One click. No install, no account.</b> Works on a computer, a tablet or a phone.<br><sub>Start a world, then watch it live, or switch to Play and take the lead. <a href="https://zaat.github.io/village-sim/">zaat.github.io/village-sim</a></sub></p>

<p align="center"><a href="https://zaat.github.io/village-sim/"><img src="docs/village-flight.webp" width="800" alt="A flight over a village at dusk, past its lighthouse and castle, and over a city of glass towers at night. Click to play."></a></p>
<p align="center"><sub>Two villages from the game, in its new 3D view (beta). Nobody is steering: the people plan, build, trade, argue and grow.</sub></p>

## Play
**[▶ Play it now](https://zaat.github.io/village-sim/)**: it runs in your browser, on a computer or a phone, with nothing to install. Pick a seed and a map in *New world* (islands, archipelago, continent, peninsula, lakeland, river land), watch, and click anyone or anything to find out why it is doing what it is doing. Flip *Watch* to *Play* to give orders, place buildings and lay roads yourself.

**Prefer to run it yourself?** Download the repository and open `index.html` in any browser. No build, no server, and it works straight from `file://`.

## Help test it
Village Sim is still growing, and every report makes it better. You do not need to know how to code.
- **Just play** and tell us what felt wrong, confusing or boring: an odd choice by the villagers, a screen that is hard to read on your phone, a number that does not add up, a town that stopped growing for no reason you can see.
- **Try the awkward things:** a Harsh world, a tiny island, a very long run, two different phones. Tell us what you tried and what happened.
- **Send what we need to see it too:** open **Diagnostics** and press **Copy summary** (or **Copy full report** when asked), and copy the **world line** from Settings (it holds the seed, map and options in one paste). A save file (Menu, then Saves, then the download button) helps most of all.
- **Where:** [open a bug report or an idea](https://github.com/Zaat/village-sim/issues/new/choose). Check the [known issues](docs/KNOWN-ISSUES.md) first.
- Not sure where to start? [A playtest guide](docs/PLAYTEST.md) has ten short things to try and what to tell us about each.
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
### In 3D (beta)
<table>
<tr>
<td width="50%"><img src="docs/screenshots/v0.60-bay.jpg" alt="A bay with a lighthouse and a castle"><br><sub><b>The bay:</b> a town of 530 people, its lighthouse and its castle.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.60-night.jpg" alt="Lit windows round a fire at night"><br><sub><b>At night:</b> lit windows, a fire on the square and boats at the piers.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/v0.60-city.jpg" alt="Glass towers behind a beach"><br><sub><b>A city by the sea:</b> the same rules, a hundred years on.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.60-skyline.jpg" alt="Towers at dusk with mountains behind"><br><sub><b>The skyline at dusk:</b> homes, offices and landmarks of many kinds.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/v0.60-island.jpg" alt="A stadium, a Ferris wheel and a rocket on a green island"><br><sub><b>An island of its own:</b> a stadium, a Ferris wheel and a rocket on its pad.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.60-winter.jpg" alt="Snowy roofs and a fire among towers"><br><sub><b>Winter:</b> the first fire still burns among the towers.</sub></td>
</tr>
</table>

### In pixels
<p align="center"><img src="docs/village-timelapse.gif" width="640" alt="Five years of one village, a frame every four days"><br><sub>Five years of one village in 44 frames.</sub></p>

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
<td width="50%"><img src="docs/screenshots/v0.50-colony.png" alt="The colony New Hope on Mars"><br><sub><b>The second world (0.50):</b> a colony on Mars, with a rival people's base across the plain.</sub></td>
<td width="50%"><img src="docs/screenshots/v0.52-water-quarter.png" alt="Homes on piles over the shallows"><br><sub><b>Cities on every terrain (0.52):</b> homes on piles over the shallows, plank walks and a harbour fish market.</sub></td>
</tr>
</table>

Every release has its own page with a screenshot of that version: see the table below.

## What's new
<a href="docs/releases/v0.60.md"><img src="docs/screenshots/v0.60-dusk.jpg" width="560" alt="The bay at dusk in the 3D view: lit windows, a lighthouse, and torches at the castle gate"></a>

**[v0.60 A new dimension](docs/releases/v0.60.md)**

- **3D view (beta)**: walk through your own live village, from the first cabins to a city at night.
- **Detail on Auto**: the picture adapts to your device, up to Ultra.
- **Watch again, achievements with points**, songs that rest, and graves you can visit.
- **A bar that keeps its place, a tidier menu, and much more Spanish.**

<a href="docs/releases/v0.59.md"><img src="docs/screenshots/v0.59-city.png" width="560" alt="A late city from above: glass towers and blue office towers, shops with coloured awnings, a park, police and fire stations, and trucks on the streets"></a>

**[v0.59 The living city](docs/releases/v0.59.md)**

- **A city that changes**: shops, offices, farmsteads, parks and new jobs, each in its age.
- **Goods on the move**: carts, trucks, ships being unloaded and a bus line.
- **Disasters**: one short card, shelter that depends on the circumstances, and a choice of how to rebuild: fast or stronger.

**[v0.58.1 Disaster button](docs/releases/v0.58.1.md)**

- **The disaster button is always in the bar**: the meteor button now shows in Watch as well as in Play, on phones and narrow windows too.
- **Music makes room**: only when the bar is really full, as on the narrowest phones, the music button moves into the menu as "Music…".

<a href="docs/releases/v0.58.md"><img src="docs/screenshots/v0.58-tornado.png" width="560" alt="A pale tornado touches down in the middle of a town: houses break up in the dust at its foot, and tents stand where families have lost their homes"></a>

**[v0.58 Rewind and disasters](docs/releases/v0.58.md)**

- **Rewind**: go back up to ten years and try again.
- **Disasters**: tornadoes, earthquakes, floods, meteors and fires, by themselves or started by you.
- **People who react**: they panic, help each other, rescue the trapped and bury their dead.

<a href="docs/releases/v0.57.md"><img src="docs/screenshots/v0.57-colony.png" width="560" alt="A colony on Mars: hubs joined by tubes, with greenhouses, domes, water tanks, solar panels, a landing pad and people in suits"></a>

**[v0.57 Colony and space age](docs/releases/v0.57.md)**

- **Films**: every mission and colony launch now has its own film with sound.
- **A living colony**: named colonists, new art, and click to look closer.
- **Find anything**: people, buildings and jobs from one box.

<a href="docs/releases/v0.56.md"><img src="docs/screenshots/v0.56-land.png" width="560" alt="A river village on the new land, with bent mountain ranges, brooks and a wide lake"></a>

**[v0.56 New land and a victory in stages](docs/releases/v0.56.md)**

- **New land**: ranges, rivers, brooks and lakes make each world shape its village differently.
- **Victory in stages**: win by steps, from founding a colony to its independence.
- **Cleaner screens**: a named village, shorter cards, dates you can read.

<a href="docs/releases/v0.55.md"><img src="docs/screenshots/v0.55-statistics.png" width="560" alt="The statistics window: key numbers and graphs of a village over a hundred years"></a>

**[v0.55 Spectacle and screens](docs/releases/v0.55.md)**

- **Spectacle**: a short film for each colony launch (Space skips it), cartoon rockets with smoke, flame and sound, and a volcano on Mars.
- **Screens**: a statistics window with a Village tab of eleven graphs and a Game tab with frame rate and memory, a calmer Stats tab and a win screen that tells the whole run.
- **Looks**: markets, halls and quays that follow the age, coastal lights, and ferries, piers and quarry that match the rest.

<a href="docs/releases/v0.54.md"><img src="docs/screenshots/v0.54-colony.png" width="560" alt="A moonbase of white hubs joined by tubes, with a lander on its pad, a rover, solar panels, a water tank and a dome"></a>

**[v0.54 The colony](docs/releases/v0.54.md)**

- **A colony to build up**: five systems (air, water, food, power, workshop) that break and are mended, supply ships with parts, six technologies, and a way to stand on its own.
- **A base with life**: a tree of hubs and airlocks, landers that come down and lift off, rovers, people carrying crates, and a night with lit windows.
- **Plainer notices**: colony events can be clicked, and the fuel warning says how many days of fuel are left.

<a href="docs/releases/v0.53.md"><img src="docs/screenshots/v0.53-feature.png" width="560" alt="A red-brick railway station with its platform, bench and lamps, and the train stopping on the track in front of it"></a>

**[v0.53 Transport and the shape of the city](docs/releases/v0.53.md)**

- **Ferries and trains**: towns split by water get a ferry, and larger towns a railway with stations and tunnels; both really carry people.
- **A city that fits its ground**: hill works, hamlets that join the city, and services spread out.
- **Easier to find things**: a Find popup, Locate on concerns, and a tidier menu.

<a href="docs/releases/v0.52.md"><img src="docs/screenshots/v0.52-water-quarter.png" width="560" alt="Homes on piles over the shallows with plank walks, and the harbour fish market beside a quay standing out on piles"></a>

**[v0.52 Cities on every terrain](docs/releases/v0.52.md)**

- **Cities on every terrain**: towns grow over shallow water and up hillsides when flat land runs out.
- **A richer harbour and city**: a fish market, district halls and an amusement park.
- **Fields that keep up**: farms change with the age of the village.
- **A clearer story**: better Moments, a cleaner win screen and plainer notices about what holds a town back.

<a href="docs/releases/v0.51.md"><img src="docs/screenshots/v0.51-quarters.png" width="560" alt="A big city by quarters: Old Town, Inner ring, Row houses, Suburbs, The Works, The Harbour and Farmland tinted on the Districts view"></a>

**[v0.51 City form](docs/releases/v0.51.md)**

- **Cities with quarters**: big towns sort into districts such as Old Town, suburbs and harbour.
- **Denser living where land is short**: gardens in the suburbs, rows and towers in the core.
- **Smarter expansion**: young villages spread to outposts and islands; older cities fill their core first.

<a href="docs/releases/v0.50.md"><img src="docs/screenshots/v0.50-colony.png" width="560" alt="The colony New Hope on Mars in pixel art, with a rival people's base across the plain"></a>

**[v0.50 The second world](docs/releases/v0.50.md)**

- **An off-world colony**: switch to a Moon, Mars or ice-moon base and watch it grow.
- **A space race**: a rival people races you to the stars.
- **Goals and limits**: about two dozen achievements, and a limit on how big a town can grow without order.

**Recent releases**

**[v0.49 A wider world](docs/releases/v0.49.md)**: towns grow outward, satellite towns and island colonies, bridges and a "Look for new ground" order.

**[v0.48.1 Small fixes](docs/releases/v0.48.1.md)**: a shorter growth message and a click-to-copy world line.

**[v0.48 The space age](docs/releases/v0.48.md)**: a space programme with visible launches, a late-age city look and world records.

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
| [v0.60](docs/releases/v0.60.md) | A new dimension |
| [v0.59](docs/releases/v0.59.md) | The living city |
| [v0.58.1](docs/releases/v0.58.1.md) | Disaster button |
| [v0.58](docs/releases/v0.58.md) | Rewind and disasters |
| [v0.57](docs/releases/v0.57.md) | Colony and space age |
| [v0.56](docs/releases/v0.56.md) | New land and a victory in stages |
| [v0.55](docs/releases/v0.55.md) | Spectacle and screens |
| [v0.54](docs/releases/v0.54.md) | The colony |
| [v0.53](docs/releases/v0.53.md) | Transport and the shape of the city |
| [v0.52](docs/releases/v0.52.md) | Cities on every terrain |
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
Open the **Diagnostics** panel and use **Copy summary**, or **Copy full report** for the long one. It holds timings, state counts and errors with stack traces. Send that report with the world line shown in Settings (it sets the seed, map and options in one paste). Check the [known issues](docs/KNOWN-ISSUES.md) first, then [open an issue](https://github.com/Zaat/village-sim/issues/new/choose).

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
See the full [roadmap](docs/ROADMAP.md): seasons and sound come next, and the 3D view grows out of its beta. Every item is linked to a GitHub issue and milestone.

## License
[MIT](LICENSE). © 2026 Zaat. The art is drawn in code and the music is generated live; no outside fonts, images or audio are included. The 3D view uses [three.js](https://threejs.org) (MIT, see `lib/three-LICENSE.txt`).
