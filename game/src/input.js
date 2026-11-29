// NEON CLASH — input: key sets, P1/P2 bindings, pressed-edge handling.
// Holds the live key state; the Game consumes the just-pressed edges once
// per frame so a single keydown never fires twice.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  punch: 'KeyF', kick: 'KeyG', fire: 'KeyR',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  punch: 'Comma', kick: 'Period', fire: 'Slash',
};
export const GLOBAL_KEYS = {
  pause: 'KeyP', mute: 'KeyM', menu: 'Escape',
  rematch: 'KeyR', start2P: 'Enter', startCPU: 'KeyC',
};

// Every key the game cares about — all of them preventDefault (no page scroll).
export const GAME_CODES = new Set([
  ...Object.values(P1_KEYS), ...Object.values(P2_KEYS),
  ...Object.values(GLOBAL_KEYS), 'Space',
]);

export class Input {
  constructor() {
    this.held = new Set(); // codes currently down
    this.pressed = new Set(); // codes pressed since the last frame (edges)
    this.onKey = null; // (code) => void — global one-shot keys, set by the Game
    window.addEventListener('keydown', (e) => {
      if (!GAME_CODES.has(e.code)) return;
      e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (this.onKey) this.onKey(e.code);
      }
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
      this.pressed.clear();
    });
  }

  isDown(code) { return this.held.has(code); }

  // Control snapshot for one fighter from a binding set.
  controls(keys) {
    return {
      left: this.isDown(keys.left),
      right: this.isDown(keys.right),
      jump: this.pressed.has(keys.jump),
      block: this.isDown(keys.block),
      punch: this.pressed.has(keys.punch),
      kick: this.pressed.has(keys.kick),
      fire: this.pressed.has(keys.fire),
    };
  }

  // Called at the end of each frame: edges live for exactly one frame.
  endFrame() { this.pressed.clear(); }
}
