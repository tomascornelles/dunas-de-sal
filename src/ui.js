import {
  ROUTE_LENGTHS, SCALES, UI_IDS, UI_CELL, UI_COLS, UI_ICON_SCALE,
} from './config.js';
import { formatTime } from './format.js';

const root = document.getElementById('ui');
let callbacks = {};
let workshopArgs = null;
let standingsTab = 'stage';

function standingsTable(rows, title) {
  return `
    ${title ? `<h3>${title}</h3>` : ''}
    <table>
      <tr><th>#</th><th>PILOTO</th><th>TIEMPO</th></tr>
      ${rows.map((row, i) => `
        <tr class="${row.isPlayer ? 'player' : ''}">
          <td>${i + 1}</td><td>${row.name}</td><td>${formatTime(row.timeMs / 1000)}</td>
        </tr>`).join('')}
    </table>`;
}

function render(html, wide = false) {
  root.hidden = false;
  root.innerHTML = `<div class="panel${wide ? ' wide' : ''}">${html}</div>`;
  for (const button of root.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => callbacks[button.dataset.action]?.());
  }
  for (const button of root.querySelectorAll('button')) {
    if (button.textContent.trim() === 'VOLVER') button.classList.add('secondary');
  }
}

function bind(nextCallbacks) {
  callbacks = nextCallbacks;
}

export function hide() {
  root.hidden = true;
  root.innerHTML = '';
  callbacks = {};
}

function uiIcon(id) {
  const cell = Math.max(0, UI_IDS.indexOf(id));
  const x = (cell % UI_COLS) * UI_CELL * UI_ICON_SCALE;
  const y = Math.floor(cell / UI_COLS) * UI_CELL * UI_ICON_SCALE;
  return `<span class="ui-icon" style="background-position: -${x}px -${y}px"></span>`;
}

export function showMenu({ hasSave, onNew, onContinue, onRecords, onGarage, onOptions, onDev }) {
  bind({ new: onNew, continue: onContinue, records: onRecords, garage: onGarage, options: onOptions, dev: onDev });
  render(`
    <h1>DUNAS DE SAL</h1>
    <p>Rally pixel-art · 100 % local</p>
    <button data-action="new">NUEVA PARTIDA</button>
    ${hasSave ? '<button data-action="continue">CONTINUAR PARTIDA</button>' : ''}
    <button data-action="garage">GARAJE</button>
    <button data-action="options">OPCIONES</button>
    <button data-action="records">RÉCORDS</button>
    <button data-action="dev">MENÚ DEV · D</button>
  `);
}

export function showConfirm({
  title, message, confirmLabel = 'CONFIRMAR', cancelLabel = 'VOLVER', onConfirm, onCancel,
}) {
  bind({ confirm: onConfirm, cancel: onCancel });
  render(`
    <h1>${title}</h1>
    <p>${message}</p>
    <button data-action="confirm">${confirmLabel}</button>
    <button data-action="cancel">${cancelLabel}</button>
  `);
}

function audioControls(audioEnabled, volume) {
  return `
    <p>Volumen ${audioEnabled ? `${Math.round(volume * 100)} %` : 'SILENCIADO'}</p>
    <button data-action="mute">${audioEnabled ? 'MUTE' : 'UNMUTE'}</button>
    <input id="volume-slider" class="pixel-slider" type="range" min="0" max="100" step="11"
      value="${Math.round(volume * 100)}" ${audioEnabled ? '' : 'disabled'} aria-label="Volumen">
  `;
}

function wireControls({ scale, audioEnabled, onScale, onToggleAudio, onVolume }) {
  for (const value of SCALES) {
    const button = root.querySelector(`[data-action="scale-${value}"]`);
    if (button) button.addEventListener('click', () => onScale(value));
    if (button && value === scale) button.classList.add('selected');
  }
  const mute = root.querySelector('[data-action="mute"]');
  if (mute) mute.addEventListener('click', onToggleAudio);
  const slider = root.querySelector('#volume-slider');
  if (slider) slider.addEventListener('input', (event) => onVolume(Number(event.target.value) / 100));
  if (slider && !audioEnabled) slider.classList.add('muted');
}

