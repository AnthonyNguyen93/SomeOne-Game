"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(process.env.GAME_TEST_URL || "http://127.0.0.1:3000/");
    await page.waitForFunction(() => NobodyApp.world.art?.ready);

    // Check every decoded frame. A transparent gap at the waist or a detached
    // shoe should fail even if the rest of the character is intact.
    const cycles = await page.evaluate(() => {
      const world = NobodyApp.world;
      return [world.walkFrames, ...world.art.crowdWalk].map((frames) =>
        frames.map((frame) => {
          const { width, height, anchorX } = frame;
          const { data } = frame
            .getContext("2d")
            .getImageData(0, 0, width, height);
          const mask = new Uint8Array(width * height);
          let floor = 0,
            top = height,
            pixels = 0;
          for (let i = 0; i < mask.length; i++) {
            if (data[i * 4 + 3] <= 140) continue;
            mask[i] = 1;
            const y = Math.floor(i / width);
            top = Math.min(top, y);
            floor = Math.max(floor, y);
            pixels++;
          }
          let waist = 0;
          for (let y = 148; y < 170; y++)
            for (let x = anchorX - 8; x < anchorX + 7; x++)
              waist += mask[y * width + x];

          let main = 0;
          const queue = new Int32Array(mask.length);
          for (let i = 0; i < mask.length; i++) {
            if (!mask[i]) continue;
            queue[0] = i;
            mask[i] = 0;
            let end = 1;
            for (let head = 0; head < end; head++) {
              const current = queue[head],
                x = current % width;
              const y = Math.floor(current / width);
              for (let dy = -1; dy <= 1; dy++)
                for (let dx = -1; dx <= 1; dx++) {
                  const nx = x + dx,
                    ny = y + dy;
                  if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
                  const next = ny * width + nx;
                  if (mask[next]) {
                    mask[next] = 0;
                    queue[end++] = next;
                  }
                }
            }
            main = Math.max(main, end);
          }
          return {
            top,
            floor,
            waist: waist / 330,
            detached: 1 - main / pixels,
          };
        }),
      );
    });
    assert.equal(cycles.length, 5);
    for (const [i, cycle] of cycles.entries()) {
      assert.equal(cycle.length, 32);
      for (const [j, frame] of cycle.entries()) {
        const pose = `character ${i}, pose ${j}`;
        assert.ok(
          Math.abs(frame.floor - 267) <= 3,
          `${pose}: shoe misses floor (${frame.floor})`,
        );
        assert.ok(frame.waist >= 0.93, `${pose}: waist has a gap`);
        assert.ok(frame.detached < 0.005, `${pose}: detached piece`);
        const next = cycle[(j + 1) % cycle.length];
        assert.ok(
          Math.abs(frame.top - next.top) <= 4,
          `${pose}: head jumps at the next frame`,
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: 160 whole-body poses have a connected waist, attached limbs and a stable floor.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
