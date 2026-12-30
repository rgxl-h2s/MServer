import {
  BLOCKS,
  MAX_BLOCKS,
  TEMPLATE_NAMES,
  blockKey,
  createTemplate,
  getTopBlock,
  mirrorClipboard,
  rotateClipboard,
  validateWorld,
} from "./world.js";

const STORAGE_KEY = "mserver-studio-world-v1";
const MAX_HISTORY = 60;
const MAX_HEIGHT = 64;
const byId = (id) => document.getElementById(id);
const canvas = byId("world-canvas");
const context = canvas.getContext("2d");
let world = createTemplate("Survival spawn");
let activeTool = "place";
let selectedBlock = "grass";
let cursor = { x: Math.floor(world.size / 2), z: Math.floor(world.size / 2) };
let regionAnchor = null;
let region = null;
let clipboard = null;
let undoStack = [];
let redoStack = [];
let camera = { rotation: 0, zoom: 1, panX: 0, panY: 0 };
let geometry = null;
let dragging = null;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function showStatus(message, error = false) {
  const status = byId("save-status");
  status.textContent = message;
  status.classList.toggle("status-error", error);
  byId("editor-announcements").textContent = message;
}

function loadSavedWorld() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return "missing";
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      showStatus("The saved map has an invalid shape. It was left untouched.", true);
      return "invalid";
    }
    const errors = validateWorld(saved);
    if (errors.length) {
      showStatus(errors[0], true);
      return "invalid";
    }
    world = saved;
    cursor = { x: world.spawn.x, z: world.spawn.z };
    return "loaded";
  } catch {
    showStatus("The saved map could not be read. A starter map is open; your stored data was left untouched.", true);
    return "invalid";
  }
}

function saveWorld() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(world));
    showStatus("Saved in this browser");
    return true;
  } catch {
    showStatus("Browser storage is full. Export your map to keep it.", true);
    return false;
  }
}

function blockMap() {
  return new Map(world.blocks.map((block) => [blockKey(block.x, block.y, block.z), block]));
}

function inBounds(x, z) {
  return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < world.size && z < world.size;
}

function commitEdit(label, update) {
  const previous = clone(world);
  undoStack.push(previous);
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack = [];
  try {
    update();
  } catch (error) {
    world = previous;
    undoStack.pop();
    throw error;
  }
  world.updatedAt = new Date().toISOString();
  saveWorld();
  showStatus(`${label} · saved`);
  render();
  updateHistoryButtons();
}

function updateHistoryButtons() {
  byId("undo").disabled = undoStack.length === 0;
  byId("redo").disabled = redoStack.length === 0;
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(clone(world));
  world = undoStack.pop();
  saveWorld();
  showStatus("Undid last map edit");
  render();
  updateHistoryButtons();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(clone(world));
  world = redoStack.pop();
  saveWorld();
  showStatus("Restored map edit");
  render();
  updateHistoryButtons();
}

function setBlock(x, y, z, type) {
  if (!inBounds(x, z) || !Number.isInteger(y) || y < 0 || y > MAX_HEIGHT) return false;
  const key = blockKey(x, y, z);
  const index = world.blocks.findIndex((block) => blockKey(block.x, block.y, block.z) === key);
  if (index >= 0) world.blocks[index] = { x, y, z, block: type };
  else {
    if (world.blocks.length >= MAX_BLOCKS) throw new RangeError(`A map can contain at most ${MAX_BLOCKS} blocks.`);
    world.blocks.push({ x, y, z, block: type });
  }
  return true;
}

function removeBlock(x, y, z) {
  const key = blockKey(x, y, z);
  const index = world.blocks.findIndex((block) => blockKey(block.x, block.y, block.z) === key);
  if (index < 0) return false;
  world.blocks.splice(index, 1);
  return true;
}

