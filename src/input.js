const KEY_MAP = {
  ArrowUp: 'throttle', KeyW: 'throttle',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput() {
  const pressed = new Set();

  window.addEventListener('keydown', (event) => {
    const action = KEY_MAP[event.code];
    if (!action) return;
    pressed.add(action);
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const action = KEY_MAP[event.code];
    if (!action) return;
    pressed.delete(action);
    event.preventDefault();
  });

  window.addEventListener('blur', () => pressed.clear());

  for (const button of document.querySelectorAll('[data-action]')) {
    const action = button.dataset.action;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pressed.add(action);
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // Algunos navegadores no capturan punteros sintéticos; el estado ya está registrado.
      }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, (event) => {
        event.preventDefault();
        pressed.delete(action);
      });
    }
  }

  return {
    isDown: (action) => pressed.has(action),
    clear: () => pressed.clear(),
  };
}
