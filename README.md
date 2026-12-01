# Make the best survival game — Embervale

![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![rank](https://make.fun/badge/best-survival-game-20261130-2200/gsinggih94/best-survival-game-20261130-2200/rank.svg)
![reward](https://make.fun/badge/best-survival-game-20261130-2200/gsinggih94/best-survival-game-20261130-2200/reward.svg)

Entry for the make.fun bounty [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

## What it is

**Embervale — Survive the Long Night** is an original 2D top-down survival game
that plays offline in a desktop browser from its own static files, with keyboard
and mouse. You are Wren, a lone keeper in a wild valley. Gather by daylight,
keep your health, hunger and warmth up, build what you need, and light the Old
Beacon before the end of Day 3 — or the valley keeps you.

- **A character on a world with day and night** — Wren walks a seeded valley of
  pines, rocks, berry bushes and a still pond; a full day lasts 150 seconds and
  the clock, sun and moon ride across the HUD.
- **Health and hunger readouts** — health, hunger and warmth bars, always visible,
  with a day counter and a day/night dial.
- **A small inventory** — wood, stone, berries, fiber and torches, with a hotbar
  for the tools you carry.
- **Something gathered** — chop trees, mine rocks, pick berries, gather fiber
  (click or `E` near a resource, `Space` to swing the axe).
- **Something built** — campfire (`B` then `1`), shelter (`B` then `2`), torch
  (`T`), and the Old Beacon itself, rebuilt at its ruin with 10 wood + 10 stone
  (`E`): lighting it wins the game.
- **A threat on screen** — gloomwolves with glowing eyes hunt every night;
  firelight holds them back and the axe finishes them. Warmth drains in the
  dark away from fire; hunger drains always; starving or freezing costs health.
- **Win and lose** — light the beacon before Day 3 ends to win; fall to hunger,
  cold or wolves to lose. Every sound is synthesised live with WebAudio; there
  are no audio, image or font files and no network requests at all.

## How to play

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. `WASD` / arrows to move,
click or `E` to gather, `Space` to swing the axe, `B` for the build menu,
`Q` to eat a berry, `T` to light a torch, `P` to pause, `M` to mute,
`R` to restart after an ending.

## Layout

- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with `buildDossier`.
- `game/` — the playable game as static files: `index.html` plus `src/`:
  `config.js` (tuning), `random.js` (seeded RNG), `world.js` (state and rules),
  `input.js` (keyboard and mouse), `audio.js` (synthesised sounds),
  `render.js` (all drawing and the HUD), `shots.js` (deterministic scenes for
  the screenshots), `main.js` (boot and game loop).
- `screenshots/` — 4 real renders of the game's own code: the title, a midday
  gather, a night by the campfire with wolves closing in, and the lit beacon.
- `shots.json` — the shot each screenshot was taken from (`?shot=…&seed=7`).
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
- `serve.ts` — a tiny static server for local play-testing (development only).
- `LICENSE` — MIT.

## Checks

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Run it twice and compare: both runs write the same bytes. The game loads no
file outside `game/` and makes no network request.
