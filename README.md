# WRECKSMITH — build it, break it

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/IqbalRebel21/musecloe-physics/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/IqbalRebel21/musecloe-physics/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox in the browser: build structures from wood, steel and
rope, then test them with wrecking balls, bombs, quakes and a motor cart.
Beams bend, glow red under strain, and snap. Nothing is faked — every stick
is a real verlet constraint, so a bridge either holds the cart or it doesn't.

**Play it:** serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and play with keyboard and mouse. No network requests.

## Tools

| Tool | What it does |
| --- | --- |
| Wood / Steel beam | Drag between two points; snaps to the grid and joins nearby joints. Steel costs more and holds more. |
| Rope | Pulls only, never pushes — hang things from it. |
| Ball, Crate, Wheel | Spawn rolling parts. |
| Wrecking ball | A heavy steel ball on a rope, or dropped loose. |
| Bomb | 1.4 s fuse, then a blast that shoves parts and snaps nearby beams. |
| Grab / drag | Pull any joint or part around with the mouse. |
| Eraser | Remove the beam or part nearest the click. |

Plus: **Quake** (Q), **Flip gravity** (G), pause (Space), restart (R).

## Challenges

- **Free Sandbox** — no budget, no goal. Build anything, then break it.
- **Bridge the Gap** — span the canyon with $40 of parts, then roll the cart across. The cart has to arrive on the far bank, not in the canyon.
- **Tower Trial** — build the tallest tower you can with $30. It must stand 10 seconds.
- **Guard the Orb** — a wrecking ball swings at the golden orb. Shield it with $25 of parts for 20 seconds.

## How it works

`game/src/physics.js` is a small verlet engine: points, distance constraints
(beams and ropes), rolling circles and ground segments, with a signed-distance
ground collision that cannot tunnel. `game/src/materials.js` gives each
material its strength, cost and look; `game/src/levels.js` holds the
challenges and the screenshot scenes; `game/src/tools.js` is the build
toolbar; `game/src/render.js` paints the canvas; `game/src/audio.js`
synthesizes every sound with WebAudio; `game/src/shots.js` freezes one of
four fixed scenes for screenshots; `game/src/main.js` wires it together.

## Screenshots

1. `1-shot.png` — the truss bridge over the canyon, cart mid-crossing.
2. `2-shot.png` — a tower coming apart after a bomb hit.
3. `3-shot.png` — placing a beam: half a bridge and the ghost preview.
4. `4-shot.png` — the steel dome over the golden orb, wrecking ball swinging in.

All four are real renders of the game's own code (`?shot=1..4` freezes each
scene), taken in a headless desktop browser.

## Entry

Built for the [best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
bounty on [make.fun](https://make.fun/). MIT licensed.
