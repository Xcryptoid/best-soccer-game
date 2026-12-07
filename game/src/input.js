// Keyboard and pointer input. Held keys steer the controlled player; one-shot presses
// (shoot/tackle, start, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. A mouse click is a pass
// aimed at the clicked point: the ball goes to the teammate nearest that point.

export const ACTION_SHOOT = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SHOOT = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let pass = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (SHOOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SPRINT.has(event.code)) {
      held.add(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    // The canvas is scaled to the window; map the click back into logical field pixels.
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    pass = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  });

  function axis(neg, pos) {
    let hasNeg = false;
    let hasPos = false;
    for (const code of held) {
      if (neg.has(code)) hasNeg = true;
      if (pos.has(code)) hasPos = true;
    }
    return (hasPos ? 1 : 0) - (hasNeg ? 1 : 0);
  }

  return {
    /** Steering direction, each component -1, 0 or 1. */
    direction() {
      return { x: axis(LEFT, RIGHT), y: axis(UP, DOWN) };
    },
    /** True while a sprint key is held. */
    sprinting() {
      for (const code of held) if (SPRINT.has(code)) return true;
      return false;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click point in logical field pixels, taken once, or null. */
    takePass() {
      const taken = pass;
      pass = null;
      return taken;
    },
  };
}
