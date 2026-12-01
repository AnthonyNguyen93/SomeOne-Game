"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");
const h = require("./campaign.cjs");

const out = outputDir("story-and-travel");
const errors = [];

function observeErrors(page) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", response => {
    if (response.status() >= 400) errors.push(response.url());
  });
  page.on("requestfailed", request => {
    if (request.failure()?.errorText !== "net::ERR_ABORTED") errors.push(request.url());
  });
}

async function opening(browser) {
  const page = await browser.newPage({ viewport: { width: 1015, height: 922 } });
  observeErrors(page);
  await page.goto(gameUrl);
  const film = page.locator(".opening-stage");
  await film.waitFor();
  await film.evaluate(stage => {
    const scenes = new Set();
    window.openingCheck = { scenes, stacked: false };
    const check = () => {
      scenes.add(stage.querySelector(".opening-place").textContent);
      if (stage.querySelectorAll("img").length !== 1) window.openingCheck.stacked = true;
    };
    new MutationObserver(check).observe(stage, { childList: true, subtree: true });
    check();
  });
  await page.getByRole("button", { name: "Bắt đầu phim", exact: true }).click();
  await page.getByRole("button", { name: "Tạm dừng", exact: true }).focus();
  await page.getByRole("button", { name: "Vào ngõ trọ", exact: true }).waitFor({ timeout: 65000 });
  const record = await page.evaluate(() => ({
    scenes: [...openingCheck.scenes], stacked: openingCheck.stacked
  }));
  assert.equal(record.scenes.length, 5);
  assert.equal(record.stacked, false);
  await page.close();
}

async function mapTrip(page, zone) {
  await page.locator("#btn-map").click();
  await page.locator(`[data-map-zone="${zone}"]`).click();
  const fare = await page.locator("#street-map-fare").innerText();
  await page.locator("#street-map-go").click();
  await page.waitForFunction(id => NobodyApp.world.zoneId === id && !NobodyApp.world.transition, zone);
  assert.equal(await page.evaluate(() => document.activeElement.id), "world-canvas");
  return fare;
}

