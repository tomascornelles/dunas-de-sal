import { SCALES, carIdFromName, KMH_PER_PX } from './config.js';
import { loadAssets, loadCarImages, loadFolderCars } from './assets.js';
import { createInput } from './input.js';
import { createVehicle, updateVehicle } from './vehicle.js';
import { createWorld, createCamera, updateCamera, resolveCollisions, isOnRoad } from './world.js';
import { createStage, updateStage } from './stage.js';
import { createAudio } from './audio.js';
import { stageTimes, RIVALS } from './rivals.js';
import { createParticles, updateParticles } from './particles.js';
import { render } from './render.js';
import { renderDevMap } from './devmap.js';
import { showHud, hideHud, updateHud } from './hud.js';
import { stageSeed } from './rng.js';
import { resizeViewport, viewport } from './viewport.js';
import {
  saveRun, getActiveRun, saveStageState, getStageState,
  saveRecord, getRecord, getRecords, getSetting, setSetting,
  getAllAssets, saveAsset,
} from './storage.js';
import * as ui from './ui.js';

const COSTS = { fuel: 40, repair: 40, fuelKit: 70, repairKit: 70 };
const randomSeed = () => Math.floor(Math.random() * 0x7FFFFFFF);

function currentStageSeed() {
  return run.stageSeeds?.[run.stageIndex] ?? stageSeed(run.seedBase, run.stageIndex);
}

function buildStageWorlds() {
  stageWorlds = Array.from({ length: run.routeLength }, (_, index) => {
    const seed = run.stageSeeds?.[index] ?? stageSeed(run.seedBase, index);
    const stageWorld = createWorld(seed, index);
    stageWorld.dropsEnabled = dropsEnabled;
    return stageWorld;
  });
}

function toggleDrops() {
  dropsEnabled = !dropsEnabled;
  if (world) world.dropsEnabled = dropsEnabled;
  for (const stageWorld of stageWorlds) stageWorld.dropsEnabled = dropsEnabled;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const savedScale = await getSetting('pixelScale');
const initialScale = SCALES.includes(savedScale?.value) ? savedScale.value : 3;
resizeViewport(canvas, initialScale);
window.addEventListener('resize', () => resizeViewport(canvas));

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(console.error);
  });
}

const audio = createAudio();
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

const savedAudio = await getSetting('audioEnabled');
if (savedAudio && savedAudio.value === false) audio.setEnabled(false);
const savedVolume = await getSetting('volume');
if (typeof savedVolume?.value === 'number') audio.setVolume(savedVolume.value);

let assets = await loadAssets();
let cars = [];
let uploadedRecords = [];
let carNames = (await getSetting('carNames'))?.value || {};

async function refreshCars() {
  uploadedRecords = (await getAllAssets()).filter((record) => record.id.startsWith('car-'));
  const folder = await loadFolderCars();
  const uploaded = uploadedRecords.map((record) => ({
    id: record.id.slice(4),
    name: (record.name || record.id.slice(4)).replace(/\.[^.]+$/, ''),
    uploaded: true,
  }));
  cars = [...folder.cars, ...uploaded.filter((car) => !folder.cars.some((item) => item.id === car.id))];
  for (const car of cars) {
    if (carNames[car.id]) car.name = carNames[car.id];
  }
  assets.cars = { ...folder.images, ...await loadCarImages(uploadedRecords) };
}
await refreshCars();

const savedInvert = await getSetting('invertSteer');
const input = createInput(canvas, savedInvert?.value === true);
const savedDrops = await getSetting('drops');
let dropsEnabled = savedDrops?.value !== false;

let run = null;
let stageWorlds = [];
let world = null;
let stage = null;
let vehicle = null;
let camera = null;
let mode = 'menu';
let paused = false;
let stageResolved = false;
let saveAccumulator = 0;
let devOrigin = 'menu';
let fps = 0;
let fpsFrames = 0;
let fpsSeconds = 0;
const particles = createParticles();
let lastResults = { stageResults: [], standings: [] };

function makeStageState() {
  return {
    runId: run.id,
    stageIndex: run.stageIndex,
    seed: world.seed,
    elapsed: stage.elapsed,
    fuel: stage.fuel,
    wear: stage.wear,
    checkpointIndex: stage.checkpointIndex,
    x: vehicle.x,
    y: vehicle.y,
    angle: vehicle.angle,
    speed: vehicle.speed,
    pickups: world.pickups.map((pickup) => pickup.collected),
    checkpoints: world.checkpoints.map((checkpoint) => checkpoint.passed),
  };
}

