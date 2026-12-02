"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const h = require("./campaign.cjs"),
  w = require("./workshop-v2.cjs");
const out = outputDir("ux-acceptance");
fs.mkdirSync(out, { recursive: true });
async function fits(p, selector) {
  const card = await p.locator("#action-modal .modal-card").boundingBox();
  for (const el of await p.locator(selector).all()) {
    if (!(await el.isVisible())) continue;
    const r = await el.boundingBox();
    assert.ok(
      r.y >= card.y &&
        r.y + r.height <=
          Math.min(card.y + card.height, p.viewportSize().height) + 1,
      selector + ": " + JSON.stringify(r),
    );
  }
  assert.ok(
    await p
      .locator("#action-modal .modal-card")
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 2),
    "active modal must not scroll",
  );
}
function contrast(c) {
  const rgb = c
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
    .map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
async function readable(locator) {
  const s = await locator.evaluate((el) => ({
    c: getComputedStyle(el).color,
    b: getComputedStyle(el).backgroundColor,
  }));
  const a = contrast(s.c),
    b = contrast(s.b);
  assert.ok(
    (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5,
    JSON.stringify(s),
  );
}
(async () => {
  const browser = await launchBrowser();
  h.init(browser);
  try {
    for (const [width, height] of [
      [1024, 768],
      [1015, 922],
      [1280, 800],
    ]) {
      const p = await h.pageFor({
        money: 3000000,
        weather: "clear",
        flags: { parkingPracticeDone: true },
      });
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(200);
      if (width === 1024)
        for (const zone of ["market", "food_street"]) {
          const result = await p.evaluate((zone) => {
            const a = NobodyApp,
              z = HanoiZones.ZONES[zone],
              sp = z.spots.find(
                (s) =>
                  s.id === (zone === "market" ? "clothing_shop" : "waiter_job"),
              );
            a.sim.hour = 11;
            a.renderHUD();
            a.world.moveToZone(zone, sp.x, { instant: true });
            a.world.nearbySpot = sp;
            a.sim.setPinnedDest({
              zoneId: zone,
              spotId: z.spots.find((s) => s.id !== sp.id).id,
            });
            const ctx = a.world.ctx,
              original = ctx.fillText,
              texts = [];
            ctx.fillText = function (text, x, y, ...rest) {
              texts.push({ text: String(text), y });
              return original.call(this, text, x, y, ...rest);
            };
            a.world.render();
            ctx.fillText = original;
            const timeTop = a.world.hudSafeTop(),
              canvas = a.world.canvas.getBoundingClientRect(),
              hud = document.querySelector(".top-hud").getBoundingClientRect();
            return {
              texts,
              bannerTop: canvas.top + (timeTop * canvas.height) / 720,
              hudBottom: hud.bottom,
            };
          }, zone);
          const interaction = result.texts.find((t) =>
            t.text.startsWith("[E]"),
          );
          const pin = result.texts.find((t) =>
            t.text.startsWith("📌 Đích ghim"),
          );
          const npc = result.texts.find((t) =>
            t.text.endsWith(
              zone === "market" ? "Cô Lan (Hàng vải)" : "Chị Hoa (Quán Phở)",
            ),
          );
          assert.ok(interaction && npc);
          assert.ok(Math.abs(interaction.y - npc.y) > 36);
          if (pin) assert.ok(Math.abs(interaction.y - pin.y) > 36);
          assert.ok(result.bannerTop > result.hudBottom);
        }
      await p.evaluate(() => {
        NobodyApp.sim.hour = 6;
        NobodyApp.world.timeCue = null;
      });
      // Three real customers: timeout, damage, successful return. Time is not bypassed.
      await h.menu(p, "parking_office", "parking_job");
      await h.button(p, /Ca thường — Trông xe/);
      assert.doesNotMatch(
        await p.locator("#action-modal").innerText(),
        /2\.0|BẢN TRANH/,
      );
      await fits(p, ".mg-bike-card, .mg-actions .btn");
      await h.button(p, /Đã nhớ xong/);
      await p.waitForTimeout(12400);
      assert.doesNotMatch(
        await p.locator(".mg-feedback").innerText(),
        /Khách đợi hết giờ/,
      );
      assert.match(
        await p
          .locator(".mg-pill")
          .allTextContents()
          .then((a) => a.join(" ")),
        /không đếm giờ/,
      );
      await fits(p, ".mg-bike-card, .mg-actions .btn");
      await h.button(p, /Nhìn nhanh biển số/);
      for (let round = 1; round < 3; round++) {
        const expected = await p.evaluate(() => {
          const s = NobodyApp.sim.activeShift.progress;
          return s.queue[s.roundIdx];
        });
        const index = await p.evaluate(
          (id) =>
            NobodyApp.sim.activeShift.progress.bikes.findIndex(
              (b) => b.id === id,
            ),
          expected,
        );
        await p
          .locator(".mg-bike-card")
          .nth(round === 1 ? (index + 1) % 4 : index)
          .click();
        await fits(p, ".work-parking-lane, .mg-actions .btn");
        const paths = p.locator(".work-parking-lane");
        assert.deepEqual(await paths.allTextContents(), ["Lối Trái", "Lối Giữa", "Lối Phải"]);
        assert.equal(await paths.locator(".parking-path .work-prop").count(), 1);
        if (round === 1)
          await p.screenshot({ path: `${out}/${width}-parking.png` });
        await p
          .locator('.work-parking-lane[data-blocked="false"]')
          .first()
          .click();
      }
      assert.match(await p.locator("#modal-body").innerText(), /90\.000đ\/ca/);
      assert.equal(
        await p.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
        90000,
      );
      await h.button(p, /Xác nhận/);
      await h.dismiss(p);
      // Full masonry shift, correct heavy brick illustration and clean summary.
      await w.begin(p, "mason");
      const heavy = p.getByRole("button", { name: /4 chồng đầy/ });
      const light = p.getByRole("button", { name: /2 chồng nhỏ/ });
      assert.equal(await heavy.locator(".work-prop").count(), 4);
      assert.equal(await light.locator(".work-prop").count(), 2);
      assert.equal(
        await heavy.locator(".work-prop").first().getAttribute("style"),
        await light.locator(".work-prop").first().getAttribute("style"),
      );
      await w.playMason(p);
      assert.doesNotMatch(
        await p.locator("#modal-body").innerText(),
        /Gạch đã lên vai|2\.0/,
      );
      await h.button(p, /Xác nhận/);
      await h.dismiss(p);
      // A real overnight with the accepted-key reminder goes through one dawn view.
      await p.evaluate(() => {
        const a = NobodyApp;
        a.sim.day = 1;
        a.sim.hour = 20;
        a.sim.stamina = 90;
        a.sim.hunger = 90;
        a.sim.health = 90;
        a.sim.mood = 65;
        a.sim.flags.morningBanner = null;
        a.sim.keyErrand = { status: "accepted", dueDay: 2 };
        a.sim.rollDailyWeatherAndEvent = () => {};
        a.world.moveToZone("alley", 360, { instant: true });
      });
      await p.locator("#btn-home").click();
      await h.button(p, /Ngủ qua đêm/);
      await h.button(p, /Tắt đèn, đi ngủ/);
      await h.button(p, /Đón sáng ngay/);
      await fits(p, ".sleep-controls .btn");
      assert.match(await p.locator(".sleep-tag").innerText(), /NGÀY 2/);
      assert.equal(await p.locator(".sleep-art img").count(), 1);
      assert.ok(await p.locator(".sleep-morning-hook").isVisible());
      const wake = p.getByRole("button", {
        name: "Bước ra ngày mới",
        exact: true,
      });
      await readable(wake);
      await wake.hover();
      await readable(wake);
      await wake.click();
      assert.doesNotMatch(
        await p.locator("#modal-title").innerText(),
        /Buổi Sáng Ngày/,
      );
      await h.dismiss(p);
      assert.equal(
        await p.evaluate(() => document.activeElement.id),
        "world-canvas",
      );
      await p.keyboard.press("KeyE");
      assert.ok(await p.locator("#action-modal").isVisible());
      await h.dismiss(p);
      // Held walking key crosses the existing district edge and charges travel only once.
      const target = await p.evaluate(() => {
        const a = NobodyApp;
        const z = HanoiZones.getZone("alley");
        a.world.playerX = z.width - 20;
        return z.rightExit.target;
      });
      await p.keyboard.down("KeyD");
      await p.waitForFunction((t) => NobodyApp.world.zoneId === t, target);
      await p.keyboard.up("KeyD");
      await p.waitForFunction(() => !NobodyApp.world.transition);
      await h.dismiss(p);
      await p.locator("#btn-map").click();
      await p.locator('[data-map-zone="parking_office"]').click();
      await p.locator("#street-map-go").click();
      await p.waitForFunction(
        () =>
          NobodyApp.world.zoneId === "parking_office" &&
          !NobodyApp.world.transition,
      );
      await h.dismiss(p);
      assert.equal(
        await p.evaluate(() => document.activeElement.id),
        "world-canvas",
      );
      await p.keyboard.press("KeyE");
      assert.ok(
        await p.locator("#action-modal").isVisible(),
        "E works immediately after map travel",
      );
      await h.dismiss(p);
      await p.screenshot({ path: `${out}/${width}.png` });
      await p.close();
    }
    // Intro button, including its hovered playback state.
    const intro = await browser.newPage({
      viewport: { width: 1024, height: 768 },
    });
    intro.on("pageerror", (e) => h.errors.push(e.message));
    await intro.goto(gameUrl);
    await intro.waitForFunction(() => NobodyApp?.world.art?.ready);
    await intro
      .getByRole("button", { name: "Bắt đầu phim", exact: true })
      .click();
    const pause = intro.getByRole("button", { name: "Tạm dừng", exact: true });
    await readable(pause);
    await pause.hover();
    await readable(pause);
    assert.deepEqual(h.errors, []);
    console.log(
      "PASS: 3 desktop viewports, full parking/mason shifts, one dawn view, contrast, focus/E and keyboard edge travel.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
