# Films: the standard every cutscene follows

Set by Albert on 2026-12-24 after the second version of the sounding rocket film ("the film is great"): every film, old and new, matches it in smoothness, length and sound.
`src/films.js` (the rocket) is the reference. Read it before writing a film.

## Picture
- One continuous picture. No cuts, no cross-fades between scenes. The camera moves to the next place.
- Each thing keeps its look, size and place from start to end. What appears later comes out of something already on screen.
- Something moves in every frame. Movement eases in and out (`filmSm`), no sudden starts, stops or jumps.
- 240x135 grid painted with `csPainter`, shown at 480x270, hard pixels.
- People, houses and sky are the same ones as in the other films (`csPerson`, `FILM_FOLK`, `filmCrowd`, `csSky`, `csStars`).
- Nothing important is clipped by the frame edge.
- The name and one line of text come up over the last 2.6 s. Fade in 0.5 s, fade out 0.7 s (`filmRender` does this).

## Length
- A mission film is 14 to 18 s. The colony film is about 20 s or a little more.

## Sound
- Every film has sound, made in code in `src/sound.js` (no sound files), given as `cues: [[ms, () => ...]]` in time order.
- Each thing that happens is heard: engine, something opening, something landing.
- Each film keeps its own story and its own ending from its design. Sharing the look, the pace and the sounds does not mean sharing a plot; do not add a crowd or a homecoming to a film just because another one has it.
- A light, friendly crowd cheer (`sndCheer`) where people on screen celebrate.

## Adding a film
- `FILMS.<id> = { name, sub, len, draw(g, p, t), cues }`, the id of the mission in `src/space.js`. It starts by itself when that launch happens.
- Display only: no dice from the world, nothing saved. Give `name` and `sub` Spanish in `src/i18n.js`.
- Look at a contact sheet of about 16 moments before showing anyone. Albert sees one film before the next batch.
