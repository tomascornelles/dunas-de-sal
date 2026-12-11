import { t } from '../../core/i18n';
import type { CarSetup, CarState, StageData } from '../types';
import { MAX_SPEED } from '../constants';
import { DEFAULT_SETUP } from '../setup';
import { BASE_SPEC, fuelCapacity, type CarSpec } from '../carSpec';
import type { StageCount } from '../rally';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

const WARN_KEYS = ['engine', 'fuel', 'wheels', 'susp', 'temp', 'damage'] as const;
type WarnKey = (typeof WARN_KEYS)[number];
type WarnLevel = 'ok' | 'warn' | 'danger';
const WARN_LABEL: Record<WarnKey, Parameters<typeof t>[0]> = {
  engine: 'warn.engine', fuel: 'warn.fuel', wheels: 'warn.wheels',
  susp: 'warn.susp', temp: 'warn.temp', damage: 'warn.damage',
};

/* Testigos del salpicadero: monócromos, coloreados por estado con currentColor. */
const WARN_ICON: Record<WarnKey, string> = {
  engine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13h8v6H3z"/><path d="M11 15l6-6 3 3-6 6"/><path d="M20 9l2-2"/></svg>',
  fuel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16"/><path d="M3 21h11"/><path d="M6 8h6"/><path d="M14 8h3l2 2v7a2 2 0 0 0 4 0"/></svg>',
  wheels: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/></svg>',
  susp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M7 21h10M9 5l6 3-6 3 6 3-6 3 6 3"/></svg>',
  temp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 10v7"/></svg>',
  damage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3z"/><path d="M12 9v5"/><path d="M12 17h.01"/></svg>',
};

export class Hud {
  private root: HTMLElement;
  private nextArrow!: HTMLCanvasElement;
  private navCtx!: CanvasRenderingContext2D;
  private navDistance!: HTMLElement;
  private gauge!: HTMLCanvasElement;
  private gaugeCtx!: CanvasRenderingContext2D;
  private toastTimer = 0;
  private refs!: {
    stage: HTMLElement; cp: HTMLElement; car: HTMLElement; time: HTMLElement;
    split: HTMLElement; toast: HTMLElement;
    fuelSegments: HTMLElement[];
    warnings: Record<WarnKey, HTMLElement>;
    countdown: HTMLElement;
  };

  constructor(root: HTMLElement) {
    this.root = root;
    this.build();
    this.wireCanvas();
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
          <span class="hud-split" id="hud-split">—</span>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hud-dashboard">
          <div class="hud-gauge-wrap">
            <canvas id="tacho" width="150" height="150"></canvas>
            <span class="hud-gear hidden" id="hud-gear">1</span>
          </div>
          <div class="hud-fuel">
            <span class="fuel-label">F</span>
            <div class="fuel-segments" id="fuel-segments">${'<i></i>'.repeat(8)}</div>
            <span class="fuel-label">E</span>
          </div>
          <div class="hud-warn">
            ${WARN_KEYS.map((k) => `<span class="warn-icon" id="warn-${k}" title="${t(WARN_LABEL[k])}">${WARN_ICON[k]}</span>`).join('')}
          </div>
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
      split: q('#hud-split'), toast: q('#hud-toast'),
      fuelSegments: [...this.root.querySelectorAll<HTMLElement>('#fuel-segments i')],
      warnings,
      countdown: q('#hud-countdown'),
    };
  }

  private wireCanvas(): void {
    this.nextArrow = this.root.querySelector<HTMLCanvasElement>('#nav-arrow')!;
    this.navCtx = this.nextArrow.getContext('2d')!;
    this.navDistance = this.root.querySelector<HTMLElement>('#nav-distance')!;
    this.drawNavArrow();
    this.gauge = this.root.querySelector<HTMLCanvasElement>('#tacho')!;
    this.gaugeCtx = this.gauge.getContext('2d')!;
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
    this.wireCanvas();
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
    this.refs.split.textContent = lastSplit === null ? '—' : formatTime(lastSplit);
    this.gauge.dataset.speed = String(Math.round(car.speed * 0.38));
    const reverse = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle) < -2;
    const gear = this.root.querySelector<HTMLElement>('#hud-gear')!;
    gear.textContent = reverse ? 'R' : String(car.gear + 1);

    const capacity = fuelCapacity(setup ?? DEFAULT_SETUP, spec);
    const fuelPct = Math.max(0, Math.min(100, (car.fuel / capacity) * 100));
    const lit = Math.ceil((fuelPct / 100) * 8);
    const fuelColor = fuelPct > 50 ? 'on' : fuelPct > 20 ? 'warn' : 'bad';
    this.refs.fuelSegments.forEach((seg, i) => { seg.className = i < lit ? fuelColor : ''; });

    const minPart = Math.min(...Object.values(car.parts));
    const levels: Record<WarnKey, WarnLevel> = {
      engine: car.parts.engine < 15 ? 'danger' : car.parts.engine < 35 ? 'warn' : 'ok',
      fuel: fuelPct < 10 ? 'danger' : fuelPct < 20 ? 'warn' : 'ok',
      wheels: car.parts.wheels < 15 ? 'danger' : car.parts.wheels < 35 ? 'warn' : 'ok',
      susp: car.parts.suspension < 15 ? 'danger' : car.parts.suspension < 35 ? 'warn' : 'ok',
      temp: car.temp > 105 ? 'danger' : car.temp > 95 ? 'warn' : 'ok',
      damage: minPart < 15 ? 'danger' : minPart < 30 ? 'warn' : 'ok',
    };
    for (const k of WARN_KEYS) {
      this.refs.warnings[k].classList.toggle('warn', levels[k] === 'warn');
      this.refs.warnings[k].classList.toggle('danger', levels[k] === 'danger');
    }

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
    this.drawGauge(car.speed * 0.38, car.temp, gear.textContent ?? '1');
  }

  private drawGauge(speedKmh: number, temp: number, gear: string): void {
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
    ctx.fillStyle = 'rgba(183,169,150,0.9)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${t('hud.gear')} ${gear}`, cx, cy - 30);
    ctx.fillStyle = '#f3e9db';
    ctx.font = 'bold 34px Trebuchet MS, sans-serif';
    ctx.fillText(String(Math.round(speedKmh)), cx, cy + 12);
    ctx.fillStyle = 'rgba(183,169,150,0.9)';
    ctx.font = '10px monospace';
    ctx.fillText(t('hud.speed'), cx, cy + 30);
    // Temperatura del motor, centrada en la parte inferior del reloj.
    ctx.fillStyle = '#e9c389';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${Math.round(temp)}°`, cx, cy + 46);
    ctx.fillStyle = 'rgba(183,169,150,0.9)';
    ctx.font = '9px monospace';
    ctx.fillText(t('hud.tempShort'), cx, cy + 58);
  }
}
