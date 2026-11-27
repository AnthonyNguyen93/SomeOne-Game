(function (global) {
  'use strict';

  /**
   * Pure pixel-buffer processor: flood-fills pure/near-white background from outer edges
   * to alpha=0, then extracts horizontal sprite bounding boxes by scanning opaque columns.
   */
  function removeOuterWhiteBg(rgba, w, h, threshold = 232) {
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isWhite = (idx) => {
      const p = idx * 4;
      return rgba[p] >= threshold && rgba[p + 1] >= threshold && rgba[p + 2] >= threshold;
    };

    const pushIfWhite = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (visited[idx] || !isWhite(idx)) return;
      visited[idx] = 1;
      queue[tail++] = idx;
    };

    for (let x = 0; x < w; x++) {
      pushIfWhite(x, 0);
      pushIfWhite(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfWhite(0, y);
      pushIfWhite(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      rgba[idx * 4 + 3] = 0;
      const cx = idx % w;
      const cy = (idx / w) | 0;
      pushIfWhite(cx - 1, cy);
      pushIfWhite(cx + 1, cy);
      pushIfWhite(cx, cy - 1);
      pushIfWhite(cx, cy + 1);
    }

    // Soften 1px fringe bordering transparent background
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (rgba[p + 3] === 0) continue;
        const lum = rgba[p] + rgba[p + 1] + rgba[p + 2];
        if (lum > 645) {
          const adjTransparent =
            rgba[(idx - 1) * 4 + 3] === 0 ||
            rgba[(idx + 1) * 4 + 3] === 0 ||
            rgba[(idx - w) * 4 + 3] === 0 ||
            rgba[(idx + w) * 4 + 3] === 0;
          if (adjTransparent) {
            rgba[p + 3] = 90;
          }
        }
      }
    }
  }

  function findSpriteBoxes(rgba, w, h, expectedCount = 4) {
    const colOpaque = new Uint16Array(w);
    for (let x = 0; x < w; x++) {
      let count = 0;
      for (let y = 0; y < h; y++) {
        if (rgba[(y * w + x) * 4 + 3] > 20) count++;
      }
      colOpaque[x] = count;
    }

    const spans = [];
    let inSpan = false;
    let startX = 0;
    for (let x = 0; x < w; x++) {
      if (colOpaque[x] > 6) {
        if (!inSpan) {
          inSpan = true;
          startX = x;
        }
      } else if (inSpan) {
        if (x - startX >= 16) {
          spans.push({ x1: startX, x2: x - 1 });
        }
        inSpan = false;
      }
    }
    if (inSpan && w - startX >= 16) {
      spans.push({ x1: startX, x2: w - 1 });
    }

    // Fallback to uniform grid split if generator placed limbs close or fewer blobs
    if (spans.length !== expectedCount) {
      const sliceW = Math.floor(w / expectedCount);
      const boxes = [];
      for (let i = 0; i < expectedCount; i++) {
        boxes.push(measureBox(rgba, w, h, i * sliceW, Math.min(w - 1, (i + 1) * sliceW - 1)));
      }
      return boxes.filter(Boolean);
    }

    return spans.map((sp) => measureBox(rgba, w, h, sp.x1, sp.x2)).filter(Boolean);
  }

  function measureBox(rgba, w, h, x1, x2) {
    let minX = x2;
    let maxX = x1;
    let minY = h - 1;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = x1; x <= x2; x++) {
        if (rgba[(y * w + x) * 4 + 3] > 20) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!found) return null;
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  function extractFramesFromImage(img, expectedCount = 4) {
    if (typeof document === 'undefined' || !img || !img.naturalWidth) return [];
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tctx = temp.getContext('2d');
    tctx.drawImage(img, 0, 0);

    const imgData = tctx.getImageData(0, 0, w, h);
    removeOuterWhiteBg(imgData.data, w, h, 228);
    tctx.putImageData(imgData, 0, 0);

    const boxes = findSpriteBoxes(imgData.data, w, h, expectedCount);
    return boxes.map((box) => {
      const c = document.createElement('canvas');
      c.width = box.w;
      c.height = box.h;
      const cctx = c.getContext('2d');
      cctx.drawImage(temp, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      return c;
    });
  }

  /**
   * Extract Minh's 3 facial portraits from benchmark_protagonist.jpg (right half)
   * on dark charcoal background by matching coordinates.
   */
  function extractPortraitsFromSheet(img) {
    if (typeof document === 'undefined' || !img || !img.naturalWidth) return [];
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    // Right side contains 3 bust portraits evenly spaced across x: 25%..98%
    const rects = [
      { x: Math.round(w * 0.22), y: Math.round(h * 0.06), cw: Math.round(w * 0.26), ch: Math.round(h * 0.78) },
      { x: Math.round(w * 0.46), y: Math.round(h * 0.06), cw: Math.round(w * 0.26), ch: Math.round(h * 0.78) },
      { x: Math.round(w * 0.71), y: Math.round(h * 0.06), cw: Math.round(w * 0.26), ch: Math.round(h * 0.78) }
    ];
    return rects.map((r) => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, r.x, r.y, r.cw, r.ch, 0, 0, 160, 160);
      return c;
    });
  }

  /**
   * Recolors Minh's grey-olive jacket/shirt region on an offscreen canvas while
   * leaving skin tones, hair, pants, and ink shadows natural.
   */
  function tintOutfitCanvas(srcCanvas, tint, opts = {}) {
    if (!srcCanvas || !tint || typeof document === 'undefined') return srcCanvas;
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    ctx.drawImage(srcCanvas, 0, 0);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const yMin = Math.floor(h * (opts.yMin ?? 0.2));
    const yMax = Math.ceil(h * (opts.yMax ?? 0.56));
    const strength = Math.max(0, Math.min(1, tint.strength ?? 0.72));

    for (let y = yMin; y < yMax; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        if (data[p + 3] < 35) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const lum = (r + g + b) / 3;
        // Target desaturated olive/grey jacket/shirt tones, skip warm skin & dark ink outlines
        const isCloth = lum >= 58 && lum <= 198 && (r - b) < 28 && Math.abs(r - g) < 26 && Math.abs(g - b) < 28;
        if (!isCloth) continue;

        const shade = lum / 128;
        const tr = Math.min(255, Math.round(tint.r * shade));
        const tg = Math.min(255, Math.round(tint.g * shade));
        const tb = Math.min(255, Math.round(tint.b * shade));
        data[p] = Math.round(r * (1 - strength) + tr * strength);
        data[p + 1] = Math.round(g * (1 - strength) + tg * strength);
        data[p + 2] = Math.round(b * (1 - strength) + tb * strength);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return out;
  }

  global.HanoiSpriteLoader = {
    removeOuterWhiteBg,
    findSpriteBoxes,
    extractFramesFromImage,
    extractPortraitsFromSheet,
    tintOutfitCanvas
  };
})(typeof window !== 'undefined' ? window : globalThis);
