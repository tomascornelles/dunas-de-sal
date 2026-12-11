import { t } from '../../core/i18n';
import { SURFACE, type CarSetup, type CarState, type StageData } from '../types';
import { MAX_SPEED } from '../constants';
import { DEFAULT_SETUP } from '../setup';
import { BASE_SPEC, fuelCapacity, type CarSpec } from '../carSpec';
import type { StageCount } from '../rally';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

const WARN_KEYS = ['fuel', 'engine', 'wheels', 'susp', 'temp', 'offroad', 'damage'] as const;
type WarnKey = (typeof WARN_KEYS)[number];
const WARN_LABEL: Record<WarnKey, Parameters<typeof t>[0]> = {
  fuel: 'warn.fuel', engine: 'warn.engine', wheels: 'warn.wheels',
  susp: 'warn.susp', temp: 'warn.temp', offroad: 'warn.offroad', damage: 'warn.damage',
};

export class Hud {
  private root: HTMLElement;
  private nextArrow: HTMLCanvasElement;
  private navCtx: CanvasRenderingContext2D;
  private navDistance: HTMLElement;
  private gauge: HTMLCanvasElement;
  private gaugeCtx: CanvasRenderingContext2D;
  private toastTimer = 0;
  private refs!: {
    stage: HTMLElement; cp: HTMLElement; car: HTMLElement; time: HTMLElement;
    terrain: HTMLElement; toast: HTMLElement; fuel: HTMLElement;
    engine: HTMLElement; wheels: HTMLElement; susp: HTMLElement; tank: HTMLElement;
    gear: HTMLElement; grip: HTMLElement;
    split: HTMLElement; temp: HTMLElement; warnings: Record<WarnKey, HTMLElement>;
    setup: HTMLElement;
    countdown: HTMLElement;
  };
  constructor(root: HTMLElement) {
    this.root = root;
    this.build();
    this.nextArrow = root.querySelector<HTMLCanvasElement>('#nav-arrow')!;
    this.navCtx = this.nextArrow.getContext('2d')!;
    this.navDistance = root.querySelector<HTMLElement>('#nav-distance')!;
    this.drawNavArrow();
    this.gauge = root.querySelector<HTMLCanvasElement>('#tacho')!;
    this.gaugeCtx = this.gauge.getContext('2d')!;
  }

  private build(): void {
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-info">
          <span class="hud-label" id="hud-stage"></span>
          <span class="hud-sub" id="hud-cp"></span>
          <span class="hud-sub" id="hud-car"></span>
        </div>
        <div class="hud-nav">
          <canvas class="nav-arrow" id="nav-arrow" width="28" height="28"></canvas>
          <span class="nav-label">${t('hud.next')}</span>
          <span class="nav-distance" id="nav-distance">—</span>
        </div>
        <div class="hud-info center">
          <span class="hud-label">${t('hud.time')}</span>
          <span class="hud-time" id="hud-time">00:00.0</span>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hud-bars">
          ${this.bar('fuel', 'hud.fuel')}
          ${this.bar('engine', 'hud.engine')}
          ${this.bar('wheels', 'hud.wheels')}
          ${this.bar('susp', 'hud.susp')}
          ${this.bar('tank', 'hud.tank')}
        </div>
        <div class="hud-gauge-wrap">
          <canvas id="tacho" width="150" height="150"></canvas>
          <span class="hud-gear hidden" id="hud-gear">1</span>
        </div>
        <div class="hud-extra">
          <div class="hud-telemetry">
            <div><span>${t('hud.grip')}</span><b id="hud-grip">100%</b></div>
            <div><span>${t('hud.temp')}</span><b id="hud-temp">55°</b></div>
            <div><span>${t('hud.split')}</span><b id="hud-split">—</b></div>
          </div>
          <div class="hud-warn" id="hud-warn">
            ${WARN_KEYS.map((k) => `<span class="warn-light" id="warn-${k}">${t(WARN_LABEL[k])}</span>`).join('')}
          </div>
          <div class="hud-setup" id="hud-setup"></div>
        </div>
      </div>
      <div class="hud-toast" id="hud-toast"></div>
      <div class="hud-countdown" id="hud-countdown"></div>
    `;
    const q = (id: string) => this.root.querySelector<HTMLElement>(id)!;
    const warnings = {} as Record<WarnKey, HTMLElement>;
    for (const k of WARN_KEYS) warnings[k] = q(`#warn-${k}`);
    this.refs = {
      stage: q('#hud-stage'), cp: q('#hud-cp'), car: q('#hud-car'), time: q('#hud-time'),
      terrain: document.createElement('span'), toast: q('#hud-toast'), fuel: q('#bar-fuel'),
      engine: q('#bar-engine'), wheels: q('#bar-wheels'), susp: q('#bar-susp'), tank: q('#bar-tank'),
      gear: q('#hud-gear'), grip: q('#hud-grip'),
      split: q('#hud-split'), temp: q('#hud-temp'), warnings, setup: q('#hud-setup'),
      countdown: q('#hud-countdown'),
    };
  }

