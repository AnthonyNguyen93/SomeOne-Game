(function (global) {
  "use strict";

  const SCENES = [
    {
      picture: "assets/opening/letter.webp",
      place: "Nhà Minh · Một sáng ở quê",
      start: 0,
      end: 6.8,
      origin: "42% 41%",
      tilt: -1,
    },
    {
      picture: "assets/opening/clinic.webp",
      place: "Trạm xá · Trước ngày nhập học",
      start: 6.8,
      end: 21.5,
      origin: "56% 40%",
      tilt: 1,
    },
    {
      picture: "assets/opening/farewell.webp",
      place: "Đường làng · Chuyến xe sớm",
      start: 21.5,
      end: 34.5,
      origin: "50% 42%",
      tilt: -1,
    },
    {
      picture: "assets/opening/hanoi.webp",
      place: "Hà Nội · Ngày đầu tiên",
      start: 34.5,
      end: 42,
      origin: "43% 47%",
      tilt: 1,
    },
  ];
  const CAPTIONS = [
    [
      0,
      "Minh đỗ đại học ở Hà Nội. Mẹ đọc tờ giấy báo đến lần thứ ba, vẫn còn cười.",
    ],
    [
      6.8,
      "Ngay trước ngày nhập học, mẹ ngã gãy cổ tay. Dì Liên ứng 9 triệu tiền mổ.",
    ],
    [
      13.8,
      "Dì cho Minh mượn thêm 6 triệu đóng học phí kỳ đầu. Cả 15 triệu là vốn nhập hàng của dì.",
    ],
    [
      21.5,
      "Dì cần thu lại vốn trong 30 ngày. Ngày 7, 14 và 21, Minh phải gửi ít nhất 2 triệu mỗi kỳ.",
    ],
    [
      28.5,
      "Mẹ dúi gói cơm vào tay Minh. “Lên đó nhớ ăn, nhớ đi học. Ở nhà có dì qua với mẹ.”",
    ],
    [
      34.5,
      "Tới Hà Nội còn 350.000đ. Minh tìm đến ngõ trọ của Bà Tâm để thuê chỗ ngủ và hỏi việc làm.",
    ],
  ];
  const DURATION = SCENES.at(-1).end;

  function element(tag, className, text = "") {
    const result = document.createElement(tag);
    result.className = className;
    result.textContent = text;
    return result;
  }

  function button(label, onClick, primary = false) {
    const result = element("button", primary ? "btn primary" : "btn", label);
    result.type = "button";
    result.addEventListener("click", onClick);
    return result;
  }

  function atmosphere(ctx, scene, t) {
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);
    if (scene === 1) {
      // Rain moves behind the glass at the top of the clinic.
      ctx.save();
      ctx.beginPath();
      ctx.rect(width * 0.46, 0, width * 0.54, height * 0.38);
      ctx.clip();
      ctx.strokeStyle = "#e0eaff55";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let i = 0; i < 68; i++) {
        const x = width * 0.47 + ((i * 41) % (width * 0.53));
        const y = (i * 23 + t * (92 + (i % 3) * 24)) % (height * 0.42);
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2, y + 7 + (i % 5));
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Drifting dust and mist catch the light in the warm scenes.
    const glow = ctx.createRadialGradient(
      width * 0.77,
      height * 0.16,
      0,
      width * 0.77,
      height * 0.16,
      width * 0.54,
    );
    glow.addColorStop(
      0,
      `rgba(255,222,151,${0.12 + Math.sin(t * 1.2) * 0.035})`,
    );
    glow.addColorStop(1, "#fbe1ad00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 20; i++) {
      const x = (i * 97 + t * (7 + (i % 5))) % width;
      const y = (i * 37 + Math.sin(t * 0.63 + i) * 16 + height) % height;
      ctx.beginPath();
      ctx.arc(x, y, 0.6 + (i % 4) * 0.33, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,240,202,${0.25 + 0.18 * Math.sin(i + t * 2)})`;
      ctx.fill();
    }
  }

  function mount(body, onFinish, replay) {
    const film = element("div", "opening-film");
    const stage = element("div", "opening-stage");
    const images = SCENES.map((scene) => {
      const image = element("img", "opening-picture");
      image.src = scene.picture;
      image.alt = "";
      image.style.transformOrigin = scene.origin;
      stage.appendChild(image);
      return image;
    });
    const effects = element("canvas", "opening-effects");
    effects.width = 480;
    effects.height = 270;
    effects.setAttribute("aria-hidden", "true");
    const ctx = effects.getContext("2d");
    const place = element("p", "opening-place");
    const caption = element("p", "opening-caption");
    caption.setAttribute("aria-live", "polite");
    const title = element("div", "opening-title", "Vô Danh");
    title.setAttribute("aria-hidden", "true");
    stage.append(effects, place, title, caption);

    let elapsed = 0;
    let previous = null;
    let paused = false;
    let finished = false;
    let request = 0;
    let currentCaption = -1;
    let currentScene = -1;
    const reduced = global.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const controls = element("div", "opening-controls");
    const exitLabel = replay ? "Quay lại phố" : "Bỏ qua vào ngõ";
    const progress = element("progress", "opening-progress");
    progress.max = DURATION;
    progress.value = 0;
    progress.setAttribute("aria-label", "Tiến độ phim mở đầu");
    const playback = button("Tạm dừng", () => {
      if (finished) {
        elapsed = 0;
        finished = false;
        exit.textContent = exitLabel;
      } else {
        paused = !paused;
      }
      playback.textContent = paused ? "Tiếp tục" : "Tạm dừng";
      previous = null;
    });
    const exit = button(exitLabel, onFinish, true);
    controls.append(playback, progress, exit);
    film.append(stage, controls);
    body.appendChild(film);

    function paint() {
      const sceneIndex = SCENES.findLastIndex(
        (scene) => elapsed >= scene.start,
      );
      const lineIndex = CAPTIONS.findLastIndex(([start]) => elapsed >= start);
      const scene = SCENES[sceneIndex];
      if (sceneIndex !== currentScene) {
        place.textContent = scene.place;
        currentScene = sceneIndex;
      }
      if (lineIndex !== currentCaption) {
        caption.textContent = CAPTIONS[lineIndex][1];
        currentCaption = lineIndex;
      }
      const local = elapsed - scene.start;
      const phase = Math.min(1, local / (scene.end - scene.start));
      const fade = sceneIndex === 0 || reduced ? 1 : Math.min(1, local / 0.75);
      images.forEach((image, i) => {
        image.style.opacity =
          i === sceneIndex ? fade : i === sceneIndex - 1 && fade < 1 ? 1 : 0;
        if (i === sceneIndex && !reduced) {
          image.style.transform = `translateX(${scene.tilt * (phase - 0.5) * 2}%) scale(${1.045 + phase * 0.09})`;
        }
      });
      title.style.opacity =
        sceneIndex === SCENES.length - 1
          ? reduced
            ? 1
            : String(Math.min(1, local / 1.4))
          : "0";
      if (!reduced) atmosphere(ctx, sceneIndex, local);
      progress.value = elapsed;
    }

    function tick(now) {
      if (
        !paused &&
        !finished &&
        !document.hidden &&
        !global.NobodyMobileOrientation?.blocked
      ) {
        const art = images[Math.max(0, currentScene)];
        if (art.complete && previous !== null)
          elapsed = Math.min(
            DURATION,
            elapsed + Math.min(0.08, (now - previous) / 1000),
          );
        if (elapsed >= DURATION) {
          finished = true;
          playback.textContent = "Xem lại";
          exit.textContent = replay ? "Quay lại phố" : "Vào ngõ trọ";
        }
        paint();
      }
      previous = now;
      request = global.requestAnimationFrame(tick);
    }

    paint();
    request = global.requestAnimationFrame(tick);
    return { dispose: () => global.cancelAnimationFrame(request) };
  }

  global.HanoiOpeningFilm = { mount };
})(window);
