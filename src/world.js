export const WORLD_FORMAT = "mserver-studio-world";
export const WORLD_VERSION = 1;
export const DEFAULT_WORLD_SIZE = 24;
export const MAX_BLOCKS = 10000;

export const BLOCKS = [
  { id: "grass", label: "Grass", color: "#638b4d" },
  { id: "dirt", label: "Dirt", color: "#8a6040" },
  { id: "stone", label: "Stone", color: "#85878a" },
  { id: "wood", label: "Oak wood", color: "#a67a48" },
  { id: "leaves", label: "Leaves", color: "#477449" },
  { id: "sand", label: "Sand", color: "#c5b078" },
  { id: "water", label: "Water", color: "#427eaa" },
  { id: "glass", label: "Glass", color: "#9bc5c8" },
  { id: "brick", label: "Brick", color: "#a45f50" },
  { id: "glowstone", label: "Glowstone", color: "#d0b86f" },
];

const blockIds = new Set(BLOCKS.map((block) => block.id));
const MAX_HEIGHT = 64;

export const TEMPLATE_NAMES = [
  "Survival spawn",
  "PvP arena",
  "Lobby",
  "Parkour course",
  "Sky island",
  "Medieval village",
];

export function blockKey(x, y, z) {
  return `${x},${y},${z}`;
}

function assertSize(size) {
  if (!Number.isInteger(size) || size < 8 || size > 64) {
    throw new RangeError("World size must be a whole number from 8 to 64.");
  }
}

function cell(map, x, y, z, block) {
  if (x < 0 || z < 0 || x >= map.size || z >= map.size || y < 0 || y > MAX_HEIGHT) return;
  map.blocks[blockKey(x, y, z)] = { x, y, z, block };
}

function rectangle(map, x1, z1, x2, z2, y, block) {
  for (let x = x1; x <= x2; x += 1) {
    for (let z = z1; z <= z2; z += 1) cell(map, x, y, z, block);
  }
}

function building(map, x, z, width, depth) {
  for (let y = 0; y < 3; y += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      for (let dz = 0; dz < depth; dz += 1) {
        const wall = dx === 0 || dz === 0 || dx === width - 1 || dz === depth - 1;
        if (wall) cell(map, x + dx, y, z + dz, y === 0 ? "brick" : "wood");
      }
    }
  }
  for (let dx = -1; dx <= width; dx += 1) {
    for (let dz = -1; dz <= depth; dz += 1) {
      if (dx >= 0 && dx < width && dz >= 0 && dz < depth) continue;
      if (Math.abs(dx) + Math.abs(dz) <= Math.max(width, depth)) {
        cell(map, x + dx, 3, z + dz, "brick");
      }
    }
  }
  cell(map, x + Math.floor(width / 2), 0, z, "glass");
}

function makeTemplate(name, size) {
  const blocks = {};
  const center = Math.floor(size / 2);
  const map = { format: WORLD_FORMAT, version: WORLD_VERSION, title: name, template: name, size, border: Math.min(size, 20), spawn: { x: center, z: center }, blocks };

  if (name === "Survival spawn") {
    rectangle(map, center - 6, center - 6, center + 6, center + 6, 0, "grass");
    for (let z = 0; z < size; z += 1) {
      for (let dx = -1; dx <= 1; dx += 1) cell(map, center + dx, 0, z, "stone");
    }
    cell(map, center - 4, 1, center - 4, "wood");
    cell(map, center - 4, 2, center - 4, "leaves");
    cell(map, center - 3, 2, center - 4, "leaves");
    cell(map, center - 4, 2, center - 3, "leaves");
  } else if (name === "PvP arena") {
    const radius = Math.min(8, center - 1);
    rectangle(map, center - radius, center - radius, center + radius, center + radius, 0, "grass");
    for (let i = -radius; i <= radius; i += 1) {
      cell(map, center + i, 0, center - radius, "stone");
      cell(map, center + i, 0, center + radius, "stone");
      cell(map, center - radius, 0, center + i, "stone");
      cell(map, center + radius, 0, center + i, "stone");
    }
    for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
      for (let y = 1; y <= 3; y += 1) cell(map, center + dx, y, center + dz, "brick");
      cell(map, center + dx, 4, center + dz, "glowstone");
    }
    for (let offset = -2; offset <= 2; offset += 1) cell(map, center + offset, 0, center, "sand");
  } else if (name === "Lobby") {
    const radius = Math.min(7, center - 1);
    rectangle(map, center - radius, center - radius, center + radius, center + radius, 0, "stone");
    for (const [dx, dz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
      for (let y = 1; y <= 4; y += 1) cell(map, center + dx, y, center + dz, y === 4 ? "glowstone" : "wood");
    }
    for (let offset = -2; offset <= 2; offset += 1) {
      cell(map, center + offset, 1, center, "water");
      cell(map, center, 1, center + offset, "water");
    }
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cell(map, center + dx, 1, center + dz, "glass");
  } else if (name === "Parkour course") {
    const steps = [
      [center - 7, center, 0, "grass"], [center - 4, center - 2, 1, "stone"],
      [center - 1, center + 1, 2, "wood"], [center + 2, center - 2, 3, "brick"],
      [center + 5, center + 1, 4, "glowstone"], [center + 7, center - 2, 5, "grass"],
    ];
    for (const [x, z, y, block] of steps) rectangle(map, x, z, x + 1, z + 1, y, block);
    map.spawn = { x: center - 6, z: center };
  } else if (name === "Sky island") {
    rectangle(map, center - 4, center - 4, center + 4, center + 4, 0, "dirt");
    rectangle(map, center - 4, center - 4, center + 4, center + 4, 1, "grass");
    for (let y = 2; y <= 4; y += 1) cell(map, center - 2, y, center - 2, "wood");
    for (let dx = -4; dx <= 0; dx += 1) {
      for (let dz = -4; dz <= 0; dz += 1) {
        if (Math.abs(dx + 2) <= 1 && Math.abs(dz + 2) <= 1) cell(map, center + dx, 4, center + dz, "leaves");
      }
    }
    map.spawn = { x: center + 2, z: center + 2 };
  } else if (name === "Medieval village") {
    rectangle(map, center - 9, center - 8, center + 9, center + 8, 0, "grass");
    for (let x = center - 9; x <= center + 9; x += 1) cell(map, x, 0, center, "sand");
    building(map, center - 7, center - 6, 4, 4);
    building(map, center + 3, center - 6, 4, 4);
    building(map, center - 2, center + 2, 5, 4);
    for (const [dx, dz] of [[-7, 5], [7, 5], [-7, -5], [7, -5]]) {
      cell(map, center + dx, 1, center + dz, "wood");
      cell(map, center + dx, 2, center + dz, "leaves");
    }
  } else {
    throw new RangeError(`Unknown world template: ${name}`);
  }

  map.blocks = Object.values(blocks);
  return map;
}

