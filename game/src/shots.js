// Deterministic screenshot staging for LUMENBARK.
//
// ?shot=<name> puts the game into an exact scene: the same vitals, the
// same inventory, the same wisps in the same places, every time. The
// main loop freezes the state in shot mode, so the frame the camera
// takes is the frame this file describes — nothing drifts between runs.

import { TREE, CAMPFIRE } from './config.js';

function resetScene(state) {
  state.status = 'play';
  state.wisps.length = 0;
  state.torches.length = 0;
  state.fences.length = 0;
  state.toasts.length = 0;
  state.floaters.length = 0;
  state.banner = '';
  state.bannerT = 0;
  // A fixed clock so every flame and firefly sits in the same pose.
  state.time = 12.5;
  state.player.swingT = 0;
  state.player.hurtT = 0;
}

function setVitals(state, health, hunger, light) {
  state.health = health;
  state.hunger = hunger;
  state.treeLight = light;
}

function setInv(state, wood, resin, mushroom, roast, torch) {
  state.inv.wood = wood;
  state.inv.resin = resin;
  state.inv.mushroom = mushroom;
  state.inv.roast = roast;
  state.inv.torch = torch;
}

function placePlayer(state, x, y, face) {
  state.player.x = x;
  state.player.y = y;
  state.player.face = face;
}

function addToast(state, text) {
  state.toasts.push({ text, t: 0.2, life: 2.2 });
}

const STAGES = {
  // Shot 1 — day gathering. Rook mid-chop at a dead log, pack already
  // half full, the toast still showing the last two pieces of wood.
  'day-gather'(state) {
    resetScene(state);
    state.phase = 'day';
    state.day = 1;
    state.phaseT = 30;
    setVitals(state, 100, 80, 100);
    setInv(state, 5, 3, 2, 0, 0);
    placePlayer(state, 400, 380, 0.3);
    state.nodes.length = 0;
    state.nodes.push(
      { kind: 'log', x: 438, y: 368, hits: 1 },
      { kind: 'mushroom', x: 300, y: 300, hits: 1 },
      { kind: 'resin', x: 620, y: 300, hits: 2 },
    );
    addToast(state, '+2 Kayu');
    state.floaters.push({ x: 438, y: 352, text: '+1 Kayu', t: 0.2, life: 1.1 });
  },

  // Shot 2 — day building. A torch stands lit beside a fresh fence;
  // the wood count shows the cost already paid.
  'day-build'(state) {
    resetScene(state);
    state.phase = 'day';
    state.day = 1;
    state.phaseT = 34;
    setVitals(state, 100, 88, 100);
    setInv(state, 5, 3, 2, 1, 1);
    placePlayer(state, 420, 380, -0.4);
    state.torches.push({ x: 452, y: 372, burn: 38 });
    state.fences.push({ x: 500, y: 372, hp: 30 });
    state.nodes.length = 0;
    state.nodes.push(
      { kind: 'log', x: 300, y: 300, hits: 3 },
      { kind: 'mushroom', x: 640, y: 320, hits: 1 },
    );
    addToast(state, '+1 Obor Dibangun');
  },

  // Shot 3 — night threat. Three Shadewisps creep in from the left
  // while Rook's health already shows the night's first bite.
  'night-threat'(state) {
    resetScene(state);
    state.phase = 'night';
    state.day = 1;
    state.phaseT = 20;
    setVitals(state, 65, 40, 80);
    setInv(state, 4, 2, 1, 0, 1);
    placePlayer(state, 480, 410, Math.PI);
    state.torches.push({ x: 520, y: 400, burn: 30 });
    state.nodes.length = 0;
    state.wisps.push(
      { x: 90, y: 220, speed: 42, target: 'tree', attackCd: 0, wobble: 0.6, wobbleSpeed: 1.8 },
      { x: 130, y: 300, speed: 38, target: 'tree', attackCd: 0, wobble: 2.1, wobbleSpeed: 1.5 },
      { x: 70, y: 380, speed: 46, target: 'player', attackCd: 0, wobble: 4.0, wobbleSpeed: 2.1 },
    );
  },

  // Shot 4 — night survive. Rook swings the lantern at a wisp while
  // the campfire burns and the night banner still hangs in the air.
  'night-survive'(state) {
    resetScene(state);
    state.phase = 'night';
    state.day = 2;
    state.phaseT = 22;
    setVitals(state, 72, 55, 70);
    setInv(state, 3, 1, 0, 2, 2);
    placePlayer(state, 440, 330, -0.5);
    state.player.swingT = 0.35;
    state.player.swingAngle = -0.5;
    state.torches.push({ x: 400, y: 300, burn: 26 });
    state.fences.push({ x: 540, y: 300, hp: 22 });
    state.nodes.length = 0;
    state.wisps.push(
      { x: 505, y: 295, speed: 44, target: 'player', attackCd: 0, wobble: 1.2, wobbleSpeed: 1.7 },
      { x: 620, y: 200, speed: 40, target: 'tree', attackCd: 0, wobble: 3.3, wobbleSpeed: 1.9 },
    );
    state.banner = 'Malam 2 — Bertahanlah sampai fajar!';
    state.bannerT = 3.0;
    state.floaters.push({ x: 505, y: 278, text: 'Terusir!', t: 0.2, life: 1.1 });
  },
};

export const SHOT_NAMES = Object.keys(STAGES);

// Stage one of the four named scenes. Returns false for an unknown name.
export function stageShot(state, name) {
  const stage = STAGES[name];
  if (!stage) return false;
  stage(state);
  return true;
}

// The tree and the campfire never move; the shots only rearrange the
// things around them. (Kept here so the staging reads in one place.)
export { TREE, CAMPFIRE };
