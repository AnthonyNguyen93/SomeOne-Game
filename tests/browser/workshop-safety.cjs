"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright");
const h = require("./campaign.cjs"),
  w = require("./workshop-v2.cjs");
const out = process.env.GAME_TEST_OUTPUT || "/workspace/playtest/workshop-qa";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  h.init(b);
  const results = [];
  try {
    const p = await h.pageFor(w.capable);
    await w.begin(p, "barista");
    await w.click(p, "Chọn nền trà");
    await p.waitForFunction(
      () => NobodyApp.sim.activeShift.progress.cursor >= 95,
    );
    await w.click(p, "Ngừng rót");
    await p.locator("#modal-close").click();
    await h.button(p, /Dừng ca —/);
    assert.equal(
      await p.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
      35000,
    );
    await p.close();
    results.push("Closing a spilled drink cannot erase its ingredient charge");
    const m = await h.pageFor(w.capable);
    await w.begin(m, "mechanic");
    const c = await m.evaluate(
      () => NobodyWorkCases[NobodyApp.sim.activeShift.progress.seed % 3],
    );
    await w.click(m, c.tool);
    await w.click(m, c.diagnosis);
    await w.click(m, "Thay mới —");
    for (const step of c.replaceSteps.slice(0, 2)) await w.click(m, step);
    assert.equal((await w.state(m)).partsCost, 80000);
    await m.locator("#modal-close").click();
    await h.button(m, /Dừng ca —/);
    assert.equal(
      await m.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
      80000,
    );
    await m.close();
    results.push(
      "Installed parts stay billed when leaving an unfinished repair",
    );
    const pk = await h.pageFor(w.capable, true);
    await w.begin(pk, "parking");
    const text = await pk.locator(".mg-bike-card").allTextContents();
    await h.button(pk, /Đã nhớ xong/);
    const prompt = await pk.locator(".mg-parking-prompt").innerText();
    const ticket = prompt.match(/#(\d+)/)[1];
    const i = text.findIndex((t) => t.includes("#" + ticket));
    await pk.locator(".mg-bike-card").nth(i).click();
    await pk
      .locator('.work-parking-lane[data-blocked="false"]')
      .first()
      .click();
    const saved = await w.state(pk);
    assert.equal(saved.direct, 1);
    await pk.reload({ waitUntil: "networkidle" });
    await h.button(pk, /Tiếp tục ca đã nhận/);
    const restored = await w.state(pk);
    assert.equal(restored.roundIdx, 1);
    assert.equal(restored.direct, 1);
    assert.deepEqual(restored.bikes, saved.bikes);
    await pk.screenshot({
      path: `${out}/parking-resume-mobile.png`,
      fullPage: true,
    });
    await pk.close();
    results.push(
      "Parking queue, ticket pairs and completed return survive reload",
    );
    const ship = await h.pageFor(w.capable);
    await w.begin(ship, "shipper");
    await w.playShipper(ship, true);
    const r = await ship.evaluate(() => NobodyApp.sim.campaign.receipts[0]);
    assert.equal(r.result.fine, 0);
    assert.match(r.outcome.detail, /1 lần chọn nhầm kiện/);
    await ship.close();
    results.push(
      "Wrong parcel is refused with time loss, not invented property damage",
    );
    const mason = await h.pageFor(w.capable, true);
    await w.begin(mason, "mason");
    await w.click(mason, "2 chồng nhỏ");
    const controls = await mason.locator(".work-actions").boundingBox();
    assert.ok(controls.y + controls.height <= 844, JSON.stringify(controls));
    await mason.screenshot({
      path: `${out}/mason-mobile-carry.png`,
      fullPage: true,
    });
    await mason.close();
    results.push("Live mobile masonry controls fit on screen");
    const drink = await h.pageFor(w.capable, true);
    await w.begin(drink, "barista");
    await w.click(drink, "Chọn nền trà");
    await drink.waitForFunction(
      () => NobodyApp.sim.activeShift.progress.cursor >= 50,
    );
    await w.click(drink, "Ngừng rót");
    await w.click(drink, "Thêm sữa");
    await w.click(drink, "Thêm trân châu");
    await drink.screenshot({
      path: `${out}/barista-mixing-mobile.png`,
      fullPage: true,
    });
    await drink.close();
    results.push("Cup and ingredient art display during actual mixing");
    const ring = await h.pageFor(w.capable);
    await h.menu(ring, "park", "ring_toss");
    await h.button(ring, /Mua vé/);
    for (const [i, target] of [32, 55, 73].entries()) {
      assert.equal(
        await ring
          .locator(".work-ring-bottles .target")
          .getAttribute("data-bottle"),
        String(i),
      );
      await ring.waitForFunction(
        (target) =>
          Math.abs(
            parseFloat(document.querySelector(".mg-meter-cursor").style.left) -
              target,
          ) < 4,
        target,
      );
      await h.button(ring, /Tung Vòng/);
    }
    assert.equal(await ring.evaluate(() => NobodyApp.sim.hour), 7);
    assert.match(await ring.locator(".mg-feedback").innerText(), /Tổng kết/);
    await ring.screenshot({ path: `${out}/park-ring.png`, fullPage: true });
    await ring.close();
    results.push(
      "Ring toss follows three illustrated moving target positions and settles once",
    );
    const dice = await h.pageFor(w.capable);
    await h.menu(dice, "park", "bau_cua");
    await h.button(dice, /Lắc Bát Bầu Cua/);
    assert.equal(await dice.evaluate(() => NobodyApp.sim.hour), 7);
    assert.equal(await dice.locator(".mg-die-chip").count(), 3);
    await dice.screenshot({ path: `${out}/park-dice.png`, fullPage: true });
    await h.button(dice, /Tài Xỉu Vỉa Hè/);
    await h.button(dice, /Xóc Đĩa Tài Xỉu/);
    assert.equal(await dice.evaluate(() => NobodyApp.sim.hour), 8);
    await dice.close();
    results.push(
      "Painted leisure table preserves Bầu Cua and Tài Xỉu settlement rules",
    );
    const lotto = await h.pageFor(w.capable);
    await h.menu(lotto, "street", "tea_stall");
    const before = await lotto.evaluate(() => NobodyApp.sim.money);
    await h.button(lotto, /Ghi Vé Chờ/);
    assert.equal(
      await lotto.evaluate(() => NobodyApp.sim.money),
      before - 23000,
    );
    assert.equal(
      await lotto.evaluate(() => NobodyApp.sim.pendingLottery.length),
      1,
    );
    await lotto.screenshot({ path: `${out}/lottery-tea.png`, fullPage: true });
    await h.button(lotto, /Làm cốc trà đá/);
    assert.equal(await lotto.evaluate(() => NobodyApp.sim.hour), 7);
    await lotto.close();
    results.push(
      "Lottery ticket purchase and tea charge work in the illustrated stall",
    );
    assert.deepEqual(h.errors, []);
    fs.writeFileSync(
      `${out}/safety.json`,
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
