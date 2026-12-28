# Contributing to Village Sim

Thank you for looking. The most useful thing you can do is **play it and tell us what you saw**. Code is welcome too, but please talk to us first.

## Reporting a problem or an idea
1. Check the [known issues](docs/KNOWN-ISSUES.md) and the [open issues](https://github.com/Zaat/village-sim/issues) first.
2. [Open an issue](https://github.com/Zaat/village-sim/issues/new/choose) and say what you expected, what happened and what you were doing.
3. Add what lets us see it too:
   - the **world line** from Settings (the seed, map and options in one paste);
   - the **Copy report** text from the Diagnostics card (timings, state counts and any errors);
   - a **save file** (Menu, Saves, the download button on a save) if the problem is a particular village. The year and season help.
   - your browser and device, and a screenshot if it is a layout problem.

Reports are read by the owner, who decides what to do. Bugs and balance problems are reproduced from the seed and fixed in the next release. Design ideas are discussed in words first and may change shape before they are built. Not every idea fits, and an idea that is not built now stays in the backlog with its issue.

## Changing the code
- Open an issue or a discussion first, so we agree on the idea before you spend time on it.
- The game is plain script tags in `index.html`: no build step. The only library is three.js in `lib/`, loaded when the 3D view is opened. Please ask before adding another.
- The simulation is **deterministic**: the same seed always plays out the same way. Anything that draws random numbers in the simulation has to do so in a fixed order; display-only changes must never touch it.
- Every user-visible word goes through the translation layer (`i18n`), and every new word needs a Spanish line. `node tools/i18n_missing.js` checks.
- Run the tests that your change can reach with `tools/check.sh`, and add a test for what you changed. A release needs a green full run. How it all works: [TESTING](docs/TESTING.md), [ARCHITECTURE](docs/ARCHITECTURE.md) and [DEVELOPMENT](docs/DEVELOPMENT.md), which also says how the project is built with an AI assistant.
- Small pull requests that fix one thing are the easiest to review.

## Licence
By contributing you agree that your work is released under the [MIT licence](LICENSE).
