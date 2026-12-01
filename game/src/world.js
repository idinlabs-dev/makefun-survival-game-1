// LUMENBARK — the world simulation.
//
// Pure logic, no DOM, no canvas: createWorld builds a state, updateWorld
// steps it. That split is deliberate — the same code runs in the browser
// and in a headless play-test, and the render code never touches rules.

import {
  VIEW,
  DAY_LENGTH,
  NIGHT_LENGTH,
  NIGHTS_TO_WIN,
  PLAYER,
  TREE,
  CAMPFIRE,
  VITALS,
  NODES,
  RECIPES,
  WISPS,
} from './config.js';
import { makeRng } from './random.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A fresh world. The seed decides where every node and background tree
// stands, so the same seed is the same forest every time.
export function createWorld(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    status: 'title',
    loseReason: null,
    day: 1,
    phase: 'day',
    phaseT: 0,
    time: 0,
    health: VITALS.healthMax,
    hunger: VITALS.hungerMax,
    treeLight: VITALS.lightMax,
    player: {
      x: PLAYER.startX,
      y: PLAYER.startY,
      face: -Math.PI / 2,
      swingT: 0,
      swingAngle: 0,
      hurtT: 0,
    },
    inv: { wood: 0, resin: 0, mushroom: 0, roast: 0, torch: 0 },
    nodes: [],
    torches: [],
    fences: [],
    wisps: [],
    toasts: [],
    floaters: [],
    wispsToSpawn: 0,
    spawnT: 0,
    banishedThisNight: 0,
    stats: { gathered: 0, built: 0, banished: 0, cooked: 0, eaten: 0 },
    banner: '',
    bannerT: 0,
    groundDots: [],
    deadTrees: [],
  };

  // Scatter the gatherable nodes, keeping the clearing around the
  // Lumenbark itself open so the fight for the tree reads clearly.
  const kinds = ['log', 'resin', 'mushroom'];
  for (const kind of kinds) {
    for (let i = 0; i < NODES[kind].count; i++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 40; tries++) {
        x = rng.range(50, VIEW.width - 50);
        y = rng.range(100, VIEW.height - 30);
        const clearOfTree = dist(x, y, TREE.x, TREE.y) > 130;
        const clearOfFire = dist(x, y, CAMPFIRE.x, CAMPFIRE.y) > 70;
        const clearOfStart =
          dist(x, y, PLAYER.startX, PLAYER.startY) > 60;
        if (clearOfTree && clearOfFire && clearOfStart) break;
      }
      state.nodes.push({ kind, x, y, hits: NODES[kind].hits });
    }
  }

  // Decoration, placed once so the ground never shifts between frames.
  for (let i = 0; i < 90; i++) {
    state.groundDots.push({
      x: rng.range(10, VIEW.width - 10),
      y: rng.range(80, VIEW.height - 10),
      r: rng.range(1, 3.2),
      shade: rng.next(),
    });
  }
  for (let i = 0; i < 9; i++) {
    const edge = rng.pick(['left', 'right', 'top']);
    let x = 0;
    let y = 0;
    if (edge === 'left') {
      x = rng.range(24, 90);
      y = rng.range(110, VIEW.height - 40);
    } else if (edge === 'right') {
      x = rng.range(VIEW.width - 90, VIEW.width - 24);
      y = rng.range(110, VIEW.height - 40);
    } else {
      x = rng.range(120, VIEW.width - 120);
      y = rng.range(92, 140);
    }
    state.deadTrees.push({ x, y, r: rng.range(10, 18) });
  }

  return state;
}

function addToast(state, text) {
  state.toasts.push({ text, t: 0, life: 2.2 });
  if (state.toasts.length > 4) state.toasts.shift();
}

function addFloater(state, x, y, text) {
  state.floaters.push({ x, y, text, t: 0, life: 1.1 });
}

function setBanner(state, text) {
  state.banner = text;
  state.bannerT = 3.2;
}

