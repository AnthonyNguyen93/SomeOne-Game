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
      function aligned(f) {
        const c = document.createElement("canvas");
        c.width = f.width;
        c.height = f.height;
        c.getContext("2d").drawImage(f, -(f.rootX || 0), -(f.rootY || 0));
        return c;
      }
      function disconnected(f) {
        const d = f.getContext("2d").getImageData(0, 0, f.width, f.height).data;
        const seen = new Uint8Array(f.width * f.height),
          queue = new Int32Array(seen.length);
        let total = 0,
          largest = 0;
        for (let i = 0; i < seen.length; i++) {
          if (seen[i] || d[i * 4 + 3] <= 100) continue;
          let head = 0,
            tail = 1;
          queue[0] = i;
          seen[i] = 1;
          while (head < tail) {
            const at = queue[head++],
              x = at % f.width,
              y = Math.floor(at / f.width);
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx,
                  ny = y + dy,
                  next = ny * f.width + nx;
                if (
                  nx < 0 ||
                  nx >= f.width ||
                  ny < 0 ||
                  ny >= f.height ||
                  seen[next] ||
                  d[next * 4 + 3] <= 100
                )
                  continue;
                seen[next] = 1;
                queue[tail++] = next;
              }
          }
          total += tail;
          largest = Math.max(largest, tail);
        }
        return (total - largest) / total;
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
          headStep: Math.max(
            ...(name === "Minh" ? m.slice(1) : m).map((f, i, a) =>
              Math.abs(f.head - a[(i + 1) % a.length].head),
            ),
          ),
          groundRange:
            Math.max(...m.map((x) => x.ground)) -
            Math.min(...m.map((x) => x.ground)),
          disconnected: Math.max(...frames.map(disconnected)),
          pelvisFill: Math.min(
            ...frames.map((f) => {
              const a = aligned(f)
                .getContext("2d")
                .getImageData(0, 0, f.width, f.height).data;
              const top = f.footY - f.bodyHeight,
                center = f.anchorX;
              const lo = name === "Minh" ? 0.535 : 0.555,
                hi = lo + 0.04;
              let filled = 0,
                total = 0;
              for (
                let y = Math.ceil(top + f.bodyHeight * lo);
                y < top + f.bodyHeight * hi;
                y++
              )
                for (let x = center - 8; x < center + 8; x++) {
                  total++;
                  if (a[(y * f.width + x) * 4 + 3] > 160) filled++;
                }
              return filled / total;
            }),
          ),
        };
      });
      // The shoulder and upper sleeve belong to the painted torso. Extra moving
      // arm fragments must not appear outside its silhouette above the elbow.
      const idle = w.art.idle[0],
        torso = idle
          .getContext("2d")
          .getImageData(0, 0, idle.width, idle.height).data;
      const shoulderLeaks = w.walkFrames.map((f) => {
        const data = aligned(f)
          .getContext("2d")
          .getImageData(0, 0, f.width, f.height).data;
        let extra = 0,
          area = 0;
        const bottom = f.footY - f.bodyHeight + f.bodyHeight * 0.4;
        for (let y = 2; y < bottom; y++)
          for (let x = 2; x < f.width - 2; x++) {
            if (data[(y * f.width + x) * 4 + 3] <= 140) continue;
            area++;
            let belongs = false;
            for (let dy = -2; dy <= 2 && !belongs; dy++)
              for (let dx = -2; dx <= 2; dx++)
                if (torso[((y + dy) * f.width + x + dx) * 4 + 3] > 90) {
                  belongs = true;
                  break;
                }
            if (!belongs) extra++;
          }
        return extra / area;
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
      const hats = w.art.crowdWalk[0].map((f) => {
        const moved = document.createElement("canvas");
        moved.width = 192;
        moved.height = 254;
        moved.getContext("2d").drawImage(reference, f.rootX || 0, f.rootY || 0);
        const expected = moved
          .getContext("2d")
          .getImageData(0, 0, 192, 254).data;
        const data = f
          .getContext("2d")
          .getImageData(0, 0, f.width, f.height).data;
        let same = 0,
          total = 0;
        for (
          let y = Math.ceil(14 + 230 * 0.63 + (f.rootY || 0));
          y < 14 + 230 * 0.78 + (f.rootY || 0);
          y++
        )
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
        shoulderLeak: Math.max(...shoulderLeaks),
        idleDisconnected: w.art.crowdIdle.map(disconnected),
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
      assert.ok(
        m.headRange <= 8,
        `${m.name}: body rise exceeds the gait bound`,
      );
      assert.ok(
        m.headStep <= 2,
        `${m.name}: abrupt jump between adjacent walk poses`,
      );
      assert.ok(m.groundRange <= 3, `${m.name}: planted foot jumps`);
      assert.ok(
        m.pelvisFill >= 0.98,
        `${m.name}: waist separates from the leg roots (${m.pelvisFill})`,
      );
      assert.ok(
        m.disconnected < 0.008,
        `${m.name}: detached limb or accessory (${m.disconnected})`,
      );
    }
    assert.ok(
      result.shoulderLeak < 0.002,
      `duplicate sleeve or floating upper arm (${result.shoulderLeak})`,
    );
    for (const loose of result.idleDisconnected)
      assert.ok(loose < 0.008, "idle NPC has a detached limb or prop");
    assert.ok(
      result.hatRetained > 0.9,
      "hat was cut away or stretched into a leg",
    );
    for (const n of result.npcs)
      assert.ok(
        Math.abs(n.ground - n.foot) <= 2,
        "standing NPC has clipped feet",
      );
    const proportions = await p.evaluate(async () => {
      const image = new Image();
      image.src = HanoiPaintedWorld.FILES.rig;
      await image.decode();
      const reference = HanoiCharacterRig.part(image, 3, 2);
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 292;
      const scale = 267 / reference.height;
      c.getContext("2d").drawImage(
        reference,
        128 - (reference.width * scale) / 2,
        14,
        reference.width * scale,
        267,
      );
      c.bodyHeight = 267;
      c.footY = 281;
      function hand(f) {
        const pixels = f
          .getContext("2d")
          .getImageData(0, 0, f.width, f.height).data;
        const skin = new Uint8Array(f.width * f.height),
          queue = new Int32Array(skin.length);
        const top = f.footY - f.bodyHeight;
        for (
          let y = Math.floor(top + f.bodyHeight * 0.5);
          y < top + f.bodyHeight * 0.65;
          y++
        )
          for (let x = 0; x < f.width; x++) {
            const i = (y * f.width + x) * 4;
            if (
              pixels[i + 3] > 140 &&
              pixels[i] >= 145 &&
              pixels[i] - pixels[i + 1] >= 18 &&
              pixels[i + 1] - pixels[i + 2] >= 12 &&
              pixels[i] - pixels[i + 2] >= 45
            )
              skin[y * f.width + x] = 1;
          }
        let largest = { area: 0, width: 0, height: 0 };
        for (let i = 0; i < skin.length; i++) {
          if (!skin[i]) continue;
          let head = 0,
            tail = 1,
            x1 = f.width,
            y1 = f.height,
            x2 = 0,
            y2 = 0;
          queue[0] = i;
          skin[i] = 0;
          while (head < tail) {
            const at = queue[head++],
              x = at % f.width,
              y = Math.floor(at / f.width);
            x1 = Math.min(x1, x);
            x2 = Math.max(x2, x);
            y1 = Math.min(y1, y);
            y2 = Math.max(y2, y);
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx,
                  ny = y + dy,
                  next = ny * f.width + nx;
                if (
                  nx < 0 ||
                  nx >= f.width ||
                  ny < 0 ||
                  ny >= f.height ||
                  !skin[next]
                )
                  continue;
                skin[next] = 0;
                queue[tail++] = next;
              }
          }
          if (tail > largest.area)
            largest = { area: tail, width: x2 - x1 + 1, height: y2 - y1 + 1 };
        }
        return largest;
      }
      const expected = hand(c),
        poses = [
          NobodyApp.world.art.idle[0],
          ...NobodyApp.world.walkFrames,
        ].map(hand);
      return {
        reference: expected,
        smallest: poses.reduce((a, b) => (a.area < b.area ? a : b)),
        minAreaRatio: Math.min(...poses.map((p) => p.area / expected.area)),
        maxAreaRatio: Math.max(...poses.map((p) => p.area / expected.area)),
        minWidthRatio: Math.min(...poses.map((p) => p.width / expected.width)),
      };
    });
    fs.writeFileSync(
      `${out}/hand-proportions.json`,
      JSON.stringify(proportions, null, 2),
    );
    console.log(
      "Hand proportions against original painting:",
      JSON.stringify(proportions),
    );
    assert.ok(
      proportions.reference.area > 50,
      "reference hand was not detected",
    );
    assert.ok(
      proportions.minAreaRatio >= 0.85 && proportions.maxAreaRatio <= 1.2,
      "hand shrank or grew relative to the original painting",
    );
    assert.ok(
      proportions.minWidthRatio >= 0.85,
      "hand is squeezed horizontally",
    );
    const rendered = await p.evaluate(() => {
      const a = NobodyApp,
        w = a.world,
        sheet = document.createElement("canvas");
      sheet.width = 1600;
      sheet.height = 620;
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const snapshots = [],
        counts = new Map();
      let cases = 0,
        maxShapeDifference = 0;
      w.paused = true;
      w.playerX = 640;
      w.visualTime = 0;
      for (const [outfit, def] of Object.entries(NobodyConfig.OUTFIT_DEFS)) {
        a.sim.outfit = outfit;
        const board = sheet.getContext("2d");
        board.fillStyle = "#c1bcae";
        board.fillRect(0, 0, sheet.width, sheet.height);
        for (const [hourIndex, hour] of [6, 12, 16, 20].entries()) {
          a.sim.hour = hour;
          w.syncLighting();
          for (const [faceIndex, face] of [1, -1].entries())
            for (const [row, moving] of [false, true].entries()) {
              w.isMoving = moving;
              w.facing = face;
              w.walkAnim = 1.5;
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              HanoiPaintedWorld.player(w, ctx, 0, w._light);
              const pixels = ctx.getImageData(520, 380, 240, 280).data;
              let opaque = 0;
              for (let i = 3; i < pixels.length; i += 4)
                if (pixels[i] > 140) opaque++;
              const key = moving + ":" + face;
              if (!counts.has(key)) counts.set(key, opaque);
              maxShapeDifference = Math.max(
                maxShapeDifference,
                Math.abs(opaque - counts.get(key)) / counts.get(key),
              );
              const x = (hourIndex * 2 + faceIndex) * 200,
                y = row * 310;
              board.drawImage(canvas, 540, 380, 200, 300, x, y, 200, 300);
              board.fillStyle = "#183127";
              board.font = "12px sans-serif";
              board.fillText(
                hour +
                  "h · " +
                  (moving ? "đi" : "đứng") +
                  " · " +
                  (face > 0 ? "phải" : "trái"),
                x + 12,
                y + 304,
              );
              cases++;
            }
        }
        snapshots.push({ outfit, name: def.name, image: sheet.toDataURL() });
      }
      return { cases, maxShapeDifference, snapshots };
    });
    for (const s of rendered.snapshots)
      fs.writeFileSync(
        `${out}/render-${s.outfit}.png`,
        Buffer.from(s.image.split(",")[1], "base64"),
      );
    assert.equal(rendered.cases, 64);
    assert.ok(
      rendered.maxShapeDifference < 0.03,
      "tint/light path changes character silhouette",
    );
    console.log(
      `PASS: ${rendered.cases} production renders: 4 outfits, 4 times, standing/walking, both directions; silhouette variation ${rendered.maxShapeDifference.toFixed(4)}.`,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS: upper-body silhouette, connected limbs/props, all walk poses, leg thickness, planted feet, hat, standing NPCs and mirrored views.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
