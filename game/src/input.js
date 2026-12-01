// Keyboard and mouse for LUMENBARK.
//
// This is the only file that touches the DOM's events. It turns key
// presses and clicks into the plain input object world.js consumes, so
// the simulation never knows a browser exists. Pressed flags are edges:
// they fire once per keypress and the game loop clears them after a step.

const KEY_BINDINGS = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'gather',
  Digit1: 'craftTorch',
  Digit2: 'buildFence',
  KeyF: 'cook',
  Digit3: 'eatMushroom',
  Digit4: 'eatRoast',
  Enter: 'start',
  KeyR: 'restart',
};

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseClicked = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      const action = KEY_BINDINGS[event.code];
      if (!action) return;
      event.preventDefault();
      if (!event.repeat) this.pressed.add(action);
      this.held.add(action);
    });
    window.addEventListener('keyup', (event) => {
      const action = KEY_BINDINGS[event.code];
      if (action) this.held.delete(action);
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.mouseClicked = true;
      event.preventDefault();
    });
    // Losing the window must never leave a key stuck down.
    window.addEventListener('blur', () => {
      this.held.clear();
    });
  }

  // Build this frame's input, then clear the edges so a press fires once.
  frame() {
    const moveX =
      (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
    const moveY =
      (this.held.has('down') ? 1 : 0) - (this.held.has('up') ? 1 : 0);
    const input = {
      moveX,
      moveY,
      gather: this.pressed.has('gather'),
      craftTorch: this.pressed.has('craftTorch'),
      buildFence: this.pressed.has('buildFence'),
      cook: this.pressed.has('cook'),
      eatMushroom: this.pressed.has('eatMushroom'),
      eatRoast: this.pressed.has('eatRoast'),
      swing: this.mouseClicked,
      swingX: this.mouseX,
      swingY: this.mouseY,
      start: this.pressed.has('start'),
      restart: this.pressed.has('restart'),
    };
    this.pressed.clear();
    this.mouseClicked = false;
    return input;
  }
}
