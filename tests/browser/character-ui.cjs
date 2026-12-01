"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const out = outputDir("character-ui");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await launchBrowser(),
    errors = [];
  try {
    for (const [width, height, mobile] of [
      [1024, 768, false],
      [1440, 900, false],
      [1920, 1080, false],
      [568, 320, true],
      [667, 375, true],
      [844, 390, true],
      [932, 430, true],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: 2,
      });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(gameUrl);
      await p.waitForFunction(
        () =>
          NobodyApp?.world.art?.ready &&
          [
            ...document
              .getElementById("hud-portrait")
              .getContext("2d")
              .getImageData(0, 0, 96, 96).data,
          ].some((v, i) => i % 4 === 3 && v > 0),
      );
      await p
        .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
        .click();
      const button = p.locator("#btn-phone-stats"),
        avatar = p.locator("#hud-portrait");
      const r = await button.boundingBox(),
        day = await p.locator("#hud-day").boundingBox(),
        a = await avatar.boundingBox();
      assert.ok(
        r.x < day.x && r.x < 90 && r.y < 180,
        "portrait opens character details at upper left",
      );
      assert.ok(
        a.width === a.height && a.width <= 36 && a.height <= 36,
        "HUD bitmap never expands",
      );
      const before = await avatar.evaluate((c) =>
        c
          .getContext("2d")
          .getImageData(0, 0, 96, 96)
          .data.reduce((sum, v) => sum + v, 0),
      );
      await p.evaluate(() => {
        NobodyApp.sim.mood = 30;
        NobodyApp.renderPortrait();
      });
      const after = await avatar.evaluate((c) =>
        c
          .getContext("2d")
          .getImageData(0, 0, 96, 96)
          .data.reduce((sum, v) => sum + v, 0),
      );
      assert.notEqual(after, before, "HUD portrait tracks character mood");
      if (width === 1440 || width === 667)
        await p.screenshot({ path: `${out}/${width}-main.png` });
      await button.click();
      const picture = p.locator(".phone-stats-portrait"),
        size = await picture.boundingBox();
      assert.ok(
        Math.abs(size.width - size.height) < 1 &&
          size.width <= 72 &&
          size.height <= 72,
        "modal portrait must stay small and square",
      );
      assert.ok(
        size.width <= (await picture.evaluate((c) => c.width)),
        "never upscale the source bitmap",
      );
      assert.equal(await p.locator("#modal-body progress").count(), 5);
      if (width === 1440 || width === 667)
        await p.screenshot({ path: `${out}/${width}-details.png` });
      await p.locator("#modal-close").click();
      assert.ok(await button.isVisible());
      if (!mobile) {
        await p.setViewportSize({ width: 800, height: 700 });
        await p.waitForFunction(
          () => document.documentElement.dataset.desktopPlay === "false",
        );
        await p.setViewportSize({ width, height });
        await p.waitForFunction(
          () => document.documentElement.dataset.desktopPlay === "true",
        );
        assert.equal(await p.locator("#hud-portrait").count(), 1);
        await button.click();
        assert.ok(await picture.isVisible());
      }
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: upper-left character portraits, bounded modal avatar, mood updates, open/close and resizing on PC/mobile at 7 sizes and DPR 2.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
