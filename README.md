# Skyfall Isle

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/h05meiherlianto/makefun-minecraft-01-r3/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/h05meiherlianto/makefun-minecraft-01-r3/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A first-person voxel sky-sandbox that runs on plain static files. You wake on **Hearthrise** at the centre of a drifting archipelago. Twelve sunstones hang above the four outer isles, and every thirty seconds the rim of every island shears away — taking the bridge you built with it.

Mine stone, stack blocks across the void, and bring all twelve sunstones home before the sky runs out of ground.

Built for the [make.fun "Make Minecraft (with a twist!)" bounty](https://make.fun/bounty/make-minecraft-01).

![Title screen](screenshots/01-title.png)
![Mid-collapse gameplay](screenshots/02-gameplay.png)
![Isle secured](screenshots/03-victory.png)

## How to play

- **Recover 12 sunstones.** Three hang above each of Ember Reach, Gloam Hollow, Frostspire and Prism Deck. Stand on the starquartz pedestal beneath one to claim it.
- **Bridge the gaps.** Mine blocks with the left mouse button and place them with the right. Sunbrick, cloudstone, moss, amberwood and the rest all work; mined blocks go straight into your hotbar.
- **Beat the collapse.** The `RIM COLLAPSE` meter runs down from thirty seconds. When it empties, the outermost band of every island breaks off — including any blocks you placed there. Plan your bridges inward.
- **Watch your step.** Falling respawns you on the last safe ground, costs eight seconds of collapse clock and thirty points.
- Score comes from sunstones (+100), placed blocks (+2) and time survived. The run ends when the twelfth sunstone is secured.

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / arrows | move |
| `Space` | jump |
| `Shift` | sprint |
| Mouse | look (click the view to capture the pointer) |
| Left mouse | mine the highlighted block |
| Right mouse | place the selected block |
| `1`–`9` / mouse wheel | choose a hotbar slot |
| `R` | restart the run |
| `Esc` | release the pointer (pause) |

## Run it

The game needs no build step and no network access at runtime — three.js is vendored in `game/vendor/`.

```bash
npm start          # or: node serve.ts
# → http://localhost:8080
```

`serve.ts` is a dependency-free static server for `game/`. Any static file server works instead, for example `python3 -m http.server -d game 8080`. The page must be served over HTTP (not opened as a `file://` URL) because it uses ES modules.

## Screenshot modes

Append `?shot=start`, `?shot=play` or `?shot=end` (optionally with `&seed=N`) to stage a deterministic scene for capture:

| Mode | Scene |
| --- | --- |
| `?shot=start` | title screen over a slow orbit of the archipelago |
| `?shot=play` | mid-run view on a bridge toward Ember Reach: 5 / 12 sunstones, 0:07 collapse clock, rim freshly sheared |
| `?shot=end` | victory screen after the twelfth sunstone, HUD reading 12 / 12 |

Each mode sets `window.__shotReady = true` once the first frames have rendered, so automation can wait before taking a picture. The shipped captures live in `screenshots/` and are described in `screenshots/shots.json`.

## Project layout

```
game/
  index.html        overlays, HUD markup, entry point
  css/style.css     HUD, title, pause and win screens
  js/main.js        bootstrap, input, game loop, shot staging
  js/world.js       island generation, chunk meshing, sunstones, collapse
  js/player.js      movement, collision and voxel raycasting
  js/blocks.js      procedural texture atlas and hotbar definitions
  js/hud.js         DOM HUD bindings
  js/sky.js         gradient sky, sun, clouds
  js/fx.js          particle bursts
  js/audio.js       WebAudio synthesised sound effects
  js/rng.js         seeded RNG and hashing
  vendor/three.module.js   three.js r160, vendored
serve.ts            zero-dependency static server
main.ts             builds out/ and writes out/dossier.json
screenshots/        cover + gameplay + victory captures and shots.json
```

## Build the hand-in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json` with the cover image, full image list, schema, descriptive text, per-file SHA-256 manifest, controls, world reference and the drand anchor from `.makefun/freshness.json`.

## Tech

- **three.js r160** (vendored, no CDN) on plain ES modules — no bundler, no framework.
- **Chunked voxel meshing** (16³ chunks) with per-vertex ambient occlusion and a single draw call per chunk.
- **Fully procedural art**: the block atlas is painted to a canvas at boot; there are no image files.
- **Synthesised audio**: every effect and the victory fanfare are built with WebAudio oscillators and noise; there are no audio files.
- **Seeded generation** (`seed` URL parameter) so islands, decorations and sunstones are reproducible.
- **Offline and self-contained**: no external requests at runtime.

## License

MIT — see [LICENSE](LICENSE).
