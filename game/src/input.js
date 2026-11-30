// Keyboard + mouse input for LUMENBARK. Movement is held state; the
// action keys are edge-triggered — main.js consumes them once per press.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_INTERACT = 'interact';
export const ACTION_TORCH = 'torch';
export const ACTION_FENCE = 'fence';
export const ACTION_COOK = 'cook';
export const ACTION_EAT = 'eat';

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: ACTION_INTERACT,
  Digit1: ACTION_TORCH,
  Digit2: ACTION_FENCE,
  KeyF: ACTION_COOK,
  KeyQ: ACTION_EAT,
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas, onSwing) {
  const held = { up: false, down: false, left: false, right: false };
  const pressed = new Set();
  let mouse = { x: FIELD.width / 2, y: FIELD.height / 2 };

  function key(e, down) {
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      held[action] = down;
      return;
    }
    if (down && !e.repeat) pressed.add(action);
  }

  window.addEventListener('keydown', (e) => key(e, true));
  window.addEventListener('keyup', (e) => key(e, false));
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (e.clientX - rect.left) * (FIELD.width / rect.width),
      y: (e.clientY - rect.top) * (FIELD.height / rect.height),
    };
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (e.clientX - rect.left) * (FIELD.width / rect.width),
      y: (e.clientY - rect.top) * (FIELD.height / rect.height),
    };
    onSwing(mouse);
  });

  return {
    held,
    mouse,
    take(action) {
      const has = pressed.has(action);
      if (has) pressed.delete(action);
      return has;
    },
    snapshot() {
      return {
        up: held.up, down: held.down, left: held.left, right: held.right,
        interact: this.take(ACTION_INTERACT),
        buildTorch: this.take(ACTION_TORCH),
        buildFence: this.take(ACTION_FENCE),
        cook: this.take(ACTION_COOK),
        eat: this.take(ACTION_EAT),
        swing: false,
      };
    },
  };
}
