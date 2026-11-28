# Giblet's Great Escape: Top-Down Turkey Stealth

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/noedistro/turkey-run-game-entry-2/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/noedistro/turkey-run-game-entry-2/reward.svg)](https://make.fun/c/turkey-run-game-01)

Thanksgiving Eve on Cranberry Hollow Farm. The menu has your name on it —
Giblet the turkey has one night to sneak across the whole farm, from the
farmyard through the barn and into the kitchen, and slip out the window to
Freedom Woods. Don't run. SNEAK, Giblet, SNEAK.

A top-down stealth game made for the
[make.fun turkey-run-game-01 competition](https://make.fun/c/turkey-run-game-01):
3 rooms, 9 hide spots, 18 traps, 2 brass keys, and one farmer — Bramwell Crumb —
whose vision cone you can see sweeping the floor ahead of him.

## How to play

Open `game/index.html` in desktop Chrome (no build step, no network — every
file the game needs lives under `game/`).

| Input | Action |
|---|---|
| WASD / arrow keys | Move freely in 2D |
| Hold Shift | Sneak — half speed, silent, no noise ring |
| Space | Dash — a loud burst, 2 s cooldown |
| Click the floor | Walk there |
| E / click a door, key or corn | Interact — pick up, unlock (with the key) |
| Walk into a haystack, sack or crate and stay still | Hide — the farmer loses your trail |
| P or Esc | Pause · M mute · R restart · Enter start |

Farmer Bramwell patrols fixed routes. His yellow vision cone is his attention:
stand in it and suspicion fills (faster at the centre, half as fast while you
sneak); full suspicion means a red-cone CHASE, and he is faster than your
walk. Break line of sight, dash, or hide. If he corners you in a dead-end he
lunges — a telegraphed grab you can still walk or dash out of.

Traps: snares, mud and grease (slow), swinging hay bales, lanterns and a
rolling pin, creaky floorboards (loud!), the glowing oven and the pivoting
carving knife. Find the 2 brass keys to unlock the barn door and the kitchen
door, then reach the kitchen window.

Score: corn ×10, golden feather +50, near-miss +5, narrow escape +10, door
+100 each, and a time bonus under the 3:30 par. Best score and fastest escape
are kept for the session — the reason to run again.

## Tech

Vanilla JavaScript + canvas, zero libraries, zero asset files, zero network
requests. All art is hand-drawn vector in code, all sound is synthesized
WebAudio. The entry point `main.ts` (Node 22 stdlib only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the kit's
`buildDossier`.

```sh
npm test                                   # unit + integration + gate tests
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node scripts/play-test.mjs                 # scripted end-to-end play in headless Chromium
node scripts/capture-screenshots.mjs       # re-take the 4 screenshots
```

## Layout

- `game/index.html`, `game/style.css` — page shell + canvas
- `game/src/main.js` — loop + state machine (TITLE/PLAYING/PAUSED/CAUGHT/ESCAPED)
- `game/src/config.js` — every number the game shows, in one place
- `game/src/vision.js` — vision cones + line of sight
- `game/src/rooms.js` — floor plan, seeded placement, BFS solvability
- `game/src/turkey.js` — the player · `game/src/farmer.js` — Bramwell's AI
- `game/src/hazards.js` — traps · `game/src/pickups.js` — corn / keys / feather
- `game/src/art.js` — all drawing · `game/src/audio.js` — synth sound
- `game/src/hud.js` — HUD · `game/src/menus.js` — menus · `game/src/input.js` — input
- `game/src/screenshot-states.js` — deterministic `?shot=` states for capture
- `tests/` — Node tests (TDD, incl. 200-seed BFS solvability sweep)
- `main.ts` + `vendor/makefun-game.ts` — the hand-in program (kit library unchanged)

## License

MIT — see `LICENSE`.
