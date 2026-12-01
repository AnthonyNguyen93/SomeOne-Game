"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const out = "/workspace/playtest/debt-arc";
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 667, height: 375 },
      isMobile: true,
      hasTouch: true,
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.install();
    const url = process.env.GAME_TEST_URL || "http://127.0.0.1:3000/";
    await page.goto(url);
    await page.waitForFunction(() => NobodyApp.world.art?.ready);
    const fonts = await page.evaluate(async () => {
      const sample = "Mở sổ nợ. Đối chiếu. Tất toán. Ngày 37.";
      const sans = await document.fonts.load('14px "Noto Sans VN"', sample);
      const serif = await document.fonts.load(
        '700 16px "Noto Serif VN"',
        sample,
      );
      return sans.length && serif.length;
    });
    assert.ok(fonts);
    await page
      .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
      .tap();
    const openLedger = () =>
      page.evaluate(() => {
        NobodyApp.openSpotInteraction(
          HanoiZones.ZONES.alley.spots.find(
            (spot) => spot.id === "debt_ledger",
          ),
        );
      });
    const film = page.locator(".opening-film");
    async function finishFilm(label, milliseconds) {
      await film.waitFor();
      await page.waitForFunction(() =>
        [...document.querySelectorAll(".opening-picture")].every(
          (image) => image.complete && image.naturalWidth,
        ),
      );
      const action = film.getByRole("button", { name: label, exact: true });
      assert.equal(await action.isDisabled(), true);
      await page.clock.runFor(milliseconds);
      assert.equal(await action.isEnabled(), true);
      await action.tap();
    }
    await page.evaluate(() => {
      const render = NobodyApp.world.render;
      NobodyApp.world.render = function (...args) {
        if (!NobodyApp.openingFilm) render.apply(this, args);
      };
      NobodyApp.sim.day = 6;
      NobodyApp.sim.hour = 8;
    });
    await openLedger();
    assert.equal(
      await page
        .getByRole("button", { name: "Đối chiếu dấu trên biên nhận" })
        .count(),
      0,
    );
    await page
      .getByRole("button", { name: "Cuộc gọi của dì Liên", exact: true })
      .tap();
    await finishFilm("Ghi nhớ manh mối", 12500);
    // Completing the first scene makes the collector scene available.
    await film.waitFor();
    assert.match(await film.locator(".opening-place").innerText(), /Ngõ Trọ/);
    await page.clock.runFor(8500);
    assert.equal(await film.locator("mark").innerText(), "hai gạch xanh");
    await page.screenshot({ path: out + "/manh-moi-dau-ngo.png" });
    await page.clock.runFor(10000);
    await film
      .getByRole("button", { name: "Ghi nhớ manh mối", exact: true })
      .tap();

    await openLedger();
    await page
      .getByRole("button", { name: "Đối chiếu dấu trên biên nhận" })
      .tap();
    await page
      .getByRole("button", { name: "Một dấu son đỏ", exact: true })
      .tap();
    assert.match(
      await page.locator(".receipt-feedback").innerText(),
      /chưa khớp/,
    );
    await page
      .getByRole("button", { name: "Hai gạch xanh", exact: true })
      .tap();
    assert.equal(
      await page.evaluate(() => NobodyDebtArc.state(NobodyApp.sim).verified),
      true,
    );

    await page.evaluate(() => {
      const sim = NobodyApp.sim;
      sim.day = 24;
      sim.debt = 5000000;
      sim.totalDebtPaid = 10000000;
    });
    await openLedger();
    assert.equal(
      await page
        .getByRole("button", { name: "Ký hẹn trả vào ngày 37" })
        .count(),
      0,
    );
    await page
      .getByRole("button", { name: "Một kỳ hẹn mới", exact: true })
      .tap();
    await finishFilm("Ghi nhớ manh mối", 13000);
    await openLedger();
    await page
      .getByRole("button", { name: "Ký hẹn trả vào ngày 37", exact: true })
      .tap();
    assert.equal(
      await page.evaluate(() => NobodyApp.sim.getNextDebtDeadline().dueDay),
      37,
    );

    await page.evaluate(() => {
      const sim = NobodyApp.sim;
      sim.day = 30;
      sim.sleep();
      NobodyApp.refreshAll();
    });
    assert.equal(
      await page.locator("#modal-title").innerText(),
      "Một kỳ hẹn mới",
    );

    // A separate fresh day shows the fatigue warning and rainy job's real timer.
    await page.evaluate(() => {
      const sim = NobodyApp.sim;
      sim.reset();
      sim.weather = "rain";
      sim.hunger = 31;
      sim.stamina = 30;
      sim.flags.parkingPracticeDone = true;
      sim.markStorySeen("intro_done");
      NobodyApp.openSpotInteraction(
        HanoiZones.ZONES.parking_office.spots.find(
          (spot) => spot.jobId === "parking",
        ),
      );
    });
    assert.ok(
      await page.getByText("Cảnh báo quá sức", { exact: true }).isVisible(),
    );
    await page.getByRole("button", { name: /Ca thường.*Trông xe/i }).tap();
    await page.getByRole("button", { name: "Vẫn nhận ca", exact: true }).tap();
    await finishFilm("Vào ca", 12300);
    assert.match(
      await page.locator(".shift-weather-note").innerText(),
      /10 giây/,
    );
    const conditions = await page.evaluate(
      () => NobodyApp.sim.activeShift.conditions,
    );
    assert.equal(conditions.rain, true);
    assert.equal(conditions.restDays, 2);
    await page.getByRole("button", { name: /Đã nhớ xong/ }).tap();
    assert.match(await page.locator(".mg-header").innerText(), /10s/);
    const inView = (selector) => page.locator(selector).evaluateAll((items) =>
      items.length > 0 && items.every((item) => {
        const rect = item.getBoundingClientRect();
        const modal = item.closest(".modal-card").getBoundingClientRect();
        return rect.top >= Math.max(0, modal.top) && rect.bottom <= Math.min(innerHeight, modal.bottom);
      }),
    );
    assert.equal(await inView(".mg-header, .mg-bike-card"), true);
    await page.screenshot({ path: out + "/ca-mua.png" });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: Vietnamese webfonts, required films, receipt clue, extension ending, rain and injury warning.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
