export interface InputState {
  steer: number;
  gas: number;
  brake: number;
}

const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];
const KEY_GAS = ['ArrowUp', 'KeyW'];
const KEY_BRAKE = ['ArrowDown', 'KeyS', 'Space'];
/** Pixeles que hay que deslizar antes de empezar a girar (evita giros accidentales). */
const STEER_DEADZONE = 12;
const STEER_RANGE = 80;

interface TouchGesture {
  active: boolean;
  id: number | null;
  startX: number;
  steer: number;
  multi: boolean;
  brakeUntil: number;
}

export class Input {
  private keys = new Set<string>();
  private gesture: TouchGesture = { active: false, id: null, startX: 0, steer: 0, multi: false, brakeUntil: 0 };
  private touchEnabled = false;
  private invertSteer = false;
  private steerSensitivity = 1;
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

    document.addEventListener('pointerdown', () => this.unlock(), { passive: true });

    // Controles móviles por gestos: 1 dedo acelera y gira al deslizar, soltar frena,
    // 2 dedos frenan (y desde parado meten la marcha atrás).
    const canvas = document.getElementById('game');
    if (canvas) {
      canvas.addEventListener('touchstart', (e) => {
        if (!this.touchEnabled) return;
        e.preventDefault();
        this.unlock();
        if (e.touches.length >= 2) {
          this.gesture.multi = true;
          this.gesture.active = false;
          this.gesture.steer = 0;
          return;
        }
        const t = e.touches[0];
        this.gesture.active = true;
        this.gesture.id = t.identifier;
        this.gesture.startX = t.clientX;
        this.gesture.steer = 0;
        this.gesture.multi = false;
      }, { passive: false });

      canvas.addEventListener('touchmove', (e) => {
        if (!this.touchEnabled || !this.gesture.active || this.gesture.id === null) return;
        e.preventDefault();
        const t = [...e.touches].find((p) => p.identifier === this.gesture.id);
        if (!t) return;
        const dx = t.clientX - this.gesture.startX;
        const travel = Math.max(0, Math.abs(dx) - STEER_DEADZONE);
        this.gesture.steer = Math.sign(dx) * Math.min(1, travel / STEER_RANGE);
      }, { passive: false });

      const end = (e: TouchEvent) => {
        if (e.touches.length < 2) this.gesture.multi = false;
        if (this.gesture.active && this.gesture.id !== null
          && [...e.changedTouches].some((p) => p.identifier === this.gesture.id)) {
          this.gesture.active = false;
          this.gesture.id = null;
          this.gesture.steer = 0;
          this.gesture.brakeUntil = performance.now() + 320;
        }
      };
      canvas.addEventListener('touchend', end, { passive: true });
      canvas.addEventListener('touchcancel', end, { passive: true });
    }
  }

  /** «Invertir giro» invierte el sentido del volante, no la rotación del mundo. */
  setInvertRotation(value: boolean): void {
    this.invertSteer = value;
  }

  /** 1 = normal; valores mayores giran más, menores giran menos. */
  setSteerSensitivity(value: number): void {
    if (Number.isFinite(value)) this.steerSensitivity = Math.max(0.5, Math.min(1.5, value));
  }

  setTouchEnabled(enabled: boolean): void {
    if (!enabled) {
      this.gesture.active = false;
      this.gesture.id = null;
      this.gesture.steer = 0;
      this.gesture.multi = false;
      this.gesture.brakeUntil = 0;
    }
    this.touchEnabled = enabled;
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

    if (KEY_LEFT.some((k) => this.keys.has(k))) steer -= 1;
    if (KEY_RIGHT.some((k) => this.keys.has(k))) steer += 1;
    if (KEY_GAS.some((k) => this.keys.has(k))) gas = 1;
    if (KEY_BRAKE.some((k) => this.keys.has(k))) brake = 1;

    if (this.touchEnabled) {
      const g = this.gesture;
      if (g.active && !g.multi) {
        gas = 1;
        steer += g.steer;
      }
      const brakePulse = g.multi ? 1 : Math.max(0, (g.brakeUntil - performance.now()) / 320);
      brake = Math.max(brake, brakePulse);
    }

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
      steer: Math.max(-1, Math.min(1, (this.invertSteer ? -steer : steer) * this.steerSensitivity)),
      gas: Math.max(0, Math.min(1, gas)),
      brake: Math.max(0, Math.min(1, brake)),
    };
  }
}