async function persist() {
  if (!run || !stage || !world || !vehicle) return;
  try {
    await Promise.all([saveRun(run), saveStageState(makeStageState())]);
  } catch (error) {
    console.error('No se pudo guardar la partida', error);
  }
}

function startStage(saved = null) {
  world = stageWorlds[run.stageIndex] || createWorld(currentStageSeed(), run.stageIndex);
  world.dropsEnabled = dropsEnabled;
  stage = createStage(run.stageIndex + 1, run.routeLength, saved);
  vehicle = createVehicle(run.carId, saved && !saved.fresh ? saved.angle : world.startAngle);

  if (saved) {
    world.pickups.forEach((pickup, i) => {
      pickup.collected = saved.fresh ? false : Boolean(saved.pickups?.[i]);
    });
    world.checkpoints.forEach((checkpoint, i) => {
      checkpoint.passed = saved.fresh ? false : Boolean(saved.checkpoints?.[i]);
    });
    vehicle.x = saved.fresh ? world.start.x : saved.x;
    vehicle.y = saved.fresh ? world.start.y : saved.y;
    vehicle.speed = saved.fresh ? 0 : saved.speed ?? 0;
  } else {
    vehicle.x = world.start.x;
    vehicle.y = world.start.y;
  }

  run.stageEntry = { fuel: stage.fuel, wear: stage.wear };
  stage.kits = run.kits;
  stage.credits = run.credits;
  camera = createCamera(world);
  mode = 'playing';
  paused = false;
  stageResolved = false;
  saveAccumulator = 0;
  particles.length = 0;
  input.clear();
  ui.hide();
  showHud();
  audio.setActive(true);
  persist();
}

async function showMenu() {
  mode = 'menu';
  paused = false;
  run = null;
  stageWorlds = [];
  world = null;
  stage = null;
  vehicle = null;
  camera = null;
  ui.hide();
  hideHud();
  audio.setActive(false);
  ctx.fillStyle = '#1A1410';
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  const hasSave = Boolean(await getActiveRun());
  ui.showMenu({
    hasSave,
    onNew: showRouteSelection,
    onContinue: continueRun,
    onRecords: showRecordsScreen,
    onGarage: showGarageScreen,
    onOptions: showOptionsScreen,
    onDev: () => {
      devOrigin = 'menu';
      showDevScreen();
    },
  });
}

function showRouteSelection() {
  mode = 'route';
  ui.showRouteSelector(showCarSelection, showMenu);
}

function showCarSelection(routeLength) {
  mode = 'car';
  ui.showCarSelector(cars, assets.cars, (car) => startNewRun(routeLength, car), showRouteSelection);
}

async function startNewRun(routeLength, car) {
  run = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    routeLength,
    carId: car.id,
    stageIndex: 0,
    seedBase: randomSeed(),
    stageSeeds: Array.from({ length: routeLength }, randomSeed),
    status: 'active',
    startedAt: Date.now(),
    totalTimeMs: 0,
    credits: 0,
    kits: { fuel: 0, repair: 0 },
    rivalTotals: Object.fromEntries(RIVALS.map((rival) => [rival.id, 0])),
  };
  await saveRun(run);
  buildStageWorlds();
  startStage();
}

async function continueRun() {
  const found = await getActiveRun();
  if (!found) {
    showMenu();
    return;
  }
  run = found;
  run.carId ??= cars[0]?.id;
  run.credits ??= 0;
  run.kits ??= { fuel: 0, repair: 0 };
  run.rivalTotals ??= Object.fromEntries(RIVALS.map((rival) => [rival.id, 0]));
  const saved = await getStageState(run.id, run.stageIndex);
  run.stageSeeds ??= [];
  for (let index = 0; index < run.routeLength; index += 1) {
    if (run.stageSeeds[index] == null) {
      run.stageSeeds[index] = index === run.stageIndex && saved?.seed ? saved.seed : randomSeed();
    }
  }
  buildStageWorlds();
  startStage(saved);
}

async function showRecordsScreen() {
  mode = 'records';
  const names = Object.fromEntries(cars.map((car) => [car.id, car.name]));
  ui.showRecords(await getRecords(), names, showMenu);
}

async function showGarageScreen() {
  mode = 'garage';
  ui.hide();
  ui.showGarage(cars, carNames, assets.cars, async (id, value) => {
    if (!value) return;
    carNames[id] = value;
    await setSetting('carNames', carNames);
    await refreshCars();
    showGarageScreen();
  }, async (file) => {
    if (!file) return;
    const name = file.name.replace(/\.[^.]+$/, '');
    const id = carIdFromName(name);
    await saveAsset({ id: `car-${id}`, blob: file, name: file.name, addedAt: Date.now() });
    await refreshCars();
    showGarageScreen();
  }, showMenu);
}