function nearestNode(state, range) {
  const p = state.player;
  let best = null;
  let bestD = range;
  for (const node of state.nodes) {
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

// Light sources the wisps fear: the campfire and every burning torch.
// The Lumenbark's own glow is deliberately NOT here: the tree's light
// is the thing being defended, and if its glow were a wall no wisp
// could ever get within treeTouchRadius (46) of the trunk — the tree
// would be invulnerable and the night would have no threat at all.
// (The glow stays in the night visuals in render.js; this list is
// gameplay only.)
function lightCircles(state) {
  const circles = [
    { x: CAMPFIRE.x, y: CAMPFIRE.y, r: CAMPFIRE.lightRadius },
  ];
  for (const torch of state.torches) {
    if (torch.burn > 0) {
      circles.push({ x: torch.x, y: torch.y, r: RECIPES.torch.lightRadius });
    }
  }
  return circles;
}

function insideLight(state, x, y) {
  for (const c of lightCircles(state)) {
    if (dist(x, y, c.x, c.y) < c.r) return true;
  }
  return false;
}

function startNight(state) {
  state.phase = 'night';
  state.phaseT = 0;
  state.banishedThisNight = 0;
  state.wispsToSpawn =
    WISPS.basePerNight + WISPS.extraPerNight * (state.day - 1);
  state.spawnT = 1.2;
  setBanner(state, `Malam ${state.day} — Bertahanlah sampai fajar!`);
}

function startDay(state) {
  // Dawn: every wisp banished last night leaves a resin behind, and the
  // ones still standing melt back into the dark.
  if (state.banishedThisNight > 0) {
    state.inv.resin += state.banishedThisNight;
    addToast(
      state,
      `+${state.banishedThisNight} Resin dari Shadewisp yang kalah`,
    );
  }
  state.wisps.length = 0;
  state.day += 1;
  state.phase = 'day';
  state.phaseT = 0;
  setBanner(state, `Pagi Hari ${state.day} — kumpulkan lagi sebelum gelap`);
}

function lose(state, reason) {
  state.status = 'lose';
  state.loseReason = reason;
}

function doGather(state) {
  const node = nearestNode(state, 46);
  if (!node) {
    addToast(state, 'Tidak ada yang bisa dikumpulkan di sini');
    return;
  }
  const kind = node.kind;
  node.hits -= 1;
  state.inv[kind === 'log' ? 'wood' : kind] += NODES[kind].yield;
  state.stats.gathered += 1;
  addFloater(state, node.x, node.y - 14, `+${NODES[kind].yield} ${NODES[kind].label}`);
  if (node.hits <= 0) {
    state.nodes.splice(state.nodes.indexOf(node), 1);
  }
}

function doCraftTorch(state) {
  const inv = state.inv;
  if (inv.wood < RECIPES.torch.wood || inv.resin < RECIPES.torch.resin) {
    addToast(state, 'Butuh 3 Kayu + 2 Resin untuk 1 Obor');
    return;
  }
  inv.wood -= RECIPES.torch.wood;
  inv.resin -= RECIPES.torch.resin;
  inv.torch += 1;
  state.torches.push({
    x: state.player.x,
    y: state.player.y + 6,
    burn: RECIPES.torch.burnSeconds,
  });
  state.stats.built += 1;
  addToast(state, '+1 Obor Dibangun');
}

function doBuildFence(state) {
  const inv = state.inv;
  if (inv.wood < RECIPES.fence.wood) {
    addToast(state, 'Butuh 4 Kayu untuk 1 Pagar Kayu');
    return;
  }
  inv.wood -= RECIPES.fence.wood;
  state.fences.push({ x: state.player.x, y: state.player.y + 6, hp: RECIPES.fence.hp });
  state.stats.built += 1;
  addToast(state, '+1 Pagar Kayu Dibangun');
}

function doCook(state) {
  const p = state.player;
  if (dist(p.x, p.y, CAMPFIRE.x, CAMPFIRE.y) > 78) {
    addToast(state, 'Masak hanya bisa di dekat Api Unggun');
    return;
  }
  if (state.inv.mushroom < 1) {
    addToast(state, 'Tidak ada Jamur untuk dimasak');
    return;
  }
  state.inv.mushroom -= 1;
  state.inv.roast += 1;
  state.stats.cooked += 1;
  addToast(state, 'Jamur Panggang +1 — lebih mengenyangkan');
}

function doEat(state, kind) {
  const inv = state.inv;
  const food = kind === 'roast' ? VITALS.roastFood : VITALS.mushroomFood;
  const label = kind === 'roast' ? 'Jamur Panggang' : 'Jamur';
  if (inv[kind] < 1) {
    addToast(state, `Tidak ada ${label}`);
    return;
  }
  if (state.hunger >= VITALS.hungerMax) {
    addToast(state, 'Perut sudah kenyang');
    return;
  }
  inv[kind] -= 1;
  state.hunger = Math.min(VITALS.hungerMax, state.hunger + food);
  state.stats.eaten += 1;
  addToast(state, `Makan ${label} +${food} Hunger`);
}

function doSwing(state, input) {
  const p = state.player;
  if (p.swingT > 0) return;
  p.swingT = PLAYER.swingCooldown;
  p.swingAngle = Math.atan2(
    (input.swingY ?? p.y - 40) - p.y,
    (input.swingX ?? p.x) - p.x,
  );
  let banished = 0;
  for (let i = state.wisps.length - 1; i >= 0; i--) {
    const w = state.wisps[i];
    if (dist(p.x, p.y, w.x, w.y) < PLAYER.swingReach) {
      addFloater(state, w.x, w.y - 12, 'Terusir!');
      state.wisps.splice(i, 1);
      banished += 1;
    }
  }
  if (banished > 0) {
    state.stats.banished += banished;
    state.banishedThisNight += banished;
  }
}

function spawnWisp(state) {
  const rng = state.rng;
  const side = rng.pick(['left', 'right', 'top', 'bottom']);
  let x = 0;
  let y = 0;
  if (side === 'left') {
    x = 16;
    y = rng.range(100, VIEW.height - 20);
  } else if (side === 'right') {
    x = VIEW.width - 16;
    y = rng.range(100, VIEW.height - 20);
  } else if (side === 'top') {
    x = rng.range(40, VIEW.width - 40);
    y = 84;
  } else {
    x = rng.range(40, VIEW.width - 40);
    y = VIEW.height - 16;
  }
  const speed =
    rng.range(WISPS.speedMin, WISPS.speedMax) +
    WISPS.nightSpeedBonus * (state.day - 1);
  state.wisps.push({
    x,
    y,
    speed,
    target: rng.chance(0.7) ? 'tree' : 'player',
    attackCd: 0,
    wobble: rng.range(0, Math.PI * 2),
    wobbleSpeed: rng.range(1.2, 2.4),
  });
}

function updateWisps(state, dt) {
  const p = state.player;
  for (const w of state.wisps) {
    if (w.attackCd > 0) w.attackCd -= dt;
    w.wobble += w.wobbleSpeed * dt;

    const target =
      w.target === 'tree'
        ? { x: TREE.x, y: TREE.y }
        : { x: p.x, y: p.y };
    const dx = target.x - w.x;
    const dy = target.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    // A wobble sideways so they creep instead of marching in a line.
    const px = -ny * Math.sin(w.wobble) * 0.45;
    const py = nx * Math.sin(w.wobble) * 0.45;

    const nextX = w.x + (nx + px) * w.speed * dt;
    const nextY = w.y + (ny + py) * w.speed * dt;

    // Light is a wall: a wisp that would step into a lit circle stops
    // at its edge and paces around it instead.
    if (insideLight(state, nextX, nextY) && !insideLight(state, w.x, w.y)) {
      w.x += px * w.speed * dt;
      w.y += py * w.speed * dt;
    } else {
      // A fence in the way gets chewed on instead of walked through.
      let blocked = false;
      for (const fence of state.fences) {
        if (dist(nextX, nextY, fence.x, fence.y) < 24) {
          fence.hp -= 6 * dt;
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        w.x = nextX;
        w.y = nextY;
      }
    }
    w.x = clamp(w.x, 8, VIEW.width - 8);
    w.y = clamp(w.y, 76, VIEW.height - 8);

    // Reaching the tree drains its light; reaching Rook hurts Rook.
    if (dist(w.x, w.y, TREE.x, TREE.y) < WISPS.treeTouchRadius && w.attackCd <= 0) {
      state.treeLight = Math.max(0, state.treeLight - VITALS.wispTreeDamage);
      w.attackCd = 1.5;
      const push = 34;
      w.x += ((w.x - TREE.x) / (dist(w.x, w.y, TREE.x, TREE.y) || 1)) * push;
      w.y += ((w.y - TREE.y) / (dist(w.x, w.y, TREE.x, TREE.y) || 1)) * push;
      addFloater(state, TREE.x, TREE.y - 70, `-${VITALS.wispTreeDamage} Cahaya`);
    }
    if (dist(w.x, w.y, p.x, p.y) < WISPS.touchRadius && p.hurtT <= 0 && w.attackCd <= 0) {
      state.health = Math.max(0, state.health - VITALS.wispTouchDamage);
      p.hurtT = PLAYER.hurtCooldown;
      w.attackCd = 1.2;
      const push = 40;
      w.x += ((w.x - p.x) / (dist(w.x, w.y, p.x, p.y) || 1)) * push;
      w.y += ((w.y - p.y) / (dist(w.x, w.y, p.x, p.y) || 1)) * push;
      addFloater(state, p.x, p.y - 24, `-${VITALS.wispTouchDamage} Health`);
    }
  }
  state.fences = state.fences.filter((f) => f.hp > 0);
}

// One step of the game. `input` is a plain object the caller builds each
// frame: { moveX, moveY, gather, craftTorch, buildFence, cook,
// eatMushroom, eatRoast, swing, swingX, swingY, start, restart }.
// The pressed flags are edges — the caller clears them after the step.
export function updateWorld(state, input, dt) {
  if (state.status === 'title') {
    if (input.start) {
      state.status = 'play';
      setBanner(state, 'Hari 1 — kumpulkan Kayu, Resin, dan Jamur');
    }
    return;
  }
  if (state.status === 'win' || state.status === 'lose') {
    if (input.restart) {
      const fresh = createWorld(state.seed);
      Object.keys(state).forEach((k) => delete state[k]);
      Object.assign(state, fresh);
      state.status = 'play';
      setBanner(state, 'Hari 1 — kumpulkan Kayu, Resin, dan Jamur');
    }
    return;
  }

  const p = state.player;
  state.time += dt;
  state.phaseT += dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (state.bannerT > 0) state.bannerT -= dt;

  // Day turns to night, night turns to morning — or to victory.
  if (state.phase === 'day' && state.phaseT >= DAY_LENGTH) {
    startNight(state);
  } else if (state.phase === 'night' && state.phaseT >= NIGHT_LENGTH) {
    if (state.day >= NIGHTS_TO_WIN) {
      state.status = 'win';
      return;
    }
    startDay(state);
  }

  // Hunger drains on its own; an empty stomach starts eating health.
  const drain =
    state.phase === 'day' ? VITALS.hungerDrainDay : VITALS.hungerDrainNight;
  state.hunger = Math.max(0, state.hunger - drain * dt);
  if (state.hunger <= 0) {
    state.health = Math.max(0, state.health - VITALS.starveHealthDrain * dt);
  }

  // Movement, with the trunk of the Lumenbark as a solid obstacle.
  // The axes are tested separately so Rook slides along the trunk
  // instead of getting pinned whenever the straight line to a wisp
  // crosses the trunk circle.
  const mx = input.moveX || 0;
  const my = input.moveY || 0;
  const mag = Math.hypot(mx, my);
  if (mag > 0.01) {
    const nx = p.x + (mx / mag) * PLAYER.speed * dt;
    const ny = p.y + (my / mag) * PLAYER.speed * dt;
    p.face = Math.atan2(my, mx);
    const pushedX = clamp(nx, 20, VIEW.width - 20);
    const pushedY = clamp(ny, 76, VIEW.height - 16);
    if (dist(pushedX, p.y, TREE.x, TREE.y) > TREE.trunkRadius + PLAYER.radius) {
      p.x = pushedX;
    }
    if (dist(p.x, pushedY, TREE.x, TREE.y) > TREE.trunkRadius + PLAYER.radius) {
      p.y = pushedY;
    }
  }

  // One-shot actions.
  if (input.gather) doGather(state);
  if (input.craftTorch) doCraftTorch(state);
  if (input.buildFence) doBuildFence(state);
  if (input.cook) doCook(state);
  if (input.eatMushroom) doEat(state, 'mushroom');
  if (input.eatRoast) doEat(state, 'roast');
  if (input.swing) doSwing(state, input);

  // Torches burn down and go out.
  for (const torch of state.torches) torch.burn -= dt;
  state.torches = state.torches.filter((t) => t.burn > 0);

  // Night spawns its wisps on a timer.
  if (state.phase === 'night' && state.wispsToSpawn > 0) {
    state.spawnT -= dt;
    if (state.spawnT <= 0) {
      spawnWisp(state);
      state.wispsToSpawn -= 1;
      const interval = Math.max(
        WISPS.spawnIntervalMin,
        WISPS.spawnInterval - 0.3 * (state.day - 1),
      );
      state.spawnT = interval;
    }
  }
  updateWisps(state, dt);

  // Toasts and floaters age out.
  for (const toast of state.toasts) toast.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < t.life);
  for (const floater of state.floaters) floater.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < f.life);

  if (state.health <= 0) lose(state, 'health');
  else if (state.treeLight <= 0) lose(state, 'light');
}
