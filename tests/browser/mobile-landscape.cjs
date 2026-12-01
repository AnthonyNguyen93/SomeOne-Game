"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const out = "/workspace/playtest/mobile-qa";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    page.on("pageerror", (e) => errors.push(e.message));
    const cdp = await page.context().newCDPSession(page);
    async function rotate(width, height) {
      await page.setViewportSize({ width, height });
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: true,
        screenWidth: width,
        screenHeight: height,
        screenOrientation: {
          type: width > height ? "landscapePrimary" : "portraitPrimary",
          angle: width > height ? 90 : 0,
        },
      });
      await page.waitForTimeout(180);
    }
    await rotate(390, 844);
    await page.goto(process.env.GAME_TEST_URL || "http://127.0.0.1:3000/", {
      waitUntil: "networkidle",
    });
    await page.waitForFunction(
      () => window.NobodyApp?.world.walkFrames.length > 0,
    );
    assert.ok(await page.locator("#orientation-gate").isVisible());
    assert.ok(await page.locator(".shell").evaluate((e) => e.inert));
    await page.screenshot({ path: `${out}/portrait.png` });
    await rotate(844, 390);
    assert.ok(await page.locator("#orientation-gate").isHidden());
    await page.getByRole("button", { name: "Bắt đầu phim", exact: true }).tap();
    await page.waitForFunction(() => !NobodyApp.sound._openingAudio.paused);
    await rotate(390, 844);
    assert.equal(
      await page.evaluate(() => NobodyApp.sound._openingAudio.paused),
      true,
    );
    await rotate(844, 390);
    await page.waitForFunction(() => !NobodyApp.sound._openingAudio.paused);
    await page.evaluate(() => {
      NobodyApp.closeModal();
      NobodyApp.sim.flags.morningBanner = null;
      NobodyApp.sim.flags.seenStories = ["intro_done", "after_first_shift"];
    });
    for (
      let i = 0;
      i < 8 && (await page.locator("#action-modal").isVisible());
      i++
    )
      await page.keyboard.press("Escape");
    const canvas = await page.locator("#world-canvas").boundingBox();
    assert.ok(
      canvas.x >= 0 &&
        canvas.y >= 0 &&
        canvas.x + canvas.width <= 845 &&
        canvas.y + canvas.height <= 391,
      JSON.stringify(canvas),
    );
    assert.ok(Math.abs(canvas.width / canvas.height - 16 / 9) < 0.02);
    const x = await page.evaluate(() => NobodyApp.world.playerX);
    const move = await page.locator("#world-right").boundingBox();
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: move.x + 20, y: move.y + 20 }],
    });
    await page.waitForTimeout(450);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    assert.ok(
      await page.evaluate((x) => NobodyApp.world.playerX > x, x),
      "touch movement works",
    );
    await page.screenshot({ path: `${out}/landscape.png` });
    await page.getByRole("button", { name: "Thể trạng", exact: true }).tap();
    assert.equal(await page.locator("#modal-body progress").count(), 5);
    await page.keyboard.press("Escape");
    await page.locator("#btn-map").tap();
    assert.ok(await page.locator("#map-modal").isVisible());
    await page.keyboard.press("Escape");
    // Exercise the actual timed job, not a synthetic timer.
    await page.evaluate(() => {
      NobodyApp.openSpotInteraction(
        HanoiZones.ZONES.construction.spots.find((s) => s.id === "scrap_job"),
      );
    });
    await page
      .getByRole("button", { name: /Ca thường/ })
      .first()
      .tap();
    await page
      .getByRole("button", { name: "Bắt đầu ca tương tác", exact: true })
      .tap();
    await page.waitForTimeout(450);
    await rotate(390, 844);
    const before = await page.evaluate(() => ({
      elapsed: NobodyApp.sim.activeShift.progress.elapsed,
      now: NobodyMobileOrientation.now(),
      x: NobodyApp.world.playerX,
    }));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(700);
    const after = await page.evaluate(() => ({
      elapsed: NobodyApp.sim.activeShift.progress.elapsed,
      now: NobodyMobileOrientation.now(),
      x: NobodyApp.world.playerX,
    }));
    assert.deepEqual(
      after,
      before,
      "job, world and virtual clock freeze in portrait",
    );
    assert.ok(await page.locator("#action-modal").evaluate((e) => e.inert));
    await rotate(667, 375);
    assert.ok(await page.locator("#orientation-gate").isHidden());
    await page.waitForTimeout(300);
    assert.ok(
      await page.evaluate(
        (t) => NobodyApp.sim.activeShift.progress.elapsed > t,
        before.elapsed,
      ),
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: `${out}/job-small-landscape.png` });
    // Manual pause must survive a rotation round trip.
    await page.getByRole("button", { name: "Tạm dừng", exact: true }).tap();
    const paused = await page.evaluate(
      () => NobodyApp.sim.activeShift.progress.elapsed,
    );
    await rotate(375, 667);
    await rotate(667, 375);
    await page.waitForTimeout(450);
    assert.equal(
      await page.evaluate(() => NobodyApp.sim.activeShift.progress.elapsed),
      paused,
    );
    const desktop = await browser.newPage({
      viewport: { width: 500, height: 850 },
    });
    await desktop.goto(process.env.GAME_TEST_URL || "http://127.0.0.1:3000/", {
      waitUntil: "networkidle",
    });
    assert.ok(await desktop.locator("#orientation-gate").isHidden());
    assert.deepEqual(errors, []);
    console.log(
      "PASS: portrait gate, landscape fit, touch movement, stats/map, timed-shift pause/resume, manual pause, desktop.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