export function createTemplate(name, size = DEFAULT_WORLD_SIZE) {
  assertSize(size);
  if (size < 16) throw new RangeError("Starter map templates need a world at least 16 blocks wide.");
  return makeTemplate(name, size);
}

export function getTopBlock(world, x, z) {
  let top = null;
  for (const block of world.blocks) {
    if (block.x === x && block.z === z && (!top || block.y > top.y)) top = block;
  }
  return top;
}

export function validateWorld(world) {
  const errors = [];
  if (!world || typeof world !== "object" || world.format !== WORLD_FORMAT) {
    return ["This file is not an MServer Studio world export."];
  }
  if (world.version !== WORLD_VERSION) errors.push(`Unsupported world file version: ${world.version}.`);
  if (typeof world.title !== "string" || !world.title.trim() || world.title.length > 48) errors.push("World name must contain 1 to 48 characters.");
  if (!Number.isInteger(world.size) || world.size < 8 || world.size > 64) errors.push("World size must be between 8 and 64 blocks.");
  if (!Number.isInteger(world.border) || world.border < 8 || world.border > world.size) errors.push("World border must be between 8 and the world size.");
  if (!Array.isArray(world.blocks) || world.blocks.length > MAX_BLOCKS) errors.push(`World may contain at most ${MAX_BLOCKS} blocks.`);
  if (!world.spawn || !Number.isInteger(world.spawn.x) || !Number.isInteger(world.spawn.z)
      || world.spawn.x < 0 || world.spawn.z < 0 || world.spawn.x >= world.size || world.spawn.z >= world.size) {
    errors.push("Spawn point must be inside the world grid.");
  }
  if (Array.isArray(world.blocks) && world.blocks.length <= MAX_BLOCKS) {
    const seen = new Set();
    for (const block of world.blocks) {
      if (!block || !Number.isInteger(block.x) || !Number.isInteger(block.y) || !Number.isInteger(block.z)
          || block.x < 0 || block.z < 0 || block.x >= world.size || block.z >= world.size
          || block.y < 0 || block.y > MAX_HEIGHT || !blockIds.has(block.block)) {
        errors.push("World contains a block with invalid coordinates or an unsupported block type.");
        break;
      }
      const key = blockKey(block.x, block.y, block.z);
      if (seen.has(key)) {
        errors.push("World contains duplicate block coordinates.");
        break;
      }
      seen.add(key);
    }
  }
  return errors;
}

export function rotateClipboard(clipboard) {
  const blocks = clipboard.blocks.map((block) => ({
    ...block,
    x: clipboard.depth - 1 - block.z,
    z: block.x,
  }));
  return { ...clipboard, width: clipboard.depth, depth: clipboard.width, blocks };
}

export function mirrorClipboard(clipboard) {
  return {
    ...clipboard,
    blocks: clipboard.blocks.map((block) => ({ ...block, x: clipboard.width - 1 - block.x })),
  };
}