function showOptionsScreen() {
  mode = 'options';
  ui.showOptions({
    scale: viewport.scale,
    audioEnabled: audio.isEnabled(),
    volume: audio.getVolume(),
    dropsEnabled,
    onToggleDrops: async () => {
      toggleDrops();
      await setSetting('drops', dropsEnabled);
      showOptionsScreen();
    },
    onScale: async (value) => {
      resizeViewport(canvas, value);
      await setSetting('pixelScale', value);
      showOptionsScreen();
    },
    onToggleAudio: async () => {
      const enabled = !audio.isEnabled();
      audio.setEnabled(enabled);
      await setSetting('audioEnabled', enabled);
      showOptionsScreen();
    },
    onVolume: async (value) => {
      audio.setVolume(Math.max(0, Math.min(1, value)));
      await setSetting('volume', audio.getVolume());
      showOptionsScreen();
    },
    onBack: showMenu,
  });
}

function buildStandings(playerTimeMs) {
  return [
    ...RIVALS.map((rival) => ({
      name: rival.name,
      timeMs: run.rivalTotals[rival.id] ?? 0,
      isPlayer: false,
    })),
    { name: 'TÚ', timeMs: playerTimeMs, isPlayer: true },
  ].sort((a, b) => a.timeMs - b.timeMs);
}

function showWorkshopScreen(earned = 0, bonus = 0, stageResults, standings) {
  if (stageResults) lastResults.stageResults = stageResults;
  if (standings) lastResults.standings = standings;
  mode = 'workshop';
  ui.showWorkshop({
    stageNumber: stage.stageNumber,
    elapsed: stage.elapsed,
    checkpointIndex: stage.checkpointIndex,
    fuel: stage.fuel,
    wear: stage.wear,
    credits: run.credits,
    kits: run.kits,
    costs: COSTS,
    earned,
    bonus,
    stageResults: lastResults.stageResults,
    standings: lastResults.standings,
    onBuyFuel: () => buy('fuel'),
    onBuyRepair: () => buy('repair'),
    onBuyFuelKit: () => buy('fuelKit'),
    onBuyRepairKit: () => buy('repairKit'),
    onNext: advanceStage,
    onMenu: showMenu,
  });
}

async function buy(kind) {
  const cost = COSTS[kind];
  if (run.credits < cost) return;
  run.credits -= cost;
  if (kind === 'fuel') stage.fuel = Math.min(100, stage.fuel + 25);
  else if (kind === 'repair') stage.wear = Math.max(0, stage.wear - 25);
  else if (kind === 'fuelKit') run.kits.fuel += 1;
  else if (kind === 'repairKit') run.kits.repair += 1;

  audio.play('pickup');
  await saveRun(run);
  await persist();
  showWorkshopScreen();
}

async function onStageEnd() {
  stageResolved = true;

  if (stage.status === 'won') {
    const playerTimeMs = Math.round(stage.elapsed * 1000);
    run.totalTimeMs += playerTimeMs;

    const rivalsStage = stageTimes(world.seed, run.stageIndex);
    for (const rival of rivalsStage) {
      run.rivalTotals[rival.id] = (run.rivalTotals[rival.id] ?? 0) + rival.timeMs;
    }
    const stageResults = [
      ...rivalsStage,
      { name: 'TÚ', timeMs: playerTimeMs, isPlayer: true },
    ].sort((a, b) => a.timeMs - b.timeMs);
    const position = stageResults.findIndex((row) => row.isPlayer) + 1;
    const bonus = Math.max(10, (11 - position) * 12);
    run.credits += bonus;

    if (run.stageIndex + 1 >= run.routeLength) {
      run.status = 'complete';
      await saveRun(run);
      const id = `${run.routeLength}-${run.carId}`;
      const previous = await getRecord(id);
      const isRecord = !previous || run.totalTimeMs < previous.bestTimeMs;
      if (isRecord) {
        await saveRecord({
          id,
          routeLength: run.routeLength,
          vehicleId: run.carId,
          bestTimeMs: run.totalTimeMs,
          date: Date.now(),
        });
      }
      mode = 'complete';
      ui.showRunComplete({
        routeLength: run.routeLength,
        vehicleName: cars.find((car) => car.id === run.carId)?.name || run.carId,
        totalTimeMs: run.totalTimeMs,
        isRecord,
        standings: buildStandings(run.totalTimeMs),
        onMenu: showMenu,
      });
    } else {
      const earned = 30 + stage.checkpointIndex * 10
        + Math.max(0, Math.round(180 - stage.elapsed));
      run.credits += earned;
      await saveRun(run);
      showWorkshopScreen(earned, bonus, stageResults, buildStandings(run.totalTimeMs));
    }
  } else {
    run.status = 'failed';
    await saveRun(run);
    mode = 'gameover';
    ui.showGameOver({
      stageNumber: stage.stageNumber,
      reason: stage.reason,
      elapsed: stage.elapsed,
      onRetry: retryStage,
      onMenu: showMenu,
    });
  }

  await persist();
}

