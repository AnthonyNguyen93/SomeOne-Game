"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const out = outputDir("mobile-settings");
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await launchBrowser(),
    errors = [];
  try {
    for (const [width, height] of [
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
      await page
        .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
        .tap();
      const toggle = page.locator("#btn-hud-tools"),
        panel = page.locator("#hud-utils");
      const close = page.getByRole("button", {
        name: "Đóng cài đặt",
        exact: true,
      });
      await toggle.tap();
      await panel.locator("summary").tap();
      await page.locator("#mix-voices").evaluate((input) => {
        input.value = "37";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await panel.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      const box = await close.boundingBox();
      assert.ok(
        box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height <= height,
        JSON.stringify(box),
      );
      assert.ok(
        await close.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return el.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          );
        }),
        "close button remains reachable above scrolled settings",
      );
      await page.screenshot({ path: `${out}/${width}-open.png` });
      await close.tap();
      assert.ok(await panel.isHidden());
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.equal(
        await panel.locator("details").evaluate((el) => el.open),
        false,
      );
      assert.equal(
        await page.evaluate(() => NobodyApp.sound.levels.voices),
        37,
      );
      await toggle.tap();
      await toggle.tap();
      assert.ok(await panel.isHidden(), "same gear button closes settings");
      await toggle.tap();
      await page.keyboard.press("Escape");
      assert.ok(await panel.isHidden());
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        "btn-hud-tools",
      );
      // Touching outside dismisses the panel and still activates the chosen action.
      await toggle.tap();
      await page.locator("#btn-phone-stats").tap();
      assert.ok(await panel.isHidden());
      assert.ok(await page.locator("#action-modal").isVisible());
      await page.locator("#modal-close").tap();
      await toggle.tap();
      await page.keyboard.press("KeyM");
      assert.ok(await panel.isHidden());
      assert.ok(await page.locator("#map-modal").isVisible());
      await page.locator("#map-close").tap();
      // Programmatic modal entry (e.g. keyboard shortcuts) must also clear settings.
      await toggle.tap();
      await page.evaluate(() =>
        NobodyApp.openModal("Kiểm tra", (body) => {
          body.textContent = "Tương tác";
        }),
      );
      assert.ok(await panel.isHidden());
      await page.locator("#modal-close").tap();
      const before = await page.evaluate(() => NobodyApp.world.playerX);
      await page.keyboard.down("KeyD");
      await page.waitForTimeout(250);
      await page.keyboard.up("KeyD");
      assert.ok(
        await page.evaluate((x) => NobodyApp.world.playerX > x, before),
        "world controls work after closing settings",
      );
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
    assert.ok(await desktop.locator("#hud-utils").isHidden());
    await desktop.locator("#btn-hud-tools").click();
    assert.ok(await desktop.locator(".hud-utils-head").isVisible());
    await desktop.locator(".sound-mixer summary").click();
    assert.ok(await desktop.locator("#mix-voices").isVisible());
    assert.deepEqual(errors, []);
    console.log(
      "PASS: mobile settings close after scroll, toggle/outside/Escape, dialogs and movement at 667/844/932; desktop audio controls preserved.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
