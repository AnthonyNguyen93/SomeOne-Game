"use strict";
const assert = require("node:assert/strict");
const { launchBrowser, gameUrl } = require("./environment.cjs");
(async () => {
  const b = await launchBrowser(),
    errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1015, height: 922 } });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(gameUrl);
    await p.waitForFunction(() => NobodyApp?.world.art?.ready);
    await p
      .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
      .click();
    for (const zone of ["market", "food_street"]) {
      const records = await p.evaluate((zone) => {
        const a = NobodyApp,
          w = a.world,
          z = HanoiZones.ZONES[zone];
        a.sim.hour = 11;
        a.renderHUD();
        const sp = z.spots.find(
          (s) => s.id === (zone === "market" ? "clothing_shop" : "waiter_job"),
        );
        w.moveToZone(zone, sp.x, { instant: true });
        w.nearbySpot = sp;
        a.sim.setPinnedDest({
          zoneId: zone,
          spotId: z.spots.find((s) => s.id !== sp.id).id,
        });
        const ctx = w.ctx,
          original = ctx.fillText,
          texts = [];
        ctx.fillText = function (text, x, y, ...args) {
          texts.push({ text: String(text), y });
          return original.call(this, text, x, y, ...args);
        };
        w.render();
        const labels = texts.splice(0),
          times = [];
        for (const hour of [11, 18, 20]) {
          a.sim.hour = hour;
          a.renderHUD();
          w.timeCue = { hour, until: w.visualTime + 10 };
          w.render();
          const c = w.canvas.getBoundingClientRect(),
            hud = document.querySelector(".top-hud").getBoundingClientRect();
          times.push({
            hour,
            top: c.top + (w.hudSafeTop() * c.height) / 720,
            bottom: hud.bottom,
            texts: texts.splice(0),
          });
        }
        w.transition = {
          targetZoneId: "parking_office",
          travelHint: "Đang chuyển khu",
          alpha: 1,
          timer: 0,
        };
        w.render();
        const transition = texts.splice(0);
        w.transition = null;
        ctx.fillText = original;
        return { labels, times, transition };
      }, zone);
      const e = records.labels.find((t) => t.text.startsWith("[E]"));
      const pin = records.labels.find((t) => t.text.startsWith("📌 Đích ghim"));
      const npc = records.labels.find((t) =>
        t.text.endsWith(
          zone === "market" ? "Cô Lan (Hàng vải)" : "Chị Hoa (Quán Phở)",
        ),
      );
      assert.ok(e && npc);
      assert.ok(Math.abs(e.y - npc.y) > 36);
      if (pin) assert.ok(Math.abs(e.y - pin.y) > 36);
      for (const t of records.times) {
        assert.ok(t.top > t.bottom);
        assert.ok(t.texts.some((v) => v.text.startsWith(`${t.hour}:00 ·`)));
      }
      assert.ok(
        !records.transition.some(
          (t) =>
            t.text.startsWith("[E]") ||
            t.text.startsWith("📌 Đích ghim") ||
            t.text.endsWith("Cô Lan (Hàng vải)"),
        ),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: market/food label lanes, 11/18/20h notices below HUD, transition hides scene labels, no console errors.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
