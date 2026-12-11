import { t, getLocale } from '../core/i18n';
import { PART_KEYS, type GameOverReason, type PartKey, type SetupKey, type StageResult } from '../game/types';
import { canStart, MIN_CONDITION, refuelCost, repairCost } from '../game/systems/damage';
import { SETUP_CATEGORIES } from '../game/setup';
import type { SavedRun, Stats } from '../core/storage';
import type { TranslationKey } from '../core/i18n';
import { DIFFICULTIES, STAGE_COUNTS, normalizeDifficulty, normalizeStageCount, type Difficulty, type StageCount, type StandingRow } from '../game/rally';
import { BASE_SPEC, DRIVETRAINS, SPEC_LIMITS, type CarSpec, type DriveTrain, type SpecKey } from '../game/carSpec';
import { APP_VERSION } from '../version';

export interface UiCallbacks {
  openRallySetup(): void;
  startRally(count: StageCount, difficulty: Difficulty): void;
  carStepDone(): void;
  rallyCarBack(): void;
  continueRun(): void;
  openGarage(): void;
  startStage(): void;
  nextStage(): void;
  restart(): void;
  toMenu(): void;
  resume(): void;
  quit(): void;
  toggleLang(): void;
  toggleSound(): void;
  toggleInvert(): void;
  setSteerSensitivity(value: number): void;
  updateApp(): void;
  repair(part: PartKey, amount: number): void;
  refuel(amount: number): void;
  setSetup(key: SetupKey, value: string): void;
  createCar(spec: CarSpec, dataUrl: string): void;
  updateCar(id: string, spec: CarSpec, dataUrl: string): void;
  selectCar(id: string): void;
  badCar(): void;
}

const PART_LABEL: Record<PartKey, TranslationKey> = {
  engine: 'garage.part.engine',
  wheels: 'garage.part.wheels',
  suspension: 'garage.part.suspension',
  tank: 'garage.part.tank',
};

function conditionClass(v: number): string {
  return v > 50 ? 'good' : v > MIN_CONDITION ? 'warn' : 'bad';
}

function formatTime(seconds: number | null): string {
  if (seconds === null) return '—';
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, '0')}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export interface CarChoice {
  id: string;
  name: string;
  image: string;
  spec: CarSpec;
}

export interface GarageOptions {
  choices: CarChoice[];
  selectedId: string;
  badImage: boolean;
  spec: CarSpec;
}

interface GarageView {
  run: SavedRun;
  stageNumber: number;
  stageCount: StageCount;
  muted: boolean;
  opts: GarageOptions;
}

export interface ResultView {
  result: StageResult;
  money: number;
  muted: boolean;
  stageNumber: number;
  rows: StandingRow[];
  stageRows: StandingRow[];
  lastStage: boolean;
}

export interface FinalView {
  stageNumber: number;
  rows: StandingRow[];
  stageRows: StandingRow[];
  position: number;
  total: number;
  gap: number;
  bonus: number;
  stages: number;
  money: number;
  muted: boolean;
}

interface GameOverView {
  reason: GameOverReason;
  stats: Stats;
  muted: boolean;
  stageNumber: number;
  rows: StandingRow[];
  stageRows: StandingRow[];
  brokenPart: PartKey | null;
}

export interface PauseInfo {
  stage: string;
  controls: string;
  car: string;
}

export class Ui {
  private root: HTMLElement;
  private cb: UiCallbacks;
  private lastGarage: GarageView | null = null;
  private stageCount: StageCount = 5;
  private difficulty: Difficulty = 'normal';
  private standingsTab: 'stage' | 'general' = 'general';
  private standingsScreen: 'result' | 'final' | 'gameover' | null = null;
  private lastResultView: ResultView | null = null;
  private lastFinalView: FinalView | null = null;
  private lastGameOverView: GameOverView | null = null;
  private lastManager: GarageOptions | null = null;
  private carStepForRally = false;
  private draft: CarSpec = { ...BASE_SPEC };
  private draftImage: string | null = null;
  private editingId: string | null = null;
  private creatorFromManager = false;
  private invertRotation = false;
  private steerSensitivity = 1;
  private updateStatus = '';
  private muted = false;
  private settingsOpen = false;
  private controlsOpen = false;
  private lastHtml = '';
  private lastClass = '';

