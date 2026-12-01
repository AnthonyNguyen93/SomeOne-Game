"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const out = outputDir("night-and-voices");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await launchBrowser(),
    errors = [];
  try {
    for (const mobile of [false, true]) {
      const page = await browser.newPage({
        viewport: mobile
          ? { width: 844, height: 390 }
          : { width: 1440, height: 1000 },
        isMobile: mobile,
        hasTouch: mobile,
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(gameUrl, { waitUntil: "networkidle" });
      await page.waitForFunction(() => NobodyApp?.world.art?.ready);
      await page
        .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
        .click();
      assert.match(await page.title(), /Ngõ Nhỏ, Đời Lớn/);
      // Decode every checked-in phrase, then exercise actual WebAudio playback/cancellation.
      const durations = await page.evaluate(async () => {
        const s = NobodyApp.sound;
        s.unlock();
        return await Promise.all(
          HanoiStreetVoices.map(async (l) => {
            const clip = await s._loadClip(l.src);
            if (!clip) throw new Error(`Cannot decode ${l.src}`);
            s._ambienceClips.set(l.src, clip);
            return clip.duration;
          }),
        );
      });
      assert.equal(durations.length, 48);
      assert.ok(durations.every((d) => d > 1 && d < 15));
      for (const zone of [
        "alley",
        "street",
        "food_street",
        "parking_office",
        "construction",
        "market",
        "park",
        "night_alley",
      ]) {
        const spoken = await page.evaluate((zone) => {
          const s = NobodyApp.sound;
          s._stopSpeech();
          NobodyApp.world.moveToZone(zone, 360, { instant: true });
          s.setContext({ zoneId: zone, hour: 20, weather: "clear" });
          s.setActivity("street");
          const line = s.nextVoice();
          s._speak(line, s.ctx.currentTime + 0.01, 0.5, 0);
          return { zone: line.zone, text: line.text };
        }, zone);
        assert.equal(spoken.zone, zone);
        await page.waitForFunction(
          () =>
            NobodyApp.sound._activeSpeech?.source.context.state === "running",
        );
        await page.waitForTimeout(50);
        assert.ok(
          (await page.locator("#street-subtitle").innerText()).includes(
            spoken.text,
          ),
        );
      }
      await page.evaluate(() => NobodyApp.sound.setActivity("menu"));
      assert.equal(
        await page.evaluate(() => NobodyApp.sound._activeSpeech),
        null,
      );
      assert.ok(await page.locator("#street-subtitle").isHidden());
      // A night confirmation can be cancelled without spending time or money.
      await page.evaluate(() => {
        NobodyApp.world.moveToZone("alley", 360, { instant: true });
        NobodyApp.sim.hour = 20;
        NobodyApp.sim.weather = "clear";
        NobodyApp.sim.saveToStorage();
      });
      await page.locator("#btn-home").click();
      await page.getByRole("button", { name: /Ngủ qua đêm/ }).click();
      await page
        .locator(".sleep-picture")
        .first()
        .evaluate((img) => img.decode());
      assert.match(await page.locator(".sleep-fees").innerText(), /35.000đ/);
      await page.screenshot({
        path: `${out}/${mobile ? "phone" : "desktop"}-home.png`,
      });
      await page
        .getByRole("button", { name: "Chưa ngủ, quay lại", exact: true })
        .click();
      assert.equal(await page.evaluate(() => NobodyApp.sim.day), 1);
      assert.equal(await page.evaluate(() => NobodyApp.sim.money), 350000);
      await page.locator("#btn-home").click();
      await page.getByRole("button", { name: /Ngủ qua đêm/ }).click();
      await page
        .getByRole("button", { name: "Tắt đèn, đi ngủ", exact: true })
        .click();
      await page.waitForTimeout(1250);
      await page.screenshot({
        path: `${out}/${mobile ? "phone" : "desktop"}-sleep.png`,
      });
      if (mobile) {
        const box = await page
          .getByRole("button", { name: "Đón sáng ngay", exact: true })
          .boundingBox();
        assert.ok(
          box.x >= 0 &&
            box.y >= 0 &&
            box.x + box.width <= 844 &&
            box.y + box.height <= 390,
          JSON.stringify(box),
        );
      }
      await page
        .getByRole("button", { name: "Đón sáng ngay", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Bước ra ngày mới", exact: true })
        .click();
      assert.equal(await page.evaluate(() => NobodyApp.sim.day), 2);
      assert.equal(await page.evaluate(() => NobodyApp.sim.money), 315000);
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => NobodyApp.sim.money), 315000);
      assert.equal(await page.evaluate(() => NobodyApp.sim.day), 2);
      // Escape after committing also preserves exactly one night and restores control.
      // Seed this fee/reload scenario: a random +50k morning event is tested in sim tests.
      await page.evaluate(() => {
        NobodyApp.sim.rollDailyWeatherAndEvent = function (_rng, allowWindfall) {
          return NobodySim.prototype.rollDailyWeatherAndEvent.call(this, () => 0.5, allowWindfall);
        };
      });
      await page.keyboard.press("Escape");
      await page.locator("#btn-home").click();
      await page.getByRole("button", { name: /Ngủ qua đêm/ }).click();
      await page
        .getByRole("button", { name: "Tắt đèn, đi ngủ", exact: true })
        .click();
      await page.keyboard.press("Escape");
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => NobodyApp.sim.day), 3);
      assert.equal(await page.evaluate(() => NobodyApp.sim.money), 280000);
      if (!mobile) {
        // Bike fee wins priority; show the outdoor scene and never a paid room.
        await page.keyboard.press("Escape");
        await page.evaluate(() => {
          const a = NobodyApp;
          a.closeModal({ skipAlerts: true });
          a.sim.money = 90000;
          a.sim.vehicle = "rented_bike";
          a.sim.hour = 21;
          a.sim.rollDailyWeatherAndEvent = () => {};
          a.openSleepTransition();
        });
        assert.match(
          await page.locator(".sleep-fees").innerText(),
          /Không đủ tiền trọ/,
        );
        await page
          .getByRole("button", { name: "Nghỉ qua đêm", exact: true })
          .click();
        assert.equal(
          await page.locator(".sleep-scene").getAttribute("data-phase"),
          "outdoors",
        );
        assert.equal(await page.evaluate(() => NobodyApp.sim.money), 30000);
        await page.keyboard.press("Escape");
        // Debt warning must precede committing a night, and cancellation changes nothing.
        await page.evaluate(() => {
          const a = NobodyApp;
          a.closeModal({ skipAlerts: true });
          a.sim.day = 7;
          a.sim.debt = 15000000;
          a.sim.weeklyPaid = 0;
          a.sim.money = 300000;
          a.sim.flags.morningBanner = null;
          a._sleepWithDebtWarning();
        });
        assert.match(
          await page.locator("#modal-body").innerText(),
          /chưa nộp 2.000.000đ/,
        );
        assert.equal(await page.evaluate(() => NobodyApp.sim.day), 7);
        await page
          .getByRole("button", { name: "Vẫn ngủ", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Tắt đèn, đi ngủ", exact: true })
          .click();
        assert.equal(
          await page.evaluate(() => NobodyApp.sim.flags.overdueStrikes),
          1,
        );
        await page.keyboard.press("Escape");
        await page.evaluate(() => {
          const a = NobodyApp;
          a.closeModal({ skipAlerts: true });
          a.sim.day = 30;
          a.sim.debt = 0;
          a.sim.money = 350000;
          a.openSleepTransition();
        });
        await page
          .getByRole("button", { name: "Tắt đèn, đi ngủ", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Đón sáng ngay", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Xem kết cục", exact: true })
          .click();
        assert.equal(
          await page.evaluate(() => NobodyApp.sim.isGameOver()),
          true,
        );
      }
      await page.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: 48 decoded contextual voices, speech cancellation/subtitles, desktop/phone sleep, cancel and reload exactly once.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
