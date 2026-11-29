# Rivet Runners

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/masoplek1011/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/masoplek1011/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Rivet Runners** is a physics sandbox game: build a self-propelled contraption from beams, wheels, springs, thrusters and one very nervous cargo crate, then launch it across a hazardous gauntlet — ramps, gaps and lava chasms — and deliver the cargo to the checkered flag before your rig shakes itself apart.

The loop is build → launch → watch it succeed or collapse → rebuild and improve. Every run is scored: distance driven + 500 for a delivered crate + 20 per surviving part + a time bonus − the material cost of your rig. Three gauntlet levels (Dusty Crossing, Lava Chasm, The Gauntlet), a best-score ghost in the form of a saved best per level, and a demo rig on every level so you can launch within seconds.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. The game is plain static files under `game/` — no build step, no network, no libraries.

## Controls

- **Mouse** — pick a part in the toolbar, click in the build zone to place it (snaps to grid)
- **R** — rotate the beam before placing
- **Space** — launch the run
- **T** — rebuild the current level's rig
- **N** — next level (after a delivery)
- **Esc** — back to the level select

## Features

- **6 buildable parts** — Beam ($10), Wheel ($25), Spring ($15), Thruster ($30), Cargo (free), Erase (free)
- **Hand-written Verlet physics** — gravity, rigid beams, spring struts, motor wheels, thruster force, collision, and links that snap under strain so rigs genuinely fall apart
- **3 gauntlet levels** — 2 lava chasms, 3 ramps, a steep final climb, finish flags at 1560 m, 2000 m and 2900 m
- **Scoring that rewards care** — distance + cargo bonus + surviving parts + time bonus − material cost, with a saved best per level
- **Force feedback** — smoke trails, sparks, flame, debris and lava sizzle, plus textured wood, metal, rubber and crate materials
- **Deterministic screenshot scenes** — `?shot=cover|build|collapse|result` stages a real simulated frame

---

<sub>Entered on [make.fun](https://make.fun/?ref=joedsor&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
