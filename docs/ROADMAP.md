# Roadmap

What is planned, in rough order, and why. Plans change as the game is played; when one does, this file is updated. The reasoning behind decisions is in [DESIGN.md](DESIGN.md), what exists today is in [FEATURES.md](FEATURES.md), and each release is in the [changelog](../CHANGELOG.md).

Current version: **v0.58.1** · [all milestones](https://github.com/Zaat/village-sim/milestones) · [open issues](https://github.com/Zaat/village-sim/issues) (see the [changelog](../CHANGELOG.md)). Everything below is not built yet.

Status key: **planned** (scope agreed), **proposed** (idea, scope still open).

## Planned releases after v0.58.1
- **v0.59 Challenge** (planned; one calibration): difficulty that grows with the town (#358), how often natural disasters strike, moods that vary more.
- **v0.60 The living city** (planned; one rebaseline): goods across the water and visible trading voyages (#349), more vehicles (#350), jobs that change with the age (#380), room for civic buildings (#353), the outskirts (#333), narrow water crossings (#239).

## Left from the colony (v0.54 shipped the colony as a place to build up)
- **Moon mine (#243).** Not built.
- **Second world, later arc (#320).** An independent colony, even at war with the home world, and late, eerie alien life.
- **Difficulty that grows with the village (#358).** Harsh barely bites once a village is large; needs, upkeep and crowding should grow with size and time.

## Left from transport (v0.53 shipped ferries, a first railway, trains and planes)
- **Goods across the water and visible trading voyages.** Ships and barges that carry resources, and a real look at how resources move (#349).
- **More vehicles.** Cruise ships, buses and bus stops, trucks, barges (#350).
- **Floating districts** (#348), and **achievement points** with an easier-to-find list (#351).
- **Wildlife and daily life, what is left.** Child mortality tied to conditions and lessons, and resting at home. (Wildlife depth shipped in v0.41.)

Issues: [#349](https://github.com/Zaat/village-sim/issues/349), [#350](https://github.com/Zaat/village-sim/issues/350), [#348](https://github.com/Zaat/village-sim/issues/348), [#351](https://github.com/Zaat/village-sim/issues/351), [#144](https://github.com/Zaat/village-sim/issues/144)

## v1.0
After the content releases above, and one last task before it ships: a **full interface sweep** (every screen, in both languages, on a computer and a phone; the Play layout), together with the browser and web API review and the rest of the Spanish translation (the inspector panels, event texts, thoughts and technology names).

Issues: [#149](https://github.com/Zaat/village-sim/issues/149), [#151](https://github.com/Zaat/village-sim/issues/151), [#150](https://github.com/Zaat/village-sim/issues/150) · Milestone: [v1.0](https://github.com/Zaat/village-sim/milestone/57)

## Proposed, not scheduled
- **Age looks for civic buildings and docks (#236, #341).** Civic buildings and docks that change with the age (hill works shipped in v0.53).
- **More building types (#232).** Age looks for farms and docks, harbour buildings, civic buildings that change with the age, variants by terrain and culture. Needs a design talk first.

- **A moon mine and a playable colony (#243).** A mine on the Moon once the probe has surveyed it; a colony with its own rules, people and orders (v0.50 shows the colony and its record, but it cannot be played yet); colony factions.
- **A volcano for Mars (#305).** Deferred from the colony look in v0.50: a pixel-art mountain with smooth flanks as a signature landmark. Nothing depends on it; it gets its own place from the seed and keeps clear of the bases and finds, so adding it moves nothing that is already there.

## Tooling and backlog (no release attached)
- A date panel behind the date display (needs a discussion first), test impact analysis, more suites converted to checkpoints, telemetry beyond the world line.

Issues: [#3](https://github.com/Zaat/village-sim/issues/3), [#155](https://github.com/Zaat/village-sim/issues/155), [#156](https://github.com/Zaat/village-sim/issues/156), [#146](https://github.com/Zaat/village-sim/issues/146), [#6](https://github.com/Zaat/village-sim/issues/6), [#7](https://github.com/Zaat/village-sim/issues/7) · Milestone: [Backlog](https://github.com/Zaat/village-sim/milestone/58)

## Agreed, after v0.58.1, no release number yet
- **Small touches inspired by another open game (#427).** A rest between songs, a new world that opens from above, a camera that always glides, animals that run before a disaster, flowers on old scars, cloud shadows, passing showers, and more.
- **A 3D trial page (#429).** One real village as a small model world, outside the game. The pixel art stays; the trial decides whether a 3D view is worth building.
- **A day look for the interface (#428)** that follows the device.
- **More disasters and more care for the hurt (#430, #431).**

## Ideas under discussion
- **Late-game interest.** After the population plateaus the game can feel static. Ideas: near-term goals ("ambitions") that give a village something to aim for, new problems that appear with scale and need the energy ladder, and a second village on a neighbouring map.
- **Simple, easy tasks** that players can do mindlessly between decisions.
- **Event pins, further.** Pins now show where a new event happened. Possible later: pin toasts for the biggest events only, a map layer that shows where the last year's events were, and a filter for the event feed by place.
- **From the study of another open village simulation (parked, none planned yet):** a save that carries a fingerprint of the world's generation so a loaded save can say when the rules changed; a recovery screen that resets one broken part of a save instead of refusing all of it; scenes that can be reproduced from a link (seed, tick, camera); a short "rules that are easy to miss" file for contributors; a release-notes rule that lists a bug under Fixed only if it shipped in an earlier release.

## Won't do
Things decided against, with the reason, so they are not proposed again by accident. A decision here can change; say so in [DESIGN.md](DESIGN.md) when it does.
- **Simulating every townsperson as an individual.** Past about 160 people the rest are a crowd kept as numbers and drawn as figures. Individual minds for thousands would cost more than any phone can run and would add little the player can see (entry 1).
- **A game server or accounts.** The game is one page that runs from files, with saves in the browser. The only server is the optional music-ratings tally, which the game never needs. A game server would bring cost, privacy duties and something that can go down. Multiplayer is an open idea for a design talk (#367).
- **A build step, a bundler or third-party code.** Plain script tags and code written for the project: anyone can open the folder and read it, and licences stay simple.
- **Third-party art, fonts or audio.** Pixels are drawn in code and the music is generated live.
- **Asking Claude, or any service, for lines during a run.** Generative minds (part 2, after v0.52) use lines written ahead and cached, so a village never waits for a network and a run never depends on a service being up.
- **Giving orders on a plain click.** A click selects and inspects; orders need a deliberate second step so nothing happens by accident (entry 14).
- **Results that depend on the browser.** The same seed gives the same village everywhere; code that cannot promise that (a random sort comparator, a clock read, an unordered scan) is a bug (entry 4).
- **Following every crowd figure to the pixel in fast play.** Above 30x the crowd stands at its doors; following walkers there would cost frames for something nobody can see.
