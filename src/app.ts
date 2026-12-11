import { AudioEngine } from './core/audio';
import { getLocale, setLocale, t, type Locale } from './core/i18n';
import { Input } from './core/input';
import { randomSeed } from './core/rng';
import { loadSave, loadStats, saveSave, saveStats, type CreatedCar, type SaveData, type SavedRun, type Stats } from './core/storage';
import { generateStage } from './game/stage/generator';
import { SURFACE_PROPS } from './game/stage/surfaces';
import { createCar, stepCar } from './game/physics/car';
import { Renderer } from './game/render/renderer';
import { Hud } from './game/render/hud';
import { initialMoney, podiumBonus, stagePrize } from './game/systems/economy';
import { normalizeDifficulty, normalizeStageCount, rivalStageTimes, stageStandings, standings, type Difficulty, type StageCount, type StandingRow } from './game/rally';
import { canStart, checkBreakdown, refuelCost, repairCost } from './game/systems/damage';
import { PART_KEYS, type CarSetup, type CarState, type GameOverReason, type PartKey, type SetupKey, type StageData, type StageResult } from './game/types';
import { DEFAULT_SETUP } from './game/setup';
import { Assets } from './game/render/assets';
import { CAR_MODELS, DEFAULT_CAR_ID, carModelSpec, isCarModelId } from './game/cars';
import { fuelCapacity, normalizeSpec, type CarSpec } from './game/carSpec';
import { Ui, type CarChoice, type FinalView, type GarageOptions, type PauseInfo, type ResultView } from './ui/screens';
import { APP_VERSION } from './version';

type Phase = 'menu' | 'rallySetup' | 'garage' | 'cars' | 'countdown' | 'race' | 'result' | 'final' | 'gameover' | 'pause';

function freshParts(): CarState['parts'] {
  return { engine: 100, wheels: 100, suspension: 100, tank: 100 };
}

export class App {
  private canvas = document.getElementById('game') as HTMLCanvasElement;
  private uiRoot = document.getElementById('ui') as HTMLElement;
  private hudRoot = document.getElementById('hud') as HTMLElement;
  private pauseBtn = document.getElementById('pause-btn') as HTMLButtonElement;

  private assets = new Assets();
  private renderer = new Renderer(this.canvas, this.assets);
  private input = new Input();
  private audio = new AudioEngine();
  private hud = new Hud(this.hudRoot);
  private ui: Ui;

  private save: SaveData;
  private stats: Stats;
  private run: SavedRun | null = null;
  private stage: StageData | null = null;
  private car: CarState | null = null;
  private phase: Phase = 'menu';
  private carStepForRally = false;
  private raceTime = 0;
  private countdownTime = 0;
  private countdownStep = 0;
  private goDisplay = 0;
  private lastFrame = 0;
  private accumulator = 0;
  private lastResultView: ResultView | null = null;
  private lastFinal: FinalView | null = null;
  private lastStandings: StandingRow[] = [];
  private lastStageStandings: StandingRow[] = [];
  private gameOverStage = 0;
  private lastGameOver: GameOverReason | null = null;
  private gameOverPart: PartKey | null = null;
  private lastSplit: number | null = null;
  private lastSplitAt = 0;
  private badImage = false;

  private demoStage = generateStage(0x0dacab12, 0);
  private demoCar = createCar(this.demoStage.start, freshParts(), 100);
  private demoIndex = 0;

