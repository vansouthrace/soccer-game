// input.js — keyboard + mouse, nothing else.
// One job: turn raw DOM events into a small, testable state object the game reads.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.clicked = false; // set on mousedown, consumed by the game loop
    this.clickX = 0;
    this.clickY = 0;
    this.pressed = new Set(); // edge-triggered keys, consumed by the game loop

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouseDown = true;
      this.clicked = true;
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get up() { return this.keys.has('w') || this.keys.has('ArrowUp'); }
  get down() { return this.keys.has('s') || this.keys.has('ArrowDown'); }
  get left() { return this.keys.has('a') || this.keys.has('ArrowLeft'); }
  get right() { return this.keys.has('d') || this.keys.has('ArrowRight'); }
  get sprint() { return this.keys.has('Shift'); }
  get shoot() { return this.keys.has(' '); }

  /** True once per physical key press; the game consumes it. */
  wasPressed(key) {
    return this.pressed.has(key);
  }

  consumePressed(key) {
    this.pressed.delete(key);
  }

  /** Drop every pending edge-triggered press (used when changing screens). */
  clearPressed() {
    this.pressed.clear();
    this.clicked = false;
  }

  consumeClick() {
    const c = this.clicked;
    this.clicked = false;
    return c;
  }

  /** Normalised movement vector from WASD / arrows, or null when idle. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.left) x -= 1;
    if (this.right) x += 1;
    if (this.up) y -= 1;
    if (this.down) y += 1;
    if (x === 0 && y === 0) return null;
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }
}
