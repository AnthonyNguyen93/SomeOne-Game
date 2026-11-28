"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright");
const h = require("./campaign.cjs");
const out =
  process.env.GAME_TEST_OUTPUT || "/workspace/setup-validation/campaign";
fs.mkdirSync(out, { recursive: true });
const driver = {
  vehicle: "owned_bike",
  skills: { logistics: 20, craft: 25, social: 15 },
  certificates: { delivery: true, repair: true },
  money: 3000000,
};
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  h.init(b);
  const results = [];
  try {
    // Mobile parking: faded ticket is readable with stopped clock; four outcomes covered in main suite.
    const m = await h.pageFor({ flags: { parkingPracticeDone: true } }, true);
    await h.menu(m, "parking_office", "parking_job");
    await h.button(m, /Ca thường — Trông xe/);
    await h.button(m, /Đã nhớ xong/);
    await h.button(m, /Tra sổ vé/);
    const before = await m.locator(".mg-pill").allTextContents();
    await m.waitForTimeout(1000);
    assert.deepEqual(await m.locator(".mg-pill").allTextContents(), before);
    await m.screenshot({
      path: `${out}/parking-read-mobile.png`,
      fullPage: true,
    });
    await h.button(m, /Đã đối chiếu/);
    await m.locator(".mg-bike-card").first().click();
    await m.screenshot({
      path: `${out}/parking-faded-mobile.png`,
      fullPage: true,
    });
    await m.close();
    results.push("mobile lookup pauses clock and readable buttons");
    // A running delivery keeps player, time, and delivered orders when reloaded.
    const p = await h.pageFor(driver);
    await h.npc(p, "chi_hoa");
    await h.button(p, /Xem chuyến nước dùng/);
    await h.button(p, /Nhận chuyến —/);
    const id = await p.evaluate(() => NobodyApp.sim.activeShift.id);
    await p.reload({ waitUntil: "networkidle" });
    await h.button(p, /Tiếp tục ca đã nhận/);
    await h.button(p, /Đường tắt/);
    await p.locator('.mg-map-cell[data-row="3"][data-col="1"]').click();
    const saved = await p.evaluate(() => NobodyApp.sim.activeShift.progress);
    assert.equal(saved.steps, 1);
    await p.reload({ waitUntil: "networkidle" });
    await h.button(p, /Tiếp tục ca đã nhận/);
    assert.equal(await p.evaluate(() => NobodyApp.sim.activeShift.id), id);
    assert.deepEqual(
      await p.evaluate(() => NobodyApp.sim.activeShift.progress.player),
      saved.player,
    );
    assert.ok(
      (await p.evaluate(() => NobodyApp.sim.activeShift.progress.elapsed)) >=
        saved.elapsed,
    );
    await p.screenshot({ path: `${out}/shipper-resume.png`, fullPage: true });
    await p.close();
    results.push("accepted and in-progress shipper reload, same transaction");
    for (const option of ["test", "replace"]) {
      const p = await h.pageFor(driver);
      await h.menu(p, "market", "repair_shop");
      await h.button(p, /Ca có tình huống — Wave/);
      await h.button(
        p,
        option === "test" ? /Đo điện, siết cọc/ : /Thay bình có bảo hành —/,
      );
      await h.button(p, /^Đo điện áp$/);
      await h.button(
        p,
        option === "test" ? /^Siết cọc bình$/ : /^Thay bình có bảo hành$/,
      );
      await h.button(p, /^Đề nổ và kiểm tra tải$/);
      const r = await p.evaluate(() => NobodyApp.sim.campaign.receipts[0]);
      assert.equal(r.result.fine, option === "test" ? 0 : 80000);
      assert.equal(
        await p.evaluate(() => NobodyApp.sim.hour),
        option === "test" ? 11 : 10,
      );
      await p.reload({ waitUntil: "networkidle" });
      assert.equal(
        await p.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
        r.result.fine,
      );
      results.push(`mechanic ${option}, fee/time settled once`);
      await p.close();
    }
    const w = await h.pageFor(driver);
    await h.menu(w, "food_street", "waiter_job");
    await h.button(w, /Ca thường — Bưng bê/);
    const menuItems = [
      "Phở Bò",
      "Bún Chả",
      "Nem Rán",
      "Quẩy Giòn",
      "Trà Đá",
      "Chanh Muối",
    ];
    const orders = await w.locator(".mg-order-card").allTextContents();
    await h.button(w, /Đã nhớ order/);
    for (const table of [2, 1, 3]) {
      await h.button(w, new RegExp(`Phục vụ Bàn ${table}`));
      for (const item of menuItems.filter((item) =>
        orders[table - 1].includes(item),
      ))
        await w.locator(".mg-dish-btn").filter({ hasText: item }).click();
    }
    assert.equal(
      await w.evaluate(() => NobodyApp.sim.stats.lastShift.triggeredRisk),
      false,
    );
    results.push("waiter serves urgent table first, correct orders");
    await w.close();
    for (const spot of ["water_tap", "tea_stall", "bau_cua"]) {
      const p = await h.pageFor({ ...driver, day: 7, hour: 23 });
      await h.menu(
        p,
        spot === "water_tap"
          ? "alley"
          : spot === "tea_stall"
            ? "street"
            : "park",
        spot,
      );
      const action =
        spot === "water_tap"
          ? /Tắm rửa/
          : spot === "tea_stall"
            ? /Làm cốc trà đá/
            : /Lắc Bát Bầu Cua/;
      await h.button(p, action);
      assert.match(
        await p.locator("#modal-body").innerText(),
        /chưa nộp 2.000.000đ/,
      );
      assert.equal(await p.evaluate(() => NobodyApp.sim.day), 7);
      await p.close();
      results.push(`midnight warning before ${spot}`);
    }
    const work = await h.pageFor({ ...driver, day: 15, hour: 18 });
    await h.dismiss(work);
    await h.npc(work, "chi_hoa");
    await h.button(work, /Nồi lẩu tối ngày 15/);
    await h.button(work, /Đi ca trông xe tối/);
    assert.equal(
      await work.evaluate(() => NobodyApp.sim.campaign.hotpot),
      "work",
    );
    assert.ok(await work.locator(".mg-wrap").isVisible());
    await work.close();
    results.push("hotpot alternative starts a real parking minigame");
    assert.deepEqual(h.errors, []);
    fs.writeFileSync(
      `${out}/checkpoints.json`,
      JSON.stringify({ results, errors: h.errors }, null, 2),
    );
    console.log(JSON.stringify({ passed: results.length, errors: h.errors }));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
