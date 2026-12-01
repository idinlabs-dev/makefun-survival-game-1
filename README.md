# LUMENBARK — Penjaga Cahaya Terakhir

![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/idinlabs-dev/makefun-survival-game-1/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/idinlabs-dev/makefun-survival-game-1/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A survival game for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200). You are Rook, keeper of the last glowing tree in a dead forest. By day you gather wood, resin and mushrooms, build torches and fences, and cook at the campfire. By night the Shadewisps creep out of the dark to put the tree's light out — swing your lantern to banish them, and keep the light alive for three nights.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrows** — move
- **E** — gather (chop wood, collect resin, pick mushrooms)
- **1** — craft an Obor, a torch of safe light (3 Kayu + 2 Resin)
- **2** — build a Pagar Kayu, a fence the wisps chew on (4 Kayu)
- **F** — cook a Jamur at the campfire into Jamur Panggang
- **3 / 4** — eat a Jamur (+15 Hunger) / a Jamur Panggang (+40 Hunger)
- **Click** — swing the lantern and banish wisps in reach
- **Enter** — start · **R** — restart after a win or a loss

Survive three nights to win. Lose if your health reaches zero — or if the tree's light goes out.

## Screenshots

The four screenshots in `screenshots/` are deterministic renders of the
game itself, taken with `node tools/capture-shots.mjs` (run it twice —
the bytes come back identical). Each one stages a real moment: gathering
by day, building by day, the threat at night, and surviving the night.

## Layout

- `game/` — the game, plain static files: `index.html` and ES modules
  under `game/src/` (`config`, `random`, `world`, `input`, `render`,
  `shots`, `main`). No build step, no network requests.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `buildDossier`.
- `serve.ts` — a tiny static server for local play.
- `tools/capture-shots.mjs` — drives a headless Chrome over DevTools
  to take the screenshots from `shots.json`.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.

## License

MIT — see `LICENSE`.
