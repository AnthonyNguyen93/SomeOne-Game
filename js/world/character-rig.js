(function (global) {
  "use strict";
  const TAU = Math.PI * 2;
  function part(image, col, row, cols = 4, rows = 3) {
    const w = Math.floor((image.naturalWidth || image.width) / cols),
      h = Math.floor((image.naturalHeight || image.height) / rows),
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
    const ankleX = stance ? 48 - progress * 96 : -48 + progress * 96,
      ankleY = -8 - (stance ? 0 : Math.sin(progress * Math.PI) * 11),
      hipX = front ? 4 : -3;
    const dx = ankleX - hipX,
      dy = ankleY - hipY,
      extension = stance ? (Math.hypot(dx, dy) + 0.8) / 131 : 1,
      L1 = 64 * extension,
      L2 = 67 * extension,
      d = Math.min(L1 + L2 - 0.1, Math.hypot(dx, dy));
    const angle =
      Math.atan2(dx, dy) +
      Math.acos(
        Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))),
      );
    const kx = hipX + Math.sin(angle) * L1,
      ky = hipY + Math.cos(angle) * L1,
      shin = Math.atan2(ankleX - kx, ankleY - ky);
    segment(ctx, parts[front ? 8 : 5], hipX, hipY, angle, L1, 31);
    segment(ctx, parts[front ? 9 : 6], kx, ky, shin, L2, 25);
    ctx.save();
    ctx.translate(ankleX, ankleY);
    const tilt = stance ? 0 : -0.12 * Math.sin(progress * Math.PI);
    ctx.rotate(tilt);
    ctx.drawImage(parts[front ? 10 : 7], -11, -5, 36, 14);
    ctx.restore();
  }
  function arm(ctx, parts, phase, front, bob, idle) {
    // The torso painting already includes the upper sleeve. Adding another
    // upper arm creates a third shoulder and a loose sleeve above the elbow.
    // Attach only the forearm at the painted elbow, beneath its sleeve cuff.
    const angle = idle ? 0.035 : Math.cos(phase * TAU) * (front ? -0.24 : 0.24);
    const x = front ? -19 : 4,
      y = -151 + bob;
    segment(ctx, parts[front ? 4 : 2], x, y, angle, 47, 21);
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
      segment(ctx, parts[5], -3, -127, 0.025, 64, 31);
      segment(ctx, parts[6], -1, -63, 0, 57, 25);
      ctx.drawImage(parts[7], -12, -13, 36, 14);
    } else leg(ctx, parts, phase, false, -127 + bob);
    arm(ctx, parts, phase, false, bob, idle);
    if (idle) {
      segment(ctx, parts[8], 5, -127, -0.015, 64, 31);
      segment(ctx, parts[9], 4, -63, 0, 57, 25);
      ctx.drawImage(parts[10], -5, -13, 36, 14);
    } else leg(ctx, parts, phase, true, -127 + bob);
    ctx.drawImage(parts[0], -64, -267 + bob, 87, 151);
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
  // Cut in one normalized coordinate system. A trouser sample is trimmed before
  // it is fitted to a limb: transparent padding must never set the leg width.
  function crop(source, x, y, width, height) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(width);
    c.height = Math.ceil(height);
    c.getContext("2d").drawImage(
      source,
      x,
      y,
      width,
      height,
      0,
      0,
      c.width,
      c.height,
    );
    return part(c, 0, 0, 1, 1);
  }
  function crowd(idle, appearance = 0) {
    const h = 230,
      top = 14,
      cx = 96,
      foot = 244;
    const source = document.createElement("canvas");
    source.width = 192;
    source.height = 254;
    const sc = h / idle.bodyHeight;
    source
      .getContext("2d")
      .drawImage(
        idle,
        cx - idle.anchorX * sc,
        foot - idle.footY * sc,
        idle.width * sc,
        idle.height * sc,
      );
    const pixels = source
      .getContext("2d")
      .getImageData(0, 0, source.width, source.height).data;
    let left = cx,
      right = cx;
    // Below hands, shoulder bags and the conical hat: only trouser fabric here.
    for (let y = Math.floor(top + h * 0.82); y < top + h * 0.91; y++)
      for (let x = 0; x < source.width; x++)
        if (pixels[(y * source.width + x) * 4 + 3] > 100) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
    const middle = Math.round((left + right) / 2);
    const upper = crop(source, left, top + h * 0.8, right - left + 1, h * 0.14);
    const lower = crop(
      source,
      middle,
      top + h * 0.8,
      right - middle + 1,
      h * 0.14,
    );
    const shoe = crop(
      source,
      middle - 2,
      top + h * 0.947,
      right - middle + 14,
      h * 0.053 + 2,
    );
    const body = document.createElement("canvas");
    body.width = source.width;
    body.height = source.height;
    const b = body.getContext("2d");
    b.beginPath();
    b.rect(0, 0, body.width, top + h * 0.55);
    const keep = (points) => {
      points.forEach(([x, y], i) =>
        i ? b.lineTo(cx + x, top + y * h) : b.moveTo(cx + x, top + y * h),
      );
      b.closePath();
    };
    // Accessories stay with the upper body; they are never stretched into pants.
    if (appearance === 0) {
      keep([
        [-18, 0.5],
        [-3, 0.5],
        [-3, 0.62],
        [-18, 0.62],
      ]);
      keep([
        [19, 0.5],
        [30, 0.5],
        [30, 0.615],
        [19, 0.615],
      ]);
      keep([
        [-12, 0.592],
        [-2, 0.607],
        [10, 0.65],
        [16, 0.7],
        [13, 0.75],
        [0, 0.779],
        [-18, 0.781],
        [-33, 0.759],
        [-40, 0.714],
        [-34, 0.67],
        [-22, 0.625],
      ]);
    } else {
      keep([
        [-10, 0.5],
        [12, 0.5],
        [12, 0.62],
        [-10, 0.62],
      ]);
      keep([
        [19, 0.5],
        [31, 0.5],
        [31, 0.612],
        [19, 0.612],
      ]);
      if (appearance === 1)
        keep([
          [-33, 0.49],
          [-6, 0.49],
          [-6, 0.591],
          [-33, 0.591],
        ]);
    }
    b.clip();
    b.drawImage(source, 0, 0);
    const thighWidth = Math.max(26, (right - left) * 0.7),
      calfWidth = thighWidth * 0.86;
    return Array.from({ length: 48 }, (_, i) => {
      const phase = i / 48,
        c = document.createElement("canvas");
      c.width = source.width;
      c.height = source.height;
      c.anchorX = cx;
      c.footY = foot;
      c.bodyHeight = h;
      const ctx = c.getContext("2d");
      ctx.translate(cx, foot);
      const drawLeg = (front) => {
        const t = (phase + (front ? 0 : 0.5)) % 1;
        const stance = t < 0.5,
          progress = stance ? t * 2 : (t - 0.5) * 2;
        const hx = front ? 6 : -7,
          hy = -104;
        const ax = stance ? 21 - progress * 42 : -21 + progress * 42;
        const ay = -5 - (stance ? 0 : Math.sin(progress * Math.PI) * 9);
        const dx = ax - hx,
          dy = ay - hy;
        // The supporting leg stays almost straight; only the lifted leg bends.
        const extension = stance ? (Math.hypot(dx, dy) + 0.6) / 104 : 1;
        const l1 = 52 * extension,
          l2 = 52 * extension;
        const d = Math.min(l1 + l2 - 0.1, Math.hypot(dx, dy));
        const a =
          Math.atan2(dx, dy) +
          Math.acos(
            Math.max(
              -1,
              Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)),
            ),
          );
        const kx = hx + Math.sin(a) * l1,
          ky = hy + Math.cos(a) * l1;
        ctx.save();
        segment(ctx, upper, hx, hy, a, l1, thighWidth);
        segment(
          ctx,
          lower,
          kx,
          ky,
          Math.atan2(ax - kx, ay - ky),
          l2,
          calfWidth,
        );
        ctx.drawImage(shoe, ax - 10, ay - 5, 32, 12);
        ctx.restore();
      };
      drawLeg(false);
      drawLeg(true);
      // A short hip overlap joins both legs beneath the painted shirt hem.
      ctx.drawImage(upper, left - cx, -108, right - left + 1, 13);
      ctx.drawImage(body, -cx, -foot);
      return c;
    });
  }
  global.HanoiCharacterRig = { build, pose, part, crowd };
})(typeof window !== "undefined" ? window : globalThis);
