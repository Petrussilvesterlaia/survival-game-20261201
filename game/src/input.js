// Input: keyboard and mouse, read fresh every frame by the game loop.
//
// Keys are held in a plain object the loop polls: WASD and arrows move,
// Shift sprints, E eats a berry, 1-5 craft, P pauses, M mutes, R restarts
// after the end. The mouse aims the axe and clicks to swing; clicking a
// craft-bar slot crafts with the mouse too.

export function createInput(canvas) {
  const input = {
    keys: { up: false, down: false, left: false, right: false, sprint: false },
    mouse: { x: 0, y: 0, down: false, clicked: false },
    pressed: new Set(), // keys pressed since the last frame was read
    canvas,
  };

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const held = keyMap[event.code];
    if (held) input.keys[held] = true;
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const held = keyMap[event.code];
    if (held) input.keys[held] = false;
  });
  window.addEventListener('blur', () => {
    input.keys.up = input.keys.down = input.keys.left = input.keys.right = input.keys.sprint = false;
  });

  const trackMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

// Was this key pressed since the last frame? Consumes the press.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Clear one frame's presses after the loop has read them.
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
