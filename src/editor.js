import { ASSET_SLOTS, buildAssetSlots } from './config.js';
import { DEFAULT_STATS } from './catalog.js';
import { PALETTE } from './palette.js';
import { applyOverrides, clearImageCache, getSlotCanvas } from './assets.js';
import { getAllAssets, saveAsset, deleteAsset, saveVehicle, deleteVehicle } from './storage.js';
import { loadVehicleCatalog } from './catalog.js';

const root = document.getElementById('editor');
const STAT_FIELDS = ['accel', 'maxSpeed', 'reverse', 'brake', 'turn', 'drag'];
let assets = null;
let audio = null;
let catalog = [];
let slots = ASSET_SLOTS;
let current = null;
let activeCategory = 'Coches';
let onChanged = () => {};
let onCatalogChanged = () => {};
let pixel = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, handler, className) {
  const node = element('button', className || 'ed-button', label);
  node.type = 'button';
  node.addEventListener('click', handler);
  return node;
}

async function refreshAssets() {
  const records = await getAllAssets();
  await applyOverrides(assets, records, slots);
  if (audio) await audio.loadOverrides(records);
  onChanged(assets);
}

async function reloadCatalog() {
  catalog = await loadVehicleCatalog();
  slots = buildAssetSlots(catalog.filter((vehicle) => vehicle.custom));
  onCatalogChanged(catalog);
  renderSlots();
}

function previewScale(slot) {
  return Math.max(1, Math.min(10, Math.floor(256 / Math.max(slot.w, slot.h))));
}

function drawPreview(slot) {
  const canvas = root.querySelector('#ed-preview');
  canvas.hidden = false;
  const scale = previewScale(slot);
  canvas.width = slot.w * scale;
  canvas.height = slot.h * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(getSlotCanvas(assets, slot), 0, 0, canvas.width, canvas.height);
}

function selectSlot(slot) {
  current = slot;
  closePixelEditor();
  const isSound = !slot.sheet;
  root.querySelector('#ed-title').textContent = isSound
    ? `${slot.category} · ${slot.label}`
    : `${slot.category} · ${slot.label} (${slot.w}×${slot.h})`;
  root.querySelector('#ed-preview').hidden = isSound;
  root.querySelector('#ed-open-pixel').hidden = isSound;
  root.querySelector('#ed-status').textContent = isSound ? 'Archivo de sonido (WebAudio)' : '';
  if (!isSound) drawPreview(slot);

  const isCustomVehicle = slot.id.startsWith('vehicle-')
    && catalog.some((vehicle) => vehicle.custom && slot.id === `vehicle-${vehicle.id}`);
  root.querySelector('#ed-delete-vehicle').hidden = !isCustomVehicle;
}

function renderSlots() {
  const list = root.querySelector('#ed-slots');
  list.innerHTML = '';
  const categories = [...new Set(slots.map((slot) => slot.category))];
  if (!categories.includes(activeCategory)) activeCategory = categories[0];

  for (const category of categories) {
    const group = element('div', 'ed-group');
    const header = button(`${activeCategory === category ? '▼ ' : '▶ '}${category}`, () => {
      activeCategory = category;
      renderSlots();
    }, 'ed-group-header');
    group.appendChild(header);

    if (activeCategory === category) {
      for (const slot of slots.filter((item) => item.category === category)) {
        const node = button(slot.label, () => selectSlot(slot));
        node.dataset.slot = slot.id;
        group.appendChild(node);
      }
    }
    list.appendChild(group);
  }
  updateCustomMarks();
}

async function updateCustomMarks() {
  const records = await getAllAssets();
  const ids = new Set(records.map((record) => record.id));
  for (const node of root.querySelectorAll('[data-slot]')) {
    node.classList.toggle('is-custom', ids.has(node.dataset.slot));
  }
}

function closePixelEditor() {
  pixel = null;
  const panel = root.querySelector('#ed-pixel-panel');
  if (panel) panel.hidden = true;
}

function openPixelEditor() {
  if (!current || !current.sheet) return;
  const slot = current;
  const scale = Math.max(1, Math.min(8, Math.floor(384 / Math.max(slot.w, slot.h))));
  const work = getSlotCanvas(assets, slot);
  const panel = root.querySelector('#ed-pixel-panel');
  const screen = root.querySelector('#ed-screen');
  screen.width = slot.w * scale;
  screen.height = slot.h * scale;

  pixel = { slot, work, scale, color: PALETTE.ink, tool: 'pencil' };
  panel.hidden = false;

  const palette = root.querySelector('#ed-palette');
  palette.innerHTML = '';
  for (const [name, hex] of Object.entries(PALETTE)) {
    const swatch = button('', () => {
      pixel.color = hex;
      pixel.tool = 'pencil';
      root.querySelectorAll('.ed-swatch').forEach((node) => node.classList.remove('selected'));
      swatch.classList.add('selected');
    }, 'ed-swatch');
    swatch.style.background = hex;
    swatch.title = name;
    palette.appendChild(swatch);
  }

  const ctx = screen.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(work, 0, 0, screen.width, screen.height);
}

