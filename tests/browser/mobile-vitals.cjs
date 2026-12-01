"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const out = outputDir("mobile-vitals");
fs.mkdirSync(out, { recursive: true });
const keys = ["stamina", "mood", "hunger", "health", "hygiene"];
async function visibleVitals(page, width, height) {
  const strip = page.locator("#phone-vitals");
  assert.ok(await strip.isVisible());
  assert.equal(await strip.getByRole("progressbar").count(), 5);
  const box = await strip.boundingBox();
  assert.ok(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= width &&
      box.y + box.height <= height,
    JSON.stringify(box),
  );
  for (const key of keys) {
    const bar = page.locator(`#phone-vital-${key}`);
    const val = await page.evaluate((k) => NobodyApp.sim[k], key);
    assert.equal(await bar.getAttribute("aria-valuenow"), String(val));
    assert.equal(await bar.locator("b").innerText(), `${val}/100`);
    assert.equal(
      await bar
        .locator(".phone-vital-track span")
        .evaluate((el) => parseFloat(el.style.width)),
      val,
    );
    assert.ok(
      await bar
        .locator(".phone-vital-line")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      "labels and numeric values fit",
    );
  }
  const modal = page.locator(
    "#action-modal:not(.hidden) .modal-card, #map-modal:not(.hidden) .modal-card",
  );
  if (await modal.count()) {
    const r = await modal.boundingBox();
    assert.ok(
      r.y >= box.y + box.height && r.y + r.height <= height + 1,
      "dialogs must fit below the permanent vital strip",
    );
  }
}
(async () => {
  const browser = await launchBrowser(),
    errors = [];
  try {
    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [844, 390],
      [932, 430],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(gameUrl, { waitUntil: "networkidle" });
      await page.waitForFunction(() => NobodyApp?.world.art?.ready);
      await visibleVitals(page, width, height);
      await page
        .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
        .tap();
      await visibleVitals(page, width, height);
      const world = await page.locator("#world-canvas").boundingBox();
      assert.ok(
        world.y >= (await page.locator(".top-hud").boundingBox()).y,
        "vitals do not cover the street",
      );
      assert.ok(Math.abs(world.width / world.height - 16 / 9) < 0.02);
      await page.screenshot({ path: `${out}/${width}-street.png` });
      await page.locator("#btn-phone-stats").tap();
      await visibleVitals(page, width, height);
      await page.locator("#modal-close").tap();
      await page.locator("#btn-map").tap();
      await visibleVitals(page, width, height);
      await page.locator("#map-close").tap();
      await page.locator("#btn-hud-tools").tap();
      await page.locator(".sound-mixer summary").tap();
      await visibleVitals(page, width, height);
      await page
        .getByRole("button", { name: "Đóng cài đặt", exact: true })
        .tap();
      // Exercise an actual interactive shift with the persistent HUD above it.
      await page.evaluate(() =>
        NobodyApp.openSpotInteraction(
          HanoiZones.ZONES.construction.spots.find((s) => s.id === "scrap_job"),
        ),
      );
      await page
        .getByRole("button", { name: /Ca thường/ })
        .first()
        .tap();
      await page
        .getByRole("button", { name: "Bắt đầu ca tương tác", exact: true })
        .tap();
      await visibleVitals(page, width, height);
      await page.screenshot({ path: `${out}/${width}-work.png` });
      await page
        .getByRole("button", {
          name: "Kết thúc ca — quyết toán phần đã làm",
          exact: true,
        })
        .tap();
      await page
        .getByRole("button", {
          name: "Chốt ca — chỉ tính phần đã làm",
          exact: true,
        })
        .tap();
      await page.getByRole("button", { name: /Xác nhận/ }).tap();
      await page.evaluate(() => {
        const a = NobodyApp;
        a.closeModal({ skipAlerts: true });
        a.sim.stamina = 10;
        a.sim.mood = 14;
        a.sim.hunger = 19;
        a.sim.health = 24;
        a.sim.hygiene = 20;
        a.renderHUD();
        a.sim.saveToStorage();
      });
      for (const key of keys)
        assert.equal(
          await page.locator(`#phone-vital-${key}`).getAttribute("data-level"),
          "critical",
        );
      await visibleVitals(page, width, height);
      await page.screenshot({ path: `${out}/${width}-low.png` });
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForFunction(() => NobodyApp?.world.art?.ready);
      await visibleVitals(page, width, height);
      // Real food action must update this HUD and the desktop values from one state.
      await page.evaluate(() =>
        NobodyApp.openSpotInteraction(
          HanoiZones.ZONES.street.spots.find((s) => s.id === "rice_shop"),
        ),
      );
      await page.getByRole("button", { name: /Ăn cơm/ }).tap();
      assert.ok(await page.evaluate(() => NobodyApp.sim.hunger > 19));
      await visibleVitals(page, width, height);
      assert.equal(
        await page.locator("#phone-vital-hunger b").innerText(),
        await page.locator("#val-hunger").textContent(),
      );
      await page.evaluate((keys) => {
        for (const key of keys) NobodyApp.sim[key] = 30;
        NobodyApp.renderHUD();
      }, keys);
      for (const key of keys) {
        const bar = page.locator(`#phone-vital-${key}`);
        assert.equal(await bar.getAttribute("data-level"), "warning");
        assert.ok(await bar.locator(".phone-vital-alert").isVisible());
        assert.match(await bar.getAttribute("aria-valuetext"), /Thấp/);
      }
      await visibleVitals(page, width, height);
      await page.close();
    }
    const desktop = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    await desktop.goto(gameUrl);
    await desktop.waitForFunction(() => NobodyApp?.world.art?.ready);
    await desktop
      .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
      .click();
    assert.ok(await desktop.locator("#phone-vitals").isHidden());
    assert.ok(await desktop.locator(".vitals-card").isVisible());
    assert.deepEqual(errors, []);
    console.log(
      "PASS: all 5 vitals always visible on 568/667/844/932, including films/dialogs/map/settings/shifts; low warnings, saved-state reload and food updates; desktop preserved.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
