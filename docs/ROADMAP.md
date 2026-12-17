# Roadmap

What is planned, in rough order, and why. Plans change as the game is played; when one does, this file is updated. The reasoning behind decisions is in [DESIGN.md](DESIGN.md), what exists today is in [FEATURES.md](FEATURES.md), and each release is in the [changelog](../CHANGELOG.md).

Current version: **v0.51** · [all milestones](https://github.com/Zaat/village-sim/milestones) · [open issues](https://github.com/Zaat/village-sim/issues) (see the [changelog](../CHANGELOG.md)). Everything below is not built yet.

Status key: **planned** (scope agreed), **proposed** (idea, scope still open).

## Left from v0.42
(Transport ladder, stone, wood, metal and the Concerns panel shipped in v0.42; transport planning and zoning (#195) stay open.)

The transport ladder and the sea, on the project engine that v0.40 and v0.41 built.
- **Transport planning.** Roads, straightening and widening, rail, stations and later transit lines, using the same project engine. Needs a transport ladder first (carts, buses, rail, metro, cars, airports, aviation); see DESIGN.md entry 17.
- **Distance and the sea.** Villagers can expand over water; resources across water are not available as if connected unless a bridge is built or a route opened, and goods can be carried.
- **Wildlife and daily life, what is left.** Child mortality tied to conditions and lessons, and resting at home. (Wildlife depth shipped in v0.41.)

Issues: [#143](https://github.com/Zaat/village-sim/issues/143), [#144](https://github.com/Zaat/village-sim/issues/144)

## v0.52: Cities on every terrain — proposed
The rest of the city form: cities on every terrain (#230) and more building variety (#236), with piers and stilts on water and terraces on hills, which is also the long-term answer to full islands; a fish market and piers in The Harbour; an amusement park; district halls that raise the growth limit (H28); real trading voyages (#300, the sail-in and sail-out shipped in v0.51) and watching sea outposts become island colonies (#292). Terrain generation v2 (#248), rewind (#250) and generative minds part 2 (#154) follow; a playable colony with its own rules comes after those.

## v1.0
After the content releases above, and one last task before it ships: a **full interface sweep** (every screen, in both languages, on a computer and a phone; the Play layout), together with the browser and web API review and the rest of the Spanish translation (the inspector panels, event texts, thoughts and technology names).

Issues: [#149](https://github.com/Zaat/village-sim/issues/149), [#151](https://github.com/Zaat/village-sim/issues/151), [#150](https://github.com/Zaat/village-sim/issues/150) · Milestone: [v1.0](https://github.com/Zaat/village-sim/milestone/57)

## Proposed, not scheduled
- **More building types (#232).** Age looks for farms and docks, harbour buildings, civic buildings that change with the age, variants by terrain and culture. Needs a design talk first.

- **A moon mine and a playable colony (#243).** A mine on the Moon once the probe has surveyed it; a colony with its own rules, people and orders (v0.50 shows the colony and its record, but it cannot be played yet); colony factions.
- **A volcano for Mars (#305).** Deferred from the colony look in v0.50: a pixel-art mountain with smooth flanks as a signature landmark. Nothing depends on it; it gets its own place from the seed and keeps clear of the bases and finds, so adding it moves nothing that is already there.

## Tooling and backlog (no release attached)
- A date panel behind the date display (needs a discussion first), test impact analysis, more suites converted to checkpoints, telemetry beyond the world line, an immersive 3D view as a stretch idea.

Issues: [#3](https://github.com/Zaat/village-sim/issues/3), [#155](https://github.com/Zaat/village-sim/issues/155), [#156](https://github.com/Zaat/village-sim/issues/156), [#146](https://github.com/Zaat/village-sim/issues/146), [#6](https://github.com/Zaat/village-sim/issues/6), [#7](https://github.com/Zaat/village-sim/issues/7) · Milestone: [Backlog](https://github.com/Zaat/village-sim/milestone/58)

## Ideas under discussion
- **Late-game interest.** After the population plateaus the game can feel static. Ideas: near-term goals ("ambitions") that give a village something to aim for, new problems that appear with scale and need the energy ladder, and a second village on a neighbouring map.
- **Simple, easy tasks** that players can do mindlessly between decisions.
- **Event pins, further.** Pins now show where a new event happened. Possible later: pin toasts for the biggest events only, a map layer that shows where the last year's events were, and a filter for the event feed by place.
- **From the study of another open village simulation (parked, none planned yet):** a save that carries a fingerprint of the world's generation so a loaded save can say when the rules changed; a recovery screen that resets one broken part of a save instead of refusing all of it; scenes that can be reproduced from a link (seed, tick, camera); a short "rules that are easy to miss" file for contributors; a release-notes rule that lists a bug under Fixed only if it shipped in an earlier release.

## Won't do
Things decided against, with the reason, so they are not proposed again by accident. A decision here can change; say so in [DESIGN.md](DESIGN.md) when it does.
- **Simulating every townsperson as an individual.** Past about 160 people the rest are a crowd kept as numbers and drawn as figures. Individual minds for thousands would cost more than any phone can run and would add little the player can see (entry 1).
- **A game server, accounts or multiplayer.** The game is one page that runs from files, with saves in the browser. The only server is the optional music-ratings tally, which the game never needs. A game server would bring cost, privacy duties and something that can go down.
- **A build step, a bundler or third-party code.** Plain script tags and code written for the project: anyone can open the folder and read it, and licences stay simple.
- **Third-party art, fonts or audio.** Pixels are drawn in code and the music is generated live.
- **Asking Claude, or any service, for lines during a run.** Generative minds (part 2, after v0.52) use lines written ahead and cached, so a village never waits for a network and a run never depends on a service being up.
- **Giving orders on a plain click.** A click selects and inspects; orders need a deliberate second step so nothing happens by accident (entry 14).
- **Results that depend on the browser.** The same seed gives the same village everywhere; code that cannot promise that (a random sort comparator, a clock read, an unordered scan) is a bug (entry 4).
- **Following every crowd figure to the pixel in fast play.** Above 30x the crowd stands at its doors; following walkers there would cost frames for something nobody can see.