function paint(event) {
  if (!pixel) return;
  const screen = root.querySelector('#ed-screen');
  const rect = screen.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) * screen.width / rect.width) / pixel.scale);
  const y = Math.floor(((event.clientY - rect.top) * screen.height / rect.height) / pixel.scale);
  if (x < 0 || y < 0 || x >= pixel.slot.w || y >= pixel.slot.h) return;

  const ctx = pixel.work.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  if (pixel.tool === 'eraser') ctx.clearRect(x, y, 1, 1);
  else {
    ctx.fillStyle = pixel.color;
    ctx.fillRect(x, y, 1, 1);
  }
  const screenCtx = screen.getContext('2d');
  screenCtx.clearRect(0, 0, screen.width, screen.height);
  screenCtx.drawImage(pixel.work, 0, 0, screen.width, screen.height);
}

async function savePixel() {
  if (!pixel) return;
  const blob = await new Promise((resolve) => pixel.work.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const slot = pixel.slot;
  await saveAsset({ id: slot.id, blob, name: 'editor.png', addedAt: Date.now() });
  clearImageCache(slot.id);
  closePixelEditor();
  await refreshAssets();
  await updateCustomMarks();
  selectSlot(slot);
}

async function uploadFile(file) {
  if (!file || !current) return;
  const id = current.id;
  await saveAsset({ id, blob: file, name: file.name, addedAt: Date.now() });
  clearImageCache(id);
  await refreshAssets();
  await updateCustomMarks();
  selectSlot(current);
  root.querySelector('#ed-status').textContent = `Subido: ${file.name}`;
}

async function removeCustom() {
  if (!current) return;
  const id = current.id;
  await deleteAsset(id);
  clearImageCache(id);
  await refreshAssets();
  await updateCustomMarks();
  selectSlot(current);
  root.querySelector('#ed-status').textContent = 'Original restaurado';
}

function showAddVehicle() {
  const panel = root.querySelector('#ed-add-vehicle');
  panel.hidden = false;
}

async function addVehicle() {
  const name = root.querySelector('#ed-vehicle-name').value.trim() || 'Coche custom';
  const stats = Object.fromEntries(STAT_FIELDS.map((field) => [
    field,
    Number(root.querySelector(`#ed-stat-${field}`).value) || DEFAULT_STATS[field],
  ]));
  const id = `custom-${Date.now().toString(36)}`;
  await saveVehicle({ id, name, ...stats });

  const rover = ASSET_SLOTS.find((slot) => slot.id === 'vehicle-rover');
  const blob = await new Promise((resolve) => getSlotCanvas(assets, rover).toBlob(resolve, 'image/png'));
  await saveAsset({ id: `vehicle-${id}`, blob, name: 'base.png', addedAt: Date.now() });
  clearImageCache(`vehicle-${id}`);

  root.querySelector('#ed-add-vehicle').hidden = true;
  await refreshAssets();
  await reloadCatalog();
  activeCategory = 'Coches';
  renderSlots();
  selectSlot(slots.find((slot) => slot.id === `vehicle-${id}`));
  root.querySelector('#ed-status').textContent = `Vehículo ${name} creado. Pinta su sprite si quieres.`;
}

async function deleteCurrentVehicle() {
  if (!current || !current.id.startsWith('vehicle-')) return;
  const id = current.id.slice(8);
  await deleteVehicle(id);
  await deleteAsset(current.id);
  clearImageCache(current.id);
  await refreshAssets();
  await reloadCatalog();
  selectSlot(slots.find((slot) => slot.category === 'Coches'));
  root.querySelector('#ed-status').textContent = 'Vehículo eliminado';
}

export function showEditor({ assets: currentAssets, audio: audioEngine, catalog: currentCatalog, onBack, onChanged: changedCallback, onCatalogChanged: catalogCallback }) {
  assets = currentAssets;
  audio = audioEngine;
  catalog = currentCatalog;
  onChanged = changedCallback || (() => {});
  onCatalogChanged = catalogCallback || (() => {});
  slots = buildAssetSlots(catalog.filter((vehicle) => vehicle.custom));
  current = null;
  activeCategory = 'Coches';
  closePixelEditor();

  root.hidden = false;
  root.innerHTML = `
    <div class="ed-panel">
      <h1>EDITOR DE ASSETS</h1>
      <div class="ed-body">
        <div id="ed-slots" class="ed-slots"></div>
        <div class="ed-detail">
          <h2 id="ed-title"></h2>
          <canvas id="ed-preview" class="ed-preview"></canvas>
          <input id="ed-file" type="file" accept="image/*,audio/*">
          <div class="ed-actions">
            <button type="button" id="ed-upload">SUBIR ARCHIVO</button>
            <button type="button" id="ed-delete">QUITAR CUSTOM</button>
            <button type="button" id="ed-open-pixel">EDITOR DE PÍXELES</button>
            <button type="button" id="ed-delete-vehicle" hidden>BORRAR VEHÍCULO</button>
          </div>
          <p id="ed-status"></p>
          <div id="ed-pixel-panel" class="ed-pixel" hidden>
            <h3>PÍXEL A PÍXEL</h3>
            <canvas id="ed-screen" class="ed-screen"></canvas>
            <div id="ed-palette" class="ed-palette"></div>
            <div class="ed-actions">
              <button type="button" id="ed-pencil">LÁPIZ</button>
              <button type="button" id="ed-eraser">BORRADOR</button>
              <button type="button" id="ed-clear">LIMPIAR</button>
              <button type="button" id="ed-save">GUARDAR</button>
              <button type="button" id="ed-cancel">CANCELAR</button>
            </div>
          </div>
          <div id="ed-add-vehicle" class="ed-pixel" hidden>
            <h3>NUEVO VEHÍCULO</h3>
            <label>Nombre <input id="ed-vehicle-name" type="text" value="Coche custom"></label>
            ${STAT_FIELDS.map((field) => `<label>${field} <input id="ed-stat-${field}" type="number" step="0.1" value="${DEFAULT_STATS[field]}"></label>`).join('')}
            <div class="ed-actions">
              <button type="button" id="ed-create-vehicle">CREAR</button>
              <button type="button" id="ed-cancel-vehicle">CANCELAR</button>
            </div>
          </div>
        </div>
      </div>
      <div class="ed-actions">
        <button type="button" id="ed-add-vehicle-open">AÑADIR VEHÍCULO</button>
        <button type="button" id="ed-back">VOLVER</button>
      </div>
    </div>
  `;

  renderSlots();

  root.querySelector('#ed-upload').addEventListener('click', () => root.querySelector('#ed-file').click());
  root.querySelector('#ed-file').addEventListener('change', (event) => uploadFile(event.target.files[0]));
  root.querySelector('#ed-delete').addEventListener('click', removeCustom);
  root.querySelector('#ed-open-pixel').addEventListener('click', openPixelEditor);
  root.querySelector('#ed-delete-vehicle').addEventListener('click', deleteCurrentVehicle);
  root.querySelector('#ed-add-vehicle-open').addEventListener('click', showAddVehicle);
  root.querySelector('#ed-create-vehicle').addEventListener('click', addVehicle);
  root.querySelector('#ed-cancel-vehicle').addEventListener('click', () => {
    root.querySelector('#ed-add-vehicle').hidden = true;
  });
  root.querySelector('#ed-back').addEventListener('click', onBack);

  const screen = root.querySelector('#ed-screen');
  screen.addEventListener('pointerdown', (event) => {
    screen.setPointerCapture(event.pointerId);
    paint(event);
  });
  screen.addEventListener('pointermove', (event) => {
    if (event.buttons) paint(event);
  });

  root.querySelector('#ed-pencil').addEventListener('click', () => { if (pixel) pixel.tool = 'pencil'; });
  root.querySelector('#ed-eraser').addEventListener('click', () => { if (pixel) pixel.tool = 'eraser'; });
  root.querySelector('#ed-clear').addEventListener('click', () => {
    if (!pixel) return;
    pixel.work.getContext('2d').clearRect(0, 0, pixel.slot.w, pixel.slot.h);
    const ctx = screen.getContext('2d');
    ctx.clearRect(0, 0, screen.width, screen.height);
    ctx.drawImage(pixel.work, 0, 0, screen.width, screen.height);
  });
  root.querySelector('#ed-save').addEventListener('click', savePixel);
  root.querySelector('#ed-cancel').addEventListener('click', closePixelEditor);

  selectSlot(slots[0]);
}

export function hideEditor() {
  root.hidden = true;
  root.innerHTML = '';
  closePixelEditor();
}
