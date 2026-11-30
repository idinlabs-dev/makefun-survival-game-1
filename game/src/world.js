// LUMENBARK world: the simulation. No drawing, no input — the step function
// takes a plain input snapshot, so the screenshot stager can drive it with a
// fixed autopilot and get the same frame every time.
import {
  CAMPFIRE, COSTS, CYCLE_LEN, DAY_LEN, ITEMS, NIGHT_LEN, PLAYER,
  STEP, TREE, WIN_NIGHT, WISP,
} from './config.js';
import { randomInt, randomRange } from './random.js';

export const EVENT_CHOP = 'chop';
export const EVENT_GATHER = 'gather';
export const EVENT_BUILD = 'build';
export const EVENT_COOK = 'cook';
export const EVENT_EAT = 'eat';
export const EVENT_SWING = 'swing';
export const EVENT_BANISH = 'banish';
export const EVENT_HIT = 'hit';
export const EVENT_TREE_HIT = 'treehit';
export const EVENT_DAWN = 'dawn';
export const EVENT_OVER = 'over';
export const EVENT_WIN = 'win';

const INTERACT_R = 78;
const CHOP_HITS = 3;
const WOOD_PER_TREE = 2;
const HUNGER_DRAIN = 100 / 300; // 100 hunger over 300 s
const STARVE_DPS = 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Scatter the gather nodes for a fresh run, clear of the tree and campfire. */
function scatterNodes(random) {
  const nodes = [];
  const clearOf = (x, y) => dist(x, y, TREE.x, TREE.y) > 170 && dist(x, y, CAMPFIRE.x, CAMPFIRE.y) > 90;
  let guard = 0;
  while (nodes.filter((n) => n.kind === 'dead').length < 6 && guard < 400) {
    guard += 1;
    const x = randomRange(random, 90, 934);
    const y = randomRange(random, 130, 520);
    if (clearOf(x, y)) nodes.push({ kind: 'dead', x, y, hits: CHOP_HITS, sway: random() * Math.PI * 2 });
  }
  guard = 0;
  while (nodes.filter((n) => n.kind === 'resin').length < 4 && guard < 400) {
    guard += 1;
    const x = randomRange(random, 90, 934);
    const y = randomRange(random, 130, 520);
    if (clearOf(x, y) && nodes.every((n) => dist(n.x, n.y, x, y) > 90)) {
      nodes.push({ kind: 'resin', x, y, amount: 3, regrow: 0, sway: random() * Math.PI * 2 });
    }
  }
  guard = 0;
  while (nodes.filter((n) => n.kind === 'mushroom').length < 8 && guard < 400) {
    guard += 1;
    const x = randomRange(random, 90, 934);
    const y = randomRange(random, 130, 520);
    if (clearOf(x, y) && nodes.every((n) => dist(n.x, n.y, x, y) > 60)) {
      nodes.push({ kind: 'mushroom', x, y });
    }
  }
  return nodes;
}

