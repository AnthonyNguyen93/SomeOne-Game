"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
require("../js/world/zones.js");
require("../js/world/npcs.js");
require("../js/world/sprite-loader.js");
require("../js/world/painted-world.js");
require("../js/world/world-canvas.js");

test("reversing direction turns the character when its velocity reverses", () => {
  const w = new globalThis.HanoiWorld();
  w.moveToZone("street", 500, { instant: true });
  w.keys.right = true;
  for (let i = 0; i < 30; i++) w.step(1 / 60);
  w.keys.right = false;
  w.keys.left = true;
  for (let i = 0; i < 15; i++) {
    w.step(1 / 60);
    if (Math.abs(w.velocity) > 2) assert.equal(w.facing, Math.sign(w.velocity));
  }
  assert.equal(w.facing, -1);
});

test("pedestrians stop before turning and accelerate into the return walk", () => {
  const w = new globalThis.HanoiWorld();
  const loc = globalThis.HanoiNpcs.getZoneAmbientLocals(w.zoneId, 8).find(
    (l) => l.speed && l.patrolMax !== undefined,
  );
  assert.ok(loc);
  const st = (w.ambientState[loc.id] = {
    x: loc.patrolMax - 0.5,
    facing: 1,
    velocity: 5,
    pause: 0,
    distance: 0,
  });
  w.step(1 / 60);
  assert.equal(st.facing, 1);
  assert.equal(st.velocity, 0);
  assert.ok(st.pause > 1);
  for (let i = 0; i < 20; i++) w.step(1 / 60);
  assert.equal(st.facing, 1);
  for (let i = 0; i < 30; i++) w.step(1 / 60);
  assert.equal(st.facing, -1);
  assert.equal(st.velocity, 0);
  while (st.pause > 0) w.step(1 / 60);
  w.step(1 / 60);
  assert.ok(st.velocity < 0 && Math.abs(st.velocity) < loc.speed * 1.6);
});

test("a blocked character stands still instead of walking and playing steps against a wall", () => {
  let steps = 0;
  const w = new globalThis.HanoiWorld({ onStepAudio: () => steps++ });
  w.moveToZone("alley", 70, { instant: true });
  w.playerX = 46;
  w.keys.left = true;
  const phase = w.walkAnim;
  for (let i = 0; i < 60; i++) w.step(1 / 60);
  assert.equal(w.playerX, 46);
  assert.equal(w.isMoving, false);
  assert.equal(w.walkAnim, phase);
  assert.equal(steps, 0);
});
