# voidfx

> [!WARNING]
> **Photosensitivity / seizure warning: applies to both the voidfx app and the trailer.**
>
> - **The app** (Effect Lab and Crucible) shows effects with flashing lights, rapid colour changes and fast-moving patterns. Many seeds, fusions and rare traits strobe, pulse or flicker.
> - **The trailer** and the preview animation below use fast cuts, bright bursts and flickering effects.
>
> These can trigger seizures in people with photosensitive epilepsy, including people who have never had a seizure before. If you or anyone watching has epilepsy or has had seizures, talk to a doctor before using the app or watching the trailer. Stop right away and look away from the screen if you feel dizzy, notice changes in your vision, eye or muscle twitching, or feel disoriented. The app shows this warning every time it opens.

Original pixel-art visual effects, drawn live in code at 160 × 100 art pixels, plus **the Crucible**: a system for combining, building, evolving and discovering effects that don't exist yet.

🌐 **Open it in your browser:** https://toltecs101.github.io/voidfx/

⚠️ *The preview below contains flashing lights.*

![The Crucible in motion](docs/preview.gif)

▶ **Trailer** (⚠️ contains flashing lights): [`trailer/voidfx-crucible-trailer.mp4`](trailer/voidfx-crucible-trailer.mp4)

## Run it

Open `index.html` in a browser. Everything is one self-contained file with no install and no server.

## What's inside

**Effect Lab.** 29 built-in effects, from Earth Rift and Warp Gate to Phoenix Rise and Blade Storm. Each one has adjustable colours, particles, scale, speed and duration, seeded variations, and an in-page code editor.

**Crucible** (second tab)

- **Combine.** Fuse 2 or 3 ingredients: built-ins, your own creations or seeds. Fusion crosses their shapes, particles, motion and palettes, and properties react to each other. Hot and cold palettes make steam, opposite gravities suspend, and symmetries resonate into mandalas. Built-ins can come back folded through a kaleidoscope, swirl or ripple. There are 32 hidden recipes to discover, and fusions can mutate.
- **Create.** A layer editor with five layer types:
  - **Particles:** 14 sprites and 11 emission shapes, with gravity, swirl, turbulence, orbit and swarm.
  - **Shapes:** 21 shapes, including crystals, vortex, sigil, aurora, eye and a character aura, with textures, distortions and shading.
  - **Strands:** lightning, tendrils, vines, roots, ribbons, orbit rings, chains and webs.
  - **Atmosphere:** fog, stars, motes, rain, snow, beams, grid floor, vignette and ground glow.
  - **Echo:** any built-in effect, transformed.

  Every layer has blend modes, enter and exit transitions, timing and palette controls. Screen effects include afterimage trails, lens and shimmer warps, colour split, snap-to-palette, chunky pixels and scanlines. Sliders update the preview live.
- **Seeds.** Any word or code always grows the same creation on any device. There are 14 visual identities (organic, cosmic, crystalline, chaotic, fluid, geometric, alien, infernal, spectral, storm, abyssal, arcane, mechanical and solar), hue-shifted OKLCH palettes, 22 rare traits and six rarity tiers.

  | Tier | Odds per seed |
  |---|---:|
  | Common | about 2 in 5 |
  | Uncommon | about 2 in 5 |
  | Rare | about 1 in 7 |
  | Epic | about 1 in 23 |
  | Legendary | about 1 in 180 |
  | Mythic | about 1 in 1,000 |

- **Evolve and mutate.** Creations evolve through four stages: Spark, Awakened, Ascendant and Apex. Mutations come in subtle and wild. Rare traits you find unlock in the editor.
- **Library and Codex.** Save, name, sort into folders, favourite and duplicate creations. Share codes (`VFX1.…`) and JSON exports rebuild a creation exactly. The Codex tracks recipes and traits you've found.

## Project layout

| Path | What it is |
|---|---|
| `index.html` | The built app. Open this. |
| `lab/index.html` | The original Effect Lab bundle, used as the build input |
| `crucible/` | Crucible source: core maths and palettes, layer schema, layer renderers, forge (compositing and post effects), genesis (seeds, identities, rarity), alchemy (fusion, recipes, evolution), storage and share codes, UI, styles and markup |
| `build.py` | Puts the Crucible into the Lab bundle and writes `index.html` |
| `trailer/` | The trailer, plus the scripts that filmed it (`drive.py` + `composer.js`) and synthesised its score (`music.py`) |

## Build

```sh
python3 build.py
```

This edits the Lab bundle in four places. It exposes the effect registry and toolkit to the Crucible, adds the Lab and Crucible tabs, adds a "Use in Crucible" button, and inlines the Crucible's CSS, markup and script.

## Remake the trailer

```sh
pip install playwright numpy scipy && playwright install chromium
python3 trailer/drive.py render 0 1500   # films all 1,500 frames to trailer/out/part-0000.mp4
python3 trailer/music.py                 # writes trailer/out/score.wav
ffmpeg -i trailer/out/part-0000.mp4 -i trailer/out/score.wav -map 0:v -map 1:a -c:v copy -c:a aac -shortest trailer.mp4
```

Every creation in the trailer comes from the Crucible itself: seeds, fusions and evolutions, filmed frame by frame. `drive.py stills '[600, 960]'` renders single frames for checking shots.
