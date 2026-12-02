"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");

const out = outputDir("map-opening");
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await launchBrowser();
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 667, height: 375 },
      isMobile: true,
      hasTouch: true,
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.install();
    await page.goto(gameUrl);
    await page.waitForFunction(() => NobodyApp.world.art?.ready);
    // Advance the cutscene clock without redrawing the blurred, paused street.
    await page.evaluate(() => {
      const world = NobodyApp.world;
      const render = world.render;
      world.render = function (...args) {
        if (!NobodyApp.openingFilm) render.apply(this, args);
      };
    });
    const film = page.locator(".opening-film");
    const caption = film.locator(".opening-caption");
    assert.match(await caption.innerText(), /đỗ đại học/);
    assert.ok(
      await film
        .locator("img")
        .evaluateAll((images) =>
          images.every((image) => image.complete && image.naturalWidth === 768),
        ),
    );
    assert.equal(await page.evaluate(() => NobodyApp.world.paused), true);
    await page.screenshot({ path: `${out}/opening-phone.png` });
    await page.keyboard.press("m");
    assert.ok(await page.locator("#map-modal").isHidden());

    const progress = film.locator("progress");
    assert.equal(await progress.evaluate((node) => node.value), 0);
    await film.getByRole("button", { name: "Bắt đầu phim", exact: true }).tap();
    await page.waitForFunction(() => {
      const score = NobodyApp.sound._openingAudio;
      return !score.paused && score.currentTime > 0 && score.duration > 41;
    });
    await film.getByRole("button", { name: "Tạm dừng" }).tap();
    assert.equal(
      await page.evaluate(() => NobodyApp.sound._openingAudio.paused),
      true,
    );
    const stopped = await progress.evaluate((node) => node.value);
    await page.clock.runFor(1000);
    assert.equal(await progress.evaluate((node) => node.value), stopped);
    await film.getByRole("button", { name: "Tiếp tục" }).tap();
    await page.waitForFunction(() => !NobodyApp.sound._openingAudio.paused);
    await page.clock.runFor(14500);
    assert.match(await caption.innerText(), /6 triệu đóng học phí/);
    await page.screenshot({ path: `${out}/opening-debt.png` });
    await page.clock.runFor(10000);
    assert.match(await caption.innerText(), /vay nặng lãi cả 15 triệu/);
    await page.clock.runFor(4500);
    assert.match(await caption.innerText(), /Mẹ dúi gói cơm/);
    await page.clock.runFor(15000);
    assert.match(await caption.innerText(), /Hà Nội còn 350.000đ/);
    await film.getByRole("button", { name: "Vào ngõ trọ", exact: true }).tap();
    assert.equal(
      await page.evaluate(() => NobodyApp.sim.hasSeenStory("intro_done")),
      true,
    );
    assert.equal(await page.evaluate(() => NobodyApp.world.zoneId), "alley");
    assert.equal(
      await page.evaluate(() => NobodyApp.sound._openingAudio.paused),
      true,
    );
    await page.waitForFunction(() => NobodyApp.sound.voiceCandidates().every(line => NobodyApp.sound._ambienceClips.has(line.src)) && NobodyApp.sound._ambienceClips.size >= 4);
    await page.waitForFunction(
      () => NobodyApp.sound._streetScore?.duration >= 32,
    );

    const opener = page.locator("#btn-map");
    assert.ok(await opener.isVisible());
    await opener.tap();
    const modal = page.locator("#map-modal");
    assert.equal(await modal.locator("[data-map-zone]").count(), 8);
    const artWidth = await modal
      .locator(".street-map-paper")
      .evaluate(async (paper) => {
        const src = getComputedStyle(paper).backgroundImage.slice(5, -2);
        const art = new Image();
        art.src = src;
        await art.decode();
        return art.naturalWidth;
      });
    assert.equal(artWidth, 1600);
    assert.equal(
      await modal
        .locator('[aria-current="location"]')
        .getAttribute("data-map-zone"),
      "alley",
    );
    await modal
      .getByRole("button", { name: "Chợ & Bến Xe", exact: true })
      .tap();
    assert.equal(
      await modal.locator("#street-map-origin").innerText(),
      "Từ Ngõ Trọ",
    );
    assert.ok(
      await modal.locator("#street-map-drawing").evaluate((canvas) => {
        const route = canvas
          .getContext("2d")
          .getImageData(480, 200, 20, 35).data;
        return route.some((value, i) => i % 4 === 3 && value > 0);
      }),
    );
    assert.match(
      await modal.locator("#street-map-fare").innerText(),
      /0đ.*1 giờ 15 phút.*-5 thể lực/,
    );
    await modal.getByRole("button", { name: "Ghim", exact: true }).tap();
    assert.equal(
      await page.evaluate(() => NobodyApp.sim.pinnedDest.zoneId),
      "market",
    );
    await modal.getByRole("button", { name: "Xe buýt", exact: true }).tap();
    assert.match(
      await modal.locator("#street-map-fare").innerText(),
      /7\.000đ/,
    );
    assert.ok(
      await modal
        .locator("#street-map-go")
        .evaluate(
          (button) => button.getBoundingClientRect().bottom <= innerHeight - 3,
        ),
    );
    await page.screenshot({ path: `${out}/map-phone.png` });
    const money = await page.evaluate(() => NobodyApp.sim.money);
    await modal.getByRole("button", { name: "Đi tới", exact: true }).tap();
    await page.clock.runFor(2000);
    assert.equal(await page.evaluate(() => NobodyApp.world.zoneId), "market");
    assert.equal(await page.evaluate(() => NobodyApp.sound.activity), "street");
    assert.equal(await page.evaluate(() => NobodyApp.sim.money), money - 7000);
    assert.ok(await modal.isHidden());
    await page.reload();
    await page.waitForFunction(() => NobodyApp.world.art?.ready);
    assert.ok(await film.isHidden());
    assert.match(await opener.getAttribute("aria-label"), /Khu Chợ/);
    await page.locator("#btn-quests").tap();
    await page.getByText("Xem lại", { exact: true }).tap();
    await page
      .getByRole("button", { name: "Xem lại phim mở đầu", exact: true })
      .tap();
    assert.match(await caption.innerText(), /đỗ đại học/);
    await film.getByRole("button", { name: "Quay lại phố", exact: true }).tap();
    assert.equal(await page.evaluate(() => NobodyApp.world.zoneId), "market");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: score playback and pause, ambience decoding, illustrated map and route, travel and persistence on a small phone.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