  private bar(id: string, labelKey: Parameters<typeof t>[0]): string {
    return `<div class="bar-row"><span>${t(labelKey)}</span><div class="bar"><i id="bar-${id}"></i></div></div>`;
  }

  /** Flecha pixelada estilo sprite, dibujada una vez sobre el canvas del HUD. */
  private drawNavArrow(): void {
    const ctx = this.navCtx;
    const rows = ['...#...', '..###..', '.#####.', '#######', '...#...', '...#...', '...#...'];
    ctx.clearRect(0, 0, 28, 28);
    for (const [ox, oy, color] of [[2, 2, 'rgba(30,20,16,0.75)'], [0, 0, '#e9c389']] as const) {
      ctx.fillStyle = color;
      rows.forEach((row, y) => {
        [...row].forEach((v, x) => {
          if (v === '#') ctx.fillRect(x * 4 + ox, y * 4 + oy, 4, 4);
        });
      });
    }
  }

  refreshTexts(): void {
    this.build();
    this.nextArrow = this.root.querySelector<HTMLCanvasElement>('#nav-arrow')!;
    this.navCtx = this.nextArrow.getContext('2d')!;
    this.navDistance = this.root.querySelector<HTMLElement>('#nav-distance')!;
    this.drawNavArrow();
    this.gauge = this.root.querySelector<HTMLCanvasElement>('#tacho')!;
    this.gaugeCtx = this.gauge.getContext('2d')!;
  }

  show(): void { this.root.classList.remove('hidden'); }
  hide(): void { this.root.classList.add('hidden'); }

  /** Semáforo de salida: número, color o mensaje; null lo oculta. */
  countdown(text: string | null, color: 'red' | 'amber' | 'green' = 'red'): void {
    this.refs.countdown.textContent = text ?? '';
    this.refs.countdown.className = `hud-countdown ${color} ${text === null ? '' : 'visible'}`.trim();
  }

  toast(text: string): void {
    this.refs.toast.textContent = text;
    this.refs.toast.classList.add('visible');
    this.toastTimer = 2.1;
  }

  update(car: CarState, stage: StageData, time: number, dt: number, lastSplit: number | null = null, setup?: CarSetup, spec: CarSpec = BASE_SPEC, stageCount: StageCount = 0): void {
    this.refs.stage.textContent = t(stageCount > 0 ? 'hud.stageOf' : 'hud.stage', { stage: stage.stageNumber, total: stageCount });
    this.refs.cp.textContent = t('hud.cp', { done: car.checkpointIndex, total: stage.checkpoints.length });
    this.refs.car.textContent = spec.name;
    this.refs.time.textContent = formatTime(time);
    this.gauge.dataset.speed = String(Math.round(car.speed * 0.38));
    const reverse = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle) < -2;
    this.refs.gear.textContent = reverse ? 'R' : String(car.gear + 1);
    this.refs.grip.textContent = `${Math.round(car.grip * 100)}%`;
    this.refs.temp.textContent = `${Math.round(car.temp)}°`;
    this.refs.split.textContent = lastSplit === null ? '—' : formatTime(lastSplit);
    const capacity = fuelCapacity(setup ?? DEFAULT_SETUP, spec);
    if (setup) {
      const badge = (key: string, value: string) => t(`setup.${key}.${value}` as Parameters<typeof t>[0]);
      this.refs.setup.textContent = `${t('hud.setup')}: ${badge('tires', setup.tires)} · ${badge('pressure', setup.pressure)} · ${badge('suspension', setup.suspension)} · ${badge('gearing', setup.gearing)} · ${badge('differential', setup.differential)} · ${badge('protection', setup.protection)} · ${badge('range', setup.range)}`;
    }

