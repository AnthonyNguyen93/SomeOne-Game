"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright");
const out = process.env.GAME_TEST_OUTPUT || "/workspace/playtest/rig-fix";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors = [];
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.GAME_TEST_URL || "http://127.0.0.1:3000/", {
      waitUntil: "networkidle",
    });
    await p.waitForFunction(() => window.NobodyApp?.world.art?.ready);
    const result = await p.evaluate(() => {
      const w = NobodyApp.world;
      function anatomy(f) {
        const d = f.getContext("2d").getImageData(0, 0, f.width, f.height).data;
        const top = f.footY - f.bodyHeight;
        let minRow = Infinity,
          area = 0,
          rows = 0,
          head = f.height,
          ground = 0;
        for (let y = 0; y < f.height; y++) {
          let count = 0;
          for (let x = 0; x < f.width; x++)
            if (d[(y * f.width + x) * 4 + 3] > 140) count++;
          if (count) {
            head = Math.min(head, y);
            ground = y;
          }
          if (y >= top + f.bodyHeight * 0.82 && y <= top + f.bodyHeight * 0.9) {
            minRow = Math.min(minRow, count / f.bodyHeight);
            area += count;
            rows++;
          }
        }
        return { calf: area / rows / f.bodyHeight, minRow, head, ground };
      }
      const groups = [
        { name: "Minh", frames: [w.art.idle[0], ...w.walkFrames] },
        ...w.art.crowdWalk.map((frames, i) => ({
          name: "Pedestrian " + i,
          frames,
        })),
      ];
      const metrics = groups.map(({ name, frames }) => {
        const m = frames.map(anatomy);
        return {
          name,
          count: m.length,
          minCalf: Math.min(...m.map((x) => x.calf)),
          minRow: Math.min(...m.map((x) => x.minRow)),
          headRange:
            Math.max(...m.map((x) => x.head)) -
            Math.min(...m.map((x) => x.head)),
          groundRange:
            Math.max(...m.map((x) => x.ground)) -
            Math.min(...m.map((x) => x.ground)),
        };
      });
      // The elderly woman's straw hat must remain attached and unchanged, even
      // though it overlaps the thigh in the source painting.
      const original = w.art.crowdIdle[0],
        reference = document.createElement("canvas");
      reference.width = 192;
      reference.height = 254;
      const sc = 230 / original.bodyHeight;
      reference
        .getContext("2d")
        .drawImage(
          original,
          96 - original.anchorX * sc,
          244 - original.footY * sc,
          original.width * sc,
          original.height * sc,
        );
      const expected = reference
        .getContext("2d")
        .getImageData(0, 0, 192, 254).data;
      const hats = w.art.crowdWalk[0].map((f) => {
        const data = f
          .getContext("2d")
          .getImageData(0, 0, f.width, f.height).data;
        let same = 0,
          total = 0;
        for (let y = 14 + Math.ceil(230 * 0.63); y < 14 + 230 * 0.78; y++)
          for (let x = 96 - 40; x < 96 + 18; x++) {
            const i = (y * 192 + x) * 4;
            if (
              expected[i + 3] > 200 &&
              expected[i] > 140 &&
              expected[i + 1] > 120
            ) {
              total++;
              if (
                data[i + 3] > 190 &&
                Math.abs(data[i] - expected[i]) +
                  Math.abs(data[i + 1] - expected[i + 1]) +
                  Math.abs(data[i + 2] - expected[i + 2]) <
                  35
              )
                same++;
            }
          }
        return same / total;
      });
      const sheet = document.createElement("canvas");
      sheet.width = 1600;
      sheet.height = 5 * 310;
      const ctx = sheet.getContext("2d");
      ctx.fillStyle = "#c1bcae";
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      groups.forEach(({ name, frames }, row) => {
        for (let j = 0; j < 8; j++) {
          const f = frames[Math.floor((j * frames.length) / 8)],
            sc = 255 / f.bodyHeight;
          const x = j * 200 + 100,
            y = row * 310 + 275;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(j < 4 ? sc : -sc, sc);
          ctx.drawImage(f, -f.anchorX, -f.footY);
          ctx.restore();
          ctx.fillStyle = "#183127";
          ctx.font = "13px sans-serif";
          ctx.fillText(name + " · " + j, x - 65, y + 25);
        }
      });
      const npcs = [...w.npcFrames, ...w.art.tam].map((f) => ({
        width: f.width,
        height: f.height,
        ground: anatomy(f).ground,
        foot: f.footY,
      }));
      return {
        metrics,
        hatRetained: Math.min(...hats),
        npcs,
        sheet: sheet.toDataURL(),
      };
    });
    fs.writeFileSync(
      `${out}/all-gaits.png`,
      Buffer.from(result.sheet.split(",")[1], "base64"),
    );
    delete result.sheet;
    fs.writeFileSync(`${out}/anatomy.json`, JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result, null, 2));
    for (const m of result.metrics) {
      assert.ok(
        m.minCalf >= 0.08,
        `${m.name}: calf silhouette collapsed (${m.minCalf})`,
      );
      assert.ok(
        m.minRow >= 0.065,
        `${m.name}: disconnected or pencil-thin shin (${m.minRow})`,
      );
      assert.ok(m.headRange <= 4, `${m.name}: head pops between poses`);
      assert.ok(m.groundRange <= 3, `${m.name}: planted foot jumps`);
    }
    assert.ok(
      result.hatRetained > 0.9,
      "hat was cut away or stretched into a leg",
    );
    for (const n of result.npcs)
      assert.ok(
        Math.abs(n.ground - n.foot) <= 2,
        "standing NPC has clipped feet",
      );
    assert.deepEqual(errors, []);
    console.log(
      "PASS: all walk poses, leg thickness/continuity, planted feet, hat, standing NPCs and mirrored views.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
