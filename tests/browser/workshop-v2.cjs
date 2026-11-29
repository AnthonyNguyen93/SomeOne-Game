"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright"),
  h = require("./campaign.cjs");
const out = process.env.GAME_TEST_OUTPUT || "/workspace/playtest/workshop-qa";
fs.mkdirSync(out, { recursive: true });
const capable = {
  money: 3000000,
  stamina: 100,
  hunger: 100,
  mood: 80,
  health: 100,
  hygiene: 100,
  skills: {
    physical: 60,
    social: 60,
    craft: 60,
    logistics: 60,
    dexterity: 40,
    intelligence: 40,
  },
  certificates: { barista: true, delivery: true, repair: true },
  vehicle: "owned_bike",
  flags: { parkingPracticeDone: true },
};
const spots = {
  scrap: ["construction", "scrap_job"],
  flyer: ["parking_office", "flyer_job"],
  parking: ["parking_office", "parking_job"],
  mason: ["construction", "mason_job"],
  waiter: ["food_street", "waiter_job"],
  barista: ["food_street", "barista_job"],
  shipper: ["market", "shipper_hub"],
  mechanic: ["market", "repair_shop"],
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const click = async (p, label) => {
  await p
    .locator("#modal-body")
    .getByRole("button", { name: new RegExp(esc(label)) })
    .first()
    .click();
  if (label === "Kết thúc ca —")
    await p
      .locator("#modal-body")
      .getByRole("button", {
        name: "Chốt ca — chỉ tính phần đã làm",
        exact: true,
      })
      .click();
};
const state = (p) => p.evaluate(() => NobodyApp.sim.activeShift?.progress);
async function begin(p, id) {
  await h.menu(p, ...spots[id]);
  await h.button(p, /Ca thường/);
  await p.locator(".work-scene").waitFor();
  if (
    await p
      .getByRole("button", { name: "Bắt đầu ca tương tác", exact: true })
      .isVisible()
  )
    await click(p, "Bắt đầu ca tương tác");
}
async function capture(p, name) {
  await p.evaluate(async () => {
    const nodes = [...document.querySelectorAll(".work-scene-art,.work-prop")];
    await Promise.all(
      nodes.map(
        (n) =>
          new Promise((resolve, reject) => {
            const url = getComputedStyle(n).backgroundImage.slice(5, -2);
            const image = new Image();
            image.onload = resolve;
            image.onerror = () =>
              reject(new Error("Artwork failed " + url.slice(0, 100)));
            image.src = url;
          }),
      ),
    );
  });
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}
async function playScrap(p) {
  for (let i = 0; i < 25 && (await state(p)); i++) {
    const s = await state(p);
    const wave = Math.min(2, Math.floor((s.taken?.length || 0) / 4));
    const index = s.pile.findIndex(
      (v, i) => !s.taken?.includes(i) && Math.floor(i / 4) === wave,
    );
    assert.ok(index >= 0);
    const it = s.pile[index];
    await p.locator(`[data-pick="${index}"]`).click();
    await click(
      p,
      it.hazard
        ? "Dùng kẹp gắp bỏ kính"
        : { plastic: "Bao nhựa", metal: "Bao kim loại", paper: "Bao giấy" }[
            it.bin
          ],
    );
  }
}
async function playFlyer(p) {
  await click(p, "Quán cà phê có góc học bài");
  for (let i = 0; i < 8; i++) {
    if (await p.locator(".work-warning").isVisible())
      await click(p, "Ra ngã tư phát");
    const person = await p.evaluate(() =>
      NobodyWorkVisitors(NobodyApp.sim.activeShift.progress).find(
        (v) => v.offer === "cafe",
      ),
    );
    await click(p, person.name + " —");
  }
}
async function playMason(p) {
  const deadline = Date.now() + 30000;
  while (await state(p)) {
    assert.ok(Date.now() < deadline, "Mason stalled");
    const s = await state(p);
    if (s.stage === "choose") {
      await click(p, "2 chồng nhỏ");
      continue;
    }
    if (s.stage === "carry") {
      const label =
        s.cursor > 54 || s.velocity > 9
          ? "Nghiêng trái"
          : s.cursor < 46 || s.velocity < -9
            ? "Nghiêng phải"
            : null;
      if (label) {
        const control = p
          .locator("#modal-body")
          .getByRole("button", { name: new RegExp(label) })
          .first();
        try {
          if (p.viewportSize().width < 600) await control.tap({ timeout: 500 });
          else await control.click({ timeout: 500 });
        } catch (e) {
          const latest = await state(p);
          if (latest?.stage === "carry" && latest.round === s.round) throw e;
        }
      }
      await p.waitForTimeout(100);
    }
  }
}
async function playWaiter(p) {
  for (const id of [2, 1, 3]) {
    const table = await p.evaluate(
      (id) =>
        NobodyWorkTables(NobodyApp.sim.activeShift.progress).find(
          (t) => t.id === id,
        ),
      id,
    );
    await click(p, `Bàn ${id} —`);
    for (const dish of table.order) await click(p, dish.name);
    await click(p, "Đi vòng sau bàn");
  }
}
async function playBarista(p) {
  for (let i = 0; i < 3; i++) {
    const r = await p.evaluate(() =>
      NobodyWorkRecipe(NobodyApp.sim.activeShift.progress),
    );
    await click(p, r.base === "tea" ? "Chọn nền trà" : "Chọn nền cà phê");
    await p.waitForFunction(
      () => NobodyApp.sim.activeShift.progress.cursor >= 49,
    );
    await click(p, "Ngừng rót");
    await click(p, "Thêm sữa");
    if (r.pearls) await click(p, "Thêm trân châu");
    for (const [key, value] of [
      ["sugar", r.sugar],
      ["ice", r.ice],
    ])
      await p
        .locator(`[data-preference="${key}"]`)
        .getByRole("button", {
          name: ["không", "ít", "vừa"][value],
          exact: true,
        })
        .click();
    await click(p, "Giao ly cho khách");
  }
}
async function playMechanic(p, special = false, method = "repair") {
  while (await state(p)) {
    const s = await state(p);
    const c = await p.evaluate(
      ({ seed, round, special }) =>
        NobodyWorkCases[special ? 0 : (seed + round) % 3],
      { ...s, special },
    );
    await click(p, c.tool);
    await click(p, c.diagnosis);
    await click(
      p,
      special
        ? method === "replace"
          ? "Thay bình có bảo hành —"
          : "Đo điện, siết cọc bình —"
        : method === "replace"
          ? "Thay mới —"
          : "Sửa/giữ đồ cũ —",
    );
    for (const task of method === "replace" ? c.replaceSteps : c.steps)
      await click(p, task);
  }
}
async function playParking(p, damage = false) {
  const cards = await p.locator(".mg-bike-card").allTextContents(),
    tickets = cards.map((t) => Number(t.match(/#(\d+)/)[1])),
    plates = cards.map((t) => t.match(/29B1-\d+\.\d+/)[0]);
  await h.button(p, /Đã nhớ xong/);
  for (let i = 0; i < 3; i++) {
    if (await p.getByRole("button", { name: /Nhìn nhanh biển số/ }).isVisible())
      await h.button(p, /Nhìn nhanh biển số/);
    const prompt = await p.locator(".mg-parking-prompt").innerText();
    const idx = prompt.includes("29B1-")
      ? plates.indexOf(prompt.match(/29B1-\d+\.\d+/)[0])
      : tickets.indexOf(Number(prompt.match(/#(\d+)/)[1]));
    assert.ok(idx >= 0);
    await p.locator(".mg-bike-card").nth(idx).click();
    await p
      .locator(
        `.work-parking-lane[data-blocked="${damage && i === 0 ? "true" : "false"}"]`,
      )
      .first()
      .click();
  }
}
async function playShipper(p, wrongParcel = false) {
  await click(p, "Đệm nồi chắc");
  await click(p, "Đường vòng —");
  for (let i = 0; i < 2; i++) {
    const path = await p.evaluate(() => {
      const s = NobodyApp.sim.activeShift.progress,
        g = s.orders.find((o) => !o.status),
        avoid = new Set([...s.layout.blocks, ...s.layout.jams]),
        q = [[s.player, []]],
        seen = new Set();
      while (q.length) {
        const [v, path] = q.shift(),
          k = v.r + "," + v.c;
        if (seen.has(k)) continue;
        seen.add(k);
        if (v.r === g.r && v.c === g.c) return path;
        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const r = v.r + dr,
            c = v.c + dc;
          if (r >= 0 && r < 5 && c >= 0 && c < 6 && !avoid.has(r + "," + c))
            q.push([{ r, c }, [...path, [r, c]]]);
        }
      }
    });
    assert.ok(path);
    for (const [r, c] of path)
      await p.locator(`.mg-map-cell[data-row="${r}"][data-col="${c}"]`).click();
    if (wrongParcel && i === 0) await click(p, "Giao kiện 2 —");
    await click(p, `Giao kiện ${i + 1} —`);
  }
}
if (require.main === module)
  (async () => {
    const browser = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    h.init(browser);
    const results = [];
    try {
      for (const mobile of [false, true])
        for (const id of Object.keys(spots)) {
          const p = await h.pageFor(capable, mobile);
          await begin(p, id);
          await capture(p, `${id}-${mobile ? "mobile" : "desktop"}`);
          if (id === "parking") await playParking(p);
          else if (id === "shipper") await playShipper(p);
          else
            await {
              scrap: playScrap,
              flyer: playFlyer,
              mason: playMason,
              waiter: playWaiter,
              barista: playBarista,
              mechanic: playMechanic,
            }[id](p);
          await p.waitForFunction(() => !NobodyApp.sim.activeShift);
          const r = await p.evaluate(() => NobodyApp.sim.campaign.receipts[0]);
          assert.ok(r.result.ok);
          assert.equal(r.result.fine, 0, `${id} clean fine`);
          if (r.outcome.work)
            assert.equal(
              r.outcome.work.completed,
              r.outcome.work.total,
              `${id} incomplete`,
            );
          const money = await p.evaluate(() => NobodyApp.sim.money);
          await h.button(p, /Xác nhận/);
          await h.dismiss(p);
          assert.equal(await p.evaluate(() => NobodyApp.sim.money), money);
          await p.reload({ waitUntil: "networkidle" });
          assert.equal(await p.evaluate(() => NobodyApp.sim.money), money);
          if (mobile) {
            const l = await p.evaluate(() => ({
              w: document.documentElement.scrollWidth,
              v: innerWidth,
            }));
            assert.ok(l.w <= l.v, JSON.stringify(l));
          }
          results.push({
            job: id,
            mobile,
            result: r.result.pay,
            quality: r.outcome.work?.quality,
            edition: r.outcome.work?.edition || "illustrated-route",
          });
          console.log("PASS", id, mobile ? "mobile" : "desktop");
          await p.close();
        }
      // Intentional errors: wrong dish has no invented fine; overflow and blocked lane do.
      const w = await h.pageFor(capable);
      await begin(w, "waiter");
      const table = await w.evaluate(
        () => NobodyWorkTables(NobodyApp.sim.activeShift.progress)[0],
      );
      await click(w, "Bàn 1 —");
      const wrong = ["Phở nóng", "Bún chả", "Nem rán"].find(
        (n) => !table.order.some((o) => o.name === n),
      );
      await click(w, wrong);
      await click(w, "Kết thúc ca —");
      assert.equal(
        await w.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
        0,
      );
      assert.equal(
        await w.evaluate(() => NobodyApp.sim.stats.jobCounts.waiter || 0),
        0,
      );
      await w.close();
      results.push({ case: "wrong dish, no damage, no fine, no clean credit" });
      const bar = await h.pageFor(capable);
      await begin(bar, "barista");
      await click(bar, "Chọn nền cà phê");
      await bar.waitForFunction(
        () => NobodyApp.sim.activeShift.progress.cursor >= 95,
      );
      await click(bar, "Ngừng rót");
      await click(bar, "Kết thúc ca —");
      assert.equal(
        await bar.evaluate(
          () => NobodyApp.sim.campaign.receipts[0].result.fine,
        ),
        35000,
      );
      await bar.close();
      results.push({ case: "overflow has real ingredient fee" });
      const pk = await h.pageFor(capable);
      await begin(pk, "parking");
      await playParking(pk, true);
      assert.equal(
        await pk.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
        90000,
      );
      await pk.close();
      results.push({ case: "blocked parking lane has actual damage fine" });
      const m = await h.pageFor(capable);
      await begin(m, "mechanic");
      const c = await m.evaluate(
        () => NobodyWorkCases[NobodyApp.sim.activeShift.progress.seed % 3],
      );
      await click(m, c.tool);
      await click(m, c.diagnosis);
      await click(m, "Thay mới —");
      await click(m, "Kết thúc ca —");
      assert.equal(
        await m.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
        0,
      );
      await m.close();
      results.push({ case: "quote without installed parts not charged" });
      const save = await h.pageFor(capable);
      await begin(save, "barista");
      await click(save, "Chọn nền trà");
      await save.waitForFunction(
        () => NobodyApp.sim.activeShift.progress.cursor >= 49,
      );
      await click(save, "Ngừng rót");
      await click(save, "Thêm sữa");
      await click(save, "Tạm dừng");
      const before = await state(save);
      await save.waitForTimeout(700);
      assert.equal((await state(save)).elapsed, before.elapsed);
      await save.reload({ waitUntil: "networkidle" });
      await h.button(save, /Tiếp tục ca đã nhận/);
      assert.deepEqual((await state(save)).cup, before.cup);
      assert.equal((await state(save)).paused, true);
      await click(save, "Tiếp tục ca");
      await playBaristaAfterResume(save);
      await save.close();
      results.push({ case: "ingredient and pause state survive reload" });
      assert.deepEqual(h.errors, []);
      fs.writeFileSync(
        `${out}/results.json`,
        JSON.stringify({ results, errors: h.errors }, null, 2),
      );
      console.log(
        JSON.stringify({ passed: results.length, errors: h.errors, out }),
      );
    } finally {
      await browser.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
async function playBaristaAfterResume(p) {
  await click(p, "Kết thúc ca —");
  assert.equal(
    await p.evaluate(() => NobodyApp.sim.campaign.receipts[0].result.fine),
    0,
  );
}
module.exports = {
  begin,
  state,
  click,
  playParking,
  playMechanic,
  playWaiter,
  playShipper,
  playBarista,
  playFlyer,
  playScrap,
  playMason,
  capable,
};
