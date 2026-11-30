import { ROUTE_LENGTHS, SCALES } from './config.js';
import { formatTime } from './format.js';

const root = document.getElementById('ui');
let callbacks = {};

function standingsTable(rows, title) {
  return `
    <h3>${title}</h3>
    <table>
      <tr><th>#</th><th>PILOTO</th><th>TIEMPO</th></tr>
      ${rows.map((row, i) => `
        <tr class="${row.isPlayer ? 'player' : ''}">
          <td>${i + 1}</td><td>${row.name}</td><td>${formatTime(row.timeMs / 1000)}</td>
        </tr>`).join('')}
    </table>`;
}

function render(html) {
  root.hidden = false;
  root.innerHTML = `<div class="panel">${html}</div>`;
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

export function showMenu({ hasSave, onNew, onContinue, onRecords, onGarage, onOptions }) {
  bind({ new: onNew, continue: onContinue, records: onRecords, garage: onGarage, options: onOptions });
  render(`
    <h1>DUNAS DE SAL</h1>
    <p>Rally pixel-art · 100 % local</p>
    <button data-action="new">NUEVA PARTIDA</button>
    ${hasSave ? '<button data-action="continue">CONTINUAR PARTIDA</button>' : ''}
    <button data-action="garage">GARAJE</button>
    <button data-action="options">OPCIONES</button>
    <button data-action="records">RÉCORDS</button>
  `);
}

export function showOptions({ scale, audioEnabled, volume, onScale, onToggleAudio, onVolume, onBack }) {
  bind({ back: onBack });
  render(`
    <h1>OPCIONES</h1>
    <p>Tamaño del píxel (la resolución se adapta a la ventana)</p>
    ${SCALES.map((value) => `<button data-action="scale-${value}">${value}x${value === scale ? ' · ACTUAL' : ''}</button>`).join('')}
    <p>Audio: ${audioEnabled ? 'ACTIVADO' : 'DESACTIVADO'} · Volumen ${Math.round(volume * 100)} %</p>
    <button data-action="toggle-audio">ACTIVAR / DESACTIVAR</button>
    <button data-action="volume-down">VOLUMEN -</button>
    <button data-action="volume-up">VOLUMEN +</button>
    <button data-action="back">VOLVER</button>
  `);
  for (const value of SCALES) {
    root.querySelector(`[data-action="scale-${value}"]`).addEventListener('click', () => onScale(value));
  }
  root.querySelector('[data-action="toggle-audio"]').addEventListener('click', onToggleAudio);
  root.querySelector('[data-action="volume-down"]').addEventListener('click', () => onVolume(-0.1));
  root.querySelector('[data-action="volume-up"]').addEventListener('click', () => onVolume(0.1));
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

export function showWorkshop({
  stageNumber, elapsed, checkpointIndex, fuel, wear, credits, kits, costs, earned = 0,
  bonus = 0, stageResults = [], standings = [],
  onBuyFuel, onBuyRepair, onBuyFuelKit, onBuyRepairKit, onNext, onMenu,
}) {
  const can = (cost, useful = true) => (credits >= cost && useful ? '' : ' disabled');
  bind({
    fuel: onBuyFuel, repair: onBuyRepair,
    fuelkit: onBuyFuelKit, repairkit: onBuyRepairKit,
    next: onNext, menu: onMenu,
  });
  render(`
    <h1>TALLER · ETAPA ${stageNumber}</h1>
    <p>Tiempo ${formatTime(elapsed)} · Checkpoints ${checkpointIndex}/5${earned ? ` · +${earned} créditos` : ''}${bonus ? ` · +${bonus} por puesto` : ''}</p>
    <p>Combustible ${Math.round(fuel)} % · Desgaste ${Math.round(wear)} %<br>
    Créditos: ${credits} · Kits: F ${kits.fuel} / G ${kits.repair}</p>
    <button data-action="fuel"${can(costs.fuel, fuel < 100)}>REPOSTAR 25% · ${costs.fuel} cr</button>
    <button data-action="repair"${can(costs.repair, wear > 0)}>REPARAR 25% · ${costs.repair} cr</button>
    <button data-action="fuelkit"${can(costs.fuelKit)}>KIT COMBUSTIBLE · ${costs.fuelKit} cr</button>
    <button data-action="repairkit"${can(costs.repairKit)}>KIT REPARACIÓN · ${costs.repairKit} cr</button>
    <button data-action="next">SIGUIENTE ETAPA</button>
    <button data-action="menu">MENÚ</button>
    <p>En etapa: F usa kit de combustible, G usa kit de reparación</p>
    <div class="ed-actions" style="display:flex;gap:16px">
      ${standingsTable(stageResults, 'ETAPA')}
      ${standingsTable(standings, 'GENERAL')}
    </div>
  `);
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
  onToggleInvert, onToggleAudio, onVolume, onScale, onResume, onMenu,
}) {
  bind({ back: onResume });
  render(`
    <h1>PAUSA</h1>
    <button data-action="resume">CONTINUAR</button>
    <button data-action="invert">INVERTIR GIRO: ${inverted ? 'SÍ' : 'NO'}</button>
    <button data-action="audio">AUDIO: ${audioEnabled ? 'ACTIVADO' : 'DESACTIVADO'}</button>
    <button data-action="volume-down">VOLUMEN ${Math.round(volume * 100)}% −</button>
    <button data-action="volume-up">VOLUMEN ${Math.round(volume * 100)}% +</button>
    <p>Resolución ${scale}x (píxel más grande = menos resolución)</p>
    ${SCALES.map((value) => `<button data-action="scale-${value}">${value}x${value === scale ? ' · ACTUAL' : ''}</button>`).join('')}
    <button data-action="menu">MENÚ</button>
  `);
  root.querySelector('[data-action="menu"]').addEventListener('click', onMenu);
  root.querySelector('[data-action="resume"]').addEventListener('click', onResume);
  root.querySelector('[data-action="invert"]').addEventListener('click', onToggleInvert);
  root.querySelector('[data-action="audio"]').addEventListener('click', onToggleAudio);
  root.querySelector('[data-action="volume-down"]').addEventListener('click', () => onVolume(-0.1));
  root.querySelector('[data-action="volume-up"]').addEventListener('click', () => onVolume(0.1));
  for (const value of SCALES) {
    root.querySelector(`[data-action="scale-${value}"]`).addEventListener('click', () => onScale(value));
  }
}