    const setBar = (el: HTMLElement, value: number) => {
      el.style.width = `${Math.max(0, Math.min(100, value))}%`;
      el.style.background = value > 50 ? '#7ecb6a' : value > 22 ? '#e8ad4a' : '#e05b45';
    };
    setBar(this.refs.fuel, (car.fuel / capacity) * 100);
    setBar(this.refs.engine, car.parts.engine);
    setBar(this.refs.wheels, car.parts.wheels);
    setBar(this.refs.susp, car.parts.suspension);
    setBar(this.refs.tank, car.parts.tank);

    const active: Record<WarnKey, boolean> = {
      fuel: car.fuel / capacity < 0.2,
      engine: car.parts.engine < 35,
      wheels: car.parts.wheels < 35,
      susp: car.parts.suspension < 35,
      temp: car.temp > 95,
      offroad: car.lastSurface === SURFACE.OFFROAD || car.lastSurface === SURFACE.WALL,
      damage: car.fuel / capacity < 0.1 || Math.min(...Object.values(car.parts)) < 15,
    };
    for (const k of WARN_KEYS) this.refs.warnings[k].classList.toggle('on', active[k]);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.refs.toast.classList.remove('visible');
    }

    const next = stage.checkpoints[car.checkpointIndex];
    if (next) {
      const bearing = Math.atan2(next.y - car.y, next.x - car.x) - car.angle;
      this.nextArrow.style.transform = `rotate(${bearing}rad)`;
      this.navDistance.textContent = `${Math.max(0, Math.round(Math.hypot(next.x - car.x, next.y - car.y) / 10))} m`;
    }
    this.drawGauge(car.speed * 0.38);
  }

  private drawGauge(speedKmh: number): void {
    const ctx = this.gaugeCtx;
    const w = this.gauge.width, h = this.gauge.height;
    const cx = w / 2, cy = h / 2, r = 56;
    const start = Math.PI * 0.75;
    const end = Math.PI * 2.25;
    const topSpeed = MAX_SPEED * 0.38;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(20,15,11,0.72)';
    ctx.beginPath(); ctx.arc(cx, cy, 70, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(233,195,137,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 70, 0, Math.PI * 2); ctx.stroke();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(224,91,69,0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(cx, cy, r, start + (end - start) * 0.86, end); ctx.stroke();
    ctx.strokeStyle = 'rgba(233,195,137,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, r, start, start + (end - start) * 0.86); ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = start + (end - start) * (i / 8);
      ctx.strokeStyle = 'rgba(233,195,137,0.6)';
      ctx.lineWidth = i % 2 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
      ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    const a = start + (end - start) * Math.min(1, speedKmh / topSpeed);
    ctx.strokeStyle = '#e26a30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10);
    ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
    ctx.stroke();
    ctx.fillStyle = '#e9c389';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3e9db';
    ctx.font = 'bold 34px Trebuchet MS, sans-serif';
    ctx.fillText(String(Math.round(speedKmh)), cx, cy + 12);
    ctx.fillStyle = 'rgba(183,169,150,0.9)';
    ctx.font = '10px monospace';
    ctx.fillText(t('hud.speed'), cx, cy + 30);
    ctx.font = 'bold 13px monospace';
    ctx.fillText(t('hud.gear') + ' ' + this.refs.gear.textContent, cx, cy - 30);
  }
}
