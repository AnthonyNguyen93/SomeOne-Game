"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");

const out = outputDir("campaign");
fs.mkdirSync(out, { recursive: true });
let browser;
const results = [],
  errors = [];
async function pageFor(fixture, mobile = false) {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1440, height: 1000 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(gameUrl, { waitUntil: "networkidle" });
  if (fixture) {
    await p.evaluate((data) => {
      const s = new NobodySim(data);
      s.flags.seenStories = [
        "intro_done",
        "after_first_shift",
        "first_debt_payment",
      ];
      s.flags.morningBanner = null;
      localStorage.setItem(NobodyConfig.SAVE_KEY, s.serialize());
    }, fixture);
    await p.reload({ waitUntil: "networkidle" });
  }
  await p.waitForFunction(() => window.NobodyApp?.world.walkFrames.length > 0);
  return p;
}
async function dismiss(p) {
  for (let i = 0; i < 8; i++) {
    if (await p.locator("#action-modal").isHidden()) return;
    await p.keyboard.press("Escape");
  }
  assert.ok(await p.locator("#action-modal").isHidden());
}
async function button(p, re) {
  await p
    .locator("#modal-body")
    .getByRole("button", { name: re })
    .first()
    .click();
}
async function finishShiftIntro(p) {
  if (await p.locator('.opening-film').isVisible()) {
    assert.match(await p.locator('#modal-title').innerText(), /Ca làm dưới mưa/);
    await p.getByRole('button', { name: 'Vào ca', exact: true }).click({timeout:30000});
  }
}
async function finishNight(p) {
  await button(p, /Tắt đèn, đi ngủ|Nghỉ qua đêm/);
  await button(p, /Đón sáng ngay/);
  await button(p, /Bước ra ngày mới|Xem kết cục/);
}
async function menu(p, zone, id) {
  await dismiss(p);
  await p.evaluate(
    ({ zone, id }) =>
      NobodyApp.openSpotInteraction(
        HanoiZones.ZONES[zone].spots.find((s) => s.id === id),
      ),
    { zone, id },
  );
}
async function npc(p, id) {
  await dismiss(p);
  await p.evaluate(
    (id) => NobodyApp.openNpcDialogue(HanoiNpcs.NAMED_NPCS[id]),
    id,
  );
}
async function go(p, zone) {
  await dismiss(p);
  await p.locator("#btn-map").click();
  await p.locator(`[data-map-zone="${zone}"]`).click();
  await p.locator("#street-map-go").click();
  await p.waitForFunction(
    (z) => NobodyApp.world.zoneId === z && !NobodyApp.world.transition,
    zone,
  );
  await dismiss(p);
}
async function streetSpot(p, zone, id) {
  await go(p, zone);
  const pos = await p.evaluate(
    ({ zone, id }) => ({
      x:
        HanoiZones.ZONES[zone].spots.find((s) => s.id === id).x -
        NobodyApp.world.cameraX,
    }),
    { zone, id },
  );
  const box = await p.locator("#world-canvas").boundingBox();
  await p.mouse.click(
    box.x + (pos.x / 1280) * box.width,
    box.y + (400 / 720) * box.height,
  );
  await p.locator("#action-modal:not(.hidden)").waitFor();
}
async function parking(p, modes = ["direct", "checked", "direct"]) {
  await button(p, /Ca thường — Trông xe/);
  await finishShiftIntro(p);
  if (
    await p
      .locator("#modal-body")
      .getByRole("button", { name: /Bỏ qua vào ca thật/ })
      .isVisible()
  )
    await button(p, /Bỏ qua vào ca thật/);
  const cards = await p.locator(".mg-bike-card").allTextContents();
  const tickets = cards.map((t) => Number(t.match(/#(\d+)/)[1]));
  const plates = cards.map((t) => t.match(/29B1-\d+\.\d+/)[0]);
  await button(p, /Đã nhớ xong/);
  for (let i = 0; i < 3; i++) {
    if (modes[i] === "checked") {
      await button(p, /Tra sổ vé/);
      await button(p, /Đã đối chiếu/);
    } else if (
      await p
        .locator("#modal-body")
        .getByRole("button", { name: /Nhìn nhanh biển số/ })
        .isVisible()
    )
      await button(p, /Nhìn nhanh biển số/);
    if (modes[i] === "timeout") {
      await p.waitForTimeout(12500);
      continue;
    }
    const prompt = await p.locator(".mg-parking-prompt").innerText();
    let idx = prompt.includes("29B1-")
      ? plates.indexOf(prompt.match(/29B1-\d+\.\d+/)[0])
      : tickets.indexOf(Number(prompt.match(/#(\d+)/)[1]));
    assert.ok(idx >= 0, prompt);
    if (modes[i] === "damage") idx = (idx + 1) % 4;
    await p.locator(".mg-bike-card").nth(idx).click();
    const clearLane = p
      .locator('.work-parking-lane[data-blocked="false"]')
      .first();
    if (await clearLane.isVisible()) await clearLane.click();
  }
  await p.waitForFunction(() => !NobodyApp.sim.activeShift);
  const receipt = await p.evaluate(() => NobodyApp.sim.campaign.receipts[0]);
  assert.equal(receipt.result.fine, modes.includes("damage") ? 90000 : 0);
  assert.equal(
    receipt.outcome.parking.timedOut,
    modes.filter((x) => x === "timeout").length,
  );
  const money = await p.evaluate(() => NobodyApp.sim.money);
  await button(p, /Xác nhận/);
  await dismiss(p);
  assert.equal(await p.evaluate(() => NobodyApp.sim.money), money);
  return receipt;
}
const driver = {
  vehicle: "owned_bike",
  skills: { logistics: 20 },
  certificates: { delivery: true },
  money: 3000000,
};
async function shipper(p, expected = "ontime", mode = "broth") {
  await npc(p, "chi_hoa");
  await button(
    p,
    mode === "finale" ? /Giúp Chị Hoa mở quán/ : /Xem chuyến nước dùng/,
  );
  await button(p, /Nhận chuyến —/);
  if (await p.getByRole("button", { name: /Đệm nồi chắc/ }).isVisible())
    await button(p, /Đệm nồi chắc/);
  await button(p, /Đường tắt/);
  if (expected === "late") await p.waitForTimeout(19500);
  const deliverOne = async () => {
    const path = await p.evaluate(() => {
      const s = NobodyApp.sim.activeShift.progress;
      const goal = s.orders.find((o) => !o.status);
      const q = [[s.player, []]],
        seen = new Set();
      while (q.length) {
        const [p, path] = q.shift(),
          k = p.r + "," + p.c;
        if (seen.has(k)) continue;
        seen.add(k);
        if (p.r === goal.r && p.c === goal.c) return path;
        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const r = p.r + dr,
            c = p.c + dc;
          if (
            r >= 0 &&
            r < 5 &&
            c >= 0 &&
            c < 6 &&
            ![
              ...(s.layout?.blocks || ["2,2", "2,3"]),
              ...(s.layout?.jams || ["1,2", "3,3"]),
            ].includes(r + "," + c)
          )
            q.push([{ r, c }, [...path, [r, c]]]);
        }
      }
      return null;
    });
    assert.ok(path);
    for (const [r, c] of path)
      await p.locator(`.mg-map-cell[data-row="${r}"][data-col="${c}"]`).click();
    const parcel = await p.evaluate(
      () => NobodyApp.sim.activeShift.progress.awaiting,
    );
    if (parcel !== undefined && parcel !== null)
      await button(p, new RegExp(`^Giao kiện ${parcel + 1} —`));
  };
  await deliverOne();
  if (expected === "partial") await button(p, /Kết thúc, quyết toán/);
  else await deliverOne();
  await p.waitForFunction(() => !NobodyApp.sim.activeShift);
  const r = await p.evaluate(() => NobodyApp.sim.campaign.receipts[0]);
  assert.equal(r.result.fine, 0);
  assert.equal(
    await p.evaluate(
      () =>
        NobodyApp.sim.campaign[
          NobodyApp.sim.campaign.finale.status !== "none" ? "finale" : "broth"
        ].status,
    ),
    expected === "ontime"
      ? mode === "finale"
        ? "completed"
        : "ontime"
      : expected,
  );
  return r;
}
if (require.main === module)
  (async () => {
    browser = await launchBrowser();
    // Two uninterrupted Day 1 -> morning Day 3 paths, real world navigation and canvas entry.
    for (const choice of ["accept", "decline"]) {
      const p = await pageFor();
      await dismiss(p);
      for (let day = 1; day <= 2; day++) {
        if (day === 2 && choice === "accept") {
          await streetSpot(p, "food_street", "chi_hoa");
          assert.equal(
            await p.evaluate(() => NobodyApp.sim.keyErrand.status),
            "completed_ontime",
          );
          await dismiss(p);
        }
        if (await p.evaluate(() => NobodyApp.sim.hunger < 65)) {
          await streetSpot(p, "street", "rice_shop");
          await button(p, /Ăn cơm/);
          await dismiss(p);
        }
        await streetSpot(p, "parking_office", "parking_job");
        await parking(
          p,
          day === 1 && choice === "decline"
            ? ["damage", "checked", "timeout"]
            : ["direct", "checked", "direct"],
        );
        if (day === 1) {
          await npc(p, "anh_tuan");
          await button(
            p,
            choice === "accept" ? /Nhận lời giúp/ : /Từ chối khéo/,
          );
          await dismiss(p);
        }
        await streetSpot(p, "alley", "lodging");
        await button(p, /Ngủ qua đêm/);
        await finishNight(p);
        await dismiss(p);
        assert.equal(await p.evaluate(() => NobodyApp.sim.day), day + 1);
      }
      await p.screenshot({ path: `${out}/day3-${choice}.png`, fullPage: true });
      results.push({
        path: `day1-to-day3-${choice}`,
        kind: "continuous UI, world travel charged",
        state: await p.evaluate(() => ({
          day: NobodyApp.sim.day,
          money: NobodyApp.sim.money,
          key: NobodyApp.sim.keyErrand.status,
        })),
      });
      await p.close();
    }
    for (const modes of [
      ["direct", "direct", "direct"],
      ["checked", "checked", "checked"],
      ["timeout", "direct", "direct"],
      ["damage", "direct", "direct"],
    ]) {
      const p = await pageFor({ flags: { parkingPracticeDone: true } });
      await menu(p, "parking_office", "parking_job");
      const r = await parking(p, modes);
      results.push({ parking: modes, pay: r.result.pay, fine: r.result.fine });
      await p.close();
    }
    for (const outcome of ["ontime", "late", "partial"]) {
      const p = await pageFor(driver, true);
      const r = await shipper(p, outcome);
      await p.screenshot({
        path: `${out}/shipper-${outcome}-mobile.png`,
        fullPage: true,
      });
      const savedMoney = await p.evaluate(() => NobodyApp.sim.money);
      await p.reload({ waitUntil: "networkidle" });
      assert.equal(await p.evaluate(() => NobodyApp.sim.money), savedMoney);
      results.push({
        shipper: outcome,
        kind: "valid-save UI fixture",
        delivery: r.outcome.delivery,
        pay: r.result.pay,
      });
      await p.close();
    }
    const declined = await pageFor(driver);
    await npc(declined, "chi_hoa");
    await button(declined, /Từ chối chuyến/);
    assert.equal(
      await declined.evaluate(() => NobodyApp.sim.campaign.broth.status),
      "declined",
    );
    await declined.close();
    results.push({ shipper: "declined" });
    // Saved checkpoints, not a continuous run: hotpot morning/evening and Day 25.
    for (const broth of ["none", "ontime", "late", "declined"]) {
      const p = await pageFor({
        ...driver,
        day: 15,
        hour: 6,
        campaign: { broth: { status: broth } },
      });
      await dismiss(p);
      const mood = await p.evaluate(() => NobodyApp.sim.mood);
      assert.equal(mood, 65);
      // Advance by real UI rest/meal actions from 06:00 to 18:00 without fixture mutation.
      for (let i = 0; i < 6; i++) {
        await menu(p, "alley", "lodging");
        await button(p, /Chợp mắt/);
      }
      await npc(p, "chi_hoa");
      await button(p, /Nồi lẩu tối ngày 15/);
      await button(p, /Ở lại ăn lẩu/);
      assert.equal(
        await p.evaluate(() => NobodyApp.sim.campaign.hotpot),
        "stay",
      );
      const after = await p.evaluate(() => NobodyApp.sim.skills.social);
      await p.reload({ waitUntil: "networkidle" });
      assert.equal(await p.evaluate(() => NobodyApp.sim.skills.social), after);
      results.push({
        hotpot: broth,
        kind: "day15 valid-save UI 06:00 -> 21:00",
      });
      await p.close();
    }
    for (const debt of [0, 15000000]) {
      const p = await pageFor({ ...driver, day: 25, debt });
      await dismiss(p);
      await p.locator("#btn-story").click();
      const txt = await p.locator("#modal-body").innerText();
      if (!debt) assert.match(txt, /quán mới/);
      results.push({ day25: debt ? "debt outstanding" : "debt free" });
      await p.close();
    }
    const finale = await pageFor({ ...driver, day: 25, debt: 0 });
    await shipper(finale, "ontime", "finale");
    results.push({ finale: "profession route delivered, completed" });
    await finale.close();
    const debt = await pageFor({ ...driver, day: 7, hour: 22 });
    await menu(debt, "alley", "lodging");
    const money = await debt.evaluate(() => NobodyApp.sim.money);
    await button(debt, /Ngủ qua đêm/);
    assert.match(
      await debt.locator("#modal-body").innerText(),
      /chưa nộp 2.000.000đ/,
    );
    assert.equal(await debt.evaluate(() => NobodyApp.sim.money), money);
    await button(debt, /Mở sổ nợ/);
    await debt.locator("#debt-custom-input").fill("2000000");
    await button(debt, /Trả số tiền này/);
    await menu(debt, "alley", "lodging");
    await button(debt, /Ngủ qua đêm/);
    await finishNight(debt);
    assert.equal(await debt.evaluate(() => NobodyApp.sim.day), 8);
    assert.equal(
      await debt.evaluate(() => NobodyApp.sim.flags.overdueStrikes),
      0,
    );
    results.push({
      debtWarning: "open ledger, pay, confirm illustrated sleep without strike",
    });
    await debt.close();
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ results, errors }, null, 2),
    );
    console.log(JSON.stringify({ passed: results.length, errors, out }));
  })()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (browser) await browser.close();
    });

module.exports = {
  finishNight,
  finishShiftIntro,
  init: (b) => {
    browser = b;
  },
  pageFor,
  dismiss,
  button,
  menu,
  npc,
  go,
  streetSpot,
  parking,
  shipper,
  errors,
};