async function storyAndTravel(width, height) {
  const page = await h.pageFor({ money: 900000, hour: 8, weather: "clear", hunger: 90 });
  page.setDefaultTimeout(12000);
  observeErrors(page);
  await page.setViewportSize({ width, height });
  const vitals = () => page.evaluate(() => {
    const { money, hour, stamina } = NobodyApp.sim;
    return { money, hour, stamina };
  });
  const before = await vitals();
  assert.match(await mapTrip(page, "street"), /0đ · 0 giờ · 0 thể lực/);
  assert.deepEqual(await vitals(), before);
  await page.keyboard.press("KeyE");
  assert.match(await page.locator("#modal-title").innerText(), /Quán Cơm Bình Dân/);
  await h.button(page, /Ăn cơm bình dân/);
  const afterFood = await vitals();
  assert.equal(before.money - afterFood.money, 35000);
  await page.evaluate(() => {
    NobodyApp.world.playerX = HanoiZones.getZone("street").width - 24;
  });
  await page.keyboard.down("KeyD");
  await page.waitForFunction(() => NobodyApp.world.zoneId === "food_street");
  await page.keyboard.up("KeyD");
  await page.waitForFunction(() => !NobodyApp.world.transition);
  assert.deepEqual(await vitals(), afterFood);
  await page.evaluate(() => {
    const app = NobodyApp;
    app.sim.hunger = 18;
    app._openVitalWarningModal(app.sim.checkVitalGate(), true);
  });
  assert.match(await page.locator(".mg-vital-alert").innerText(), /Xe Bánh Mì ngay ở khu này/);
  await h.button(page, /Mua bánh mì trứng.*ngay ở khu này/);
  assert.match(await page.locator("#modal-title").innerText(), /Xe Bánh Mì/);
  await h.button(page, /Mua bánh mì trứng/);

  await page.locator("#btn-map").click();
  await page.locator('[data-travel-mode="bus"]').click();
  await page.locator("#map-close").click();
  const preHome = await vitals();
  await page.locator("#btn-home").click();
  assert.match(await page.locator("#modal-body").innerText(), /7\.000đ · 0 giờ/);
  assert.deepEqual(await vitals(), preHome);
  await h.button(page, /Về trọ theo tuyến này/);
  await page.waitForFunction(() => !NobodyApp.world.transition && NobodyApp.world.zoneId === "alley");
  assert.match(await page.locator("#modal-title").innerText(), /Phòng Trọ/);
  assert.equal(preHome.money - (await vitals()).money, 7000);
  await h.dismiss(page);

  await h.menu(page, "alley", "debt_ledger");
  const ledger = page.locator("#modal-body");
  for (const day of [7, 14, 21, 30]) assert.match(await ledger.innerText(), new RegExp(`Ngày ${day} ·`));
  assert.match(await ledger.innerText(), /1\.000\.000đ nợ/);
  await page.screenshot({ path: `${out}/${width}-ledger.png` });
  await h.dismiss(page);

  const lines = new Set();
  for (const npcId of ["ba_tam", "co_lan", "cu_kinh", "be_linh"]) {
    await page.evaluate(id => {
      const app = NobodyApp;
      const npc = HanoiNpcs.NAMED_NPCS[id];
      app.sim.hour = 19;
      app.sim.statuses.injured = 2;
      app.world.moveToZone(npc.zoneId, npc.x, { instant: true });
      app.openNpcDialogue(npc);
    }, npcId);
    const speech = await page.locator("#modal-body .mg-summary-box.good").last().innerText();
    lines.add(speech);
    assert.doesNotMatch(speech, /giảm 20%/);
    assert.match(await page.locator(".npc-injury").innerText(), /20%.*55\.000đ/);
    if (npcId === "be_linh") {
      await page.screenshot({ path: `${out}/${width}-night-alley.png` });
      const beforeOffer = await vitals();
      const accept = width === 1015;
      await h.button(page, accept ? /Nhận phát giấy mời/ : /Trả lại xấp giấy/);
      assert.equal((await vitals()).money - beforeOffer.money, accept ? 80000 : 0);
      assert.equal(await page.getByRole("button", { name: /Nhận phát giấy mời/ }).count(), 0);
      assert.equal(
        await page.evaluate(() => new NobodySim(NobodyApp.sim.serialize()).flags.nightAlleyChoice),
        accept ? "hand_out" : "decline"
      );
    }
    await h.dismiss(page);
  }
  assert.equal(lines.size, 4);

  await h.menu(page, "market", "pharmacy_market");
  const beforeTreatment = await vitals();
  await h.button(page, /Khám & bó vết thương.*55\.000đ/);
  assert.equal(beforeTreatment.money - (await vitals()).money, 55000);
  assert.equal(await page.evaluate(() => NobodyApp.sim.statuses.injured), 0);

  await page.evaluate(() => {
    const app = NobodyApp;
    app.sim.day = 2;
    app.sim.hour = 8;
    app.sim.keyErrand = { status: "accepted", dueDay: 2 };
  });
  const cash = (await vitals()).money;
  await h.menu(page, "food_street", "chi_hoa");
  assert.match(await page.locator("#modal-body").innerText(), /Giao chìa khóa đúng hẹn/);
  assert.equal((await vitals()).money - cash, 40000);
  await h.dismiss(page);
  await page.evaluate(() => { NobodyApp.sim.hour = 16; });
  await h.menu(page, "food_street", "chi_hoa");
  assert.doesNotMatch(await page.locator("#modal-body").innerText(), /chùm chìa|giao chìa/i);
  assert.equal((await vitals()).money - cash, 40000);
  await h.dismiss(page);
  await page.evaluate(() => {
    const app = NobodyApp;
    app.sim.day = 3;
    app.sim.hour = 20;
    app.sim.hunger = 90;
    app.sim.rollDailyWeatherAndEvent = () => {};
    app.world.moveToZone("alley", 340, { instant: true });
  });
  assert.equal(await page.evaluate(() => NobodyApp.sim.getInjuryTreatmentCost()), 90000);
  await page.locator("#btn-home").click();
  await h.button(page, /Ngủ qua đêm/);
  await h.button(page, /Tắt đèn, đi ngủ/);
  await h.button(page, /Đón sáng ngay/);
  assert.match(await page.locator(".sleep-morning-hook").innerText(), /Mẹ nhắn/);
  await h.button(page, /Bước ra ngày mới/);
  assert.doesNotMatch(await page.locator("#modal-title").innerText(), /Buổi Sáng Ngày/);
  assert.equal(await page.evaluate(() => NobodyApp.sim.flags.morningBanner), null);
  await page.close();
}

(async () => {
  const browser = await launchBrowser();
  h.init(browser);
  fs.mkdirSync(out, { recursive: true });
  try {
    await Promise.all([
      opening(browser),
      (async () => {
        await storyAndTravel(1015, 922);
        await storyAndTravel(1280, 800);
      })()
    ]);
    assert.deepEqual([...errors, ...h.errors], []);
    console.log("PASS: all five intro slides, adjacent and home travel, recovery, injury, debt calendar, key errand, night alley choice and family messages.");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
