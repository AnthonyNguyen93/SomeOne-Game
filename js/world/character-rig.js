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
  function solveLeg(hip, target, upper, lower) {
    const dx = target.x - hip.x;
    let dy = target.y - hip.y;
    if (Math.hypot(dx, dy) < 0.001) dy = 0.001;
    const raw = Math.max(0.001, Math.hypot(dx, dy));
    const d = Math.max(
      Math.abs(upper - lower) + 0.001,
      Math.min(upper + lower - 0.001, raw),
    );
    const ankle = { x: hip.x + (dx * d) / raw, y: hip.y + (dy * d) / raw };
    const angle =
      Math.atan2(dx, dy) +
      Math.acos(
        Math.max(
          -1,
          Math.min(
            1,
            (upper * upper + d * d - lower * lower) / (2 * upper * d),
          ),
        ),
      );
    const knee = {
      x: hip.x + Math.sin(angle) * upper,
      y: hip.y + Math.cos(angle) * upper,
    };
    return {
      hip,
      knee,
      ankle,
      upperAngle: angle,
      lowerAngle: Math.atan2(ankle.x - knee.x, ankle.y - knee.y),
    };
  }
  function sampleGait(phase, config = {}) {
    const cfg = {
      upper: 58,
      lower: 64,
      hipY: -130,
      amplitude: 38,
      lift: 7,
      frontHip: 4,
      backHip: -3,
      ...config,
    };
    const smooth = (x) => x * x * (3 - 2 * x);
    function foot(front) {
      const t = (((phase + (front ? 0 : 0.5)) % 1) + 1) % 1;
      const stance = t < 0.5,
        p = stance ? t * 2 : t * 2 - 1;
      // Swing starts and ends with zero world velocity, matching the planted foot.
      const swing = -4 * p * p * p + 6 * p * p - p;
      const x = stance
        ? cfg.amplitude * (1 - 2 * p)
        : cfg.amplitude * (2 * swing - 1);
      const angle = stance
        ? p < 0.2
          ? -0.12 * (1 - smooth(p / 0.2))
          : p > 0.75
            ? 0.16 * smooth((p - 0.75) / 0.25)
            : 0
        : 0.16 * (1 - p) - 0.12 * p - 0.08 * Math.sin(p * Math.PI);
      const sole = cfg.sole
        ? cfg.sole(front, angle)
        : Math.max(-11 * Math.sin(angle), 25 * Math.sin(angle)) +
          9 * Math.cos(angle);
      const lift = stance ? 0 : cfg.lift * Math.sin(p * Math.PI) ** 2;
      return { front, stance, x, y: -sole - lift, angle, sole };
    }
    const front = foot(true),
      back = foot(false),
      planted = front.stance ? front : back;
    const root = { x: Math.sin(phase * TAU) * 0.8, y: 0 };
    const offset = planted.front ? cfg.frontHip : cfg.backHip;
    const dx = planted.x - root.x - offset;
    const reach = (cfg.upper + cfg.lower) * 0.992;
    root.y =
      planted.y - cfg.hipY - Math.sqrt(Math.max(1, reach * reach - dx * dx));
    const legs = [back, front].map((f) => ({
      ...f,
      ...solveLeg(
        {
          x: root.x + (f.front ? cfg.frontHip : cfg.backHip),
          y: root.y + cfg.hipY,
        },
        { x: f.x, y: f.y },
        cfg.upper,
        cfg.lower,
      ),
    }));
    return { root, legs };
  }
  function shoeProfile(image, width, height) {
    const data = image
        .getContext("2d")
        .getImageData(0, 0, image.width, image.height).data,
      edge = [];
    for (let y = 0; y < image.height; y++) {
      let lo = image.width,
        hi = -1;
      for (let x = 0; x < image.width; x++)
        if (data[(y * image.width + x) * 4 + 3] > 140) {
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      if (hi >= 0)
        for (const x of [lo, hi])
          edge.push([
            -width * 0.3 + ((x + 0.5) * width) / image.width,
            -height * 0.36 + ((y + 0.5) * height) / image.height,
          ]);
    }
    return (angle) => {
      const sin = Math.sin(angle),
        cos = Math.cos(angle);
      let max = -Infinity;
      for (const [x, y] of edge) max = Math.max(max, x * sin + y * cos);
      return max;
    };
  }
  function drawLeg(ctx, leg, images, sizes) {
    segment(
      ctx,
      images.upper,
      leg.hip.x,
      leg.hip.y,
      leg.upperAngle,
      sizes.upper,
      sizes.thigh,
    );
    segment(
      ctx,
      images.lower,
      leg.knee.x,
      leg.knee.y,
      leg.lowerAngle,
      sizes.lower,
      sizes.calf,
    );
    ctx.save();
    ctx.translate(leg.ankle.x, leg.ankle.y);
    ctx.rotate(leg.angle);
    ctx.drawImage(
      images.shoe,
      -sizes.shoeWidth * 0.3,
      -sizes.shoeHeight * 0.36,
      sizes.shoeWidth,
      sizes.shoeHeight,
    );
    ctx.restore();
  }
  function upperBody(reference) {
    const h = 267,
      foot = 281,
      anchor = 128;
    const pixels = reference
      .getContext("2d")
      .getImageData(0, 0, reference.width, reference.height).data;
    let left = reference.width,
      right = 0;
    // Register the torso over the hips, not the backpack's bounding-box center.
    for (
      let y = Math.floor(reference.height * 0.72);
      y < reference.height * 0.9;
      y++
    )
      for (let x = 0; x < reference.width; x++)
        if (pixels[(y * reference.width + x) * 4 + 3] > 100) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
    const scale = h / reference.height,
      c = document.createElement("canvas");
    c.width = 256;
    c.height = 292;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(
      reference,
      anchor - (left + right) * 0.5 * scale,
      foot - h,
      reference.width * scale,
      h,
    );
    const data = ctx.getImageData(0, 0, c.width, c.height),
      top = foot - h;
    c.idle = document.createElement("canvas");
    c.idle.width = c.width;
    c.idle.height = c.height;
    c.idle.getContext("2d").drawImage(c, 0, 0);
    c.idle.anchorX = anchor;
    c.idle.footY = foot;
    c.idle.bodyHeight = h;
    const waist = Math.round(top + h * 0.58),
      bottom = Math.ceil(top + h * 0.65);
    const mask = new Uint8Array(c.width * c.height);
    let wristY = bottom,
      wristLeft = c.width,
      wristRight = 0;
    // Preserve the original visible hands, including their dark outlines. The
    // full painted arm above the waist is left intact at its native proportions.
    for (let y = waist; y < bottom; y++)
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (
          data.data[i + 3] > 100 &&
          data.data[i] > 125 &&
          data.data[i] - data.data[i + 1] > 12 &&
          data.data[i + 1] - data.data[i + 2] > 10
        ) {
          wristY = Math.min(wristY, y);
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx,
                ny = y + dy;
              if (nx >= 0 && nx < c.width && ny >= waist && ny < bottom)
                mask[ny * c.width + nx] = 1;
            }
        }
      }
    for (let y = wristY; y <= wristY + 2 && y < bottom; y++)
      for (let x = 0; x < c.width; x++)
        if (mask[y * c.width + x]) {
          wristLeft = Math.min(wristLeft, x);
          wristRight = Math.max(wristRight, x);
        }
    // Keep the cuff between the shirt hem and wrist; do not leave a floating hand.
    for (let y = waist; y < wristY; y++)
      for (let x = wristLeft; x <= wristRight; x++) mask[y * c.width + x] = 1;
    for (let y = waist; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (!mask[y * c.width + x]) data.data[(y * c.width + x) * 4 + 3] = 0;
    ctx.putImageData(data, 0, 0);
    return c;
  }
  function pose(parts, phase, idle = false) {
    parts.upperBody ||= upperBody(parts[11]);
    if (idle) return parts.upperBody.idle;
    if (!parts.soles)
      parts.soles = [
        shoeProfile(parts[7], 36, 14),
        shoeProfile(parts[10], 36, 14),
      ];
    const gait = sampleGait(phase, {
      sole: (front, a) => parts.soles[front ? 1 : 0](a),
    });
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 292;
    c.anchorX = 128;
    c.footY = 281;
    c.bodyHeight = 267;
    c.rootX = gait.root.x;
    c.rootY = gait.root.y;
    const ctx = c.getContext("2d");
    ctx.translate(c.anchorX, c.footY);
    for (const leg of gait.legs)
      drawLeg(
        ctx,
        leg,
        {
          upper: parts[leg.front ? 8 : 5],
          lower: parts[leg.front ? 9 : 6],
          shoe: parts[leg.front ? 10 : 7],
        },
        {
          upper: 58,
          lower: 64,
          thigh: 31,
          calf: 25,
          shoeWidth: 36,
          shoeHeight: 14,
        },
      );
    // The original waist/pelvis covers both thigh roots. One parent transform
    // moves the torso, pelvis and hips together; feet stay on the street plane.
    ctx.translate(gait.root.x, gait.root.y);
    ctx.drawImage(parts.upperBody, -128, -281);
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
    b.rect(0, 0, body.width, top + h * 0.6);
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
    const sole = shoeProfile(shoe, 32, 12);
    return Array.from({ length: 48 }, (_, i) => {
      const gait = sampleGait(i / 48, {
        upper: 51,
        lower: 53,
        hipY: -109,
        amplitude: 24,
        lift: 5,
        frontHip: 6,
        backHip: -7,
        sole: (_, a) => sole(a),
      });
      const c = document.createElement("canvas");
      c.width = source.width;
      c.height = source.height;
      c.anchorX = cx;
      c.footY = foot;
      c.bodyHeight = h;
      c.rootX = gait.root.x;
      c.rootY = gait.root.y;
      const ctx = c.getContext("2d");
      ctx.translate(cx, foot);
      for (const leg of gait.legs)
        drawLeg(
          ctx,
          leg,
          { upper, lower, shoe },
          {
            upper: 51,
            lower: 53,
            thigh: thighWidth,
            calf: calfWidth,
            shoeWidth: 32,
            shoeHeight: 12,
          },
        );
      ctx.translate(gait.root.x, gait.root.y);
      ctx.drawImage(body, -cx, -foot);
      return c;
    });
  }
  global.HanoiCharacterRig = { build, pose, part, crowd, sampleGait, solveLeg };
})(typeof window !== "undefined" ? window : globalThis);