  setInvertRotation(value: boolean): void {
    this.invertRotation = value;
  }

  setSteerSensitivity(value: number): void {
    this.steerSensitivity = value;
  }

  private rememberMuted(muted: boolean): void {
    this.muted = muted;
  }

  private iconButton(action: string, glyph: string, cls: string, label: string): string {
    return `<button class="icon-btn ${cls}" data-action="${action}" aria-label="${label}" title="${label}">${glyph}</button>`;
  }

  private closeBtn(action: string): string {
    return this.iconButton(action, '×', 'close', t('common.close'));
  }

  private settingsBtn(): string {
    return `<button class="btn small settings-btn" data-action="openSettings">${t('menu.settings')}</button>`;
  }

  private topTools(closeAction?: string, extra = ''): string {
    return `<div class="top-tools">${extra}${this.settingsBtn()}${closeAction ? this.closeBtn(closeAction) : ''}</div>`;
  }

  /** Ajustes compartidos por todas las pantallas: una opción por línea. */
  private settingsPanel(): string {
    const locale = getLocale();
    const toggle = (on: boolean) => `<span class="toggle ${on ? 'on' : ''}"><i></i>${on ? t('common.on') : t('common.off')}</span>`;
    return `
      <div class="settings-overlay" data-action="closeSettings"></div>
      <section class="settings-panel" role="dialog" aria-label="${t('menu.settings')}">
        <div class="settings-head"><h2>${t('menu.settings')}</h2>${this.closeBtn('closeSettings')}</div>
        <button class="setting-row" data-action="lang"><span>${t('menu.language')}</span><b>${locale === 'es' ? t('lang.es') : t('lang.en')} ›</b></button>
        <button class="setting-row" data-action="sound"><span>${t('menu.sound')}</span>${toggle(!this.muted)}</button>
        <button class="setting-row" data-action="invert"><span>${t('menu.invert')}</span>${toggle(this.invertRotation)}</button>
        <div class="setting-row slider-row">
          <span>${t('menu.steerSensitivity')}</span>
          <input id="steer-sensitivity" class="pixel-slider" type="range" min="50" max="150" step="5"
            value="${Math.round(this.steerSensitivity * 100)}" aria-label="${t('menu.steerSensitivity')}">
          <b id="steer-sensitivity-value">${Math.round(this.steerSensitivity * 100)} %</b>
        </div>
        <button class="setting-row" data-action="update"><span>${t('menu.update')}</span><b id="update-status">${this.updateStatus || `v${APP_VERSION}`}</b></button>
        <button class="setting-row" data-action="controls"><span>${t('menu.controls')}</span><b>${this.controlsOpen ? '−' : '+'}</b></button>
        ${this.controlsOpen ? `<p class="settings-help">${t('menu.controlsText')}</p>` : ''}
      </section>`;
  }

  setUpdateStatus(text: string): void {
    this.updateStatus = text;
    const el = this.root.querySelector<HTMLElement>('#update-status');
    if (el) el.textContent = text;
  }

