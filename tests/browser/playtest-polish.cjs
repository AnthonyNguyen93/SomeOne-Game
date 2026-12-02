"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, outputDir } = require("./environment.cjs");
const h = require("./campaign.cjs");
const w = require("./workshop-v2.cjs");
const out = outputDir("playtest-polish");
const errors = [];

async function makePage(width, height, mobile = false) {
  const p = await h.pageFor({ ...w.capable, weather: "clear" }, mobile);
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  p.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  p.on("requestfailed", r => {
    if (r.failure()?.errorText !== "net::ERR_ABORTED") errors.push(r.url());
  });
  await p.setViewportSize({ width, height });
  return p;
}

async function fits(p) {
  const bounds = await p.locator(".minigame-card").evaluate(card => {
    const modal = card.getBoundingClientRect();
    return {
      scroll: card.scrollHeight - card.clientHeight,
      controls: [...card.querySelectorAll(".work-action, .work-order")].map(item => {
        const rect = item.getBoundingClientRect();
        return {
          label: item.textContent,
          within: rect.top >= modal.top - 1 && rect.bottom <= Math.min(innerHeight, modal.bottom) + 1 &&
            rect.left >= modal.left - 1 && rect.right <= Math.min(innerWidth, modal.right) + 1
        };
      })
    };
  });
  assert.ok(bounds.scroll <= 2, JSON.stringify(bounds));
  assert.ok(bounds.controls.every(item => item.within), JSON.stringify(bounds));
}

async function barista(width, height, mobile) {
  const p = await makePage(width, height, mobile);
  if (height === 390) {
    assert.ok(await p.locator("html[data-compact-landscape=true]").count());
    const r = await p.locator("#world-canvas").boundingBox();
    assert.ok(r.height > 180 && r.y >= 36 && r.y + r.height <= height + 1, JSON.stringify(r));
    await p.locator("#btn-quests").click();
    await h.button(p, /Cốt truyện & Hướng đi/);
    assert.match(await p.locator("#modal-title").innerText(), /Cốt Truyện & Lộ Trình/i);
    const r2 = await p.locator("#action-modal .modal-card").boundingBox();
    assert.ok(r2.y >= 36 && r2.y + r2.height <= height);
    await p.locator("#modal-close").click();
    assert.equal(await p.evaluate(() => document.activeElement.id), "world-canvas");
  }
  await w.begin(p, "barista");
  for (let i = 0; i < 3; i++) {
    await fits(p);
    const r = await p.evaluate(() => NobodyWorkRecipe(NobodyApp.sim.activeShift.progress));
    await w.click(p, r.base === "tea" ? "Chọn nền trà" : "Chọn nền cà phê");
    await fits(p);
    await p.waitForFunction(() => NobodyApp.sim.activeShift.progress.cursor >= 49);
    await w.click(p, "Ngừng rót");
    await fits(p);
    const serve = p.getByRole("button", { name: "Giao ly cho khách" });
    assert.ok(await serve.isDisabled());
    if (i === 0) await p.screenshot({path: `${out}/barista-${width}-${mobile}.png`});
    await w.click(p, "Thêm sữa");
    if (r.pearls) await w.click(p, "Thêm trân châu");
    for (const [kind, value] of [["sugar", r.sugar], ["ice", r.ice]]) {
      await p.locator(`[data-preference="${kind}"]`)
        .getByRole("button", {name: ["không", "ít", "vừa"][value], exact: true}).click();
    }
    assert.ok(await serve.isEnabled());
    await fits(p);
    await serve.click();
  }
  assert.equal(await p.evaluate(() => NobodyApp.sim.campaign.receipts[0].outcome.work.completed), 3);
  await p.close();
}

