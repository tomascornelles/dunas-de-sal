const KEY_MAP = {
  ArrowUp: 'throttle', KeyW: 'throttle',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas, invertSteer = false) {
  let inverted = Boolean(invertSteer);
  let autoThrottle = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const keys = new Set();
  const touch = { left: false, right: false, brake: false };
  const buttons = [...document.querySelectorAll('#touch [data-action]')];

  function readTouch() {
    touch.left = false;
    touch.right = false;
    touch.brake = false;
    for (const button of buttons) {
      if (button.dataset.pressed === '1') touch[button.dataset.action] = true;
    }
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
    for (const button of buttons) delete button.dataset.pressed;
    readTouch();
  });

  for (const button of buttons) {
    const release = (event) => {
      event.preventDefault();
      delete button.dataset.pressed;
      readTouch();
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // Punteros sintéticos pueden no admitir captura.
      }
      button.dataset.pressed = '1';
      readTouch();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, release);
    }
  }

  return {
    isInverted: () => inverted,
    setInverted: (value) => { inverted = Boolean(value); },
    setAutoThrottle: (value) => { autoThrottle = Boolean(value); },
    isDown: (action) => {
      if (action === 'throttle') return autoThrottle || keys.has('throttle');
      if (action === 'brake') return keys.has('brake') || touch.brake;
      return keys.has(action) || touch[action] === true;
    },
    axis: (name) => {
      if (name !== 'steer') return 0;
      const sign = inverted ? -1 : 1;
      const keyboard = ((keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0)) * sign;
      const buttonsSteer = (touch.right ? 1 : 0) - (touch.left ? 1 : 0);
      return Math.max(-1, Math.min(1, keyboard + buttonsSteer));
    },
    clear: () => {
      keys.clear();
      for (const button of buttons) delete button.dataset.pressed;
      readTouch();
    },
  };
}