  constructor(root: HTMLElement, cb: UiCallbacks) {
    this.root = root;
    this.cb = cb;
    this.root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!el) return;
      this.handle(el.dataset.action!, el.dataset.arg);
    });
    this.root.addEventListener('change', (e) => this.onChange(e.target as HTMLInputElement | HTMLSelectElement));
  }

  private onChange(input: HTMLInputElement | HTMLSelectElement): void {
    if (input.id === 'steer-sensitivity') {
      const value = Number(input.value) / 100;
      this.cb.setSteerSensitivity(value);
      const label = this.root.querySelector<HTMLElement>('#steer-sensitivity-value');
      if (label) label.textContent = `${input.value} %`;
      return;
    }
    if (input.id === 'creator-upload') {
      const file = (input as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.type !== 'image/png') { this.cb.badCar(); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = () => {
          if (img.naturalWidth < 12 || img.naturalHeight < 12 || img.naturalWidth > 200 || img.naturalHeight > 200) {
            this.cb.badCar();
            return;
          }
          this.draftImage = dataUrl;
          // El lado mayor del sprite es el largo del coche (los camiones pueden ir en vertical u horizontal).
          this.draft.length = Math.max(img.naturalWidth, img.naturalHeight);
          this.draft.width = Math.min(img.naturalWidth, img.naturalHeight);
          const preview = this.root.querySelector<HTMLImageElement>('#creator-preview');
          if (preview) preview.src = dataUrl;
          const size = this.root.querySelector<HTMLElement>('#creator-size');
          if (size) size.textContent = this.sizeHint();
        };
        img.onerror = () => this.cb.badCar();
        img.src = dataUrl;
      };
      reader.onerror = () => this.cb.badCar();
      reader.readAsDataURL(file);
      return;
    }
    if (input.id === 'car-name') {
      this.draft.name = input.value.trim().slice(0, 24) || BASE_SPEC.name;
      return;
    }
    if (input.id === 'car-drivetrain') {
      const value = input.value as DriveTrain;
      if (DRIVETRAINS.includes(value)) this.draft.drivetrain = value;
      return;
    }
    const match = /^param-(\w+)$/.exec(input.id);
    if (!match || !(match[1] in SPEC_LIMITS)) return;
    const key = match[1] as SpecKey;
    const limit = SPEC_LIMITS[key];
    const value = Number(input.value);
    this.draft[key] = Number.isFinite(value)
      ? Math.max(limit.min, Math.min(limit.max, value))
      : BASE_SPEC[key];
    input.value = String(this.draft[key]);
  }

  private sizeHint(): string {
    return t('garage.imageSize', {
      w: this.draft.length, h: this.draft.width, m: (this.draft.length / 10).toFixed(1),
    });
  }

  private handle(action: string, arg?: string): void {
    switch (action) {
      case 'new': this.cb.openRallySetup(); break;
      case 'rallyStart': this.cb.startRally(this.stageCount, this.difficulty); break;
      case 'difficulty': this.difficulty = normalizeDifficulty(arg); this.renderRallySetup(); break;
      case 'standingsTab':
        this.standingsTab = arg === 'stage' ? 'stage' : 'general';
        this.renderStandingsScreen();
        break;
      case 'carStepDone': this.cb.carStepDone(); break;
      case 'rallyCarBack': this.cb.rallyCarBack(); break;
      case 'stageCount': this.stageCount = normalizeStageCount(Number(arg)); this.renderRallySetup(); break;
      case 'continue': this.cb.continueRun(); break;
      case 'openGarage': this.cb.openGarage(); break;
      case 'start': this.cb.startStage(); break;
      case 'next': this.cb.nextStage(); break;
      case 'restart': this.cb.restart(); break;
      case 'menu': this.cb.toMenu(); break;
      case 'resume': this.cb.resume(); break;
      case 'quit': this.cb.quit(); break;
      case 'lang': this.cb.toggleLang(); break;
      case 'sound': this.cb.toggleSound(); break;
      case 'invert': this.cb.toggleInvert(); break;
      case 'update': this.cb.updateApp(); break;
      case 'openSettings': this.settingsOpen = true; this.renderCurrent(); break;
      case 'closeSettings': this.settingsOpen = false; this.controlsOpen = false; this.renderCurrent(); break;
      case 'controls': this.controlsOpen = !this.controlsOpen; this.renderCurrent(); break;
      case 'repair': {
        const [part, amount] = (arg ?? '').split(':');
        this.cb.repair(part as PartKey, Number(amount));
        break;
      }
      case 'refuel': this.cb.refuel(Number(arg)); break;
      case 'setup': {
        const [key, value] = (arg ?? '').split(':');
        this.cb.setSetup(key as SetupKey, value);
        break;
      }
      case 'car': this.cb.selectCar(arg ?? ''); break;
      case 'editCar': {
        const id = arg ?? '';
        const car = this.lastManager?.choices.find((c) => c.id === id);
        if (!car || !id.startsWith('custom:')) return;
        this.editingId = id;
        this.creatorFromManager = true;
        this.draft = { ...car.spec };
        this.draftImage = car.image;
        this.renderCreator();
        break;
      }
      case 'managerCreateCarForm':
        this.editingId = null;
        this.draft = { ...BASE_SPEC };
        this.draftImage = null;
        this.creatorFromManager = true;
        this.renderCreator();
        break;
      case 'drive': {
        const drive = arg as DriveTrain;
        if (!DRIVETRAINS.includes(drive)) return;
        this.draft.drivetrain = drive;
        this.root.querySelectorAll<HTMLElement>('#drive-options [data-action="drive"]').forEach((el) => {
          el.classList.toggle('selected', el.dataset.arg === drive);
        });
        break;
      }
      case 'createCarForm':
        this.editingId = null;
        this.draft = { ...BASE_SPEC };
        this.draftImage = null;
        this.creatorFromManager = false;
        this.renderCreator();
        break;
      case 'cancelCarForm':
        this.creatorFromManager ? this.renderCarManager() : this.renderGarage();
        break;
      case 'createCar':
        if (!this.draftImage) { this.cb.badCar(); return; }
        if (this.editingId) this.cb.updateCar(this.editingId, { ...this.draft }, this.draftImage);
        else this.cb.createCar({ ...this.draft }, this.draftImage);
        break;
    }
  }

  hide(): void {
    this.settingsOpen = false;
    this.controlsOpen = false;
    this.root.innerHTML = '';
    this.root.classList.add('hidden');
  }

  private set(html: string, className = ''): void {
    this.lastHtml = html;
    this.lastClass = className;
    this.root.innerHTML = `<div class="panel ${className}">${html}${this.settingsOpen ? this.settingsPanel() : ''}</div>`;
    this.root.classList.remove('hidden');
  }

  /** Vuelve a pintar la pantalla actual, conservando el panel de ajustes abierto. */
  private renderCurrent(): void {
    this.set(this.lastHtml, this.lastClass);
  }

  showMenu(hasSave: boolean, muted: boolean): void {
    this.rememberMuted(muted);
    this.set(`
      <div class="menu-logo"><img class="menu-logo-badge" src="./assets/logo-badge.png" alt="" /><h1>${t('app.name')}</h1><p>${t('menu.title')}</p></div>
      <p class="subtitle">${t('menu.subtitle')}</p>
      <div class="menu-actions vertical">
        <button class="btn primary" data-action="new">${t('menu.new')}</button>
        ${hasSave ? `<button class="btn big" data-action="continue">${t('menu.continue')}</button>` : ''}
        <button class="btn" data-action="openGarage">${t('menu.garage')}</button>
        <button class="btn" data-action="openSettings">${t('menu.settings')}</button>
      </div>
    `, 'menu-panel');
  }

  showRallySetup(muted: boolean): void {
    this.rememberMuted(muted);
    this.renderRallySetup();
  }

  private renderRallySetup(): void {
    const options = STAGE_COUNTS.map((count) => `
      <button class="chip-opt rally-option ${this.stageCount === count ? 'selected' : ''}" data-action="stageCount" data-arg="${count}">
        <b>${t(`rally.count.${count}` as TranslationKey)}</b>
      </button>`).join('');
    const difficulties = DIFFICULTIES.map((level) => `
      <button class="chip-opt rally-option ${this.difficulty === level ? 'selected' : ''}" data-action="difficulty" data-arg="${level}">
        <b>${t(`rally.diff.${level}` as TranslationKey)}</b>
      </button>`).join('');
    this.set(`
      <div class="rally-setup">
        ${this.topTools('menu')}
        <h1>${t('rally.setupTitle')}</h1>
        <div class="rally-options">${options}</div>
        <h2>${t('rally.difficulty')}</h2>
        <div class="rally-options rally-difficulty">${difficulties}</div>
        <div class="menu-actions vertical">
          <button class="btn primary big" data-action="rallyStart">${t('rally.start')}</button>
        </div>
      </div>
    `);
  }

  /** Tabla de la etapa o de la clasificación acumulada, según la pestaña activa. */
  private standingsTable(rows: StandingRow[], mode: 'stage' | 'general'): string {
    const body = rows.map((row) => {
      const name = row.player ? t('rally.you') : escapeHtml(row.name);
      const last = row.last === null ? '—' : formatTime(row.last);
      const gap = row.gap < 0.05 ? t('rally.leader') : t('rally.gapValue', { gap: formatTime(row.gap) });
      return `
        <tr class="${row.player ? 'me' : ''}">
          <td>${row.position}</td>
          <td>${name}</td>
          ${mode === 'general' ? `<td>${last}</td>` : ''}
          <td>${formatTime(row.total)}</td>
          <td class="gap">${gap}</td>
        </tr>`;
    }).join('');
    return `
      <div class="standings-wrap">
        <table class="standings">
          <thead><tr>
            <th>${t('rally.pos')}</th><th>${t('rally.driver')}</th>
            ${mode === 'general' ? `<th>${t('rally.stageTime')}</th>` : ''}
            <th>${mode === 'stage' ? t('rally.stageTime') : t('rally.total')}</th>
            <th>${t('rally.gap')}</th>
          </tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>`;
  }

  /** Pestañas «Etapa» / «General» compartidas por todas las clasificaciones. */
  private standingsPanel(rows: StandingRow[], stageRows: StandingRow[], stageNumber: number): string {
    const tab = (id: 'stage' | 'general', labelKey: TranslationKey) => `
      <button class="tab ${this.standingsTab === id ? 'selected' : ''}" data-action="standingsTab" data-arg="${id}">${t(labelKey)}</button>`;
    const titleKey = this.standingsTab === 'stage' ? 'rally.stageTitle' : 'rally.standingsTitle';
    return `
      <h2>${t(titleKey, { stage: stageNumber })}</h2>
      <div class="tabs">${tab('stage', 'rally.tab.stage')}${tab('general', 'rally.tab.general')}</div>
      ${this.standingsTable(this.standingsTab === 'stage' ? stageRows : rows, this.standingsTab)}`;
  }

  showGarage(run: SavedRun, stageNumber: number, muted: boolean, opts: GarageOptions, stageCount: StageCount): void {
    this.lastGarage = { run, stageNumber, stageCount, muted, opts };
    this.rememberMuted(muted);
    this.renderGarage();
  }

  private renderGarage(): void {
    if (!this.lastGarage) return;
    const { run, stageNumber, stageCount, opts } = this.lastGarage;
    const money = run.money;
    const rows = PART_KEYS.map((key) => {
      const v = run.parts[key];
      const c25 = repairCost(key, v, v + 25);
      const cMax = repairCost(key, v, 100);
      return `
        <div class="part-row">
          <div class="part-name"><b>${t(PART_LABEL[key])}</b><span>${Math.round(v)}%</span></div>
          <div class="bar big"><i class="${conditionClass(v)}" style="width:${v}%"></i></div>
          <div class="part-actions">
            <button class="btn small" data-action="repair" data-arg="${key}:25" ${c25 > money || v >= 100 ? 'disabled' : ''}>${t('garage.repair25')} · ${c25} €</button>
            <button class="btn small" data-action="repair" data-arg="${key}:100" ${cMax > money || v >= 100 ? 'disabled' : ''}>${t('garage.repairMax')} · ${cMax} €</button>
          </div>
        </div>`;
    }).join('');

    const setupRows = SETUP_CATEGORIES.filter((cat) => cat.key === 'tires' || cat.key === 'pressure').map((cat) => `
      <div class="setup-row">
        <span>${t(cat.labelKey)}</span>
        <div class="setup-options">
          ${cat.options.map((o) => `
            <button class="chip-opt ${run.setup[cat.key] === o.value ? 'selected' : ''}" data-action="setup" data-arg="${cat.key}:${o.value}" title="${t(o.detailKey)}">
              <b>${t(o.labelKey)}</b><small>${t(o.detailKey)}</small>
            </button>`).join('')}
        </div>
      </div>`).join('');

    const capacity = Math.round(opts.spec.tank);
    const f25 = refuelCost(run.fuel, Math.min(capacity, run.fuel + 25));
    const fMax = refuelCost(run.fuel, capacity);
    const ready = canStart(run);

    this.set(`
      ${this.topTools('menu')}
      <div class="garage-head">
        <h1>${t(stageCount > 0 ? 'garage.titleOf' : 'garage.title', { stage: stageNumber, total: stageCount })}</h1>
        <div class="garage-head-right">
          <div class="money"><span>${t('garage.money')}</span><b>${money} €</b></div>
        </div>
      </div>
      <div class="garage-grid">
        <div class="garage-col">
          <h2>${t('garage.parts')}</h2>
          ${rows}
        </div>
        <div class="garage-col">
          <div class="part-row">
            <div class="part-name"><b>${t('garage.fuel')}</b><span>${Math.round(run.fuel)}/${capacity}</span></div>
            <div class="bar big"><i class="${conditionClass((run.fuel / capacity) * 100)}" style="width:${(run.fuel / capacity) * 100}%"></i></div>
            <div class="part-actions">
              <button class="btn small" data-action="refuel" data-arg="25" ${f25 > money || run.fuel >= capacity ? 'disabled' : ''}>${t('garage.refuel25')} · ${f25} €</button>
              <button class="btn small" data-action="refuel" data-arg="100" ${fMax > money || run.fuel >= capacity ? 'disabled' : ''}>${t('garage.refuelMax')} · ${fMax} €</button>
            </div>
          </div>
          <p class="hint">${t('garage.hint')}</p>
          <p class="hint ${ready ? '' : 'danger'}">${ready ? '' : `${t('garage.minRequired')} ${t('garage.notReady')}`}</p>
          <h2 class="section-title setup-title">${t('setup.title')}</h2>
          <div class="setup-list">${setupRows}</div>
        </div>
      </div>
      <div class="bottom-action">
        <button class="btn primary big" data-action="start" ${ready ? '' : 'disabled'}>${t('garage.start')}</button>
      </div>
    `, 'garage-panel');
  }

  /** `rallyMode` añade los botones del asistente: volver a etapas e ir al taller. */
  showCarManager(opts: GarageOptions, rallyMode = false): void {
    this.lastManager = opts;
    this.carStepForRally = rallyMode;
    this.renderCarManager();
  }

  private renderCarManager(): void {
    const opts = this.lastManager;
    if (!opts) return;
    const s = opts.spec;
    const tiles = opts.choices.map((car) => {
      const editable = car.id.startsWith('custom:');
      return `
        <div class="car-choice manager-tile ${opts.selectedId === car.id ? 'selected' : ''}">
          <button class="car-pick" data-action="car" data-arg="${escapeHtml(car.id)}" title="${escapeHtml(car.name)}">
            <img src="${car.image}" alt="${escapeHtml(car.name)}" />
            <span>${escapeHtml(car.name)}</span>
          </button>
          ${editable ? `<button class="car-edit" data-action="editCar" data-arg="${escapeHtml(car.id)}">${t('garage.edit')}</button>` : ''}
        </div>`;
    }).join('');
    this.set(`
      ${this.topTools(this.carStepForRally ? 'rallyCarBack' : 'menu')}
      <div class="manager-head">
        <h1>${t(this.carStepForRally ? 'rally.carTitle' : 'garage.managerTitle')}</h1>
      </div>
      <p class="hint">${t(this.carStepForRally ? 'rally.carHint' : 'garage.managerHint')}</p>
      <div class="car-list">
        ${tiles}
        <button class="car-choice car-create" data-action="managerCreateCarForm">
          <span class="car-plus">+</span><span>${t('garage.create')}</span>
        </button>
      </div>
      <div class="car-data">
        <b>${escapeHtml(s.name)}</b>
        <span>${s.mass} kg · ${s.power} CV · ${s.drivetrain} · ${s.tank} L</span>
      </div>
      ${this.carStepForRally ? `
        <div class="bottom-action">
          <button class="btn primary big" data-action="carStepDone">${t('rally.carContinue')}</button>
        </div>` : ''}
    `);
  }

  /** Modal exclusivo: solo el creador de coches. */
  private renderCreator(): void {
    const fields = (Object.keys(SPEC_LIMITS) as SpecKey[]).map((key) => {
      const lim = SPEC_LIMITS[key];
      return `<label class="field"><span>${t(`car.param.${key}` as TranslationKey)}</span><input id="param-${key}" type="number" min="${lim.min}" max="${lim.max}" step="${lim.step}" value="${this.draft[key]}" /><small>${lim.unit}</small></label>`;
    }).join('');
    const drives = DRIVETRAINS.map((drive) => `
      <button class="chip-opt ${this.draft.drivetrain === drive ? 'selected' : ''}" data-action="drive" data-arg="${drive}">
        <b>${t(`car.drive.${drive}` as TranslationKey)}</b>
      </button>`).join('');

    this.set(`
      <div class="creator-modal">
        ${this.topTools('cancelCarForm')}
        <div class="creator-head">
          <h1>${this.editingId ? t('garage.editCar') : t('garage.createCar')}</h1>
        </div>
        <div class="creator-grid">
          <div class="creator-image">
            <img id="creator-preview" src="${this.draftImage ?? './assets/cars/audi-quattro.png'}" alt="coche" />
            <label class="btn small" for="creator-upload">${t('garage.carImage')}</label>
            <input id="creator-upload" type="file" accept="image/png,.png" class="hidden" />
            <p class="hint" id="creator-size">${this.sizeHint()}</p>
            <p class="hint">${t('garage.imageHint')}</p>
            ${this.lastGarage?.opts.badImage ? `<p class="hint danger">${t('garage.badImage')}</p>` : ''}
          </div>
          <div class="creator-fields">
            <label class="field"><span>${t('garage.carName')}</span><input id="car-name" type="text" maxlength="24" value="${escapeHtml(this.draft.name)}" /></label>
            ${fields}
            <div class="field drive-field">
              <span>${t('car.drivetrain')}</span>
              <div class="setup-options" id="drive-options">${drives}</div>
            </div>
            <button class="btn primary" data-action="createCar">${this.editingId ? t('garage.save') : t('garage.create')}</button>
          </div>
        </div>
      </div>
    `);
  }

  showResult(view: ResultView): void {
    this.lastResultView = view;
    this.rememberMuted(view.muted);
    this.standingsScreen = 'result';
    this.renderResult();
  }

  private renderResult(): void {
    const view = this.lastResultView;
    if (!view) return;
    const { result, stageNumber, rows, stageRows, lastStage } = view;
    this.set(`
      ${this.topTools()}
      <h1 class="success">${t('result.title')}</h1>
      <div class="result-grid">
        <div><span>${t('result.time')}</span><b>${formatTime(result.time)}</b></div>
        <div><span>${t('result.prize')}</span><b class="gold">+${result.prize} €</b></div>
      </div>
      ${this.standingsPanel(rows, stageRows, stageNumber)}
      <div class="bottom-action">
        <button class="btn primary big" data-action="next">${t(lastStage ? 'rally.finish' : 'result.next')}</button>
      </div>
    `, 'standings-panel');
  }

  showFinal(view: FinalView): void {
    this.lastFinalView = view;
    this.rememberMuted(view.muted);
    this.standingsScreen = 'final';
    this.renderFinal();
  }

  private renderFinal(): void {
    const view = this.lastFinalView;
    if (!view) return;
    const { rows, stageRows, position, total, gap, bonus, stages, money, stageNumber } = view;
    this.set(`
      ${this.topTools()}
      <div class="final-head">
        <h1 class="success">${t('rally.finalTitle')}</h1>
        <p class="subtitle">${t('rally.finalSubtitle')}</p>
      </div>
      <div class="result-grid">
        <div><span>${t('rally.pos')}</span><b class="gold">${t('rally.position', { position, total: rows.length })}</b></div>
        <div><span>${t('rally.total')}</span><b>${formatTime(total)}</b></div>
        <div><span>${t('rally.gap')}</span><b>${gap < 0.05 ? t('rally.leader') : t('rally.gapValue', { gap: formatTime(gap) })}</b></div>
        <div><span>${t('rally.podium')}</span><b class="gold">${bonus > 0 ? t('rally.podiumAmount', { amount: bonus }) : t('rally.noPodium')}</b></div>
      </div>
      <p class="hint">${t('rally.stagesDone', { stages })} · ${t('result.money')}: ${money} €</p>
      ${this.standingsPanel(rows, stageRows, stageNumber)}
      <div class="menu-actions vertical">
        <button class="btn primary big" data-action="new">${t('rally.again')}</button>
        <button class="btn" data-action="menu">${t('rally.menu')}</button>
      </div>
    `, 'standings-panel');
  }

  showGameOver(reason: GameOverReason, stats: Stats, muted: boolean, rows: StandingRow[] = [], stageRows: StandingRow[] = [], stageNumber = 0, brokenPart: PartKey | null = null): void {
    this.lastGameOverView = { reason, stats, muted, rows, stageRows, stageNumber, brokenPart };
    this.rememberMuted(muted);
    this.standingsScreen = 'gameover';
    this.renderGameOver();
  }

  private renderGameOver(): void {
    const view = this.lastGameOverView;
    if (!view) return;
    const { reason, stats, rows, stageRows, stageNumber } = view;
    const message = reason === 'broken' && view.brokenPart
      ? t('gameover.brokenPart', { part: t(PART_LABEL[view.brokenPart]).toUpperCase() })
      : t(`gameover.${reason}` as TranslationKey);
    this.set(`
      <h1 class="fail">${t('gameover.title')}</h1>
      <p class="subtitle">${message}</p>
      <div class="result-grid">
        <div><span>${t('gameover.stages')}</span><b>${stats.stagesCompleted}</b></div>
        <div><span>${t('gameover.best')}</span><b>${formatTime(stats.bestTime)}</b></div>
        <div><span>${t('gameover.distance')}</span><b>${(stats.totalDistance / 1000).toFixed(1)} km</b></div>
        <div><span>${t('gameover.earned')}</span><b class="gold">${stats.totalEarned} €</b></div>
        <div><span>${t('gameover.spent')}</span><b>${stats.totalSpent} €</b></div>
      </div>
      ${rows.length ? this.standingsPanel(rows, stageRows, Math.max(1, stageNumber)) : ''}
      <div class="menu-actions vertical">
        <button class="btn primary big" data-action="restart">${t('gameover.restart')}</button>
        <button class="btn" data-action="menu">${t('gameover.menu')}</button>
      </div>
    `, rows.length ? 'standings-panel' : '');
  }

  private renderStandingsScreen(): void {
    switch (this.standingsScreen) {
      case 'result': this.renderResult(); break;
      case 'final': this.renderFinal(); break;
      case 'gameover': this.renderGameOver(); break;
      default: break;
    }
  }

  showPause(muted: boolean, info?: PauseInfo): void {
    this.rememberMuted(muted);
    const cards = info && (info.stage || info.controls || info.car) ? `
      <div class="pause-info">
        <div class="pause-info-card"><b>${escapeHtml(info.stage)}</b><span>${t('pause.stage')}</span></div>
        <div class="pause-info-card"><b>${escapeHtml(info.controls)}</b><span>${t('pause.controls')}</span></div>
        <div class="pause-info-card car"><b>${escapeHtml(info.car)}</b></div>
      </div>` : '';
    this.set(`
      <div class="head-row">
        <h1>${t('pause.title')}</h1>
        ${this.topTools()}
      </div>
      ${cards}
      <div class="menu-actions vertical">
        <button class="btn primary big" data-action="resume">${t('pause.resume')}</button>
        <button class="btn danger-btn" data-action="quit">${t('pause.quit')}</button>
      </div>
    `, 'pause-panel');
  }
}
