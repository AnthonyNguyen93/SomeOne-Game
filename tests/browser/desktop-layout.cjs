"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const out = outputDir("desktop-layout");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await launchBrowser(),
    errors = [];
  try {
    for (const [width, height] of [
      [1024, 768],
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ]) {
      const p = await b.newPage({ viewport: { width, height } });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(gameUrl);
      await p.waitForFunction(() => NobodyApp?.world.art?.ready);
      await p
        .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
        .click();
      const frame = await p.locator("#world-canvas").boundingBox();
      assert.ok(Math.abs(frame.width / frame.height - 16 / 9) < 0.02);
      assert.ok(
        (frame.width * frame.height) / (width * height) > 0.68,
        "scene should occupy most of the viewport",
      );
      for (const id of [
        "hud-day",
        "hud-clock",
        "hud-money",
        "hud-debt",
        "btn-home",
        "btn-quests",
        "btn-hud-tools",
        "phone-vitals",
        "btn-map",
      ]) {
        const el = p.locator("#" + id);
        assert.ok(await el.isVisible());
        const r = await el.boundingBox();
        assert.ok(
          r.x >= frame.x &&
            r.y >= frame.y &&
            r.x + r.width <= frame.x + frame.width + 1 &&
            r.y + r.height <= frame.y + frame.height + 1,
          id + " must fit inside play frame",
        );
      }
      assert.ok(await p.locator("#hud-utils").isHidden());
      await p.locator("#btn-hud-tools").click();
      await p.locator(".sound-mixer summary").click();
      for (const id of ["btn-audio", "mix-voices", "btn-save", "btn-reset"])
        assert.ok(await p.locator("#" + id).isVisible());
      await p
        .locator("#hud-utils")
        .evaluate((el) => (el.scrollTop = el.scrollHeight));
      await p
        .getByRole("button", { name: "Đóng cài đặt", exact: true })
        .click();
      assert.ok(await p.locator("#hud-utils").isHidden());
      await p.locator("#btn-phone-stats").click();
      await p.locator("#modal-body summary").click();
      assert.ok(await p.locator("#modal-body .skills-mini").isVisible());
      await p.locator("#modal-close").click();
      await p.locator("#btn-map").click();
      assert.ok(await p.locator("#map-modal").isVisible());
      await p.locator("#map-close").click();
      await p.locator("#btn-quests").click();
      assert.ok(await p.locator(".quest-journal").isVisible());
      await p.locator("#modal-close").click();
      await p.locator("#btn-home").click();
      assert.ok(
        await p.getByRole("button", { name: /Ngủ qua đêm/ }).isVisible(),
      );
      await p.locator("#modal-close").click();
      await p.screenshot({ path: `${out}/${width}.png` });
      await p.locator("#btn-hud-tools").click();
      await p.setViewportSize({ width: 800, height: 700 });
      await p.waitForFunction(
        () => document.documentElement.dataset.desktopPlay === "false",
      );
      assert.equal(await p.locator(".shell > .top-hud").count(), 1);
      assert.equal(
        await p.locator("#btn-hud-tools").getAttribute("aria-expanded"),
        "false",
      );
      await p.setViewportSize({ width, height });
      await p.waitForFunction(
        () => document.documentElement.dataset.desktopPlay === "true",
      );
      assert.equal(await p.locator(".stage-wrap > .top-hud").count(), 1);
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: PC HUD inside play frame, settings, character details, map/quests/home, resizing at 1024/1280/1440/1920.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