function pointInPolygon(point, vertices) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const a = vertices[i];
    const b = vertices[j];
    const crosses = (a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function project(x, y, z) {
  const half = (world.size - 1) / 2;
  const dx = x - half;
  const dz = z - half;
  const angle = camera.rotation * Math.PI / 2;
  const rx = dx * Math.cos(angle) - dz * Math.sin(angle);
  const rz = dx * Math.sin(angle) + dz * Math.cos(angle);
  return {
    x: geometry.originX + (rx - rz) * geometry.tileWidth / 2,
    y: geometry.originY + (rx + rz) * geometry.tileHeight / 2 - y * geometry.blockHeight,
  };
}

function topPolygon(x, y, z) {
  const center = project(x, y, z);
  const halfWidth = geometry.tileWidth / 2;
  const halfHeight = geometry.tileHeight / 2;
  return [
    { x: center.x, y: center.y - halfHeight },
    { x: center.x + halfWidth, y: center.y },
    { x: center.x, y: center.y + halfHeight },
    { x: center.x - halfWidth, y: center.y },
  ];
}

function drawPolygon(vertices, fill, stroke = null) {
  context.beginPath();
  context.moveTo(vertices[0].x, vertices[0].y);
  for (let index = 1; index < vertices.length; index += 1) context.lineTo(vertices[index].x, vertices[index].y);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = 1;
    context.stroke();
  }
}

function shade(hex, amount) {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [value >> 16, (value >> 8) & 0xff, value & 0xff];
  return `#${channels.map((channel) => Math.max(0, Math.min(255, Math.round(channel + amount))).toString(16).padStart(2, "0")).join("")}`;
}

function drawBlock(block, positions) {
  const center = project(block.x, block.y, block.z);
  const halfWidth = geometry.tileWidth / 2;
  const halfHeight = geometry.tileHeight / 2;
  const down = geometry.blockHeight;
  const top = [
    { x: center.x, y: center.y - halfHeight },
    { x: center.x + halfWidth, y: center.y },
    { x: center.x, y: center.y + halfHeight },
    { x: center.x - halfWidth, y: center.y },
  ];
  const baseColor = BLOCKS.find((item) => item.id === block.block)?.color ?? "#85878a";
  const isWater = block.block === "water";
  drawPolygon([top[1], top[2], { x: top[2].x, y: top[2].y + down }, { x: top[1].x, y: top[1].y + down }], shade(baseColor, -33));
  drawPolygon([top[3], top[2], { x: top[2].x, y: top[2].y + down }, { x: top[3].x, y: top[3].y + down }], shade(baseColor, -53));
  if (!positions.has(blockKey(block.x, block.y + 1, block.z))) {
    drawPolygon(top, isWater ? `${baseColor}d9` : shade(baseColor, 14), block.block === "glass" ? "#d3ebeb99" : "#10121470");
  }
}

function getGeometry(width, height) {
  const fit = Math.min(42, (width - 72) / world.size, (height - 110) / (world.size * 0.53 + 6));
  const tileWidth = Math.max(14, fit * camera.zoom);
  return {
    tileWidth,
    tileHeight: tileWidth * 0.5,
    blockHeight: tileWidth * 0.65,
    originX: width / 2 + camera.panX,
    originY: height * 0.43 + camera.panY,
  };
}

function orderedBlocks() {
  const angle = camera.rotation * Math.PI / 2;
  const center = (world.size - 1) / 2;
  return [...world.blocks].sort((a, b) => {
    const arx = (a.x - center) * Math.cos(angle) - (a.z - center) * Math.sin(angle);
    const arz = (a.x - center) * Math.sin(angle) + (a.z - center) * Math.cos(angle);
    const brx = (b.x - center) * Math.cos(angle) - (b.z - center) * Math.sin(angle);
    const brz = (b.x - center) * Math.sin(angle) + (b.z - center) * Math.cos(angle);
    return arx + arz - brx - brz || arx - brx || a.y - b.y;
  });
}

function drawGround() {
  for (let x = 0; x < world.size; x += 1) {
    for (let z = 0; z < world.size; z += 1) {
      const center = project(x, 0, z);
      const vertices = [
        { x: center.x, y: center.y - geometry.tileHeight / 2 },
        { x: center.x + geometry.tileWidth / 2, y: center.y },
        { x: center.x, y: center.y + geometry.tileHeight / 2 },
        { x: center.x - geometry.tileWidth / 2, y: center.y },
      ];
      drawPolygon(vertices, "#17191b", "#292b2e");
    }
  }
}

