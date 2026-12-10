export interface InputState {
  steer: number;
  gas: number;
  brake: number;
}

const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];
const KEY_GAS = ['ArrowUp', 'KeyW'];
const KEY_BRAKE = ['ArrowDown', 'KeyS', 'Space'];

export class Input {
  private keys = new Set<string>();
  private touch = { left: false, right: false, gas: false, brake: false };
  private pauseQueued = false;
  private gamepadPrevPause = false;
  private unlockCallback: (() => void) | null = null;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) this.pauseQueued = true;
      }
      this.keys.add(e.code);
      this.unlock();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.querySelectorAll<HTMLButtonElement>('#touch [data-control]').forEach((btn) => {
      const name = btn.dataset.control as keyof typeof this.touch;
      const down = (e: PointerEvent) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        this.touch[name] = true;
        btn.classList.add('active');
        this.unlock();
      };
      const up = (e: PointerEvent) => {
        e.preventDefault();
        this.touch[name] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });

    document.addEventListener('pointerdown', () => this.unlock(), { passive: true });
  }

  onUnlock(cb: () => void): void {
    this.unlockCallback = cb;
  }

  private unlock(): void {
    if (this.unlockCallback) {
      const cb = this.unlockCallback;
      this.unlockCallback = null;
      cb();
    }
  }

  consumePause(): boolean {
    const p = this.pauseQueued;
    this.pauseQueued = false;
    return p;
  }

  get(): InputState {
    let steer = 0;
    let gas = 0;
    let brake = 0;

    if (KEY_LEFT.some((k) => this.keys.has(k)) || this.touch.left) steer -= 1;
    if (KEY_RIGHT.some((k) => this.keys.has(k)) || this.touch.right) steer += 1;
    if (KEY_GAS.some((k) => this.keys.has(k)) || this.touch.gas) gas = 1;
    if (KEY_BRAKE.some((k) => this.keys.has(k)) || this.touch.brake) brake = 1;

    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (!pad) continue;
      const axis = pad.axes[0] ?? 0;
      if (Math.abs(axis) > 0.15) steer += axis;
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      gas = Math.max(gas, rt, pad.buttons[0]?.pressed ? 1 : 0);
      brake = Math.max(brake, lt, pad.buttons[1]?.pressed ? 1 : 0);
      const pause = pad.buttons[9]?.pressed ?? false;
      if (pause && !this.gamepadPrevPause) this.pauseQueued = true;
      this.gamepadPrevPause = pause;
    }

    return {
      steer: Math.max(-1, Math.min(1, steer)),
      gas: Math.max(0, Math.min(1, gas)),
      brake: Math.max(0, Math.min(1, brake)),
    };
  }
}
