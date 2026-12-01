// LUMENBARK — boot and game loop.
//
// Wires the three layers together: input builds a plain object, the
// world steps on it, the renderer draws the result. The loop runs on a
// fixed step (1/60 s) so the simulation is the same on any display.
//
// Shot mode: ?shot=<name>&seed=<n> stages one exact scene and freezes
// it — the frame never advances, so a screenshot is the same pixels
// every time it is taken.

import { VIEW } from './config.js';
import { createWorld, updateWorld } from './world.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shotName = params.get('shot') ?? '';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const state = createWorld(seed);
const input = new Input(canvas);

let shotMode = false;
if (shotName) {
  shotMode = stageShot(state, shotName);
  if (!shotMode && statusLine) {
    statusLine.textContent = `Unknown shot: ${shotName}`;
  }
}

function announce() {
  if (!statusLine) return;
  const phase = state.phase === 'day' ? 'Siang' : 'Malam';
  statusLine.textContent =
    `${state.status} — ${phase} ${state.day}, ` +
    `Health ${Math.ceil(state.health)}, Hunger ${Math.ceil(state.hunger)}, ` +
    `Cahaya ${Math.ceil(state.treeLight)}`;
}

const STEP = 1 / 60;
let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (shotMode) {
    // Frozen: draw the staged scene exactly as it stands.
    draw(state, ctx);
    return;
  }
  let elapsed = (now - last) / 1000;
  last = now;
  // A tab that was hidden for a while must not fast-forward the night.
  if (elapsed > 0.25) elapsed = 0.25;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    const frameInput = input.frame();
    updateWorld(state, frameInput, STEP);
  }
  draw(state, ctx);
  announce();
}

requestAnimationFrame(frame);
