/* Standalone animation study. No game saves, economy, or campaign are modified. */
(() => {
  "use strict";
  const canvas = document.querySelector("canvas"),
    ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const state = {
    time: 0,
    x: 595,
    direction: 1,
    walking: false,
    demo: true,
    paused: false,
    phase: "approach",
    phaseTime: 0,
    walkTime: 0,
    talk: false,
    speed: 1,
  };
  const keys = new Set();
  let scene,
    hero,
    npc,
    heroFrames,
    npcFrames,
    ready = false,
    last = 0;
  const load = (src) =>
    new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Không tải được " + src));
      i.src = src;
    });

  // Read alpha bounds once. Keep a fixed body scale and anchor on the upper torso,
  // so wide strides do not make the character slide sideways between frames.
  function frames(image, cols, rows) {
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const cx = c.getContext("2d", { willReadFrequently: true });
    cx.drawImage(image, 0, 0);
    const pixels = cx.getImageData(0, 0, c.width, c.height).data;
    const cw = image.width / cols,
      ch = image.height / rows;
    const list = [];
    for (let k = 0; k < cols * rows; k++) {
      const sx = Math.round((k % cols) * cw),
        sy = Math.round(Math.floor(k / cols) * ch);
      let minX = cw,
        minY = ch,
        maxX = 0,
        maxY = 0,
        sum = 0,
        weight = 0;
      for (let y = 0; y < Math.floor(ch); y++)
        for (let x = 0; x < Math.floor(cw); x++) {
          const alpha = pixels[((sy + y) * image.width + sx + x) * 4 + 3];
          if (alpha < 100) continue;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          if (y > ch * 0.18 && y < ch * 0.52) {
            sum += x * alpha;
            weight += alpha;
          }
        }
      list.push({
        sx,
        sy,
        w: Math.floor(cw),
        h: Math.floor(ch),
        minX,
        maxX,
        minY,
        maxY,
        anchor: weight ? sum / weight : cw / 2,
      });
    }
    const height = Math.max(...list.map((f) => f.maxY - f.minY));
    return { list, height };
  }
  function sprite(
    image,
    atlas,
    index,
    x,
    foot,
    height,
    direction = 1,
    breath = 0,
  ) {
    const f = atlas.list[index],
      scale = height / atlas.height;
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(direction * scale, scale * (1 + breath));
    ctx.drawImage(image, f.sx, f.sy, f.w, f.h, -f.anchor, -f.maxY, f.w, f.h);
    ctx.restore();
  }
  function shadow(x, foot, w) {
    ctx.save();
    ctx.fillStyle = "rgba(37,29,17,.25)";
    ctx.beginPath();
    ctx.ellipse(x, foot - 1, w, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function label(text, x, y) {
    ctx.font = "18px Georgia";
    const width = ctx.measureText(text).width + 28;
    ctx.fillStyle = "#233027";
    ctx.strokeStyle = "#cbb47f";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 25, width, 34, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f0e1bd";
    ctx.textAlign = "center";
    ctx.fillText(text, x, y - 2);
    ctx.textAlign = "left";
  }
  function draw() {
    if (!ready) return;
    ctx.clearRect(0, 0, 1672, 941);
    ctx.drawImage(scene, 0, 0, 1672, 941);
    // Tea steam stays inside the world; the interface remains perfectly still.
    ctx.save();
    ctx.strokeStyle = "rgba(255,245,209,.24)";
    ctx.lineWidth = 1.3;
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      for (let n = 0; n <= 25; n++) {
        const x = 784 + j * 6 + Math.sin(n * 0.2 + state.time * 1.5 + j) * 2.5,
          y = 550 - n;
        n ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    shadow(873, 687, 41);
    const fan = [0, 1, 2, 3, 2, 1][Math.floor(state.time * 4) % 6];
    sprite(npc, npcFrames, fan, 874, 687, 232);
    shadow(state.x, 710, 37);
    const heroFrame = state.walking
      ? Math.floor(state.walkTime * 8) % 6
      : state.time % 4.6 > 4.42
        ? 7
        : 6;
    sprite(
      hero,
      heroFrames,
      heroFrame,
      state.x,
      710,
      356,
      state.direction,
      state.walking ? 0 : Math.sin(state.time * 2) * 0.002,
    );
    if (state.x > 640) label("E · Bà Tâm", 865, 435);
    if (state.talk) {
      ctx.fillStyle = "#1e3027";
      ctx.fillRect(289, 811, 900, 115);
      ctx.font = "25px Georgia";
      ctx.fillStyle = "#efe2be";
      ctx.fillText(
        "Ra bãi xe hỏi anh Tuấn nhé. Nhớ ăn sáng đã, cháu!",
        305,
        841,
      );
      ctx.fillStyle = "#c9a35c";
      ctx.beginPath();
      ctx.roundRect(305, 861, 308, 50, 7);
      ctx.fill();
      ctx.fillStyle = "#282417";
      ctx.fillText("Cảm ơn Bà Tâm", 352, 895);
    }
  }
  function setDemo(enabled) {
    state.demo = enabled;
    state.phase = "approach";
    state.phaseTime = 0;
    $("demo").setAttribute("aria-pressed", String(enabled));
    $("demo").textContent = "Tự diễn: " + (enabled ? "bật" : "tắt");
  }
  function speak() {
    if (state.x < 640) {
      $("status").textContent = "Đi sang phải, tới gần Bà Tâm rồi nhấn E.";
      return;
    }
    state.talk = !state.talk;
    state.walking = false;
    setDemo(false);
    $("status").textContent = state.talk
      ? "Bà Tâm đang chỉ chỗ làm. Nhấn E để khép hội thoại."
      : "A/D hoặc ←/→ để đi · E nói chuyện · Space tạm dừng.";
    draw();
  }
  function update(dt) {
    state.time += dt;
    state.phaseTime += dt;
    let move = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
    if (state.demo) {
      if (state.phase === "approach") {
        move = state.x < 700 ? 1 : 0;
        if (!move) {
          state.phase = "chat";
          state.phaseTime = 0;
        }
      } else if (state.phase === "chat") {
        state.talk = state.phaseTime > 0.5;
        if (state.phaseTime > 3.5) {
          state.talk = false;
          state.phase = "left";
        }
      } else if (state.phase === "left") {
        move = -1;
        if (state.x < 325) {
          state.phase = "rest";
          state.phaseTime = 0;
          move = 0;
        }
      } else if (state.phase === "rest") {
        move = 0;
        if (state.phaseTime > 2) state.phase = "approach";
      }
    }
    const before = state.x;
    state.x = Math.max(250, Math.min(724, state.x + move * 115 * dt));
    state.walking = Math.abs(state.x - before) > 0.01;
    if (state.walking) {
      state.direction = move;
      state.walkTime += dt;
      if (!state.demo) state.talk = false;
    }
  }
  function tick(now) {
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    last = now;
    if (ready && !state.paused && !window.previewCapture)
      update(dt * state.speed);
    draw();
    requestAnimationFrame(tick);
  }
  function pause() {
    state.paused = !state.paused;
    $("pause").textContent = state.paused ? "Tiếp tục" : "Tạm dừng";
    $("pause").setAttribute("aria-pressed", String(state.paused));
  }
  $("demo").onclick = () => {
    state.talk = false;
    setDemo(!state.demo);
  };
  $("pause").onclick = pause;
  $("talk").onclick = speak;
  $("speed").onchange = (e) => {
    state.speed = Number(e.target.value);
  };
  function manual(key, down) {
    if (down) {
      setDemo(false);
      keys.add(key);
      $("status").textContent =
        "Đang điều khiển Minh · Tới gần Bà Tâm và nhấn E để nói chuyện.";
    } else keys.delete(key);
  }
  for (const id of ["left", "right"]) {
    const b = $(id);
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      manual(id, true);
    };
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(event, () => manual(id, false));
  }
  document.addEventListener("keydown", (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    const direction = ["a", "arrowleft"].includes(k)
      ? "left"
      : ["d", "arrowright"].includes(k)
        ? "right"
        : null;
    if (direction) {
      e.preventDefault();
      manual(direction, true);
    } else if (k === "e" && !e.repeat) speak();
    else if (k === " " && !e.repeat && e.target === canvas) {
      e.preventDefault();
      pause();
    }
  });
  document.addEventListener("keyup", (e) => {
    const key = e.key.toLowerCase();
    if (["a", "arrowleft"].includes(key)) keys.delete("left");
    if (["d", "arrowright"].includes(key)) keys.delete("right");
  });
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("visibilitychange", () => keys.clear());
  canvas.addEventListener("click", (e) => {
    const b = canvas.getBoundingClientRect(),
      x = ((e.clientX - b.left) * 1672) / b.width,
      y = ((e.clientY - b.top) * 941) / b.height;
    canvas.focus();
    if (
      (x > 300 && x < 620 && y > 850) ||
      (x > 800 && x < 940 && y > 430 && y < 700)
    )
      speak();
  });
  Promise.all([
    load("assets/scene.png"),
    load("assets/minh.png"),
    load("assets/ba-tam.png"),
  ])
    .then((images) => {
      [scene, hero, npc] = images;
      heroFrames = frames(hero, 4, 2);
      npcFrames = frames(npc, 4, 1);
      ready = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setDemo(false);
        state.paused = true;
        $("pause").textContent = "Phát chuyển động";
        $("pause").setAttribute("aria-pressed", "true");
      }
      $("status").textContent =
        "Đang tự diễn · Bấm A/D hoặc giữ nút mũi tên để tự điều khiển · E để nói chuyện.";
      window.animationPreview = {
        state,
        ready: true,
        heroFrames,
        npcFrames,
        draw,
        update,
        reset() {
          Object.assign(state, {
            time: 0,
            x: 595,
            direction: 1,
            walking: false,
            demo: true,
            paused: false,
            phase: "approach",
            phaseTime: 0,
            walkTime: 0,
            talk: false,
          });
          keys.clear();
        },
      };
      draw();
    })
    .catch((e) => {
      $("status").textContent = e.message;
    });
  requestAnimationFrame(tick);
})();
