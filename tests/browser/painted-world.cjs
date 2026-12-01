"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, outputDir } = require("./environment.cjs");
const h = require("./campaign.cjs");
const out = outputDir("painted-qa");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await launchBrowser();
  h.init(b);
  const results = [],
    errors = [],
    failures = [];
  try {
    const p = await h.pageFor({ day: 2 });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("/favicon.ico"))
        failures.push(r.url());
    });
    await p.waitForFunction(
      () =>
        NobodyApp.world.art?.ready &&
        Object.values(NobodyApp.world.imageCache).every(
          (i) => i.complete && i.naturalWidth > 0,
        ),
    );
    await h.dismiss(p);
    const zones = await p.evaluate(() => Object.keys(HanoiZones.ZONES));
    for (const zone of zones) {
      const lights = [];
      for (const hour of [6, 12, 16, 20, 23]) {
        const data = await p.evaluate(
          ({ zone, hour }) => {
            const a = NobodyApp;
            a.sim.hour = hour;
            a.sim.weather = "clear";
            a.world.moveToZone(zone, 600, { instant: true });
            a.world.syncLighting();
            a.refreshAll({ skipAlerts: true });
            a.world.render(0);
            const pixels = a.world.ctx.getImageData(0, 0, 1280, 720).data;
            let mean = 0;
            for (let i = 0; i < pixels.length; i += 64)
              mean +=
                pixels[i] * 0.2126 +
                pixels[i + 1] * 0.7152 +
                pixels[i + 2] * 0.0722;
            return {
              mean: mean / (pixels.length / 64),
              light: { ...a.world._light },
              phase: a.sim.getDayPhase().id,
            };
          },
          { zone, hour },
        );
        assert.ok(Number.isFinite(data.mean) && data.mean > 12);
        lights.push(data.mean);
        await p
          .locator("#world-canvas")
          .screenshot({ path: `${out}/${zone}-${hour}.png` });
        results.push({ zone, hour, mean: data.mean, phase: data.phase });
      }
      assert.ok(
        lights[3] < lights[1] * 0.85,
        `${zone}: night must read darker than noon`,
      );
      assert.ok(
        lights[4] <= lights[3] + 1,
        `${zone}: late night must not become brighter`,
      );
    }
    await p.evaluate(() => {
      const a = NobodyApp;
      a.sim.hour = 20;
      a.sim.weather = "rain";
      a.world.moveToZone("food_street", 700, { instant: true });
      a.world.syncLighting();
      a.refreshAll({ skipAlerts: true });
    });
    await p.screenshot({ path: `${out}/food-night-rain.png`, fullPage: true });
    results.push({ weather: "night rain" });
    await p.evaluate(() => {
      const a = NobodyApp;
      a.sim.hour = 6;
      a.sim.weather = "clear";
      a.world.moveToZone("alley", 700, { instant: true });
      a.world.syncLighting();
      a.refreshAll({ skipAlerts: true });
    });
    await p.keyboard.press("e");
    await p.locator("#action-modal:not(.hidden)").waitFor();
    assert.equal(await p.locator(".painted-dialogue-portrait").count(), 1);
    await p.screenshot({ path: `${out}/dialogue.png`, fullPage: true });
    await h.dismiss(p);
    results.push({ interaction: "E talks to real NPC beside player" });
    await p.locator("#btn-map").click();
    assert.equal(await p.locator("[data-map-zone]").count(), 8);
    await p.screenshot({ path: `${out}/map.png`, fullPage: true });
    await p.locator("#map-close").click();
    results.push({ map: "eight illustrated destinations" });
    await p.evaluate(() =>
      NobodyApp.world.moveToZone("alley", 400, { instant: true }),
    );
    const x = await p.evaluate(() => NobodyApp.world.playerX);
    await p.keyboard.down("d");
    await p.waitForTimeout(450);
    await p.keyboard.up("d");
    await p.waitForTimeout(400);
    assert.ok(await p.evaluate((x) => NobodyApp.world.playerX > x + 50, x));
    assert.equal(await p.evaluate(() => NobodyApp.world.isMoving), false);
    await p.locator("#btn-hud-tools").click();
    await p.locator("#btn-save").click();
    await p.locator("#btn-hud-tools-close").click();
    const saved = await p.evaluate(() => ({
      money: NobodyApp.sim.money,
      hour: NobodyApp.sim.hour,
    }));
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForFunction(() => NobodyApp.world.art?.ready);
    assert.deepEqual(
      await p.evaluate(() => ({
        money: NobodyApp.sim.money,
        hour: NobodyApp.sim.hour,
      })),
      saved,
    );
    await h.dismiss(p);
    results.push({ movement: "keyboard and save/reload" });
    await p.close();
    const m = await h.pageFor({ day: 2, hour: 6 }, true);
    m.on("pageerror", (e) => errors.push(e.message));
    await m.waitForFunction(() => NobodyApp.world.art?.ready);
    await h.dismiss(m);
    assert.ok(
      await m.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.ok(
      await m.evaluate(
        () =>
          document.querySelector("#world-canvas").getBoundingClientRect().top <
          300,
      ),
    );
    await m
      .locator("#world-right")
      .dispatchEvent("pointerdown", { pointerId: 1, pointerType: "touch" });
    await m.waitForTimeout(350);
    await m
      .locator("#world-right")
      .dispatchEvent("pointercancel", { pointerId: 1, pointerType: "touch" });
    await m.waitForTimeout(400);
    assert.equal(await m.evaluate(() => NobodyApp.world.keys.right), false);
    assert.equal(await m.evaluate(() => NobodyApp.world.isMoving), false);
    await m.screenshot({ path: `${out}/mobile.png`, fullPage: true });
    results.push({
      mobile: "held movement cancels, readable scene, no overflow",
    });
    await m.emulateMedia({ reducedMotion: "reduce" });
    await m.evaluate(() => {
      NobodyApp.sim.hour = 16;
      NobodyApp.refreshAll({ skipAlerts: true });
    });
    await m.waitForFunction(() => NobodyApp.world._light.a === 1);
    results.push({
      reducedMotion: "instant lighting, no decorative leaf motion",
    });
    await m.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    fs.writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ results, errors, failures }, null, 2),
    );
    console.log(JSON.stringify({ passed: results.length, errors, failures }));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
