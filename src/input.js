const KEY_MAP = {
  ArrowUp: 'throttle', KeyW: 'throttle',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

const SWIPE_THRESHOLD = 24;

export function createInput(canvas) {
  const keys = new Set();
  const pointers = new Map();
  const touch = { throttle: false, brake: false, left: false, right: false };

  function updateTouch() {
    if (pointers.size >= 2) {
      touch.brake = true;
      touch.throttle = false;
      touch.left = false;
      touch.right = false;
      return;
    }

    touch.brake = false;
    if (pointers.size === 0) {
      touch.throttle = false;
      touch.left = false;
      touch.right = false;
      return;
    }

    const pointer = pointers.values().next().value;
    const deltaX = pointer.x - pointer.startX;
    touch.throttle = true;
    touch.left = deltaX < -SWIPE_THRESHOLD;
    touch.right = deltaX > SWIPE_THRESHOLD;
  }

  function forget(pointerId) {
    pointers.delete(pointerId);
    updateTouch();
  }

  window.addEventListener('keydown', (event) => {
    const action = KEY_MAP[event.code];
    if (!action) return;
    keys.add(action);
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const action = KEY_MAP[event.code];
    if (!action) return;
    keys.delete(action);
    event.preventDefault();
  });

  window.addEventListener('blur', () => {
    keys.clear();
    pointers.clear();
    updateTouch();
  });

  if (canvas) {
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      try {
        canvas.setPointerCapture?.(event.pointerId);
      } catch {
        // Algunos navegadores rechazan la captura de punteros sintéticos.
      }
      pointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
      });
      updateTouch();
    });

    canvas.addEventListener('pointermove', (event) => {
      const pointer = pointers.get(event.pointerId);
      if (!pointer) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      updateTouch();
    });

    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (event) => forget(event.pointerId));
    }
  }

  return {
    isDown: (action) => keys.has(action) || touch[action] === true,
    clear: () => {
      keys.clear();
      pointers.clear();
      updateTouch();
    },
  };
}
