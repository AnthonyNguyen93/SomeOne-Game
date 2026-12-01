"use strict";
const assert = require("node:assert/strict");
const { launchBrowser, gameUrl } = require("./environment.cjs");

(async () => {
  const browser = await launchBrowser();
  const errors = [];
  try {
    for (const [width, height] of [[1015, 922], [1280, 800]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("response", response => {
        if (response.status() >= 400) errors.push(response.url());
      });
      await page.goto(gameUrl);
      await page.waitForFunction(() => NobodyApp?.world.art?.ready);
      await page.getByRole("button", { name: "Bỏ qua vào ngõ", exact: true }).click();

      const scenes = await page.evaluate(() => {
        const app = NobodyApp;
        const world = app.world;
        const ctx = world.ctx;
        const original = ctx.fillText;
        const records = [];
        const texts = [];
        ctx.fillText = function (value, x, y, ...args) {
          texts.push({ text: String(value), x, y, width: ctx.measureText(value).width });
          return original.call(this, value, x, y, ...args);
        };
        const focusSpots = {
          street: "tea_stall", food_street: "chi_hoa",
          market: "clothing_shop", park: "park_workout", night_alley: "massage_parlor"
        };
        try {
          for (const zone of Object.values(HanoiZones.ZONES)) {
            for (const hour of [11, 18, 19, 20]) {
              app.sim.hour = hour;
              app.renderHUD();
              const near = zone.spots.find(s => s.id === focusSpots[zone.id]) || zone.spots[0];
              const other = zone.spots.find(s => s.id !== near.id);
              world.moveToZone(zone.id, near.x, { instant: true });
              world.nearbySpot = near;
              app.sim.setPinnedDest({ zoneId: zone.id, spotId: other.id });
              world._light = world._getTargetLightWeights(hour);
              world.timeCue = { hour, until: world.visualTime + 5 };
              world.render();
              const canvas = world.canvas.getBoundingClientRect();
              const hud = document.querySelector(".top-hud").getBoundingClientRect();
              records.push({
                zone: zone.id, hour, spotLabel: near.label,
                npc: HanoiNpcs.getZoneNpcs(zone.id, hour)[0]?.name,
                bannerTop: canvas.top + world.hudSafeTop() * canvas.height / 720,
                hudBottom: hud.bottom, bannerBottom: world.hudSafeTop() + 80,
                labels: texts.splice(0)
              });
            }
          }
          world.transition = {
            targetZoneId: "parking_office", travelHint: "Đang chuyển khu",
            alpha: 1, timer: 0
          };
          world.render();
          return { records, transition: texts.splice(0) };
        } finally {
          ctx.fillText = original;
          world.transition = null;
        }
      });
      for (const r of scenes.records) {
        const context = `${width}px · ${r.zone} · ${r.hour}:00`;
        const spot = r.labels.find(t => t.text.endsWith(r.spotLabel));
        const pin = r.labels.find(t => t.text.startsWith("📌 Đích ghim"));
        const npc = r.labels.find(t => r.npc && t.text.endsWith(r.npc));
        assert.ok(spot && pin, context);
        assert.ok(!r.npc || npc, context);
        assert.ok(r.bannerTop > r.hudBottom && r.bannerBottom < pin.y - 18, context);
        assert.ok(r.labels.some(t => t.text.startsWith(`${r.hour}:00 ·`)), context);
        assert.ok(Math.abs(spot.y - pin.y) > 36, context);
        if (npc) assert.ok(Math.abs(spot.y - npc.y) > 36, context);
        for (const label of [spot, pin]) {
          assert.ok(label.x - label.width / 2 >= 0 && label.x + label.width / 2 <= 1280, context);
        }
      }
      assert.ok(!scenes.transition.some(t => /\[E\]|Đích ghim|Bé Linh/.test(t.text)));
      await page.close();
    }
    assert.deepEqual(errors, []);
    console.log("PASS: labels and notices below the HUD in 8 districts at 11/18/19/20h, both desktop sizes, with no scene labels during transitions.");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
