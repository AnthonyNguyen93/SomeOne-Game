"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
require("../js/core/config.js");
require("../js/world/zones.js");
require("../js/world/npcs.js");
require("../js/world/sprite-loader.js");
require("../js/world/painted-world.js");
require("../js/world/world-canvas.js");
const World = globalThis.HanoiWorld;

test("Painted movement follows the same distance and gait at 30, 60 and 120 fps, then comes to rest", () => {
  const measurements = [30, 60, 120].map((fps) => {
    const w = new World();
    w.moveToZone("alley", 300, { instant: true });
    w.keys.right = true;
    for (let i = 0; i < fps * 2; i++) w.step(1 / fps);
    const distance = w.playerX - 300;
    // A cycle now covers 148 world pixels, matching the painted feet's sweep.
    assert.ok(Math.abs(w.walkAnim - 3 - (distance / 148) * 12) < 1e-8);
    w.keys.right = false;
    for (let i = 0; i < fps; i++) w.step(1 / fps);
    assert.equal(w.velocity, 0);
    assert.equal(w.isMoving, false);
    return w.playerX;
  });
  assert.ok(
    Math.max(...measurements) - Math.min(...measurements) < 4,
    measurements.join(","),
  );
});

test("Click-to-talk stops beside an NPC and invokes the interaction once without overshooting", () => {
  let count = 0;
  const w = new World({ onInteractNpc: () => count++ });
  w.moveToZone("alley", 500, { instant: true });
  w.walkTo(785, null, globalThis.HanoiNpcs.NAMED_NPCS.ba_tam);
  for (let i = 0; i < 300; i++) w.step(1 / 60);
  assert.equal(count, 1);
  assert.equal(w.targetX, null);
  assert.ok(Math.abs(w.playerX - 701) < 1);
  assert.equal(w.pendingNpc, null);
  w.walkTo(1000, null, globalThis.HanoiNpcs.NAMED_NPCS.ba_tam);
  w.moveToZone("street", 400, { instant: true });
  assert.equal(w.pendingNpc, null);
  assert.equal(w.velocity, 0);
});

test("All eight painted districts have distinct assets and local fixture positions; morning and afternoon reverse the sun", () => {
  const art = globalThis.HanoiPaintedWorld,
    scenes = Object.values(art.SCENES),
    w = new World();
  assert.equal(scenes.length, 8);
  assert.equal(new Set(scenes.map((s) => s.src)).size, 8);
  for (const s of scenes) {
    assert.ok(s.src.endsWith(".webp"));
    assert.ok(s.lamps.length > 0);
    for (const [x, y, r] of s.lamps) {
      assert.ok(x > 0 && x < 1280 && y > 0 && y < 635 && r > 50);
    }
  }
  assert.ok(w._getTargetLightWeights(6).sunX < 0);
  assert.ok(w._getTargetLightWeights(16).sunX > 0);
  assert.ok(
    w._getTargetLightWeights(12).shadowScale <
      w._getTargetLightWeights(6).shadowScale,
  );
  assert.equal(art.nearestLamp("alley", 450)[0], 463);
});