function drawBorder() {
  const half = world.border / 2;
  const center = (world.size - 1) / 2;
  const edge = [
    project(center - half, 0, center - half),
    project(center + half, 0, center - half),
    project(center + half, 0, center + half),
    project(center - half, 0, center + half),
  ];
  context.beginPath();
  edge.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
  context.closePath();
  context.strokeStyle = "#b8b9b499";
  context.lineWidth = 1.5;
  context.setLineDash([6, 5]);
  context.stroke();
  context.setLineDash([]);
}

function drawCursorCell(x, z, fill, stroke) {
  if (!inBounds(x, z)) return;
  const point = project(x, 0, z);
  drawPolygon([
    { x: point.x, y: point.y - geometry.tileHeight / 2 },
    { x: point.x + geometry.tileWidth / 2, y: point.y },
    { x: point.x, y: point.y + geometry.tileHeight / 2 },
    { x: point.x - geometry.tileWidth / 2, y: point.y },
  ], fill, stroke);
}

function drawRegion() {
  if (!region && !regionAnchor) return;
  const end = region ?? { x1: regionAnchor.x, z1: regionAnchor.z, x2: cursor.x, z2: cursor.z };
  const minX = Math.min(end.x1, end.x2);
  const maxX = Math.max(end.x1, end.x2);
  const minZ = Math.min(end.z1, end.z2);
  const maxZ = Math.max(end.z1, end.z2);
  for (let x = minX; x <= maxX; x += 1) {
    for (let z = minZ; z <= maxZ; z += 1) drawCursorCell(x, z, "#d5d5d51c", "#d5d5d566");
  }
}

function drawSpawn() {
  const block = getTopBlock(world, world.spawn.x, world.spawn.z);
  const point = project(world.spawn.x, block ? block.y + 1 : 0, world.spawn.z);
  context.beginPath();
  context.arc(point.x, point.y - 5, Math.max(5, geometry.tileWidth * 0.12), 0, Math.PI * 2);
  context.fillStyle = "#dededb";
  context.fill();
  context.strokeStyle = "#111214";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#111214";
  context.font = "bold 9px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("S", point.x, point.y - 5);
}

function render() {
  const bounds = canvas.getBoundingClientRect();
  if (bounds.width < 1 || bounds.height < 1) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const width = bounds.width;
  const height = bounds.height;
  geometry = getGeometry(width, height);
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#141517";
  context.fillRect(0, 0, width, height);
  const vignette = context.createRadialGradient(width / 2, height / 2, 12, width / 2, height / 2, Math.max(width, height) * 0.75);
  vignette.addColorStop(0, "#202124");
  vignette.addColorStop(1, "#141517");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);

  drawGround();
  drawBorder();
  drawRegion();
  const positions = blockMap();
  orderedBlocks().forEach((block) => drawBlock(block, positions));
  drawSpawn();
  drawCursorCell(cursor.x, cursor.z, "#d8d8d519", "#e3e3dfaa");
  byId("map-stats").textContent = `${world.blocks.length.toLocaleString()} blocks · ${world.size} × ${world.size}`;
  byId("border-value").textContent = `${world.border} × ${world.border}`;
  byId("spawn-readout").textContent = `Spawn · ${world.spawn.x}, ${world.spawn.z}`;
  byId("border-size").max = String(world.size);
  byId("border-size").value = String(world.border);
}

function eventPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

function floorCell(point) {
  const dx = (point.x - geometry.originX) / geometry.tileWidth;
  const dz = (point.y - geometry.originY) / geometry.tileHeight;
  const rotatedX = dx + dz;
  const rotatedZ = dz - dx;
  const angle = camera.rotation * Math.PI / 2;
  const center = (world.size - 1) / 2;
  const x = Math.round(rotatedX * Math.cos(angle) + rotatedZ * Math.sin(angle) + center);
  const z = Math.round(-rotatedX * Math.sin(angle) + rotatedZ * Math.cos(angle) + center);
  return { x, z };
}

function topHit(point) {
  const positions = blockMap();
  const blocks = orderedBlocks();
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (positions.has(blockKey(block.x, block.y + 1, block.z))) continue;
    if (pointInPolygon(point, topPolygon(block.x, block.y, block.z))) return block;
  }
  return null;
}

