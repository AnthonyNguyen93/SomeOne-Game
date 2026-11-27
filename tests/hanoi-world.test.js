'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');
require('../js/world/zones.js');
require('../js/world/sprite-loader.js');
require('../js/world/world-canvas.js');

const Zones = globalThis.HanoiZones;
const Loader = globalThis.HanoiSpriteLoader;
const World = globalThis.HanoiWorld;

test('M2: All 4 Hanoi Old Quarter zones connect bidirectionally with valid spots', () => {
  const order = ['alley', 'street', 'construction', 'market'];
  for (let i = 0; i < order.length; i++) {
    const z = Zones.getZone(order[i]);
    assert.strictEqual(z.id, order[i]);
    assert.ok(z.spots.length >= 3);
    if (i > 0) assert.strictEqual(z.leftExit.target, order[i - 1]);
    if (i < order.length - 1) assert.strictEqual(z.rightExit.target, order[i + 1]);
  }

  const nearTea = Zones.findNearbySpot('street', 465);
  assert.ok(nearTea && nearTea.id === 'tea_stall');
});

test('M2: Sprite loader removes outer white background and slices 4 separated poses', () => {
  const w = 120;
  const h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);
  // Fill pure white background
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = 255;
  }
  // Draw 4 dark opaque rectangles representing 4 walking poses separated by white gaps
  const xs = [6, 36, 66, 96];
  for (const sx of xs) {
    for (let y = 6; y < 34; y++) {
      for (let x = sx; x < sx + 18; x++) {
        const p = (y * w + x) * 4;
        rgba[p] = 45;
        rgba[p + 1] = 52;
        rgba[p + 2] = 48;
        rgba[p + 3] = 255;
      }
    }
  }

  Loader.removeOuterWhiteBg(rgba, w, h);
  assert.strictEqual(rgba[3], 0, 'Corner white pixel should become transparent');

  const boxes = Loader.findSpriteBoxes(rgba, w, h, 4);
  assert.strictEqual(boxes.length, 4);
  assert.strictEqual(boxes[0].x, 6);
  assert.strictEqual(boxes[3].x, 96);
});

test('M2: HanoiWorld walks Minh smoothly and transitions seamlessly across zone edges', () => {
  const world = new World();
  assert.strictEqual(world.zoneId, 'street');

  // Walk right until transitioning from street -> construction
  world.keys.right = true;
  for (let i = 0; i < 200 && world.zoneId === 'street'; i++) {
    world.step(1 / 60);
  }
  assert.strictEqual(world.zoneId, 'construction');
  assert.ok(world.playerX >= 70 && world.playerX <= 200);

  // Walk back left from construction -> street
  world.keys.right = false;
  world.keys.left = true;
  for (let i = 0; i < 60 && world.zoneId === 'construction'; i++) {
    world.step(1 / 60);
  }
  assert.strictEqual(world.zoneId, 'street');
});
