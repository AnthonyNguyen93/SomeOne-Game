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
      rain: true,
      tilt: 1,
    },
    {
      picture: "assets/opening/debt-call.webp",
      place: "Trước chuyến xe · Đêm mưa",
      start: 21.5,
      end: 28.5,
      origin: "60% 35%",
      tilt: 1,
      rain: true,
    },
    {
      picture: "assets/opening/farewell.webp",
      place: "Đường làng · Chuyến xe sớm",
      start: 28.5,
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
      "Dì cho Minh mượn thêm 6 triệu đóng học phí kỳ đầu. Dì dặn Minh cứ lo nhập học, cuối tháng tính chuyện trả.",
    ],
    [
      21.5,
      "Đêm ấy Minh nghe dì nói qua điện thoại. Dì đã vay nặng lãi cả 15 triệu. Bên cho vay vừa đòi kỳ đầu sớm hơn lời dì hẹn.",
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

  function atmosphere(ctx, raining, t) {
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);
    if (raining) {
      // Keep the rain behind the subtitle area.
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

  function mount(
    body,
    onFinish,
    {
      replay = false,
      chapter = null,
      onDismiss = null,
      onPlayback = null,
      finishLabel = "Ghi nhớ manh mối",
    } = {},
  ) {
    const scenes = chapter
      ? [
          {
            picture: chapter.picture,
            place: chapter.place,
            start: 0,
            end: chapter.duration,
            origin: "50% 44%",
            tilt: 1,
            rain: chapter.rain,
          },
        ]
      : SCENES;
    const captions = chapter ? chapter.captions : CAPTIONS;
    const duration = scenes.at(-1).end;
    const film = element("div", "opening-film");
    const stage = element("div", "opening-stage");
    const images = scenes.map((scene) => {
      const image = element("img", "opening-picture");
      image.src = scene.picture;
      image.alt = "";
      image.style.transformOrigin = scene.origin;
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
    const title = element("div", "opening-title", "Ngõ Nhỏ, Đời Lớn");
    title.setAttribute("aria-hidden", "true");
    stage.append(images[0], effects, place, title, caption);

    let elapsed = 0;
    let previous = null;
    let paused = Boolean(onPlayback);
    let wasPlaying = false;
    let finished = false;
    let request = 0;
    let currentCaption = -1;
    let currentScene = -1;
    const reduced = global.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const controls = element("div", "opening-controls");
    const exitLabel = chapter
      ? finishLabel
      : replay
        ? "Quay lại phố"
        : "Bỏ qua vào ngõ";
    const progress = element("progress", "opening-progress");
    progress.max = duration;
    progress.value = 0;
    progress.setAttribute("aria-label", "Tiến độ phim");
    const playback = button(
      paused ? "Bắt đầu phim" : "Tạm dừng",
      () => {
        if (finished) {
          elapsed = 0;
          finished = false;
          exit.textContent = exitLabel;
          exit.disabled = Boolean(chapter);
          exit.classList.toggle("primary", !onPlayback);
          playback.classList.toggle("primary", Boolean(onPlayback));
        } else {
          paused = !paused;
        }
        playback.textContent = paused ? "Tiếp tục" : "Tạm dừng";
        previous = null;
        syncPlayback(isPlaying());
      },
      Boolean(onPlayback),
    );
    const exit = button(exitLabel, onFinish, !onPlayback);
    exit.disabled = Boolean(chapter);
    controls.append(playback, progress);
    if (onDismiss) controls.append(button("Để sau", onDismiss));
    controls.append(exit);
    film.append(stage, controls);
    body.appendChild(film);

    function paint() {
      const sceneIndex = scenes.findLastIndex(
        (scene) => elapsed >= scene.start,
      );
      const lineIndex = captions.findLastIndex(([start]) => elapsed >= start);
      const scene = scenes[sceneIndex];
      if (sceneIndex !== currentScene) {
        stage.replaceChild(images[sceneIndex], stage.firstElementChild);
        place.textContent = scene.place;
        currentScene = sceneIndex;
      }
      if (lineIndex !== currentCaption) {
        const line = captions[lineIndex][1];
        const clue = chapter?.clue;
        const start = clue ? line.indexOf(clue) : -1;
        if (start >= 0)
          caption.replaceChildren(
            line.slice(0, start),
            element("mark", "opening-clue", clue),
            line.slice(start + clue.length),
          );
        else caption.textContent = line;
        currentCaption = lineIndex;
      }
      const local = elapsed - scene.start;
      const phase = Math.min(1, local / (scene.end - scene.start));
      const image = images[sceneIndex];
      if (!reduced) {
        const fadeIn = sceneIndex === 0 ? 1 : local / 0.35;
        const fadeOut = sceneIndex === scenes.length - 1 ? 1 : (scene.end - elapsed) / 0.25;
        image.style.opacity = Math.min(1, fadeIn, fadeOut);
        image.style.transform = `translateX(${scene.tilt * (phase - 0.5) * 2}%) scale(${1.045 + phase * 0.09})`;
      }
      title.style.opacity =
        !chapter && sceneIndex === scenes.length - 1
          ? reduced
            ? 1
            : String(Math.min(1, local / 1.4))
          : "0";
      if (!reduced)
        atmosphere(ctx, chapter ? Boolean(chapter.rain) : scene.rain, local);
      progress.value = elapsed;
    }

    function isPlaying() {
      return (
        !paused &&
        !finished &&
        !document.hidden &&
        !global.NobodyMobileOrientation?.blocked
      );
    }

    function syncPlayback(playing) {
      if (playing === wasPlaying) return;
      wasPlaying = playing;
      onPlayback?.(elapsed, playing);
    }

    function resetPlaybackClock() {
      previous = null;
      syncPlayback(isPlaying());
    }

    function tick(now) {
      const playing = isPlaying();
      syncPlayback(playing);
      if (playing) {
        const art = images[Math.max(0, currentScene)];
        if (art.complete && previous !== null) {
          const delta = (now - previous) / 1000;
          elapsed = Math.min(
            duration,
            elapsed + (onPlayback ? delta : Math.min(0.08, delta)),
          );
        }
        if (elapsed >= duration) {
          finished = true;
          syncPlayback(false);
          playback.textContent = "Xem lại";
          playback.classList.remove("primary");
          exit.classList.add("primary");
          exit.disabled = false;
          exit.textContent = chapter
            ? finishLabel
            : replay
              ? "Quay lại phố"
              : "Vào ngõ trọ";
        }
        paint();
      }
      previous = now;
      request = global.requestAnimationFrame(tick);
    }

    paint();
    request = global.requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", resetPlaybackClock);
    global.addEventListener("nobody:orientation", resetPlaybackClock);
    return {
      dispose: () => {
        syncPlayback(false);
        global.cancelAnimationFrame(request);
        document.removeEventListener("visibilitychange", resetPlaybackClock);
        global.removeEventListener("nobody:orientation", resetPlaybackClock);
      },
    };
  }

  global.HanoiOpeningFilm = { mount };
})(window);
