const KEY_MAP = {
  ArrowUp: 'throttle', KeyW: 'throttle',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

const SWIPE_THRESHOLD = 24;
const SWIPE_FULL = 150;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createInput(canvas, invertSteer = true) {
  let inverted = invertSteer;
  const keys = new Set();
  const pointers = new Map();
  const touch = { throttle: false, brake: false, left: false, right: false, steer: 0 };

  function updateTouch() {
    if (pointers.size >= 2) {
      touch.brake = true;
      touch.throttle = false;
      touch.left = false;
      touch.right = false;
      touch.steer = 0;
      return;
    }

    touch.brake = false;
    if (pointers.size === 0) {
      touch.throttle = false;
      touch.left = false;
      touch.right = false;
      touch.steer = 0;
      return;
    }

    const pointer = pointers.values().next().value;
    const deltaX = pointer.x - pointer.startX;
    const direction = inverted ? -1 : 1;
    touch.throttle = true;
    touch.steer = clamp((deltaX * direction) / SWIPE_FULL, -1, 1);
    touch.left = deltaX * direction > SWIPE_THRESHOLD;
    touch.right = deltaX * direction < -SWIPE_THRESHOLD;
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
    isInverted: () => inverted,
    setInverted: (value) => {
      inverted = Boolean(value);
      updateTouch();
    },
    isDown: (action) => keys.has(action) || touch[action] === true,
    axis: (name) => {
      if (name !== 'steer') return 0;
      const keyboard = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      return clamp(touch.steer + keyboard, -1, 1);
    },
    clear: () => {
      keys.clear();
      pointers.clear();
      updateTouch();
    },
  };
}
