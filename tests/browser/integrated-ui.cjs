"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright");
const h = require("./campaign.cjs");
const out = process.env.GAME_TEST_OUTPUT || "/workspace/playtest/integrated-qa";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  h.init(b);
  const results = [],
    failedRequests = [];
  try {
    const p = await h.pageFor({ day: 2 });
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("/favicon.ico"))
        failedRequests.push(r.url());
    });
    async function fixture(zone, hour, weather = "clear") {
      await p.evaluate(
        ({ zone, hour, weather }) => {
          const s = new NobodySim({
            day: 2,
            hour,
            weather,
            worldState: { zoneId: zone, playerX: 420 },
            flags: {
              seenStories: [
                "intro_done",
                "after_first_shift",
                "first_debt_payment",
              ],
            },
          });
          localStorage.setItem(NobodyConfig.SAVE_KEY, s.serialize());
        },
        { zone, hour, weather },
      );
      await p.reload({ waitUntil: "networkidle" });
      await p.waitForFunction(
        () =>
          NobodyApp.world.art?.ready &&
          Object.values(NobodyApp.world.imageCache).every(
            (i) => i.complete && i.naturalWidth > 0,
          ),
      );
      await h.dismiss(p);
    }
    for (const zone of ["alley", "food_street", "parking_office"]) {
      for (const [hour, phase] of [
        [6, "morning"],
        [12, "noon"],
        [16, "afternoon"],
        [20, "evening"],
        [22, "late"],
      ]) {
        await fixture(zone, hour);
        assert.equal(
          await p.locator(".top-hud").getAttribute("data-day-phase"),
          phase,
        );
        await p.screenshot({
          path: `${out}/${zone}-${hour}.png`,
          fullPage: true,
        });
        results.push({ zone, hour, phase });
      }
      await fixture(zone, 20, "rain");
      assert.equal(
        await p.evaluate(() => NobodyApp.world.getWeather()),
        "rain",
      );
      await p.screenshot({
        path: `${out}/${zone}-20-rain.png`,
        fullPage: true,
      });
      results.push({ zone, hour: 20, weather: "rain" });
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await fixture("alley", 6);
    await p.evaluate(() => {
      NobodyApp.sim.hour = 14;
      NobodyApp.refreshAll({ skipAlerts: true });
    });
    await p.waitForFunction(() => NobodyApp.world._light.a === 1);
    results.push({ reducedMotion: "instant phase change" });
    await p.close();
    const m = await h.pageFor({ hour: 8 }, true);
    const layout = await m.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: innerWidth,
      canvasTop: document.querySelector("#world-canvas").getBoundingClientRect()
        .top,
    }));
    assert.ok(layout.width <= layout.viewport, JSON.stringify(layout));
    assert.ok(layout.canvasTop <= 300, JSON.stringify(layout));
    assert.equal(await m.locator("#mobile-zone-select").inputValue(), "alley");
    assert.equal(await m.locator("#btn-map").innerText(), "Bản đồ");
    await h.dismiss(m);
    await m.locator("#btn-map").tap();
    await m.getByRole("button", { name: "Phố Bãi Xe", exact: true }).tap();
    await m.getByRole("button", { name: "Đi tới", exact: true }).tap();
    await m.waitForFunction(
      () =>
        NobodyApp.world.zoneId === "parking_office" &&
        !NobodyApp.world.transition,
    );
    const box = await m.locator("#world-canvas").boundingBox();
    await m.touchscreen.tap(
      box.x + (390 / 1280) * box.width,
      box.y + (400 / 720) * box.height,
    );
    await m.locator("#action-modal:not(.hidden)").waitFor();
    const receipt = await h.parking(m, ["direct", "checked", "direct"]);
    assert.equal(receipt.result.fine, 0);
    assert.ok((await m.evaluate(() => NobodyApp.sim.hour)) >= 11);
    assert.equal(
      await m.locator(".top-hud").getAttribute("data-day-phase"),
      "noon",
    );
    await m.locator("#btn-hud-tools").click();
    assert.equal(
      await m.locator("#btn-hud-tools").getAttribute("aria-expanded"),
      "true",
    );
    await m.locator("#btn-save").click();
    const money = await m.evaluate(() => NobodyApp.sim.money);
    await m.reload({ waitUntil: "networkidle" });
    await h.dismiss(m);
    assert.equal(await m.evaluate(() => NobodyApp.sim.money), money);
    assert.equal(
      await m.locator("#mobile-zone-select").inputValue(),
      "parking_office",
    );
    assert.equal(
      await m.locator(".top-hud").getAttribute("data-day-phase"),
      "noon",
    );
    await m.screenshot({
      path: `${out}/mobile-parking-after-shift-reload.png`,
      fullPage: true,
    });
    await m.locator("#btn-map").click();
    await m.locator("#map-modal").waitFor({ state: "visible" });
    await m.locator("#map-close").click();
    results.push({
      mobile: layout,
      flow: "corner map -> canvas tap -> practice -> real parking -> noon -> save via drawer -> reload",
      pay: receipt.result.pay,
    });
    assert.deepEqual(h.errors, []);
    assert.deepEqual(failedRequests, []);
    fs.writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ results, errors: h.errors, failedRequests }, null, 2),
    );
    console.log(
      JSON.stringify({
        passed: results.length,
        errors: h.errors,
        failedRequests,
        out,
      }),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