function setCursor(cell) {
  cursor = cell;
  byId("cursor-status").textContent = inBounds(cell.x, cell.z)
    ? `Cursor · ${cell.x}, ${getTopBlock(world, cell.x, cell.z)?.y ?? 0}, ${cell.z}`
    : "Outside the map boundary";
  render();
}

function validPasteCell(cell) {
  if (!inBounds(cell.x, cell.z)) return false;
  if (cell.y < 0 || cell.y > MAX_HEIGHT) return false;
  return true;
}

function handleEdit(point) {
  const hit = topHit(point);
  const cell = hit ? { x: hit.x, z: hit.z } : floorCell(point);
  if (!inBounds(cell.x, cell.z)) {
    showStatus("That spot is outside the map boundary.", true);
    return;
  }
  setCursor(cell);

  if (activeTool === "region") {
    if (!regionAnchor) {
      regionAnchor = cell;
      region = null;
      showStatus("Region corner set. Click the opposite corner.");
    } else {
      region = { x1: regionAnchor.x, z1: regionAnchor.z, x2: cell.x, z2: cell.z };
      regionAnchor = null;
      const area = (Math.abs(region.x2 - region.x1) + 1) * (Math.abs(region.z2 - region.z1) + 1);
      showStatus(`Region selected · ${area} tiles`);
    }
    render();
    return;
  }
  if (activeTool === "select") {
    showStatus(`Selected tile · ${cell.x}, ${cell.z}`);
    return;
  }
  if (activeTool === "spawn") {
    commitEdit("Spawn point moved", () => { world.spawn = cell; });
    return;
  }
  if (activeTool === "remove") {
    const target = hit ?? getTopBlock(world, cell.x, cell.z);
    if (!target) {
      showStatus("There is no block here to remove.");
      return;
    }
    commitEdit("Block removed", () => { removeBlock(target.x, target.y, target.z); });
    return;
  }
  if (activeTool === "paint" && hit) {
    commitEdit("Block painted", () => { setBlock(hit.x, hit.y, hit.z, selectedBlock); });
    return;
  }

  const top = hit ?? getTopBlock(world, cell.x, cell.z);
  const y = top ? top.y + 1 : 0;
  if (y > MAX_HEIGHT) {
    showStatus(`The editor height limit is ${MAX_HEIGHT} blocks.`, true);
    return;
  }
  try {
    commitEdit(activeTool === "paint" ? "Block painted" : "Block placed", () => { setBlock(cell.x, y, cell.z, selectedBlock); });
  } catch (error) {
    showStatus(error.message, true);
  }
}

function setTool(tool) {
  activeTool = tool;
  document.querySelectorAll(".edit-tool").forEach((button) => button.classList.toggle("active", button.dataset.tool === tool));
  byId("active-tool-label").textContent = tool.toUpperCase();
  canvas.focus({ preventScroll: true });
}

function changeCamera(rotation) {
  camera.rotation = (camera.rotation + rotation + 4) % 4;
  render();
}

function copyRegion() {
  const bounds = region ?? { x1: cursor.x, z1: cursor.z, x2: cursor.x, z2: cursor.z };
  const minX = Math.min(bounds.x1, bounds.x2);
  const maxX = Math.max(bounds.x1, bounds.x2);
  const minZ = Math.min(bounds.z1, bounds.z2);
  const maxZ = Math.max(bounds.z1, bounds.z2);
  const blocks = world.blocks
    .filter((block) => block.x >= minX && block.x <= maxX && block.z >= minZ && block.z <= maxZ)
    .map((block) => ({ ...block, x: block.x - minX, z: block.z - minZ }));
  if (!blocks.length) {
    showStatus("The selected area has no blocks to copy.", true);
    return;
  }
  clipboard = { width: maxX - minX + 1, depth: maxZ - minZ + 1, blocks };
  showStatus(`Copied ${blocks.length} blocks`);
}

