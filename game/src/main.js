// Boot + fixed 1/60 s loop + screen state machine (title/play/paused/over)
// + ?shot= staging + window.__shotReady. No rules, no drawing. Audio is
// synthesized Web Audio only (chop thock, gather pluck, build knock, wisp
// hiss, dawn chime); mute with M.
import { STEP, TITLE_BEST } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_COOK, ACTION_EAT, ACTION_FENCE, ACTION_INTERACT,
  ACTION_MUTE, ACTION_PAUSE, ACTION_TORCH, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
let best = TITLE_BEST;
let muted = false;

/** Synthesized audio: no audio files, no network. */
const audio = (() => {
  let ctx = null;
  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      return true;
    } catch { return false; }
  }
  function burst(freq, dur, gainVal, type) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), ctx.currentTime + dur);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  return {
    unlock() { if (ensure() && ctx.state === 'suspended') void ctx.resume(); },
    chop() { burst(180, 0.08, 0.3, 'square'); burst(90, 0.12, 0.25, 'triangle'); },
    gather() { burst(660, 0.12, 0.15, 'sine'); burst(990, 0.1, 0.1, 'sine'); },
    build() { burst(240, 0.1, 0.25, 'square'); burst(320, 0.12, 0.2, 'square'); },
    cook() { burst(520, 0.2, 0.15, 'triangle'); },
    eat() { burst(440, 0.1, 0.15, 'sine'); },
    swing() { burst(900, 0.12, 0.12, 'sawtooth'); },
    banish() { burst(1200, 0.25, 0.18, 'sine'); burst(1600, 0.2, 0.1, 'sine'); },
    hit() { burst(140, 0.3, 0.3, 'sawtooth'); },
    dawn() { burst(880, 0.5, 0.2, 'sine'); burst(1320, 0.5, 0.12, 'sine'); },
    setMuted(m) { muted = m; },
  };
})();

const input = createInput(canvas, (mouse) => {
  if (screen !== SCREEN_PLAY) return;
  world.state.player.face = Math.atan2(mouse.y - 8 - world.state.player.y, mouse.x - world.state.player.x);
  swingQueued = true;
});

let screen = SCREEN_TITLE;
let swingQueued = false;
let acc = 0;
let last = performance.now();

function playEvents(events) {
  for (const e of events) {
    if (e === 'chop') audio.chop();
    else if (e === 'gather') audio.gather();
    else if (e === 'build') audio.build();
    else if (e === 'cook') audio.cook();
    else if (e === 'eat') audio.eat();
    else if (e === 'swing') audio.swing();
    else if (e === 'banish') audio.banish();
    else if (e === 'hit' || e === 'treehit') audio.hit();
    else if (e === 'dawn' || e === 'win') audio.dawn();
  }
}

function stepWorld(dt) {
  const snap = input.snapshot();
  snap.swing = swingQueued;
  swingQueued = false;
  world.step(dt, snap);
  playEvents(world.state.events);
  if (world.state.over) screen = SCREEN_OVER;
}

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  if (input.take(ACTION_MUTE)) audio.setMuted(!muted);
  if (screen === SCREEN_TITLE) {
    if (input.take(ACTION_CONFIRM)) { audio.unlock(); screen = SCREEN_PLAY; }
  } else if (screen === SCREEN_PLAY) {
    if (input.take(ACTION_PAUSE)) { screen = SCREEN_PAUSED; }
    else {
      acc += dt;
      while (acc >= STEP) { stepWorld(STEP); acc -= STEP; if (screen !== SCREEN_PLAY) break; }
    }
  } else if (screen === SCREEN_PAUSED) {
    if (input.take(ACTION_PAUSE) || input.take(ACTION_CONFIRM)) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_OVER) {
    if (input.take(ACTION_CONFIRM)) { world.reset(); screen = SCREEN_TITLE; }
  }
  renderer.draw(world, screen, best);
  const s = world.state;
  status.textContent = screen === SCREEN_TITLE
    ? 'LUMENBARK: tekan Spasi untuk mulai.'
    : `${world.isNight() ? `Malam ${s.night}` : `Siang — Hari ${s.night}`}, Health ${Math.round(s.player.health)}, Hunger ${Math.round(s.player.hunger)}, Cahaya ${Math.round(s.treeLight)}%.`;
  requestAnimationFrame(frame);
}

function runShot(name) {
  const staged = stageShot(name, world);
  screen = staged.screen;
  best = staged.best;
  // Paint twice so the canvas is settled, then signal the capturer.
  renderer.draw(world, screen, best);
  renderer.draw(world, screen, best);
  window.__shotReady = true;
}

if (shot) {
  runShot(shot);
} else {
  requestAnimationFrame(frame);
}