async function advanceStage() {
  run.stageIndex += 1;
  run.status = 'active';
  await saveRun(run);
  startStage({ fuel: stage.fuel, wear: stage.wear, elapsed: 0, checkpointIndex: 0, fresh: true });
}

async function retryStage() {
  run.status = 'active';
  await saveRun(run);
  const entry = run.stageEntry || { fuel: 100, wear: 0 };
  startStage({ ...entry, elapsed: 0, checkpointIndex: 0, fresh: true });
}

function showPauseScreen() {
  mode = 'playing';
  paused = true;
  input.clear();
  audio.setActive(false);
  ui.showPause({
    inverted: input.isInverted(),
    audioEnabled: audio.isEnabled(),
    volume: audio.getVolume(),
    scale: viewport.scale,
    dropsEnabled,
    onToggleDrops: async () => {
      toggleDrops();
      await setSetting('drops', dropsEnabled);
      showPauseScreen();
    },
    onToggleInvert: async () => {
      const value = !input.isInverted();
      input.setInverted(value);
      await setSetting('invertSteer', value);
      showPauseScreen();
    },
    onToggleAudio: async () => {
      const enabled = !audio.isEnabled();
      audio.setEnabled(enabled);
      await setSetting('audioEnabled', enabled);
      showPauseScreen();
    },
    onVolume: async (value) => {
      audio.setVolume(Math.max(0, Math.min(1, value)));
      await setSetting('volume', audio.getVolume());
      showPauseScreen();
    },
    onScale: async (value) => {
      resizeViewport(canvas, value);
      await setSetting('pixelScale', value);
      showPauseScreen();
    },
    onResume: togglePause,
    onRestart: retryStage,
    onMenu: showMenu,
    onDev: () => {
      devOrigin = 'pause';
      showDevScreen();
    },
  });
}

function togglePause() {
  if (mode !== 'playing') return;
  if (paused) {
    paused = false;
    input.clear();
    audio.setActive(true);
    ui.hide();
  } else {
    showPauseScreen();
  }
}

function devInfo() {
  return {
    seed: world?.seed ?? run?.stageSeeds?.[run.stageIndex] ?? 0,
    stage: stage?.stageNumber ?? 0,
    routeLength: run?.routeLength ?? 0,
    x: vehicle?.x ?? 0,
    y: vehicle?.y ?? 0,
    angle: ((vehicle?.angle ?? 0) * 180 / Math.PI) % 360,
    speed: Math.round(Math.abs(vehicle?.speed ?? 0) * KMH_PER_PX),
    cp: stage?.checkpointIndex ?? 0,
    onRoad: Boolean(world && vehicle && isOnRoad(world, vehicle.x, vehicle.y)),
    fuel: Math.round(stage?.fuel ?? 0),
    wear: Math.round(stage?.wear ?? 0),
    fps,
  };
}

function devBack() {
  if (devOrigin === 'pause' && world && stage && vehicle) showPauseScreen();
  else showMenu();
}

