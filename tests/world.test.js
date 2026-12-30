import test from "node:test";
import assert from "node:assert/strict";
import {
  TEMPLATE_NAMES,
  blockKey,
  createTemplate,
  getTopBlock,
  mirrorClipboard,
  rotateClipboard,
  validateWorld,
} from "../src/world.js";

test("all starter maps are valid editable voxel worlds with an in-bounds spawn", () => {
  for (const name of TEMPLATE_NAMES) {
    const world = createTemplate(name);
    assert.deepEqual(validateWorld(world), [], name);
    assert.ok(world.blocks.length > 0, name);
    assert.ok(world.spawn.x >= 0 && world.spawn.x < world.size, name);
    assert.ok(world.spawn.z >= 0 && world.spawn.z < world.size, name);
    assert.equal(new Set(world.blocks.map((block) => blockKey(block.x, block.y, block.z))).size, world.blocks.length, name);
  }
});

test("validates imported world format, bounds, block types, and duplicate coordinates", () => {
  const world = createTemplate("Lobby");
  assert.deepEqual(validateWorld(world), []);
  assert.match(validateWorld({ ...world, blocks: [{ x: 25, y: 0, z: 0, block: "grass" }] })[0], /invalid coordinates/);
  assert.match(validateWorld({ ...world, blocks: [{ x: 0, y: 0, z: 0, block: "unknown" }] })[0], /invalid coordinates/);
  assert.match(validateWorld({ ...world, blocks: [world.blocks[0], { ...world.blocks[0] }] })[0], /duplicate block/);
  assert.match(validateWorld({ ...world, spawn: { x: 99, z: 0 } })[0], /Spawn point/);
  assert.throws(() => createTemplate("Parkour course", 8), /at least 16/);
});

test("rotates and mirrors copied region coordinates without changing their block data", () => {
  const clipboard = {
    width: 3,
    depth: 2,
    blocks: [{ x: 0, y: 2, z: 0, block: "stone" }, { x: 2, y: 0, z: 1, block: "glass" }],
  };
  assert.deepEqual(rotateClipboard(clipboard), {
    width: 2,
    depth: 3,
    blocks: [{ x: 1, y: 2, z: 0, block: "stone" }, { x: 0, y: 0, z: 2, block: "glass" }],
  });
  assert.deepEqual(mirrorClipboard(clipboard).blocks, [
    { x: 2, y: 2, z: 0, block: "stone" },
    { x: 0, y: 0, z: 1, block: "glass" },
  ]);
});

test("finds the highest block in a column", () => {
  const world = createTemplate("Survival spawn");
  const top = getTopBlock(world, world.spawn.x, world.spawn.z);
  assert.equal(top.y, 0);
  assert.equal(getTopBlock(world, 0, 0), null);
});