function pasteRegion() {
  if (!clipboard) {
    showStatus("Copy a region before pasting.", true);
    return;
  }
  const blocks = clipboard.blocks.map((block) => ({ ...block, x: cursor.x + block.x, z: cursor.z + block.z }));
  if (blocks.some((block) => !validPasteCell(block))) {
    showStatus("That copy would extend outside the map or above its height limit.", true);
    return;
  }
  const existing = new Set(world.blocks.map((block) => blockKey(block.x, block.y, block.z)));
  const collisions = blocks.filter((block) => existing.has(blockKey(block.x, block.y, block.z))).length;
  if (collisions && !window.confirm(`Pasting here will replace ${collisions} existing block(s). Continue?`)) return;
  if (world.blocks.length + blocks.length > MAX_BLOCKS) {
    showStatus(`This paste would exceed the ${MAX_BLOCKS}-block editor limit.`, true);
    return;
  }
  commitEdit("Copied region pasted", () => blocks.forEach((block) => setBlock(block.x, block.y, block.z, block.block)));
  region = null;
}

function rotateCameraOrClipboard(operation) {
  if (!clipboard) {
    showStatus("Copy a region first to rotate its blocks.", true);
    return;
  }
  clipboard = operation === "rotate" ? rotateClipboard(clipboard) : mirrorClipboard(clipboard);
  showStatus(operation === "rotate" ? "Copied blocks rotated" : "Copied blocks mirrored");
}

function loadTemplate() {
  if (!TEMPLATE_NAMES.includes(byId("template-select").value)) return;
  if (world.blocks.length && !window.confirm("Load this starter map? Your current map will be replaced. Export a copy first if you want to keep it.")) {
    byId("template-select").value = TEMPLATE_NAMES.includes(world.template) ? world.template : "custom";
    return;
  }
  try {
    commitEdit("Starter map loaded", () => {
      world = createTemplate(byId("template-select").value, world.size);
      cursor = { x: world.spawn.x, z: world.spawn.z };
      region = null;
      regionAnchor = null;
    });
    byId("world-title").value = world.title;
  } catch (error) {
    showStatus(error.message, true);
  }
}

function clearWorld() {
  if (!world.blocks.length) {
    showStatus("The map is already empty.");
    return;
  }
  if (!window.confirm("Remove every block from this map? This can be undone with Undo.")) return;
  commitEdit("Map cleared", () => { world.blocks = []; });
  region = null;
  regionAnchor = null;
}

function downloadWorld() {
  const data = new Blob([`${JSON.stringify(world, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  const fileName = world.title.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^\.+|[-.]+$/g, "").slice(0, 48) || "mserver-world";
  link.href = url;
  link.download = `${fileName}.mserver-world.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus("World JSON exported");
}

async function importWorld(file) {
  try {
    const parsed = JSON.parse(await file.text());
    const errors = validateWorld(parsed);
    if (errors.length) throw new TypeError(errors.join(" "));
    if (world.blocks.length && !window.confirm("Import this map and replace the current one? Export your current map first if you need it.")) return;
    commitEdit("World imported", () => {
      world = parsed;
      cursor = { x: world.spawn.x, z: world.spawn.z };
      region = null;
      regionAnchor = null;
    });
    byId("world-title").value = world.title;
    byId("template-select").value = world.template;
  } catch (error) {
    showStatus(`Import failed: ${error.message}`, true);
  } finally {
    byId("import-file").value = "";
  }
}

function moveCursor(dx, dz) {
  setCursor({
    x: Math.max(0, Math.min(world.size - 1, cursor.x + dx)),
    z: Math.max(0, Math.min(world.size - 1, cursor.z + dz)),
  });
}

function buildPalette() {
  const palette = byId("block-palette");
  palette.replaceChildren(...BLOCKS.map((block) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "palette-block";
    button.dataset.block = block.id;
    button.title = block.label;
    button.setAttribute("aria-label", block.label);
    button.setAttribute("aria-pressed", String(block.id === selectedBlock));
    const swatch = document.createElement("span");
    swatch.className = "block-swatch";
    swatch.style.setProperty("--block-color", block.color);
    button.append(swatch, document.createTextNode(block.label));
    button.addEventListener("click", () => {
      selectedBlock = block.id;
      byId("selected-block-label").textContent = block.label.toUpperCase();
      palette.querySelectorAll(".palette-block").forEach((item) => {
        item.classList.toggle("active", item.dataset.block === selectedBlock);
        item.setAttribute("aria-pressed", String(item.dataset.block === selectedBlock));
      });
      setTool(activeTool);
    });
    return button;
  }));
}

function buildTemplateList() {
  const options = TEMPLATE_NAMES.map((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    return option;
  });
  const custom = document.createElement("option");
  custom.value = "custom";
  custom.textContent = "Custom / imported map";
  options.push(custom);
  byId("template-select").replaceChildren(...options);
  byId("template-select").value = TEMPLATE_NAMES.includes(world.template) ? world.template : "custom";
}

function onKeyDown(event) {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    if (event.shiftKey) redo(); else undo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
    event.preventDefault();
    redo();
    return;
  }
  if (document.activeElement !== canvas) return;
  const key = event.key.toLowerCase();
  const moves = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
  if (moves[key]) {
    event.preventDefault();
    moveCursor(...moves[key]);
  } else if (key === "q") changeCamera(-1);
  else if (key === "e") changeCamera(1);
}