  constructor() {
    this.save = loadSave() ?? {
      version: 2, locale: 'es', muted: false, run: null,
      carSprite: null, carModel: DEFAULT_CAR_ID, carSpec: null, createdCars: [], invertRotation: false, steerSensitivity: 1,
    };
    if (!['es', 'en'].includes(this.save.locale)) this.save.locale = 'es';
    setLocale(this.save.locale);
    this.audio.setMuted(this.save.muted);
    this.input.setInvertRotation(this.save.invertRotation);
    this.input.setSteerSensitivity(this.save.steerSensitivity);
    this.applyCarSelection();
    this.stats = loadStats();

    this.ui = new Ui(this.uiRoot, {
      openRallySetup: () => this.showRallySetup(),
      startRally: (count, difficulty) => this.startRallyFlow(count, difficulty),
      carStepDone: () => this.enterGarage(),
      rallyCarBack: () => this.showRallySetup(),
      continueRun: () => this.continueRun(),
      openGarage: () => this.openGarage(),
      startStage: () => this.startStage(),
      nextStage: () => this.nextStage(),
      restart: () => this.showRallySetup(),
      toMenu: () => this.quit(),
      resume: () => this.resume(),
      quit: () => this.quit(),
      toggleLang: () => this.toggleLang(),
      toggleSound: () => this.toggleSound(),
      toggleInvert: () => this.toggleInvert(),
      setSteerSensitivity: (value) => this.setSteerSensitivity(value),
      updateApp: () => void this.updateApp(),
      repair: (part, amount) => this.repair(part, amount),
      refuel: (amount) => this.refuel(amount),
      setSetup: (key, value) => this.setSetup(key, value),
      selectCar: (id) => this.selectCar(id),
      createCar: (spec, dataUrl) => this.createCar(spec, dataUrl),
      updateCar: (id, spec, dataUrl) => this.updateCar(id, spec, dataUrl),
      badCar: () => { this.badImage = true; this.refreshScreen(); },
    });
    this.ui.setInvertRotation(this.save.invertRotation);
    this.ui.setSteerSensitivity(this.save.steerSensitivity);

    this.input.onUnlock(() => this.audio.unlock());
    this.pauseBtn.addEventListener('click', () => this.pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.phase === 'race') this.pause();
    });

    void this.assets.load();

    this.showMenu();
    requestAnimationFrame(this.frame);
  }

  private persistRun(): void {
    // Durante el paso de coche del asistente la partida aún no empieza: no se guarda como activa.
    if (this.carStepForRally && this.phase === 'cars') {
      saveSave(this.save);
      return;
    }
    if (this.run) {
      this.save.run = {
        ...this.run,
        parts: { ...this.run.parts },
        setup: { ...this.run.setup },
        carSpec: this.run.carSpec ? { ...this.run.carSpec } : null,
        stageCount: this.run.stageCount,
        difficulty: this.run.difficulty,
        results: this.run.results.map((r) => ({ player: r.player, rivals: [...r.rivals] })),
      };
    }
    saveSave(this.save);
  }

  private selectedCarId(): string {
    return this.run?.carModel ?? this.save.carModel ?? DEFAULT_CAR_ID;
  }

  private createdCar(id: string): CreatedCar | undefined {
    return id.startsWith('custom:') ? this.save.createdCars.find((c) => c.id === id) : undefined;
  }

  /** Sincroniza los assets con el coche seleccionado (modelo o creado). */
  private applyCarSelection(): void {
    const id = this.selectedCarId();
    const custom = this.createdCar(id);
    if (custom) void this.assets.setCustomCar(custom.image);
    else this.assets.clearCustomCar();
    this.assets.setModel(isCarModelId(id) ? id : DEFAULT_CAR_ID);
  }

  /** Spec activa: la del coche creado por el usuario o la del modelo elegido. */
  private currentSpec(): CarSpec {
    if (this.run?.carSprite && this.run.carSpec) return normalizeSpec(this.run.carSpec);
    if (!this.run && this.save.carSprite && this.save.carSpec) return normalizeSpec(this.save.carSpec);
    const id = this.selectedCarId();
    const custom = this.createdCar(id);
    if (custom) return normalizeSpec(custom.spec);
    return carModelSpec(isCarModelId(id) ? id : DEFAULT_CAR_ID);
  }

  private garageOptions(): GarageOptions {
    const choices: CarChoice[] = [
      ...CAR_MODELS.map((model) => ({
        id: model.id,
        name: t(model.nameKey),
        image: `./assets/cars/${model.file}`,
        spec: model.spec,
      })),
      ...this.save.createdCars.map((car) => ({
        id: car.id, name: car.spec.name, image: car.image, spec: car.spec,
      })),
    ];
    return {
      choices,
      selectedId: this.selectedCarId(),
      badImage: this.badImage,
      spec: this.currentSpec(),
    };
  }

  private showMenu(): void {
    this.phase = 'menu';
    this.run = null;
    this.stage = null;
    this.car = null;
    this.hud.hide();
    this.hideRaceControls();
    this.audio.silenceEngine();
    this.ui.showMenu(!!this.save.run, this.audio.isMuted());
  }

  /** Pantalla inicial: se elige cuántas etapas tendrá el rally (0 = sin fin). */
  private showRallySetup(): void {
    this.phase = 'rallySetup';
    this.carStepForRally = false;
    this.run = null;
    this.stage = null;
    this.car = null;
    this.hud.hide();
    this.hideRaceControls();
    this.audio.silenceEngine();
    this.ui.showRallySetup(this.audio.isMuted());
  }

  /** Asistente de inicio: etapas → coche → taller de la etapa. */
  private startRallyFlow(count: StageCount, difficulty: Difficulty): void {
    this.stats.runs += 1;
    saveStats(this.stats);
    this.newRun(count, difficulty);
  }

  /** Paso de coche del asistente: reutiliza el gestor completo del menú. */
  private showRallyCars(): void {
    this.carStepForRally = true;
    this.phase = 'cars';
    this.hud.hide();
    this.hideRaceControls();
    this.audio.silenceEngine();
    this.ui.showCarManager(this.garageOptions(), true);
  }

  private newRun(count: StageCount = 0, difficulty: Difficulty = 'normal'): void {
    this.run = {
      seed: randomSeed(), stageNumber: 1,
      money: initialMoney(), parts: freshParts(), fuel: 100,
      setup: { ...DEFAULT_SETUP }, carSprite: this.save.carSprite,
      carModel: this.save.carModel,
      carSpec: this.save.carSpec ? { ...this.save.carSpec } : null,
      stageCount: normalizeStageCount(count), difficulty: normalizeDifficulty(difficulty), results: [],
    };
    this.badImage = false;
    this.applyCarSelection();
    this.showRallyCars();
  }

  private continueRun(): void {
    if (!this.save.run) return;
    this.run = {
      ...this.save.run,
      parts: { ...this.save.run.parts },
      setup: { ...this.save.run.setup },
      carSpec: this.save.run.carSpec ? { ...this.save.run.carSpec } : null,
      stageCount: normalizeStageCount(this.save.run.stageCount),
      difficulty: normalizeDifficulty(this.save.run.difficulty),
      results: (this.save.run.results ?? []).map((r) => ({ player: r.player, rivals: [...r.rivals] })),
    };
    this.applyCarSelection();
    this.enterGarage();
  }

  /** Garaje del menú: ver, crear y editar coches sin partida en curso. */
  private openGarage(): void {
    this.carStepForRally = false;
    this.phase = 'cars';
    this.hud.hide();
    this.hideRaceControls();
    this.audio.silenceEngine();
    this.ui.showCarManager(this.garageOptions());
  }

  private enterGarage(): void {
    if (!this.run) return;
    this.applyCarSelection();
    this.carStepForRally = false;
    this.phase = 'garage';
    this.clampFuel();
    this.persistRun();
    this.hud.hide();
    this.hideRaceControls();
    this.audio.silenceEngine();
    this.ui.showGarage(this.run, this.run.stageNumber, this.audio.isMuted(), this.garageOptions(), this.run.stageCount);
  }

  private startStage(): void {
    if (!this.run || !canStart(this.run)) return;
    const seed = (this.run.seed + Math.imul(this.run.stageNumber, 0x9e3779b9)) >>> 0;
    this.stage = generateStage(seed, this.run.stageNumber);
    this.car = createCar(this.stage.start, this.run.parts, this.run.fuel);
    this.raceTime = 0;
    this.accumulator = 0;
    this.lastSplit = null;
    this.lastSplitAt = 0;
    this.countdownTime = 3;
    this.countdownStep = 0;
    this.goDisplay = 0;
    this.renderer.reset(this.car);
    this.hud.refreshTexts();
    this.hud.show();
    this.updateHud(0);
    this.hud.countdown('3', 'red');
    this.ui.hide();
    this.phase = 'countdown';
    this.hideRaceControls();
    this.audio.unlock();
    this.audio.beep();
  }

  private finishStage(): void {
    if (!this.stage || !this.car || !this.run) return;
    const result: StageResult = {
      time: this.raceTime,
      checkpoints: this.car.checkpointIndex,
      totalCheckpoints: this.stage.checkpoints.length,
      distance: this.car.distance,
      prize: 0,
    };
    result.prize = stagePrize(result, this.stage.parTime);
    this.run.money += result.prize;
    this.run.results.push({
      player: result.time,
      rivals: rivalStageTimes(this.stage.seed, this.stage.parTime, this.run.difficulty),
    });
    this.stats.stagesCompleted += 1;
    this.stats.totalDistance += result.distance;
    this.stats.totalEarned += result.prize;
    this.stats.bestTime = this.stats.bestTime === null ? result.time : Math.min(this.stats.bestTime, result.time);
    saveStats(this.stats);
    this.persistRun();
    this.audio.finish();
    this.audio.silenceEngine();
    this.phase = 'result';
    this.lastStandings = standings(this.run.results);
    this.lastStageStandings = stageStandings(this.run.results);
    this.lastResultView = {
      result,
      money: this.run.money,
      muted: this.audio.isMuted(),
      stageNumber: this.run.stageNumber,
      rows: this.lastStandings,
      stageRows: this.lastStageStandings,
      lastStage: this.isLastStage(),
    };
    this.hud.hide();
    this.hideRaceControls();
    this.ui.showResult(this.lastResultView);
  }

  private isLastStage(): boolean {
    return !!this.run && this.run.stageCount > 0 && this.run.stageNumber >= this.run.stageCount;
  }

  private nextStage(): void {
    if (!this.run) return;
    if (this.isLastStage()) { this.finishRally(); return; }
    this.run.stageNumber += 1;
    this.enterGarage();
  }

  /** Cierra un rally de etapas definidas: premio de podio y clasificación final. */
  private finishRally(): void {
    if (!this.run) return;
    const rows = standings(this.run.results);
    const stageRows = stageStandings(this.run.results);
    const stageNumber = this.run.stageNumber;
    const player = rows.find((row) => row.player);
    if (!player) return;
    const bonus = podiumBonus(player.position);
    this.run.money += bonus;
    this.stats.totalEarned += bonus;
    saveStats(this.stats);
    this.lastStandings = rows;
    this.lastStageStandings = stageRows;
    this.lastFinal = {
      stageNumber,
      rows,
      stageRows,
      position: player.position,
      total: player.total,
      gap: player.gap,
      bonus,
      stages: this.run.results.length,
      money: this.run.money,
      muted: this.audio.isMuted(),
    };
    this.save.run = null;
    saveSave(this.save);
    this.phase = 'final';
    this.run = null;
    this.hud.hide();
    this.hideRaceControls();
    this.audio.silenceEngine();
    this.ui.showFinal(this.lastFinal);
  }

  private gameOver(reason: GameOverReason): void {
    this.audio.fail();
    this.audio.silenceEngine();
    const completed = this.run?.results ?? [];
    this.lastStandings = completed.length ? standings(completed) : [];
    this.lastStageStandings = completed.length ? stageStandings(completed) : [];
    this.gameOverStage = this.run?.stageNumber ?? 0;
    this.save.run = null;
    saveSave(this.save);
    this.phase = 'gameover';
    this.run = null;
    this.lastGameOver = reason;
    this.gameOverPart = reason === 'broken'
      ? PART_KEYS.find((key) => (this.car?.parts[key] ?? 100) <= 0) ?? null
      : null;
    this.hud.hide();
    this.hideRaceControls();
    this.ui.showGameOver(reason, this.stats, this.audio.isMuted(), this.lastStandings, this.lastStageStandings, this.gameOverStage, this.gameOverPart);
  }

  private pause(): void {
    if (this.phase !== 'race') return;
    this.phase = 'pause';
    this.audio.silenceEngine();
    this.ui.showPause(this.audio.isMuted(), this.pauseInfo());
  }

  private pauseInfo(): PauseInfo {
    if (!this.stage || !this.car) return { stage: '', controls: '', car: '' };
    const total = this.run?.stageCount ?? 0;
    return {
      stage: total > 0 ? `${this.stage.stageNumber}/${total}` : String(this.stage.stageNumber),
      controls: `${this.car.checkpointIndex}/${this.stage.checkpoints.length}`,
      car: this.currentSpec().name,
    };
  }

  private resume(): void {
    if (this.phase !== 'pause') return;
    this.ui.hide();
    this.phase = 'race';
  }

  private quit(): void {
    this.persistRun();
    this.showMenu();
  }

  private hideRaceControls(): void {
    this.pauseBtn.classList.add('hidden');
  }

  private repair(part: PartKey, amount: number): void {
    if (!this.run || !PART_KEYS.includes(part)) return;
    const from = this.run.parts[part];
    const to = Math.min(100, from + amount);
    const cost = repairCost(part, from, to);
    if (cost <= 0 || cost > this.run.money) return;
    this.run.money -= cost;
    this.stats.totalSpent += cost;
    this.run.parts[part] = to;
    saveStats(this.stats);
    this.persistRun();
    this.audio.click();
    this.ui.showGarage(this.run, this.run.stageNumber, this.audio.isMuted(), this.garageOptions(), this.run.stageCount);
  }

  private refuel(amount: number): void {
    if (!this.run) return;
    const from = this.run.fuel;
    const capacity = fuelCapacity(this.run.setup, this.currentSpec());
    const to = Math.min(capacity, from + (amount >= 100 ? capacity : amount));
    const cost = refuelCost(from, to);
    if (cost <= 0 || cost > this.run.money) return;
    this.run.money -= cost;
    this.stats.totalSpent += cost;
    this.run.fuel = to;
    saveStats(this.stats);
    this.persistRun();
    this.audio.click();
    this.ui.showGarage(this.run, this.run.stageNumber, this.audio.isMuted(), this.garageOptions(), this.run.stageCount);
  }

  private setSetup(key: SetupKey, value: string): void {
    if (!this.run) return;
    this.run.setup = { ...this.run.setup, [key]: value } as CarSetup;
    this.run.fuel = Math.min(this.run.fuel, fuelCapacity(this.run.setup, this.currentSpec()));
    this.persistRun();
    this.audio.click();
    this.refreshScreen();
  }

  /** Crea un coche, lo añade a la lista y lo selecciona. */
  private async createCar(spec: CarSpec, dataUrl: string): Promise<void> {
    const ok = await this.assets.setCustomCar(dataUrl);
    if (!ok) { this.badImage = true; this.refreshScreen(); return; }
    const size = this.assets.getCarSize();
    const full = normalizeSpec({
      ...spec,
      length: Math.max(size.width, size.height),
      width: Math.min(size.width, size.height),
    });
    const created: CreatedCar = { id: `custom:${Date.now().toString(36)}`, spec: full, image: dataUrl };
    this.save.createdCars.push(created);
    this.save.carModel = created.id;
    this.save.carSprite = dataUrl;
    this.save.carSpec = full;
    if (this.run) {
      this.run.carModel = created.id;
      this.run.carSprite = dataUrl;
      this.run.carSpec = full;
    }
    this.badImage = false;
    this.applyCarSelection();
    this.clampFuel();
    this.persistRun();
    this.audio.click();
    this.refreshScreen();
  }

  /** Actualiza un coche creado; si está seleccionado, se aplica al instante. */
  private async updateCar(id: string, spec: CarSpec, dataUrl: string): Promise<void> {
    const car = this.save.createdCars.find((c) => c.id === id);
    if (!car) return;
    const ok = await this.assets.setCustomCar(dataUrl);
    if (!ok) { this.badImage = true; this.refreshScreen(); return; }
    const size = this.assets.getCarSize();
    car.spec = normalizeSpec({
      ...spec, length: Math.max(size.width, size.height), width: Math.min(size.width, size.height),
    });
    car.image = dataUrl;
    if (this.save.carModel === id) {
      this.save.carSprite = dataUrl;
      this.save.carSpec = { ...car.spec };
    }
    if (this.run?.carModel === id) {
      this.run.carSprite = dataUrl;
      this.run.carSpec = { ...car.spec };
    }
    this.badImage = false;
    this.applyCarSelection();
    this.clampFuel();
    this.persistRun();
    this.audio.click();
    this.refreshScreen();
  }

  private clampFuel(): void {
    if (!this.run) return;
    this.run.fuel = Math.min(this.run.fuel, fuelCapacity(this.run.setup, this.currentSpec()));
  }

  private selectCar(id: string): void {
    const custom = this.createdCar(id);
    if (!custom && !isCarModelId(id)) return;
    this.save.carModel = id;
    this.save.carSprite = custom?.image ?? null;
    this.save.carSpec = custom ? { ...custom.spec } : null;
    if (this.run) {
      this.run.carModel = id;
      this.run.carSprite = custom?.image ?? null;
      this.run.carSpec = custom ? { ...custom.spec } : null;
    }
    this.applyCarSelection();
    this.badImage = false;
    this.clampFuel();
    this.persistRun();
    this.audio.click();
    this.refreshScreen();
  }

  private toggleLang(): void {
    this.save.locale = (getLocale() === 'es' ? 'en' : 'es') as Locale;
    setLocale(this.save.locale);
    saveSave(this.save);
    this.audio.click();
    this.refreshScreen();
  }

  private toggleSound(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.save.muted = this.audio.isMuted();
    if (this.lastResultView) this.lastResultView.muted = this.save.muted;
    if (this.lastFinal) this.lastFinal.muted = this.save.muted;
    saveSave(this.save);
    this.audio.unlock();
    this.audio.click();
    this.refreshScreen();
  }

  private toggleInvert(): void {
    this.save.invertRotation = !this.save.invertRotation;
    this.input.setInvertRotation(this.save.invertRotation);
    this.ui.setInvertRotation(this.save.invertRotation);
    saveSave(this.save);
    this.audio.click();
    this.refreshScreen();
  }

  private setSteerSensitivity(value: number): void {
    this.save.steerSensitivity = Math.max(0.5, Math.min(1.5, value));
    this.input.setSteerSensitivity(this.save.steerSensitivity);
    this.ui.setSteerSensitivity(this.save.steerSensitivity);
    saveSave(this.save);
  }

  /** Comprueba la última release y refresha el service worker de la PWA. */
  private async updateApp(): Promise<void> {
    this.audio.click();
    this.ui.setUpdateStatus(t('update.checking'));
    try {
      const res = await fetch('https://api.github.com/repos/tomascornelles/dunas-de-sal/releases/latest');
      if (res.ok) {
        const latest = String((await res.json() as { tag_name?: string }).tag_name ?? '').replace(/^v/, '');
        if (latest && latest !== APP_VERSION) {
          this.ui.setUpdateStatus(`${t('update.available')} ${latest}`);
          return;
        }
      }
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.update();
      this.ui.setUpdateStatus(t('update.ok'));
    } catch {
      this.ui.setUpdateStatus(t('update.error'));
    }
  }

  private refreshScreen(): void {
    switch (this.phase) {
      case 'menu': this.ui.showMenu(!!this.save.run, this.audio.isMuted()); break;
      case 'rallySetup': this.ui.showRallySetup(this.audio.isMuted()); break;
      case 'garage': if (this.run) this.ui.showGarage(this.run, this.run.stageNumber, this.audio.isMuted(), this.garageOptions(), this.run.stageCount); break;
      case 'cars': this.ui.showCarManager(this.garageOptions(), this.carStepForRally); break;
      case 'pause': this.ui.showPause(this.audio.isMuted(), this.pauseInfo()); break;
      case 'race':
        this.hud.refreshTexts();
        break;
      case 'result':
        if (this.lastResultView) this.ui.showResult(this.lastResultView);
        break;
      case 'final':
        if (this.lastFinal) this.ui.showFinal(this.lastFinal);
        break;
      case 'gameover':
        if (this.lastGameOver) this.ui.showGameOver(this.lastGameOver, this.stats, this.audio.isMuted(), this.lastStandings, this.lastStageStandings, this.gameOverStage, this.gameOverPart);
        break;
      default: break;
    }
  }

  private step(dt: number): void {
    if (!this.car || !this.stage) return;
    const input = this.input.get();
    const previousGear = this.car.gear;
    const res = stepCar(this.car, this.stage, input, dt, this.run?.setup ?? DEFAULT_SETUP, this.currentSpec(), this.assets.getCarMask());
    if (this.car.gear !== previousGear) this.audio.shift(this.car.gear > previousGear);
    this.raceTime += dt;

    if (res.collision > 0.3) this.audio.crash();
    this.audio.setEngine(this.car.speed, input.gas, SURFACE_PROPS[res.surface].rough);

    const cp = this.stage.checkpoints[this.car.checkpointIndex];
    if (cp) {
      const dist = Math.hypot(this.car.x - cp.x, this.car.y - cp.y);
      const side = Math.abs((this.car.x - cp.x) * -cp.ty + (this.car.y - cp.y) * cp.tx);
      const along = (this.car.x - cp.x) * cp.tx + (this.car.y - cp.y) * cp.ty;
      const reached = cp.finish ? side < cp.r * 0.85 && Math.abs(along) < cp.r * 0.5 : dist < cp.r;
      if (reached) {
        this.car.checkpointIndex += 1;
        this.lastSplit = this.raceTime - this.lastSplitAt;
        this.lastSplitAt = this.raceTime;
        this.audio.checkpoint();
        if (cp.finish) {
          this.hud.toast(t('result.title'));
          this.finishStage();
          return;
        }
        this.hud.toast(t('hud.cp', { done: this.car.checkpointIndex, total: this.stage.checkpoints.length }));
      }
    }

    const breakdown = checkBreakdown(this.car);
    if (breakdown) this.gameOver(breakdown);
  }

  private updateHud(dt: number): void {
    if (!this.car || !this.stage) return;
    this.hud.update(
      this.car, this.stage, this.raceTime, dt, this.lastSplit,
      this.run?.setup ?? DEFAULT_SETUP, this.currentSpec(), this.run?.stageCount ?? 0,
    );
  }

  private updateDemo(dt: number): void {
    const path = this.demoStage.path;
    this.demoIndex = (this.demoIndex + dt * 1.6) % (path.length - 1);
    const i = Math.floor(this.demoIndex);
    const f = this.demoIndex - i;
    const a = path[i];
    const b = path[Math.min(path.length - 1, i + 1)];
    this.demoCar.x = a.x + (b.x - a.x) * f;
    this.demoCar.y = a.y + (b.y - a.y) * f;
    // El rumbo se interpola: al cambiar de tramo el coche gira suavemente, sin saltos.
    const target = Math.atan2(b.y - a.y, b.x - a.x);
    const delta = Math.atan2(Math.sin(target - this.demoCar.angle), Math.cos(target - this.demoCar.angle));
    this.demoCar.angle += delta * Math.min(1, dt * 5);
    this.demoCar.moveAngle = this.demoCar.angle;
    this.demoCar.speed = 90;
    // Sin atlas cargados, dibujar generaría teselas de reserva y bloquearía el inicio.
    if (!this.assets.ready) return;
    this.renderer.follow(this.demoCar, dt);
    this.renderer.render(this.demoStage, this.demoCar);
  }

  private frame = (now: number): void => {
    const rawDt = this.lastFrame ? (now - this.lastFrame) / 1000 : 0;
    const dt = Math.min(0.1, Math.max(0, rawDt));
    this.lastFrame = now;
    this.input.setTouchEnabled(this.phase === 'race');

    if (this.phase === 'countdown' && this.car && this.stage) {
      this.countdownTime -= dt;
      const remaining = Math.ceil(Math.max(0, this.countdownTime));
      if (remaining > 0) {
        if (remaining !== this.countdownStep) {
          this.countdownStep = remaining;
          this.hud.countdown(String(remaining), remaining === 3 ? 'red' : 'amber');
          this.audio.beep(remaining === 1);
        }
      } else {
        this.phase = 'race';
        this.input.consumePause();
        this.goDisplay = 0.8;
        this.hud.countdown(t('hud.go'), 'green');
        this.pauseBtn.classList.remove('hidden');
        this.audio.go();
      }
      this.updateHud(dt);
      this.renderer.render(this.stage, this.car);
    } else if (this.phase === 'race' && this.car && this.stage) {
      if (this.input.consumePause()) this.pause();
      if (this.phase === 'race') {
        this.accumulator += dt;
        let steps = 0;
        while (this.accumulator >= 1 / 60 && steps++ < 6) {
          this.step(1 / 60);
          this.accumulator -= 1 / 60;
          if (this.phase !== 'race') break;
        }
        if (this.phase === 'race') {
          if (this.goDisplay > 0) {
            this.goDisplay -= dt;
            if (this.goDisplay <= 0) this.hud.countdown(null);
          }
          this.renderer.follow(this.car, dt);
          this.renderer.updateParticles(this.stage, this.car, dt);
          this.renderer.render(this.stage, this.car);
          this.updateHud(dt);
        }
      }
    } else if ((this.phase === 'pause' || this.phase === 'result' || this.phase === 'final' || this.phase === 'gameover') && this.car && this.stage) {
      if (this.phase === 'pause' && this.input.consumePause()) this.resume();
      this.renderer.render(this.stage, this.car);
    } else {
      this.updateDemo(dt);
    }

    requestAnimationFrame(this.frame);
  };
}
