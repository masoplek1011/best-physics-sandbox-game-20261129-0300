// Rivet Runners — mouse and keyboard input: canvas pointer position in world
// coordinates, click / drag state, and the keys the game listens for.

/** Create an input tracker bound to a canvas and a world-position mapper. */
export function createInput(canvas, toWorld) {
  const input = {
    mouseX: 0,
    mouseY: 0,
    worldX: 0,
    worldY: 0,
    down: false,
    clicked: false,
    clickX: 0,
    clickY: 0,
    dragStartX: 0,
    dragStartY: 0,
    dragging: false,
    keys: new Set(),
    pressed: new Set(),
  };

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mouseX = (event.clientX - rect.left) * scaleX;
    input.mouseY = (event.clientY - rect.top) * scaleY;
    const world = toWorld(input.mouseX, input.mouseY);
    input.worldX = world.x;
    input.worldY = world.y;
  }

  canvas.addEventListener('pointermove', (event) => {
    updateMouse(event);
    if (input.down) input.dragging = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    updateMouse(event);
    input.down = true;
    input.dragging = false;
    input.dragStartX = input.worldX;
    input.dragStartY = input.worldY;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', (event) => {
    updateMouse(event);
    input.down = false;
    input.dragging = false;
  });
  canvas.addEventListener('pointerleave', () => {
    input.down = false;
    input.dragging = false;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** True once when a key was pressed since the last call (consumes it). */
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

/** True once when the pointer was clicked since the last call (consumes it). */
export function wasClicked(input) {
  if (input.clicked) {
    input.clicked = false;
    return true;
  }
  return false;
}

/** Is a canvas point inside a rectangle? */
export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** Snap a world coordinate to the build grid. */
export function snapToGrid(value, grid) {
  return Math.round(value / grid) * grid;
}
