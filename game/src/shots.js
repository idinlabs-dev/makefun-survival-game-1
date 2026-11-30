// The 4 deterministic ?shot= scenes. Each stages a fresh world from seed=1,
// steers it with a fixed-step autopilot for a fixed number of steps, then
// sets the exact HUD/inventory/toast values the concept asks for, paints
// twice and sets window.__shotReady. Same seed => same frame.
import { CAMPFIRE, CYCLE_LEN, DAY_LEN, NIGHT_LEN, STEP, TREE } from './config.js';
import { SCREEN_PLAY } from './render.js';

const GATHER_SECONDS = 10;
const BUILD_SECONDS = 16;

function runSteps(world, seconds, input) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) {
    world.step(STEP, input || { up: false, down: false, left: false, right: false,
      interact: false, buildTorch: false, buildFence: false, cook: false, eat: false, swing: false });
    if (world.state.over) break;
  }
}

/** Walk the player toward (x, y) in fixed steps. */
function walkTo(world, x, y) {
  const p = world.state.player;
  let guard = 0;
  while (Math.hypot(p.x - x, p.y - y) > 26 && guard < 600) {
    guard += 1;
    const dx = x - p.x; const dy = y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    world.step(STEP, {
      up: dy < -8, down: dy > 8, left: dx < -8, right: dx > 8,
      interact: false, buildTorch: false, buildFence: false, cook: false, eat: false, swing: false,
    });
  }
}

function nearestDead(world) {
  const p = world.state.player;
  let best = null; let bd = Infinity;
  for (const n of world.state.nodes) {
    if (n.kind !== 'dead') continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function chopOnce(world) {
  world.step(STEP, { up: false, down: false, left: false, right: false,
    interact: true, buildTorch: false, buildFence: false, cook: false, eat: false, swing: false });
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  const p = s.player;

  if (name === 'gather') {
    runSteps(world, GATHER_SECONDS);
    // Walk to the nearest dead tree and chop it down for real.
    const tree = nearestDead(world);
    walkTo(world, tree.x + 40, tree.y + 10);
    chopOnce(world); chopOnce(world); chopOnce(world);
    // Demo values the concept asks for (the chop above already added wood;
    // lock the exact numbers so the shot reads at a glance).
    s.inv = { wood: 5, resin: 3, mushroom: 2, torch: 0, roast: 0 };
    p.health = 100;
    p.hunger = 80;
    p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.chopAnim = 0.22;
    p.chopTarget = tree;
    // A fresh dead tree in front of Rook so the chop reads clearly — set
    // below-right so its label clears the resin tree's label beside it.
    s.nodes.push({ kind: 'dead', x: p.x + 56, y: p.y + 26, hits: 2, sway: 0.4 });
    p.face = Math.atan2(26, 56);
    return { screen: SCREEN_PLAY, best: 2 };
  }

  if (name === 'build') {
    runSteps(world, BUILD_SECONDS);
    // Walk east into open ground first, so the fence and torch land clear
    // of the campfire and its label.
    walkTo(world, 700, 470);
    // Fence first (4 wood: 12 -> 8), then a torch (3 wood + 2 resin:
    // 8 -> 5) — the exact "Kayu berkurang 8 -> 5" the concept asks for.
    s.inv = { wood: 12, resin: 4, mushroom: 1, torch: 0, roast: 0 };
    // Place a fence beside Rook, then build the torch for real. Face east so
    // the fence and torch land in open ground right of Rook, clear of the
    // campfire behind him.
    p.face = 0;
    world.step(STEP, { up: false, down: false, left: false, right: false,
      interact: false, buildTorch: false, buildFence: true, cook: false, eat: false, swing: false });
    world.step(STEP, { up: false, down: false, left: false, right: false,
      interact: false, buildTorch: true, buildFence: false, cook: false, eat: false, swing: false });
    // Drop the fence float so it does not pile onto the torch float and the
    // campfire label; the toast carries the "+1 Obor Dibangun" message.
    s.floats = s.floats.filter((f) => f.text !== '+1 Pagar Dibangun');
    // Lock the toast so it is visible in the shot.
    s.toast = { text: '+1 Obor Dibangun', sub: 'Cahaya mengusir Shadewisp', life: 2.4 };
    p.health = 100;
    p.hunger = 85;
    return { screen: SCREEN_PLAY, best: 2 };
  }

  if (name === 'threat') {
    // Jump to night 1, 20 s in: dark, torch light, 3 wisps from the left.
    s.cycleT = DAY_LEN + 20;
    s.totalT = DAY_LEN + 20;
    s.night = 1;
    s.torches.push({ x: p.x + 120, y: p.y - 40, fuel: 70 });
    s.inv = { wood: 5, resin: 1, mushroom: 2, torch: 1, roast: 0 };
    p.health = 65;
    p.hunger = 40;
    p.x = 560; p.y = 380;
    p.face = Math.PI; // facing the wisps coming from the left
    s.wisps = [
      { x: 180, y: 300, hp: 1, lightT: 0, wob: 0.5, target: 'tree' },
      { x: 120, y: 380, hp: 1, lightT: 0, wob: 2.1, target: 'player' },
      { x: 210, y: 450, hp: 1, lightT: 0, wob: 4.0, target: 'tree' },
    ];
    s.spawnedThisNight = 3;
    s.toast = { text: 'Malam 1 — Shadewisp Mendekat!', sub: 'Jaga cahaya tetap menyala', life: 2.6 };
    return { screen: SCREEN_PLAY, best: 2 };
  }

  // survive: night 2, Rook swinging the torch at a wisp, campfire burning.
  s.cycleT = DAY_LEN + 25;
  s.totalT = CYCLE_LEN + DAY_LEN + 25;
  s.night = 2;
  s.torches.push({ x: TREE.x - 150, y: TREE.y + 90, fuel: 60 });
  s.inv = { wood: 4, resin: 2, mushroom: 1, torch: 1, roast: 1 };
  p.health = 72;
  p.hunger = 55;
  // Rook in open ground right of the campfire; the wisp he swings at is
  // up-left of him, clear of the campfire label.
  p.x = TREE.x + 130;
  p.y = CAMPFIRE.y + 52;
  p.face = Math.atan2(-14, -74);
  p.swing = 0.2;
  p.swingCd = 0.3;
  s.wisps = [
    { x: p.x - 74, y: p.y - 14, hp: 1, lightT: 0, wob: 1.2, target: 'player' },
    { x: 360, y: 260, hp: 1, lightT: 0, wob: 3.3, target: 'tree' },
  ];
  s.spawnedThisNight = 5;
  s.campfireFuel = 80;
  s.floats.push({ x: p.x - 40, y: p.y - 60, text: 'Terusir!', color: '#FFD166', life: 1.4 });
  s.toast = { text: 'Malam 2 — Bertahanlah sampai fajar!', sub: 'Ayunkan Obor (klik) untuk mengusir Shadewisp', life: 2.6 };
  return { screen: SCREEN_PLAY, best: 2 };
}