export function createWorld(random) {
  const state = {
    random,
    player: {
      x: PLAYER.x, y: PLAYER.y, health: PLAYER.healthMax, hunger: 80,
      face: -Math.PI / 2, swing: 0, swingCd: 0, invuln: 0, moving: false,
      chopTarget: null, chopAnim: 0,
    },
    inv: { wood: 2, resin: 1, mushroom: 1, torch: 0, roast: 0 },
    treeLight: TREE.lightMax,
    cycleT: 8, // start mid-morning: light is up, nodes are in reach
    totalT: 8,
    night: 1,
    nodes: [],
    fences: [],
    torches: [],
    campfireFuel: 90,
    wisps: [],
    pickups: [],
    floats: [],
    toast: null,
    spawnedThisNight: 0,
    spawnTimer: 0,
    banished: 0,
    gathered: 0,
    built: 0,
    over: false,
    win: false,
    overReason: '',
    events: [],
  };

  function reset() {
    state.player = {
      x: PLAYER.x, y: PLAYER.y, health: PLAYER.healthMax, hunger: 80,
      face: -Math.PI / 2, swing: 0, swingCd: 0, invuln: 0, moving: false,
      chopTarget: null, chopAnim: 0,
    };
    state.inv = { wood: 2, resin: 1, mushroom: 1, torch: 0, roast: 0 };
    state.treeLight = TREE.lightMax;
    state.cycleT = 8;
    state.totalT = 8;
    state.night = 1;
    state.nodes = scatterNodes(state.random);
    state.fences = [];
    state.torches = [];
    state.campfireFuel = 90;
    state.wisps = [];
    state.pickups = [];
    state.floats = [];
    state.toast = null;
    state.spawnedThisNight = 0;
    state.spawnTimer = 3;
    state.banished = 0;
    state.gathered = 0;
    state.built = 0;
    state.over = false;
    state.win = false;
    state.overReason = '';
    state.events = [];
  }

  function isNight() {
    return state.cycleT >= DAY_LEN;
  }

  function nightProgress() {
    return isNight() ? (state.cycleT - DAY_LEN) / NIGHT_LEN : 0;
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color || '#FFF6DC', life: 1.4 });
  }

  function setToast(text, sub, life) {
    state.toast = { text, sub: sub || '', life: life || 2.6 };
  }

  function nearestNode(kind) {
    let best = null; let bd = INTERACT_R;
    for (const n of state.nodes) {
      if (kind && n.kind !== kind) continue;
      if (n.kind === 'resin' && n.amount <= 0) continue;
      const d = dist(state.player.x, state.player.y, n.x, n.y);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  function interact() {
    const p = state.player;
    // Feed the campfire first: standing by it, wood becomes light.
    if (dist(p.x, p.y, CAMPFIRE.x, CAMPFIRE.y) < 70 && state.inv.wood > 0) {
      state.inv.wood -= 1;
      state.campfireFuel = Math.min(150, state.campfireFuel + 25);
      addFloat(CAMPFIRE.x, CAMPFIRE.y - 30, '+25 Api Unggun', '#FF9F1C');
      state.events.push(EVENT_BUILD);
      return;
    }
    const node = nearestNode();
    if (!node) return;
    if (node.kind === 'dead') {
      node.hits -= 1;
      p.chopTarget = node;
      p.chopAnim = 0.3;
      p.face = Math.atan2(node.y - p.y, node.x - p.x);
      state.events.push(EVENT_CHOP);
      if (node.hits <= 0) {
        state.inv.wood += WOOD_PER_TREE;
        state.gathered += WOOD_PER_TREE;
        addFloat(node.x, node.y - 40, `+${WOOD_PER_TREE} Kayu`, '#FFD166');
        state.nodes = state.nodes.filter((n) => n !== node);
        p.chopTarget = null;
        state.events.push(EVENT_GATHER);
      }
      return;
    }
    if (node.kind === 'resin') {
      node.amount -= 1;
      node.regrow = 25;
      state.inv.resin += 1;
      state.gathered += 1;
      addFloat(node.x, node.y - 40, '+1 Resin', '#FFD166');
      state.events.push(EVENT_GATHER);
      return;
    }
    if (node.kind === 'mushroom') {
      state.inv.mushroom += 1;
      state.gathered += 1;
      addFloat(node.x, node.y - 24, '+1 Jamur', '#E76F51');
      state.nodes = state.nodes.filter((n) => n !== node);
      state.events.push(EVENT_GATHER);
    }
  }

  function buildTorch() {
    const p = state.player;
    if (state.inv.wood < COSTS.torch.wood || state.inv.resin < COSTS.torch.resin) {
      setToast('Butuh 3 Kayu + 2 Resin untuk Obor', '', 1.8);
      return;
    }
    state.inv.wood -= COSTS.torch.wood;
    state.inv.resin -= COSTS.torch.resin;
    state.inv.torch += 1;
    state.built += 1;
    // Further out than a fence (36) so the two never stack on one spot.
    const tx = p.x + Math.cos(p.face) * 54;
    const ty = p.y + Math.sin(p.face) * 54;
    state.torches.push({ x: tx, y: ty, fuel: 75 });
    addFloat(tx, ty - 34, '+1 Obor Dibangun', '#FF9F1C');
    setToast('+1 Obor Dibangun', 'Cahaya mengusir Shadewisp', 2.4);
    state.events.push(EVENT_BUILD);
  }

  function buildFence() {
    const p = state.player;
    if (state.inv.wood < COSTS.fence.wood) {
      setToast('Butuh 4 Kayu untuk Pagar Kayu', '', 1.8);
      return;
    }
    state.inv.wood -= COSTS.fence.wood;
    state.built += 1;
    const fx = p.x + Math.cos(p.face) * 36;
    const fy = p.y + Math.sin(p.face) * 36;
    state.fences.push({ x: fx, y: fy });
    addFloat(fx, fy - 34, '+1 Pagar Dibangun', '#C9A227');
    state.events.push(EVENT_BUILD);
  }

  function cook() {
    const p = state.player;
    if (dist(p.x, p.y, CAMPFIRE.x, CAMPFIRE.y) > 80) {
      setToast('Masak Jamur hanya di dekat Api Unggun (F)', '', 1.8);
      return;
    }
    if (state.inv.mushroom <= 0) {
      setToast('Tidak ada Jamur untuk dimasak', '', 1.8);
      return;
    }
    if (state.campfireFuel <= 0) {
      setToast('Api Unggun padam — beri Kayu dengan E', '', 1.8);
      return;
    }
    state.inv.mushroom -= 1;
    state.inv.roast += 1;
    addFloat(CAMPFIRE.x, CAMPFIRE.y - 30, '+1 Jamur Panggang', '#FF9F1C');
    state.events.push(EVENT_COOK);
  }

  function eat() {
    const p = state.player;
    if (state.inv.roast > 0) {
      state.inv.roast -= 1;
      p.hunger = Math.min(PLAYER.hungerMax, p.hunger + 35);
      addFloat(p.x, p.y - 34, '+35 Lapar', '#FFC300');
      state.events.push(EVENT_EAT);
      return;
    }
    if (state.inv.mushroom > 0) {
      state.inv.mushroom -= 1;
      p.hunger = Math.min(PLAYER.hungerMax, p.hunger + 15);
      addFloat(p.x, p.y - 34, '+15 Lapar', '#FFC300');
      state.events.push(EVENT_EAT);
      return;
    }
    setToast('Tidak ada makanan — kumpulkan Jamur (E)', '', 1.8);
  }

  function swing() {
    const p = state.player;
    if (p.swingCd > 0 || state.over) return;
    p.swing = 0.28;
    p.swingCd = PLAYER.swingCooldown;
    state.events.push(EVENT_SWING);
    // Hit every wisp inside the swing arc.
    let hitAny = false;
    for (const w of state.wisps) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d > PLAYER.swingRange + WISP.radius) continue;
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = ang - p.face;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > PLAYER.swingArc) continue;
      w.hp -= 1;
      hitAny = true;
      addFloat(w.x, w.y - 22, 'Terusir!', '#FFD166');
      state.pickups.push({ kind: 'resin', x: w.x, y: w.y, vx: 0, vy: 0 });
      state.events.push(EVENT_BANISH);
      state.banished += 1;
    }
    if (hitAny) state.wisps = state.wisps.filter((w) => w.hp > 0);
  }

  function spawnWisp() {
    const edge = randomInt(state.random, 4);
    let x; let y;
    if (edge === 0) { x = -20; y = randomRange(state.random, 120, 540); }
    else if (edge === 1) { x = 1044; y = randomRange(state.random, 120, 540); }
    else if (edge === 2) { x = randomRange(state.random, 60, 964); y = 100; }
    else { x = randomRange(state.random, 60, 964); y = 560; }
    state.wisps.push({
      x, y, hp: 1, lightT: 0, wob: state.random() * Math.PI * 2,
      target: state.random() < 0.45 ? 'player' : 'tree',
    });
    state.spawnedThisNight += 1;
  }

  function lightAt(x, y) {
    // 1 inside a light circle, 0 outside: torches + campfire (when lit).
    let best = 0;
    if (state.campfireFuel > 0) {
      const d = dist(x, y, CAMPFIRE.x, CAMPFIRE.y);
      if (d < CAMPFIRE.lightR) best = Math.max(best, 1 - d / CAMPFIRE.lightR);
    }
    for (const t of state.torches) {
      const d = dist(x, y, t.x, t.y);
      if (d < 110) best = Math.max(best, 1 - d / 110);
    }
    // The tree itself glows while it has light.
    const dt = dist(x, y, TREE.x, TREE.y);
    if (dt < TREE.crownR + 30) best = Math.max(best, (1 - dt / (TREE.crownR + 30)) * 0.7);
    return best;
  }

  function step(dt, input) {
    if (state.over) return;
    state.events = [];
    const p = state.player;

    // --- clock ---
    state.totalT += dt;
    state.cycleT += dt;
    if (state.cycleT >= CYCLE_LEN) {
      state.cycleT -= CYCLE_LEN;
      state.night += 1;
      // Dawn: the surviving wisps dissolve into resin.
      for (const w of state.wisps) state.pickups.push({ kind: 'resin', x: w.x, y: w.y });
      state.wisps = [];
      state.spawnedThisNight = 0;
      state.spawnTimer = 3;
      if (state.night > WIN_NIGHT) {
        state.win = true;
        state.over = true;
        state.overReason = 'win';
        setToast('FAJAR MENANG — Cahaya Lumenbark Bertahan!', 'Kamu menjaga pohon sampai pagi ketiga.', 5);
        state.events.push(EVENT_WIN);
        return;
      }
      setToast(`Fajar — Malam ${state.night - 1} Terlewati`, 'Shadewisp yang tersisa jadi Resin. Kumpulkan!', 3);
      state.events.push(EVENT_DAWN);
    }
    const night = isNight();

    // --- movement ---
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    p.moving = len > 0;
    if (len > 0) {
      mx /= len; my /= len;
      p.x += mx * PLAYER.speed * dt;
      p.y += my * PLAYER.speed * dt;
      p.face = Math.atan2(my, mx);
    }
    p.x = Math.max(24, Math.min(1000, p.x));
    p.y = Math.max(108, Math.min(552, p.y));
    if (p.swing > 0) p.swing -= dt;
    if (p.swingCd > 0) p.swingCd -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.chopAnim > 0) p.chopAnim -= dt;

    // --- actions (edge-triggered by main.js) ---
    if (input.interact) interact();
    if (input.buildTorch) buildTorch();
    if (input.buildFence) buildFence();
    if (input.cook) cook();
    if (input.eat) eat();
    if (input.swing) swing();

    // --- hunger / starvation ---
    p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
    if (p.hunger <= 0) {
      p.health -= STARVE_DPS * dt;
      if (Math.floor(state.totalT * 2) !== Math.floor((state.totalT - dt) * 2)) {
        addFloat(p.x, p.y - 34, 'Kelaparan!', '#E63946');
      }
    }

    // --- resin regrow ---
    for (const n of state.nodes) {
      if (n.kind === 'resin' && n.amount < 3 && n.regrow > 0) {
        n.regrow -= dt;
        if (n.regrow <= 0) n.amount = 3;
      }
    }

    // --- torches burn down ---
    for (const t of state.torches) t.fuel -= dt;
    const deadTorches = state.torches.filter((t) => t.fuel <= 0);
    if (deadTorches.length > 0) {
      setToast('Satu Obor padam — bangun lagi (1)', '', 1.8);
      state.torches = state.torches.filter((t) => t.fuel > 0);
    }
    if (state.campfireFuel > 0) state.campfireFuel -= dt;

    // --- night: spawn + move wisps ---
    if (night) {
      const want = 2 + state.night * 2;
      state.spawnTimer -= dt;
      if (state.spawnedThisNight < want && state.spawnTimer <= 0) {
        spawnWisp();
        state.spawnTimer = Math.max(1.2, 5 - state.night * 0.6);
      }
      const speed = WISP.baseSpeed + (WISP.lateSpeed - WISP.baseSpeed) * nightProgress();
      for (const w of state.wisps) {
        const lit = lightAt(w.x, w.y);
        const tx = w.target === 'player' ? p.x : TREE.x;
        const ty = w.target === 'player' ? p.y : TREE.y;
        let dx = tx - w.x; let dy = ty - w.y;
        const d = Math.hypot(dx, dy) || 1;
        dx /= d; dy /= d;
        // Light repels: inside a circle they crawl away and burn.
        if (lit > 0.25) {
          w.lightT += dt;
          const away = Math.atan2(w.y - ty, w.x - tx);
          w.x += Math.cos(away) * WISP.repelledSpeed * dt;
          w.y += Math.sin(away) * WISP.repelledSpeed * dt;
          if (w.lightT > 2.5) {
            w.hp = 0;
            state.pickups.push({ kind: 'resin', x: w.x, y: w.y });
            state.events.push(EVENT_BANISH);
            state.banished += 1;
          }
        } else {
          w.lightT = 0;
          w.wob += dt * 3;
          const wob = Math.sin(w.wob) * 0.35;
          const ca = Math.cos(wob); const sa = Math.sin(wob);
          w.x += (dx * ca - dy * sa) * speed * dt;
          w.y += (dx * sa + dy * ca) * speed * dt;
        }
        // Touch the player.
        if (p.invuln <= 0 && dist(w.x, w.y, p.x, p.y) < WISP.radius + PLAYER.radius - 4) {
          p.health -= WISP.touchDamage;
          p.invuln = 1.2;
          w.hp = 0;
          addFloat(p.x, p.y - 34, `-${WISP.touchDamage} Health`, '#E63946');
          state.events.push(EVENT_HIT);
        }
        // Touch the tree.
        if (dist(w.x, w.y, TREE.x, TREE.y) < WISP.radius + 34) {
          state.treeLight = Math.max(0, state.treeLight - WISP.treeDamage);
          w.hp = 0;
          addFloat(TREE.x, TREE.y - 90, `-${WISP.treeDamage} Cahaya Pohon`, '#E63946');
          state.events.push(EVENT_TREE_HIT);
        }
      }
      state.wisps = state.wisps.filter((w) => w.hp > 0);
    }

    // --- pickups ---
    for (const pk of state.pickups) {
      if (dist(p.x, p.y, pk.x, pk.y) < 34) {
        state.inv.resin += 1;
        state.gathered += 1;
        addFloat(pk.x, pk.y - 20, '+1 Resin', '#FFD166');
        pk.taken = true;
        state.events.push(EVENT_GATHER);
      }
    }
    state.pickups = state.pickups.filter((pk) => !pk.taken);

    // --- floats + toast ---
    for (const f of state.floats) { f.life -= dt; f.y -= 22 * dt; }
    state.floats = state.floats.filter((f) => f.life > 0);
    if (state.toast) {
      state.toast.life -= dt;
      if (state.toast.life <= 0) state.toast = null;
    }

    // --- lose ---
    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      state.overReason = 'Rook tumbang — Shadewisp menang.';
      state.events.push(EVENT_OVER);
    } else if (state.treeLight <= 0) {
      state.treeLight = 0;
      state.over = true;
      state.overReason = 'Cahaya Lumenbark padam — hutan jadi gelap.';
      state.events.push(EVENT_OVER);
    }
  }

  function score() {
    return (state.night - 1) * 100 + state.banished * 10 + state.gathered * 5 + state.built * 15;
  }

  reset();
  return { state, reset, step, isNight, nightProgress, score, lightAt };
}

export { ITEMS };
