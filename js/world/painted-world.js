(function (global) {
  "use strict";
  const SCENES = {
    alley: { lamps: [[463, 244, 220]], steam: [[790, 500]], leaves: true },
    street: { lamps: [[815, 140, 260]], steam: [[485, 510]], leaves: true },
    food_street: {
      lamps: [
        [302, 266, 160],
        [700, 310, 125],
        [916, 240, 85],
        [964, 252, 85],
        [1012, 257, 85],
        [1060, 260, 85],
        [1109, 256, 85],
        [1157, 249, 85],
        [1205, 239, 85],
      ],
      steam: [
        [200, 425],
        [748, 430],
      ],
      leaves: true,
    },
    parking_office: {
      lamps: [
        [430, 328, 175],
        [818, 116, 260],
      ],
      leaves: true,
    },
    construction: {
      lamps: [
        [360, 211, 190],
        [1028, 255, 160],
      ],
      leaves: false,
    },
    market: {
      lamps: [
        [200, 278, 150],
        [526, 291, 145],
        [825, 296, 145],
        [1104, 279, 150],
      ],
      leaves: false,
    },
    park: {
      lamps: [
        [285, 233, 220],
        [835, 198, 230],
        [1169, 231, 210],
      ],
      leaves: true,
      lake: true,
    },
    night_alley: {
      lamps: [
        [194, 265, 150],
        [471, 265, 150],
        [567, 265, 150],
        [798, 252, 155],
        [925, 265, 150],
      ],
      leaves: true,
    },
  };
  for (const [id, scene] of Object.entries(SCENES))
    scene.src = global.HanoiZones.ZONES[id].segments[0].img;
  const FILES = {
    walk: "assets/painted/minh-walk.webp",
    idle: "assets/painted/minh-idle.webp",
    npcs: "assets/painted/npcs.webp",
    crowd: "assets/painted/crowd.webp",
    crowdIdle: "assets/painted/crowd-idle.webp",
    tam: "assets/painted/ba-tam.webp",
    portraits: "assets/painted/portraits.webp",
  };
  const NPC_INDEX = {
    chu_hung: 0,
    chi_hoa: 1,
    anh_tuan: 2,
    bac_ba: 3,
    co_lan: 4,
    cu_kinh: 5,
    be_linh: 6,
  };
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Không tải được tranh: " + src));
      img.src = src;
    });
  }
  // Regular-grid alpha extraction with a stable torso anchor and one scale for
  // the entire animation. Wide strides never change the body scale or origin.
  function extractGrid(img, cols, rows) {
    const sheet = document.createElement("canvas");
    sheet.width = img.naturalWidth;
    sheet.height = img.naturalHeight;
    const ctx = sheet.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, sheet.width, sheet.height).data,
      list = [];
    const cw = Math.floor(sheet.width / cols),
      ch = Math.floor(sheet.height / rows);
    for (let k = 0; k < cols * rows; k++) {
      const sx = (k % cols) * cw,
        sy = Math.floor(k / cols) * ch;
      let minY = ch,
        maxY = 0,
        sum = 0,
        weight = 0;
      for (let y = 0; y < ch; y++)
        for (let x = 0; x < cw; x++) {
          const a = data[((sy + y) * sheet.width + sx + x) * 4 + 3];
          if (a < 90) continue;
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          if (y > ch * 0.19 && y < ch * 0.49) {
            sum += x * a;
            weight += a;
          }
        }
      list.push({ sx, sy, minY, maxY, anchor: weight ? sum / weight : cw / 2 });
    }
    const height = Math.max(...list.map((f) => f.maxY - f.minY + 1));
    return list.map((f) => {
      const frame = document.createElement("canvas");
      frame.width = cw * 2;
      frame.height = height + 6;
      frame
        .getContext("2d")
        .drawImage(
          img,
          f.sx,
          f.sy,
          cw,
          ch,
          Math.round(cw - f.anchor),
          height - f.maxY,
          cw,
          ch,
        );
      frame.anchorX = cw;
      frame.footY = height;
      frame.bodyHeight = height;
      return frame;
    });
  }
  function portraits(img) {
    const cw = Math.floor(img.naturalWidth / 3);
    return [0, 1, 2].map((i) => {
      const c = document.createElement("canvas");
      c.width = 240;
      c.height = 240;
      c.getContext("2d").drawImage(
        img,
        i * cw,
        0,
        cw,
        img.naturalHeight,
        0,
        0,
        240,
        240,
      );
      return c;
    });
  }
  async function load(world, ready) {
    world.art = {
      ready: false,
      errors: [],
      tintCache: new Map(),
      shadowCache: new WeakMap(),
    };
    for (const [id, scene] of Object.entries(SCENES)) {
      const z = global.HanoiZones.ZONES[id];
      z.segments = [{ img: scene.src, x: 0, w: z.width, flipX: false }];
      const img = new Image();
      world.imageCache[scene.src] = img;
      img.src = scene.src;
    }
    try {
      const keys = Object.keys(FILES),
        images = await Promise.all(keys.map((k) => loadImage(FILES[k])));
      const raw = Object.fromEntries(keys.map((k, i) => [k, images[i]]));
      world.walkFrames = extractGrid(raw.walk, 6, 2);
      world.art.idle = extractGrid(raw.idle, 4, 2).slice(6, 8);
      world.npcFrames = extractGrid(raw.npcs, 4, 2);
      world.crowdFrames = extractGrid(raw.crowd, 4, 4);
      world.art.crowdIdle = extractGrid(raw.crowdIdle, 4, 1);
      world.art.tam = extractGrid(raw.tam, 4, 1);
      world.portraits = portraits(raw.portraits);
      world.art.ready = true;
      if (ready) ready(world.portraits);
    } catch (error) {
      world.art.errors.push(error.message);
      console.error(error);
    }
  }
  function tinted(world, frame, outfit, tint) {
    if (!tint || !frame) return frame;
    const key = outfit + ":" + frame._artId;
    if (!world.art.tintCache.has(key)) {
      const f = global.HanoiSpriteLoader.tintOutfitCanvas(frame, tint, {
        yMin: 0.2,
        yMax: 0.57,
      });
      f.anchorX = frame.anchorX;
      f.footY = frame.footY;
      f.bodyHeight = frame.bodyHeight;
      world.art.tintCache.set(key, f);
    }
    return world.art.tintCache.get(key);
  }
  function drawSprite(ctx, frame, x, foot, height, facing, breath = 0) {
    if (!frame) return;
    const sc = height / frame.bodyHeight;
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(facing * sc, sc * (1 + breath));
    ctx.drawImage(frame, -frame.anchorX, -frame.footY);
    ctx.restore();
  }
  function nearestLamp(zone, x) {
    return SCENES[zone].lamps.reduce((best, l) =>
      Math.abs(l[0] - x) < Math.abs(best[0] - x) ? l : best,
    );
  }
  function shadow(world, ctx, frame, x, foot, height, facing, light) {
    const l = light,
      rain = world.getWeather() === "rain";
    ctx.save();
    ctx.fillStyle = `rgba(25,23,17,${rain ? 0.2 : 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, foot, height * 0.12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (frame) {
      let mask = world.art.shadowCache.get(frame);
      if (!mask) {
        mask = document.createElement("canvas");
        mask.width = frame.width;
        mask.height = frame.height;
        const mc = mask.getContext("2d");
        mc.drawImage(frame, 0, 0);
        mc.globalCompositeOperation = "source-in";
        mc.fillStyle = "#1a2026";
        mc.fillRect(0, 0, mask.width, mask.height);
        world.art.shadowCache.set(frame, mask);
      }
      const lamp = nearestLamp(world.zoneId, x),
        lampDistance = Math.abs(x - lamp[0]);
      const direction =
        l.e > 0.5 ? clamp((lamp[0] - x) / 180, -0.7, 0.7) : l.sunX * 0.86;
      const scale = height / frame.bodyHeight;
      ctx.globalAlpha =
        (rain ? 0.11 : 0.2) *
        (l.e > 0.5 ? clamp(1 - lampDistance / 350, 0.12, 1) : 1);
      ctx.translate(x, foot + 1);
      ctx.transform(
        facing * scale,
        0,
        direction * scale,
        -scale * (l.e > 0.5 ? 0.1 : 0.07 + l.shadowScale * 0.07),
        0,
        0,
      );
      ctx.drawImage(mask, -frame.anchorX, -frame.footY);
    }
    ctx.restore();
  }
  function player(world, ctx, now, light) {
    if (!world.art?.ready) return;
    const reduced = world._prefersReducedMotion(),
      t = reduced ? 0 : world.visualTime || 0,
      app = world.getAppearance();
    let frame = world.isMoving
      ? world.walkFrames[Math.floor(world.walkAnim) % 12]
      : world.art.idle[t % 4.8 > 4.63 ? 1 : 0];
    frame._artId = world.isMoving
      ? "walk" + (Math.floor(world.walkAnim) % 12)
      : "idle" + (t % 4.8 > 4.63 ? 1 : 0);
    frame = tinted(world, frame, app.outfit || "workwear", app.tint);
    shadow(world, ctx, frame, world.playerX, 661, 260, world.facing, light);
    const breath = reduced || world.isMoving ? 0 : Math.sin(t * 2.1) * 0.0025;
    drawSprite(ctx, frame, world.playerX, 661, 260, world.facing, breath);
    if (app.injured > 0) {
      ctx.save();
      ctx.strokeStyle = "#ba8463";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(world.playerX, 661, 28, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  function npcFrame(world, npc, t) {
    return npc.id === "ba_tam"
      ? world.art.tam[[0, 1, 2, 3, 2, 1][Math.floor(t * 4) % 6]]
      : world.npcFrames[NPC_INDEX[npc.id] ?? 7];
  }
  function npc(world, ctx, n, now, light, labelsOnly = false) {
    if (!world.art?.ready) return;
    // Reception is closed in daylight; no receptionist stands in a closed shop.
    if (n.id === "be_linh" && light.e < 0.1) return;
    const t = world._prefersReducedMotion() ? 0 : world.visualTime || 0,
      frame = npcFrame(world, n, t);
    const height = n.id === "ba_tam" ? 182 : 248,
      foot = 648,
      face = (world.playerX < n.x ? -1 : 1) * (n.id === "ba_tam" ? -1 : 1);
    if (!labelsOnly) {
      shadow(world, ctx, frame, n.x, foot, height, face, light);
      drawSprite(
        ctx,
        frame,
        n.x,
        foot,
        height,
        face,
        Math.sin(t * 1.7 + n.x) * 0.002,
      );
      return;
    }
    const near =
      Math.abs(world.playerX - n.x) < 110 || world.hoveredNpcId === n.id;
    ctx.save();
    ctx.font = (near ? "600 15px" : "14px") + " Georgia, serif";
    const text = (near ? "E · " : "") + n.name,
      width = ctx.measureText(text).width + 24,
      y = foot - height - 36;
    ctx.fillStyle = "#20332be8";
    ctx.strokeStyle = near ? "#dcc083" : "#a28b5d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(n.x - width / 2, y, width, 27, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#eee1bd";
    ctx.textAlign = "center";
    ctx.fillText(text, n.x, y + 19);
    ctx.restore();
  }
  function ambient(world, ctx, loc, now, light) {
    if (!world.art?.ready) return;
    const st = world.ambientState[loc.id] || loc,
      t = world._prefersReducedMotion() ? 0 : world.visualTime || 0;
    const walking = loc.speed && (!st.pause || st.pause <= 0),
      row = (loc.spriteIdx || 0) % 4;
    const idx = walking ? Math.floor((st.distance || 0) / 25) % 4 : 1;
    let frame = walking
      ? world.crowdFrames[row * 4 + idx]
      : world.art.crowdIdle[row];
    if (row === 3) {
      frame._artId = "student-" + (walking ? idx : "idle");
      frame = tinted(world, frame, "student", {
        r: 77,
        g: 100,
        b: 119,
        strength: 0.62,
      });
    }
    shadow(world, ctx, frame, st.x, 638, 214, st.facing || 1, light);
    drawSprite(
      ctx,
      frame,
      st.x,
      638,
      214,
      st.facing || 1,
      walking ? 0 : Math.sin(t * 1.8 + loc.x) * 0.002,
    );
  }
  function glow(ctx, x, y, r, alpha, color = "255,207,130") {
    if (alpha < 0.005) return;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, `rgba(${color},${alpha})`);
    g.addColorStop(0.25, `rgba(${color},${alpha * 0.45})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function backdrop(world, ctx, z, light) {
    const t = world._prefersReducedMotion() ? 0 : world.visualTime || 0,
      scene = SCENES[z.id];
    ctx.save();
    // Soft eave shade and broad directional light, never opaque rectangles.
    const shade = ctx.createLinearGradient(0, 225, 0, 630);
    shade.addColorStop(0, `rgba(19,30,29,${0.08 + light.n * 0.09})`);
    shade.addColorStop(1, "rgba(19,30,29,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 220, z.width, 420);
    if (scene.steam)
      for (const [x, y] of scene.steam) {
        ctx.strokeStyle = `rgba(246,239,214,${0.2 + light.e * 0.05})`;
        ctx.lineWidth = 1.2;
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          for (let k = 0; k < 30; k++) {
            const px = x + j * 6 + Math.sin(k * 0.17 + t * 1.3 + j) * 3;
            k ? ctx.lineTo(px, y - k) : ctx.moveTo(px, y - k);
          }
          ctx.stroke();
        }
      }
    if (scene.lake) {
      ctx.strokeStyle = `rgba(225,213,177,${0.12 + light.a * 0.08})`;
      ctx.lineWidth = 1;
      for (let j = 0; j < 9; j++) {
        const x = 60 + j * 130 + Math.sin(t * 0.45 + j) * 12;
        ctx.beginPath();
        ctx.moveTo(x, 400 + (j % 3) * 15);
        ctx.lineTo(x + 34, 400 + (j % 3) * 15);
        ctx.stroke();
      }
    }
    if (scene.leaves && !world._prefersReducedMotion()) {
      ctx.fillStyle = "rgba(157,142,81,.38)";
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.035 + i * 0.33) % 1,
          x = 100 + i * 360 + Math.sin(p * 8 + i) * 30,
          y = 85 + p * 530;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p * 8 + i);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function atmosphere(world, ctx, z, cam, light) {
    const l = light,
      rain = world.getWeather() === "rain";
    ctx.save();
    if (l.m > 0.001) {
      const g = ctx.createLinearGradient(0, 0, 1280, 720);
      g.addColorStop(0, `rgba(255,222,158,${l.m * 0.12})`);
      g.addColorStop(1, `rgba(102,140,151,${l.m * 0.055})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 720);
    }
    if (l.n > 0.001) {
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = `rgba(255,248,220,${l.n * (rain ? 0.035 : 0.09)})`;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.globalCompositeOperation = "source-over";
    }
    if (l.a > 0.001) {
      const g = ctx.createLinearGradient(1280, 0, 0, 720);
      g.addColorStop(0, `rgba(238,154,72,${l.a * 0.2})`);
      g.addColorStop(1, `rgba(122,71,51,${l.a * 0.07})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 720);
    }
    if (l.e > 0.001) {
      ctx.fillStyle = `rgba(13,23,40,${l.e * (0.54 + l.late * 0.08)})`;
      ctx.fillRect(0, 0, 1280, 720);
      if (SCENES[z.id].lake) {
        const sky = ctx.createLinearGradient(0, 0, 0, 470);
        sky.addColorStop(0, `rgba(9,22,42,${l.e * 0.57})`);
        sky.addColorStop(0.65, `rgba(9,22,42,${l.e * 0.33})`);
        sky.addColorStop(1, "rgba(9,22,42,0)");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 1280, 470);
      }
      // Warm luminance is reapplied AFTER night grading to the actual fixtures,
      // pavement and people near them, never as a player-following magic aura.
      ctx.globalCompositeOperation = "screen";
      ctx.translate(-cam, 0);
      for (const [x, y, r] of SCENES[z.id].lamps) {
        const a = l.e * (1 - l.late * 0.23);
        glow(ctx, x, y, r, a * 0.42);
        glow(ctx, x, 650, r * 0.75, a * 0.18);
        ctx.fillStyle = `rgba(255,228,170,${a * 0.9})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (rain) {
          ctx.save();
          ctx.translate(x, 674);
          ctx.scale(1, 0.2);
          glow(ctx, 0, 0, r * 0.6, a * 0.21);
          ctx.restore();
        }
      }
      for (const x of [
        world.playerX,
        ...global.HanoiNpcs.getZoneNpcs(z.id).map((n) => n.x),
      ]) {
        const lamp = nearestLamp(z.id, x),
          strength = clamp(1 - Math.abs(x - lamp[0]) / 220, 0, 1);
        glow(ctx, x, 570, 73, l.e * strength * 0.1);
      }
    }
    ctx.restore();
  }
  function npcPortrait(world, id) {
    if (!world.art?.ready) return null;
    const n = global.HanoiNpcs.NAMED_NPCS[id];
    if (!n) return null;
    const frame = npcFrame(world, n, 0),
      c = document.createElement("canvas");
    c.width = 144;
    c.height = 144;
    const crop = frame.bodyHeight * (id === "ba_tam" ? 0.45 : 0.37);
    c.getContext("2d").drawImage(
      frame,
      frame.anchorX - crop * 0.5,
      0,
      crop,
      crop,
      0,
      0,
      144,
      144,
    );
    c.className = "painted-dialogue-portrait";
    return c;
  }
  global.HanoiPaintedWorld = {
    SCENES,
    FILES,
    load,
    extractGrid,
    player,
    npc,
    ambient,
    backdrop,
    atmosphere,
    npcPortrait,
    drawSprite,
    nearestLamp,
  };
})(typeof window !== "undefined" ? window : globalThis);