function showDevScreen() {
  paused = true;
  input.clear();
  audio.setActive(false);
  mode = 'dev';
  if (devOrigin === 'pause' && world && stage && vehicle) showHud();
  ui.showDev({
    info: devInfo(),
    active: Boolean(world && stage && vehicle),
    onMap: () => {
      ui.hide();
      hideHud();
      paused = true;
      mode = 'devmap';
    },
    onRefill: () => {
      if (!stage) return;
      stage.fuel = 100;
      stage.wear = 0;
      persist();
      showDevScreen();
    },
    onTeleportCp: () => {
      if (!world || !stage || !vehicle) return;
      const checkpoint = world.checkpoints[stage.checkpointIndex];
      if (checkpoint) {
        vehicle.x = checkpoint.x;
        vehicle.y = checkpoint.y;
        vehicle.speed = 0;
      }
      updateCamera(camera, vehicle);
      persist();
      showDevScreen();
    },
    onTeleportFinish: () => {
      if (!world || !stage || !vehicle) return;
      for (const checkpoint of world.checkpoints) checkpoint.passed = true;
      stage.checkpointIndex = world.checkpoints.length;
      vehicle.x = world.finish.x;
      vehicle.y = world.finish.y;
      vehicle.speed = 0;
      updateCamera(camera, vehicle);
      persist();
      showDevScreen();
    },
    onNewSeed: async () => {
      if (!run || !stage) return;
      run.stageSeeds[run.stageIndex] = randomSeed();
      stageWorlds[run.stageIndex] = createWorld(run.stageSeeds[run.stageIndex], run.stageIndex);
      await saveRun(run);
      startStage({
        fuel: stage.fuel, wear: stage.wear, elapsed: 0, checkpointIndex: 0, fresh: true,
      });
      showPauseScreen();
      showDevScreen();
    },
    onBack: devBack,
  });
}

document.getElementById('pause-button').addEventListener('click', (event) => {
  event.stopPropagation();
  togglePause();
});

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'KeyD') {
    if (mode === 'devmap' || mode === 'dev') {
      event.preventDefault();
      if (mode === 'devmap') showDevScreen();
      else devBack();
      return;
    }
    if (mode === 'menu' || (mode === 'playing' && paused)) {
      event.preventDefault();
      devOrigin = mode === 'menu' ? 'menu' : 'pause';
      showDevScreen();
      return;
    }
    // Durante la etapa D sigue siendo giro a la derecha.
  }
  if (mode === 'devmap' || mode === 'dev') {
    if (event.code === 'Escape') {
      event.preventDefault();
      if (mode === 'devmap') showDevScreen();
      else devBack();
    }
    return;
  }
  if (event.code === 'KeyP' || event.code === 'Escape') {
    event.preventDefault();
    togglePause();
    return;
  }
  if (mode !== 'playing' || paused || !stage || stage.status !== 'running') return;

  if (event.code === 'KeyF' && run.kits.fuel > 0 && stage.fuel < 100) {
    run.kits.fuel -= 1;
    stage.fuel = Math.min(100, stage.fuel + 30);
    audio.play('pickup');
    persist();
  } else if (event.code === 'KeyG' && run.kits.repair > 0 && stage.wear > 0) {
    run.kits.repair -= 1;
    stage.wear = Math.max(0, stage.wear - 30);
    audio.play('pickup');
    persist();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing') persist();
});

let previous = performance.now();
function frame(now) {
  const rawDt = (now - previous) / 1000;
  const dt = Math.min(rawDt, 0.05);
  previous = now;

  fpsFrames += 1;
  fpsSeconds += rawDt;
  if (fpsSeconds >= 0.5) {
    fps = Math.round(fpsFrames / fpsSeconds);
    fpsFrames = 0;
    fpsSeconds = 0;
  }

  if (mode === 'playing' && !paused && stage?.status === 'running') {
    const offRoad = !isOnRoad(world, vehicle.x, vehicle.y);
    updateVehicle(vehicle, input, dt, offRoad);
    const collided = resolveCollisions(vehicle, world);
    if (collided) audio.play('hit');

    const pickupsBefore = world.pickups.map((pickup) => pickup.collected);
    const checkpointsBefore = stage.checkpointIndex;
    updateStage(stage, world, vehicle, collided, dt);
    if (world.pickups.some((pickup, i) => pickup.collected && !pickupsBefore[i])) audio.play('pickup');
    if (stage.checkpointIndex > checkpointsBefore) audio.play('checkpoint');
    if (stage.status === 'won') audio.play('finish');
    if (stage.status === 'lost') audio.play('fail');

    audio.setEngine(vehicle.speed);
    updateParticles(particles, vehicle, dt, offRoad);
    updateCamera(camera, vehicle, dt);

    saveAccumulator += dt;
    if (saveAccumulator >= 1) {
      saveAccumulator = 0;
      persist();
    }
    if (stage.status !== 'running' && !stageResolved) onStageEnd();
  } else {
    audio.setEngine(0);
  }

  if (run && stage) {
    stage.kits = run.kits;
    stage.credits = run.credits;
  }
  if (mode === 'devmap' && world && stage && vehicle) {
    renderDevMap(ctx, world, stage, vehicle);
  } else if (world && stage && vehicle) {
    updateHud(world, stage, vehicle);
    render(ctx, assets, vehicle, world, camera, particles);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

showMenu();
