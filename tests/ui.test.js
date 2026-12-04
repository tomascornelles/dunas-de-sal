import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UI_CELL, UI_COLS, UI_IDS, UI_ICON_SCALE } from '../src/config.js';

const root = {
  hidden: false,
  innerHTML: '',
  querySelectorAll: () => [],
  querySelector: () => ({ addEventListener: () => {}, classList: { add: () => {} } }),
};
globalThis.document = { getElementById: () => root };

const { showWorkshop, showOptions, showPause } = await import('../src/ui.js');
const noop = () => {};

function renderWorkshop() {
  showWorkshop({
    stageNumber: 1,
    elapsed: 84,
    checkpointIndex: 5,
    fuel: 92,
    wear: 4,
    credits: 188,
    kits: { fuel: 2, repair: 1 },
    costs: { fuel: 40, repair: 40, fuelKit: 70, repairKit: 70 },
    stageResults: [
      { name: 'Tú', timeMs: 84000, isPlayer: true },
      { name: 'J. García', timeMs: 90000, isPlayer: false },
    ],
    standings: [{ name: 'Tú', timeMs: 84000, isPlayer: true }],
    onBuyFuel: noop,
    onBuyRepair: noop,
    onBuyFuelKit: noop,
    onBuyRepairKit: noop,
    onNext: noop,
    onMenu: noop,
  });
  return root.innerHTML;
}

test('el taller pone los cuatro botones de compra en una fila con icono, nombre y precio', () => {
  const html = renderWorkshop();
  assert.ok(html.includes('shop-grid'));
  assert.equal((html.match(/class="shop-button"/g) || []).length, 4);
  assert.ok((html.match(/class="ui-icon/g) || []).length >= 4);
  for (const action of ['fuel', 'repair', 'fuelkit', 'repairkit']) {
    assert.ok(html.includes(`data-action="${action}"`), `falta ${action}`);
  }
  for (const label of ['REPOSTAR', 'REPARAR', 'KIT COMBUSTIBLE', 'KIT REPARACIÓN', '40 cr', '70 cr']) {
    assert.ok(html.includes(label), `falta ${label}`);
  }
});

test('los iconos escalan la celda completa del atlas, sin recortes vecinos', () => {
  const html = renderWorkshop();
  const clock = UI_IDS.indexOf('clock');
  const x = (clock % UI_COLS) * UI_CELL * UI_ICON_SCALE;
  const y = Math.floor(clock / UI_COLS) * UI_CELL * UI_ICON_SCALE;
  assert.ok(html.includes(`background-position: -${x}px -${y}px`), 'posición del icono mal escalada');
  const css = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const width = UI_COLS * UI_CELL * UI_ICON_SCALE;
  const height = Math.ceil(UI_IDS.length / UI_COLS) * UI_CELL * UI_ICON_SCALE;
  assert.ok(css.includes(`background-size: ${width}px ${height}px`), 'CSS sin escala del atlas');
});

test('el botón MENÚ baja al final, después de las clasificaciones', () => {
  const html = renderWorkshop();
  assert.ok(html.indexOf('data-action="menu"') > html.indexOf('GENERAL'));
});

test('la franja muestra tiempo, puesto y créditos; los kits van en las barras', () => {
  const html = renderWorkshop();
  assert.equal((html.match(/class="stat primary"/g) || []).length, 1);
  assert.ok(html.includes('188 cr'));
  assert.ok(html.includes('PUESTO'));
  assert.ok(html.includes('1º'));
  assert.ok(html.includes('TIEMPO'));
  assert.ok(!html.includes('CONTROLES'));
  assert.ok(!html.includes('KITS F/G'));
  assert.ok(!html.includes('cr ganados'));
  assert.ok(!html.includes('+12 por puesto'));
  assert.equal((html.match(/class="meter-kits"/g) || []).length, 2);
  assert.ok(html.includes('<b>2</b>'));
  assert.ok(html.includes('<b>1</b>'));
});

test('las clasificaciones van en dos pestañas y solo se muestra una', () => {
  const html = renderWorkshop();
  assert.ok(html.includes('data-action="tab-stage"'));
  assert.ok(html.includes('data-action="tab-general"'));
  assert.ok(html.includes('standings-panel'));
  assert.equal((html.match(/<table>/g) || []).length, 1);
  assert.ok(!html.includes('<h3>'));
});

test('la información superior usa una franja de datos y barras de recursos', () => {
  const html = renderWorkshop();
  assert.ok(html.includes('stat-strip'));
  assert.ok(html.includes('meter-fill'));
  assert.ok(html.includes('92%'));
  assert.ok(html.includes('4%'));
});

test('las opciones y la pausa ya no ofrecen drops', () => {
  const common = {
    scale: 3, audioEnabled: true, volume: 0.5, dropsEnabled: false,
    onScale: noop, onToggleAudio: noop, onVolume: noop, onToggleDrops: noop,
  };
  showOptions({ ...common, onBack: noop });
  assert.ok(!root.innerHTML.includes('DROPS'));
  showPause({
    ...common, inverted: false, onToggleInvert: noop,
    onResume: noop, onRestart: noop, onMenu: noop, onDev: noop,
  });
  assert.ok(!root.innerHTML.includes('DROPS'));
});