export function showOptions({ scale, audioEnabled, volume, onScale, onToggleAudio, onVolume, onBack }) {
  bind({ back: onBack });
  render(`
    <h1>OPCIONES</h1>
    <p>Tamaño del píxel</p>
    <div class="pixel-options segmented">
      ${SCALES.map((value) => `<button data-action="scale-${value}">${value}x</button>`).join('')}
    </div>
    ${audioControls(audioEnabled, volume)}
    <button data-action="back">VOLVER</button>
  `);
  wireControls({ scale, audioEnabled, onScale, onToggleAudio, onVolume });
}

export function showRouteSelector(onPick, onBack) {
  bind({ back: onBack });
  render(`
    <h1>RUTA</h1>
    <p>Elige el número de etapas</p>
    ${ROUTE_LENGTHS.map((length) => `<button data-action="pick-${length}">${length} ETAPAS</button>`).join('')}
    <button data-action="back">VOLVER</button>
  `);
  for (const length of ROUTE_LENGTHS) {
    root.querySelector(`[data-action="pick-${length}"]`).addEventListener('click', () => onPick(length));
  }
}

export function showCarSelector(cars, images, onPick, onBack) {
  bind({ back: onBack });
  render(`
    <h1>COCHE</h1>
    <p>Elige tu montura</p>
    ${cars.map((car) => `
      <button data-action="pick-${car.id}" class="car-option">
        <img src="${images[car.id]?.src || ''}" alt="">
        <span>${car.name}</span>
      </button>`).join('')}
    <button data-action="back">VOLVER</button>
  `);
  for (const car of cars) {
    root.querySelector(`[data-action="pick-${car.id}"]`).addEventListener('click', () => onPick(car));
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

export function showGarage(cars, namesMap, images, onRename, onUpload, onBack) {
  bind({ back: onBack, upload: () => root.querySelector('#garage-upload').click() });
  render(`
    <h1>GARAJE</h1>
    <p>Coches disponibles (imágenes de 36×36 desde assets/vehicles)</p>
    ${cars.map((car) => `
      <div class="garage-row">
        <img class="garage-car" src="${images[car.id]?.src || ''}" alt="">
        <input class="garage-name" type="text" data-name="${escapeHtml(car.id)}"
          value="${escapeHtml(namesMap[car.id] ?? car.name)}" aria-label="Nombre del coche">
      </div>`).join('')}
    <button data-action="upload">SUBIR COCHE</button>
    <input id="garage-upload" type="file" accept="image/*" hidden>
    <button data-action="back">VOLVER</button>
  `);
  for (const input of root.querySelectorAll('[data-name]')) {
    input.addEventListener('change', (event) => {
      onRename(input.dataset.name, event.target.value.trim());
    });
  }
  root.querySelector('#garage-upload').addEventListener('change', (event) => {
    onUpload(event.target.files[0]);
  });
}

export function showResults({ stageNumber, elapsed, checkpointIndex, fuel, wear, onNext, onMenu }) {
  bind({ next: onNext, menu: onMenu });
  render(`
    <h1>ETAPA ${stageNumber} COMPLETADA</h1>
    <p>Tiempo: ${formatTime(elapsed)}<br>Checkpoints: ${checkpointIndex}/5<br>
    Combustible: ${Math.round(fuel)} % · Desgaste: ${Math.round(wear)} %</p>
    <p>Recuperación automática al 100 %</p>
    <button data-action="next">SIGUIENTE ETAPA</button>
    <button data-action="menu">MENÚ</button>
  `);
}

function standingsSection(stageResults, standings) {
  const stage = standingsTab === 'stage';
  return `
    <div class="standings-tabs pixel-options segmented">
      <button data-action="tab-stage"${stage ? ' class="selected"' : ''}>ETAPA</button>
      <button data-action="tab-general"${stage ? '' : ' class="selected"'}>GENERAL</button>
    </div>
    <div class="standings-panel">
      ${stage ? standingsTable(stageResults) : standingsTable(standings)}
    </div>
  `;
}

export function showWorkshop(args) {
  const {
    stageNumber, elapsed, fuel, wear, credits, kits, costs,
    stageResults = [], standings = [],
    onBuyFuel, onBuyRepair, onBuyFuelKit, onBuyRepairKit, onNext, onMenu,
  } = args;
  workshopArgs = args;
  const position = Math.max(1, stageResults.findIndex((row) => row.isPlayer) + 1);
  const can = (cost, useful = true) => (credits >= cost && useful ? '' : ' disabled');
  bind({
    fuel: onBuyFuel, repair: onBuyRepair,
    fuelkit: onBuyFuelKit, repairkit: onBuyRepairKit,
    next: onNext, menu: onMenu,
  });
  render(`
    <h1>TALLER · ETAPA ${stageNumber}</h1>
    <div class="stat-strip">
      <div class="stat">${uiIcon('clock')}<strong>${formatTime(elapsed)}</strong><span class="stat-label">TIEMPO</span></div>
      <div class="stat">${uiIcon('arrowUp')}<strong>${position}º</strong><span class="stat-label">PUESTO</span></div>
      <div class="stat primary">${uiIcon('coin')}<strong>${credits} cr</strong><span class="stat-label">CRÉDITOS</span></div>
    </div>
    <div class="meters">
      <div class="meter">${uiIcon('fuel')}<span class="meter-label">COMBUSTIBLE</span>
        <div class="meter-track"><div class="meter-fill" style="width:${Math.round(fuel)}%"></div></div>
        <strong>${Math.round(fuel)}%</strong>
        <span class="meter-kits">${uiIcon('fuelKit')}<b>${kits.fuel}</b></span></div>
      <div class="meter">${uiIcon('wear')}<span class="meter-label">DESGASTE</span>
        <div class="meter-track"><div class="meter-fill wear" style="width:${Math.round(wear)}%"></div></div>
        <strong>${Math.round(wear)}%</strong>
        <span class="meter-kits">${uiIcon('repairKit')}<b>${kits.repair}</b></span></div>
    </div>
    <div class="shop-grid">
      <button data-action="fuel" class="shop-button"${can(costs.fuel, fuel < 100)}>
        ${uiIcon('fuel')}<span class="shop-name">REPOSTAR 25%</span><span class="shop-price">${costs.fuel} cr</span>
      </button>
      <button data-action="repair" class="shop-button"${can(costs.repair, wear > 0)}>
        ${uiIcon('wrench')}<span class="shop-name">REPARAR 25%</span><span class="shop-price">${costs.repair} cr</span>
      </button>
      <button data-action="fuelkit" class="shop-button"${can(costs.fuelKit)}>
        ${uiIcon('fuelKit')}<span class="shop-name">KIT COMBUSTIBLE</span><span class="shop-price">${costs.fuelKit} cr</span>
      </button>
      <button data-action="repairkit" class="shop-button"${can(costs.repairKit)}>
        ${uiIcon('repairKit')}<span class="shop-name">KIT REPARACIÓN</span><span class="shop-price">${costs.repairKit} cr</span>
      </button>
    </div>
    <p class="hint">En etapa: F usa kit de combustible, G usa kit de reparación</p>
    <button data-action="next">SIGUIENTE ETAPA</button>
    ${standingsSection(stageResults, standings)}
    <button data-action="menu" class="secondary">MENÚ</button>
  `, true);
  root.querySelector('[data-action="tab-stage"]')?.addEventListener('click', () => {
    standingsTab = 'stage';
    showWorkshop(workshopArgs);
  });
  root.querySelector('[data-action="tab-general"]')?.addEventListener('click', () => {
    standingsTab = 'general';
    showWorkshop(workshopArgs);
  });
}

export function showGameOver({ stageNumber, reason, elapsed, onRetry, onMenu }) {
  bind({ retry: onRetry, menu: onMenu });
  render(`
    <h1>FIN DE PARTIDA</h1>
    <p>Etapa ${stageNumber} · ${reason}<br>Tiempo en la etapa: ${formatTime(elapsed)}</p>
    <button data-action="retry">REINTENTAR ETAPA</button>
    <button data-action="menu">MENÚ</button>
  `);
}

export function showRunComplete({ routeLength, vehicleName, totalTimeMs, isRecord, standings = [], onMenu }) {
  bind({ menu: onMenu });
  render(`
    <h1>RUTA COMPLETADA</h1>
    <p>${routeLength} etapas · ${vehicleName}<br>
    Tiempo total: ${formatTime(totalTimeMs / 1000)}</p>
    ${isRecord ? '<p>¡NUEVO RÉCORD!</p>' : ''}
    ${standingsTable(standings, 'CLASIFICACIÓN FINAL')}
    <button data-action="menu">MENÚ</button>
  `);
}

export function showRecords(records, vehicleNames, onBack) {
  bind({ back: onBack });
  const rows = records.length
    ? records.map((record) => `<tr><td>${record.routeLength}</td><td>${vehicleNames[record.vehicleId] || record.vehicleId}</td><td>${formatTime(record.bestTimeMs / 1000)}</td></tr>`).join('')
    : '<tr><td colspan="3">Sin récords todavía</td></tr>';
  render(`
    <h1>RÉCORDS</h1>
    <table><tr><th>ETAPAS</th><th>VEHÍCULO</th><th>TIEMPO</th></tr>${rows}</table>
    <button data-action="back">VOLVER</button>
  `);
}

export function showPause({
  inverted, audioEnabled, volume, scale,
  onToggleInvert, onToggleAudio, onVolume, onScale,
  onResume, onRestart, onMenu, onDev,
}) {
  bind({ back: onResume, dev: onDev });
  render(`
    <h1>PAUSA</h1>
    <button data-action="resume">CONTINUAR</button>
    <button data-action="restart">REINICIAR ETAPA</button>
    <button data-action="invert">INVERTIR GIRO: ${inverted ? 'SÍ' : 'NO'}</button>
    <p>Tamaño del píxel</p>
    <div class="pixel-options segmented">
      ${SCALES.map((value) => `<button data-action="scale-${value}">${value}x</button>`).join('')}
    </div>
    ${audioControls(audioEnabled, volume)}
    <button data-action="dev">MENÚ DEV · D</button>
    <button data-action="menu">MENÚ</button>
  `);
  root.querySelector('[data-action="menu"]').addEventListener('click', onMenu);
  root.querySelector('[data-action="resume"]').addEventListener('click', onResume);
  root.querySelector('[data-action="restart"]').addEventListener('click', onRestart);
  root.querySelector('[data-action="invert"]').addEventListener('click', onToggleInvert);
  root.querySelector('[data-action="dev"]').addEventListener('click', onDev);
  wireControls({ scale, audioEnabled, onScale, onToggleAudio, onVolume });
}

export function showDev({ info, active, onMap, onRefill, onTeleportCp, onTeleportFinish, onNewSeed, onBack }) {
  bind({
    map: onMap, refill: onRefill, cp: onTeleportCp,
    finish: onTeleportFinish, seed: onNewSeed, back: onBack,
  });
  render(`
    <h1>MENÚ DEV</h1>
    <p class="dev-data">
      SEMILLA ${info.seed} · ETAPA ${info.stage}/${info.routeLength}<br>
      POS ${Math.round(info.x)}, ${Math.round(info.y)} · ÁNGULO ${Math.round(info.angle)}°<br>
      VEL ${info.speed} km/h · ${info.onRoad ? 'EN PISTA' : 'FUERA DE PISTA'}<br>
      CP ${info.cp}/5 · COMB ${info.fuel} % · DESG ${info.wear} % · ${info.fps} FPS
    </p>
    ${active ? `
      <button data-action="map">VER MAPA COMPLETO</button>
      <button data-action="refill">RECARGAR RECURSOS</button>
      <button data-action="cp">IR AL SIGUIENTE CP</button>
      <button data-action="finish">IR A LA META</button>
      <button data-action="seed">NUEVA SEMILLA DE ETAPA</button>
    ` : '<p>Sin etapa activa: inicia una partida para usar estas opciones.</p>'}
    <button data-action="back">VOLVER</button>
  `);
}
