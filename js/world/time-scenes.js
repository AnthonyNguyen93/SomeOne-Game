(function (global) {
  "use strict";
  const PHASES = [
    {
      key: "m",
      id: "morning",
      title: "Phố thức giấc",
      line: "Ấm trà vừa sôi, hàng quán bắt đầu dọn.",
    },
    {
      key: "n",
      id: "noon",
      title: "Nắng đứng bóng",
      line: "Bóng râm ngắn lại, quán cơm vào giờ đông.",
    },
    {
      key: "a",
      id: "afternoon",
      title: "Chiều tan ca",
      line: "Nắng nghiêng qua mái, người đi làm trở về.",
    },
    {
      key: "e",
      id: "evening",
      title: "Phố lên đèn",
      line: "Đèn quán sáng, ngoài ngõ thưa tiếng bước chân.",
    },
  ];
  const phaseIndex = (hour) =>
    hour < 11 ? 0 : hour < 14 ? 1 : hour < 18 ? 2 : 3;
  function crop(image, index) {
    const w = Math.floor(image.naturalWidth / 2),
      h = Math.floor(image.naturalHeight / 2);
    return [(index % 2) * w, Math.floor(index / 2) * h, w, h];
  }
  function draw(ctx, image, segment, light) {
    const weights = PHASES.map((p) => Math.max(0, light[p.key] || 0));
    let sum = 0;
    ctx.save();
    weights.forEach((weight, index) => {
      if (weight < 0.001) return;
      ctx.globalAlpha = sum ? weight / (sum + weight) : 1;
      ctx.drawImage(image, ...crop(image, index), segment.x, 0, segment.w, 720);
      sum += weight;
    });
    ctx.restore();
  }
  function thumbnail(world, zone, hour, width = 640) {
    const src = global.HanoiZones.ZONES[zone].segments[0].img,
      image = world.imageCache[src];
    if (!image?.complete || !image.naturalWidth) return null;
    const index = phaseIndex(hour),
      key = zone + ":" + index + ":" + width;
    world._timeThumbnails ||= new Map();
    if (!world._timeThumbnails.has(key)) {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = Math.round((width * 9) / 16);
      c.getContext("2d").drawImage(
        image,
        ...crop(image, index),
        0,
        0,
        c.width,
        c.height,
      );
      world._timeThumbnails.set(key, c.toDataURL("image/webp", 0.87));
    }
    return world._timeThumbnails.get(key);
  }
  function imageElement(world, zone, hour, className) {
    const img = document.createElement("img");
    img.alt = global.HanoiZones.ZONES[zone].name;
    img.className = className;
    const update = () => {
      const src = thumbnail(world, zone, hour);
      if (src) img.src = src;
    };
    update();
    const background =
      world.imageCache[global.HanoiZones.ZONES[zone].segments[0].img];
    if (!img.hasAttribute("src") && background)
      background.addEventListener("load", update, { once: true });
    return img;
  }
  function cue(ctx, world) {
    const notice = world.timeCue;
    if (!notice) return;
    const left = notice.until - world.visualTime;
    if (left <= 0) return;
    let p = PHASES[phaseIndex(notice.hour)];
    if (notice.hour >= 9 && notice.hour < 11)
      p = {
        title: "Phố vào guồng",
        line: "Nắng cao dần, hàng quán bắt đầu đông.",
      };
    if (notice.hour >= 22)
      p = {
        title: "Phố khuya",
        line: "Thưa tiếng xe, người trong phố dần về nghỉ.",
      };
    const alpha = Math.min(1, left / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#20352bed";
    ctx.strokeStyle = "#d8bf85";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const top = world.hudSafeTop?.() ?? 24;
    ctx.roundRect(365, top, 550, 80, 5);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#eddbac";
    ctx.font = "22px 'Noto Serif VN', Georgia, serif";
    ctx.fillText(
      `${String(notice.hour).padStart(2, "0")}:00 · ${p.title}`,
      640,
      top + 31,
    );
    ctx.fillStyle = "#cbd1b8";
    ctx.font = "14px 'Noto Serif VN', Georgia, serif";
    ctx.fillText(p.line, 640, top + 58);
    ctx.restore();
  }
  global.HanoiTimeScenes = {
    PHASES,
    phaseIndex,
    crop,
    draw,
    thumbnail,
    imageElement,
    cue,
  };
})(typeof window !== "undefined" ? window : globalThis);
