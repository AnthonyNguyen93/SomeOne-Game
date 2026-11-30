(function (global) {
  "use strict";
  const TAU = Math.PI * 2;
  function part(image, col, row, cols = 4, rows = 3) {
    const w = Math.floor(image.naturalWidth / cols),
      h = Math.floor(image.naturalHeight / rows),
      sx = col * w,
      sy = row * h;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, sx, sy, w, h, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    let x1 = w,
      y1 = h,
      x2 = 0,
      y2 = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (d[(y * w + x) * 4 + 3] > 90) {
          x1 = Math.min(x1, x);
          x2 = Math.max(x2, x);
          y1 = Math.min(y1, y);
          y2 = Math.max(y2, y);
        }
    const out = document.createElement("canvas");
    out.width = Math.max(1, x2 - x1 + 1);
    out.height = Math.max(1, y2 - y1 + 1);
    out
      .getContext("2d")
      .drawImage(c, x1, y1, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }
  function segment(ctx, image, x, y, angle, length, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-angle);
    ctx.drawImage(image, -width * 0.5, -4, width, length + 8);
    ctx.restore();
  }
  function leg(ctx, parts, phase, front, hipY) {
    const t = (phase + (front ? 0 : 0.5)) % 1,
      stance = t < 0.5;
    const progress = stance ? t * 2 : (t - 0.5) * 2;
    const ankleX = stance ? 36 - progress * 72 : -36 + progress * 72,
      ankleY = -8 - (stance ? 0 : Math.sin(progress * Math.PI) * 14),
      hipX = front ? 4 : -3;
    const dx = ankleX - hipX,
      dy = ankleY - hipY,
      L1 = 59,
      L2 = 62,
      d = Math.min(120.8, Math.hypot(dx, dy));
    const angle =
      Math.atan2(dx, dy) +
      Math.acos(
        Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))),
      );
    const kx = hipX + Math.sin(angle) * L1,
      ky = hipY + Math.cos(angle) * L1,
      shin = Math.atan2(ankleX - kx, ankleY - ky);
    segment(ctx, parts[front ? 8 : 5], hipX, hipY, angle, L1, 23);
    segment(ctx, parts[front ? 9 : 6], kx, ky, shin, L2, 18);
    ctx.save();
    ctx.translate(ankleX, ankleY);
    const tilt = stance ? 0 : -0.12 * Math.sin(progress * Math.PI);
    ctx.rotate(tilt);
    ctx.drawImage(parts[front ? 10 : 7], -11, -5, 36, 14);
    ctx.restore();
  }
  function arm(ctx, parts, phase, front, bob, idle) {
    const angle = idle ? 0.035 : Math.cos(phase * TAU) * (front ? -0.28 : 0.28);
    const x = front ? 9 : -8,
      y = -207 + bob,
      upper = 55,
      forearm = 52;
    segment(ctx, parts[front ? 3 : 1], x, y, angle, upper, 22);
    const ex = x + Math.sin(angle) * upper,
      ey = y + Math.cos(angle) * upper;
    segment(ctx, parts[front ? 4 : 2], ex, ey, angle + 0.08, forearm, 20);
  }
  function pose(parts, phase, idle = false) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 292;
    c.anchorX = 128;
    c.footY = 281;
    c.bodyHeight = 267;
    const ctx = c.getContext("2d");
    ctx.translate(c.anchorX, c.footY);
    const bob = idle ? 0 : Math.cos(phase * TAU * 2) * 1.3;
    if (idle) {
      segment(ctx, parts[5], -3, -120, 0.025, 59, 23);
      segment(ctx, parts[6], -1, -61, 0, 55, 18);
      ctx.drawImage(parts[7], -12, -13, 36, 14);
    } else leg(ctx, parts, phase, false, -120 + bob);
    arm(ctx, parts, phase, false, bob, idle);
    ctx.drawImage(parts[0], -64, -267 + bob, 87, 151);
    if (idle) {
      segment(ctx, parts[8], 5, -120, -0.015, 59, 23);
      segment(ctx, parts[9], 4, -61, 0, 55, 18);
      ctx.drawImage(parts[10], -5, -13, 36, 14);
    } else leg(ctx, parts, phase, true, -120 + bob);
    arm(ctx, parts, phase, true, bob, idle);
    return c;
  }
  function build(image) {
    const parts = [];
    for (let i = 0; i < 12; i++)
      parts.push(part(image, i % 4, Math.floor(i / 4)));
    const walk = Array.from({ length: 64 }, (_, i) => pose(parts, i / 64)),
      idle = pose(parts, 0, true);
    return { walk, idle: [idle, idle], parts };
  }
  // Background pedestrians use a fixed painted body, with separately animated
  // trouser sections. Their faces/outfits no longer morph between AI poses.
  function crowd(idle) {
    const h = idle.bodyHeight,
      cx = idle.anchorX,
      hip = h * 0.55,
      knee = h * 0.78;
    function cut(x, y, w, height) {
      const c = document.createElement("canvas");
      c.width = Math.ceil(w);
      c.height = Math.ceil(height);
      c.getContext("2d").drawImage(idle, x, y, w, height, 0, 0, w, height);
      return c;
    }
    const body = document.createElement("canvas");
    body.width = idle.width;
    body.height = idle.height;
    const b = body.getContext("2d");
    b.drawImage(idle, 0, 0);
    b.clearRect(cx - h * 0.12, hip, h * 0.27, h * 0.5);
    const backUp = cut(cx - h * 0.12, hip, h * 0.14, knee - hip + 6),
      frontUp = cut(cx + h * 0.015, hip, h * 0.14, knee - hip + 6),
      backLow = cut(cx - h * 0.12, knee, h * 0.14, h - knee),
      frontLow = cut(cx + h * 0.015, knee, h * 0.14, h - knee);
    return Array.from({ length: 24 }, (_, i) => {
      const phase = i / 24,
        c = document.createElement("canvas");
      c.width = 256;
      c.height = 254;
      c.anchorX = 128;
      c.footY = 244;
      c.bodyHeight = 230;
      const ctx = c.getContext("2d");
      ctx.translate(128, 244);
      const sc = 230 / h;
      const drawLeg = (front) => {
        const a = Math.sin(phase * TAU + (front ? Math.PI : 0)) * 0.24,
          x = front ? 5 : -6,
          y = -104;
        segment(ctx, front ? frontUp : backUp, x, y, a, 52, 19);
        const kx = x + Math.sin(a) * 52,
          ky = y + Math.cos(a) * 52;
        segment(ctx, front ? frontLow : backLow, kx, ky, -a * 0.6, 51, 20);
      };
      drawLeg(false);
      ctx.drawImage(body, -cx * sc, -h * sc, body.width * sc, body.height * sc);
      drawLeg(true);
      return c;
    });
  }
  global.HanoiCharacterRig = { build, pose, part, crowd };
})(typeof window !== "undefined" ? window : globalThis);