function initialize() {
  const restored = loadSavedWorld();
  if (restored === "missing") {
    world = createTemplate("Survival spawn");
    saveWorld();
  } else if (restored === "invalid") {
    world = createTemplate("Survival spawn");
  }
  byId("world-title").value = world.title;
  byId("border-size").value = String(world.border);
  buildTemplateList();
  buildPalette();
  updateHistoryButtons();

  document.querySelectorAll(".edit-tool").forEach((button) => button.addEventListener("click", () => setTool(button.dataset.tool)));
  byId("load-template").addEventListener("click", loadTemplate);
  byId("undo").addEventListener("click", undo);
  byId("redo").addEventListener("click", redo);
  byId("copy-region").addEventListener("click", copyRegion);
  byId("paste-region").addEventListener("click", pasteRegion);
  byId("rotate-clipboard").addEventListener("click", () => rotateCameraOrClipboard("rotate"));
  byId("mirror-clipboard").addEventListener("click", () => rotateCameraOrClipboard("mirror"));
  byId("camera-left").addEventListener("click", () => changeCamera(-1));
  byId("camera-right").addEventListener("click", () => changeCamera(1));
  byId("zoom-level").addEventListener("input", (event) => {
    camera.zoom = Number(event.currentTarget.value);
    render();
  });
  byId("border-size").addEventListener("input", (event) => {
    const border = Number(event.currentTarget.value);
    if (border !== world.border) commitEdit("World border changed", () => { world.border = border; });
  });
  byId("world-title").addEventListener("change", (event) => {
    const title = event.currentTarget.value.trim().slice(0, 48) || "Untitled world";
    event.currentTarget.value = title;
    if (title !== world.title) commitEdit("World renamed", () => { world.title = title; });
  });
  byId("clear-world").addEventListener("click", clearWorld);
  byId("export-world").addEventListener("click", downloadWorld);
  byId("import-world").addEventListener("click", () => byId("import-file").click());
  byId("import-file").addEventListener("change", (event) => {
    const [file] = event.currentTarget.files ?? [];
    if (file) void importWorld(file);
  });
  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    dragging = { x: event.clientX, y: event.clientY, panX: camera.panX, panY: camera.panY, moved: false };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (dragging) {
      const dx = event.clientX - dragging.x;
      const dy = event.clientY - dragging.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) dragging.moved = true;
      if (dragging.moved) {
        camera.panX = dragging.panX + dx;
        camera.panY = dragging.panY + dy;
        render();
      }
      return;
    }
    const point = eventPoint(event);
    const hit = topHit(point);
    setCursor(hit ? { x: hit.x, z: hit.z } : floorCell(point));
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!dragging) return;
    const wasDragged = dragging.moved;
    dragging = null;
    if (!wasDragged) handleEdit(eventPoint(event));
  });
  canvas.addEventListener("pointercancel", () => { dragging = null; });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    camera.zoom = Math.max(0.65, Math.min(1.5, camera.zoom + (event.deltaY < 0 ? 0.05 : -0.05)));
    byId("zoom-level").value = String(camera.zoom);
    render();
  }, { passive: false });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", render);
  if ("ResizeObserver" in window) new ResizeObserver(render).observe(canvas.parentElement);
  render();
}

initialize();