async function endings() {
  const p = await makePage(1280, 800);
  const cases = [
    ["TURNAROUND_KING", /ĐỔI ĐỜI/, /khoản vốn/],
    ["PROUD_CRAFTSMAN", /THỢ CỨNG/, /ca khó/],
    ["DEBT_FREE_SURVIVOR", /TRẢ SẠCH NỢ/, /chiếc ba lô/],
    ["DEBT_EXTENDED", /GIA HẠN NGÀY 37/, /ngày 37/],
    ["TIME_UP_DEBT", /HẾT HẠN/, /bảo lưu/],
    ["DEBT_CRUSHED", /LỠ HAI KỲ/, /Sổ Nợ/],
    ["HEALTH_COLLAPSE", /NHẬP VIỆN/, /ăn đủ/],
    ["MOOD_BURNOUT", /SUY SỤP/, /ghế đá/]
  ];
  for (const [i, [id, title, line]] of cases.entries()) {
    await p.evaluate(({id,i}) => {
      const a = NobodyApp;
      a.sim.day = i < 5 ? 30 : 7;
      a.sim.flags.ending = id;
      a.sim.flags.overdueStrikes = i > 1 ? 1 : 0;
      a.openEndingModal();
    }, {id,i});
    assert.match(await p.locator("#modal-title").innerText(), title);
    assert.match(await p.locator("#modal-body").innerText(), line);
    assert.ok(await p.locator(".ending-badge").isVisible());
    await p.waitForFunction(() => document.querySelector(".ending-art")?.naturalWidth > 0);
    assert.match(await p.locator(".ending-collection summary").innerText(), new RegExp(`${i + 1}/8`));
    if (i >= 4) assert.doesNotMatch(await p.locator("#modal-body").innerText(), /lời hẹn nước dùng/);
  }
  await p.screenshot({path:`${out}/ending.png`});
  await h.button(p, /Chơi Lại Từ Ngày 1/);
  assert.equal(await p.evaluate(() => NobodyApp.sim.day), 1);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("nobody_hanoi_endings_v1")).length), 8);
  await p.close();
}

async function streetAndChess() {
  const p = await makePage(1280, 800);
  await p.evaluate(() => {
    const a = NobodyApp;
    a.world.playerX = HanoiZones.ZONES.alley.width - 60;
  });
  await p.keyboard.press("KeyE");
  await p.waitForFunction(() => NobodyApp.world.zoneId === "street" && !NobodyApp.world.transition);
  assert.equal(await p.evaluate(() => document.activeElement.id), "world-canvas");
  const c = await p.locator("#world-canvas").boundingBox();
  const badge = await p.evaluate(() => NobodyApp.world.exitBadges.left);
  const x = c.x + (badge.x + badge.w / 2) * c.width / 1280;
  const y = c.y + (badge.y + badge.h / 2) * c.height / 720;
  await p.mouse.move(x, y);
  assert.equal(await p.locator("#world-canvas").evaluate(el => el.style.cursor), "pointer");
  await p.mouse.click(x, y);
  await p.waitForFunction(() => NobodyApp.world.zoneId === "alley" && !NobodyApp.world.transition);
  await h.menu(p, "park", "park_workout");
  await h.button(p, /Giải một nước chiếu bí/);
  await h.button(p, /Xe sang cột 2/);
  assert.match(await p.getByRole("status").filter({hasText: "chưa chiếu Tướng"}).innerText(), /chưa chiếu/);
  await h.button(p, /Xe sang cột 5/);
  const skill = await p.evaluate(() => NobodyApp.sim.skills.intelligence);
  await h.button(p, /Ngồi nghe giải thế/);
  assert.equal(await p.evaluate(() => NobodyApp.sim.skills.intelligence), skill + 3);
  await p.close();
}

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const browser = await launchBrowser();
  h.init(browser);
  try {
    await barista(1280,800,false);
    await barista(844,390,false);
    await barista(844,390,true);
    await endings();
    await streetAndChess();
    assert.deepEqual([...errors, ...h.errors], []);
    console.log("PASS: 3 complete barista shifts without scrolling; low desktop and touch landscape; 8 endings and retained gallery; E/click at exits and chess.");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
