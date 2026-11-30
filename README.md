[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/idinlabs-dev/makefun-survival-game-1/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/idinlabs-dev/makefun-survival-game-1/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# LUMENBARK — Penjaga Cahaya Terakhir

You are Rook, the last keeper of a giant glowing tree (the Lumenbark) in
the middle of a dead forest. By day you chop dead wood, gather glowing
resin and mushrooms, and build torches and fences. By night the dark fog
rolls in and Shadewisps creep out of the trees to snuff the tree's light.
If the tree's light goes out, you lose.

The game boots straight into a full, live forest — Rook by the glowing
tree, dead wood to chop, resin trees, mushrooms, and a burning campfire.
Nothing ever boots empty.

## How to play

| Action | Key / Mouse |
|---|---|
| Move | WASD / arrow keys |
| Gather / chop / feed the campfire | E |
| Build a Torch (3 Wood + 2 Resin) | 1 |
| Build a Wooden Fence (4 Wood) | 2 |
| Cook a Mushroom at the campfire | F |
| Eat (roasted mushroom first, then raw) | Q |
| Swing the Torch at a Shadewisp | Click |
| Pause | P or Esc |
| Mute | M |
| Start / restart | Space or Enter |

A Torch's circle of light repels Shadewisps — one caught in the light
long enough dissolves into resin. A Shadewisp that touches you costs
Health; one that reaches the tree drains the tree's light. Hunger drains
all the time; eat, or starve and lose Health. Cook a mushroom at the
campfire and it fills Hunger far more than raw. Survive until the dawn
of the third night to win: **Fajar Menang — the Lumenbark's light holds.**

One full day/night cycle is 105 seconds (60 s day, 45 s night). Each
night spawns two more Shadewisps than the last, and they get faster the
deeper the night goes.

## How to run

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network, no external assets — plain Canvas 2D +
procedural Web Audio, ES modules only, everything drawn in code.

## Screenshots

```sh
node tools/capture-shots.mjs
```

- `1-day-gather.jpg` — day gathering: Rook chopping dead wood, Health
  full, Hunger 80%, inventory Wood x5, Resin x3, Mushroom x2.
- `2-day-build.jpg` — day building: Rook just placed a Torch beside a
  Wooden Fence, Wood 8→5, "+1 Obor Dibangun".
- `3-night-threat.jpg` — night threat: dark screen, orange torch light,
  3 Shadewisps creeping from the left, Health 65%, Hunger 40%.
- `4-night-survive.jpg` — night survive: Rook swinging the Torch at a
  Shadewisp, yellow light sparks, campfire burning, "Malam 2 —
  Bertahanlah sampai fajar!".

## The forest

- **The Lumenbark** — the giant glowing tree in the middle. Its light
  meter is on the HUD; if it hits zero, the forest goes dark for good.
- **Dead wood** — chop it (E, three hits) for Wood. **Resin trees** —
  glowing sap, three per tree, regrows. **Mushrooms** — food, raw or
  roasted at the campfire.
- **Torches and fences** — torches push the dark back; fences mark the
  ground you hold. Torches burn for 75 seconds, then go out.
- **Shadewisps** — shadow smoke with white eyes. They creep, they
  wobble, they hate the light. Banish one and it leaves resin behind.
