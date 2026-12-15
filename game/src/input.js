// Pointer + keyboard input. Translates raw events into game intents via
// callbacks supplied by main.js; owns no game state of its own.

import { W, H } from './art.js';
import { clamp } from './rng.js';

export function panelPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clamp(((event.clientX - rect.left) / rect.width) * W, 0, W),
    y: clamp(((event.clientY - rect.top) / rect.height) * H, 0, H),
  };
}

// handlers: {onMark(panel,x,y), onHover(panel,x,y), onLeave(panel),
//            onKey(action), onCursorMove(panel,x,y), onAnyGesture()}
export function bindInput(canvases, handlers, cursor) {
  canvases.forEach((canvas, panel) => {
    canvas.addEventListener('pointermove', (e) => {
      const p = panelPoint(canvas, e);
      handlers.onHover(panel, p.x, p.y);
    });
    canvas.addEventListener('pointerdown', (e) => {
      handlers.onAnyGesture();
      const p = panelPoint(canvas, e);
      handlers.onMark(panel, p.x, p.y);
    });
    canvas.addEventListener('pointerleave', () => handlers.onLeave(panel));
  });

  const KEY_ACTIONS = {
    h: 'hint', H: 'hint',
    p: 'pause', P: 'pause',
    r: 'restart', R: 'restart',
    m: 'mute', M: 'mute',
    l: 'lens', L: 'lens',
    Escape: 'escape',
    Tab: 'switchPanel',
    Enter: 'markCursor',
    ' ': 'markCursor',
  };
  const ARROWS = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  };

  window.addEventListener('keydown', (e) => {
    handlers.onAnyGesture();
    if (ARROWS[e.key]) {
      e.preventDefault();
      const step = e.shiftKey ? 42 : 15;
      const [dx, dy] = ARROWS[e.key];
      cursor.x = clamp(cursor.x + dx * step, 8, W - 8);
      cursor.y = clamp(cursor.y + dy * step, 8, H - 8);
      cursor.visible = true;
      handlers.onCursorMove(cursor.panel, cursor.x, cursor.y);
      return;
    }
    const action = KEY_ACTIONS[e.key];
    if (action) {
      if (e.key === 'Tab' || e.key === ' ') e.preventDefault();
      handlers.onKey(action);
    }
  });
}
