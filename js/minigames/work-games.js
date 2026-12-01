(function (global) {
  "use strict";
  const gameNow = () =>
    global.NobodyMobileOrientation?.now?.() ?? performance.now();
  const JOBS = ["scrap", "flyer", "mason", "waiter", "barista", "mechanic"];
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const instructions = {
    scrap: [
      "Phân loại để bán đúng giá",
      "Chọn vật trên xe rồi bỏ vào bao giấy, nhựa hoặc kim loại. Đồng có giá cao. Kính vỡ phải dùng kẹp; phân loại sai chỉ giảm công, không gây chấn thương.",
    ],
    flyer: [
      "Đọc người, chọn chỗ phát",
      "Chọn quảng cáo rồi tìm đúng người đang có nhu cầu. Bảo vệ kiểm tra ở cổng; đổi sang ngã tư mất 3 giây nhưng tránh bị tịch thu.",
    ],
    mason: [
      "Chọn tải, giữ nhịp chân",
      "Ba chuyến gạch: tải nhẹ dễ giữ, tải nặng có công tốt hơn nhưng vùng thăng bằng hẹp. Chọn hướng nghiêng để giữ gạch qua ván.",
    ],
    waiter: [
      "Sắp bàn trước, giữ khay sau",
      "Ba bàn có giờ chờ khác nhau. Nhìn phiếu, xếp đúng món vào khay, chọn đi vòng an toàn hoặc len nhanh rồi giữ khay. Giao sai món không tự thành tiền đền bát.",
    ],
    barista: [
      "Tự tay rót một ly đúng vị",
      "Đọc yêu cầu ít/ngọt và đá. Chọn nền trà hay cà phê, canh lượng rót, thêm sữa/trân châu rồi chỉnh đường đá. Sai vị giảm công; đổ bỏ ly mới mất nguyên liệu.",
    ],
    mechanic: [
      "Đo bệnh trước khi thay đồ",
      "Đọc nhu cầu khách. Dùng dụng cụ để đo, chọn phương án sửa rồi làm đúng quy trình. Chẩn đoán sai chỉ mất thời gian; thao tác hỏng đồ mới đền.",
    ],
  };
  function evaluate(jobId, s) {
    const total = s.total || 3,
      completed = s.completed || 0,
      quality = clamp(s.quality || 0, 0, total),
      damages = s.damages || 0;
    const ratio = clamp(
      0.3 + (0.9 * quality) / total + 0.1 * Math.min(1, (s.comboBest || 0) / 4),
      0.3,
      1.3,
    );
    const risk = damages > 0 || !!s.caught,
      clean =
        completed === total &&
        !risk &&
        quality / total >= 0.7 &&
        (jobId !== "scrap" || s.taken?.length === 12);
    const labels = {
      scrap: "phần phế liệu",
      flyer: "người nhận đúng nhu cầu",
      mason: "chuyến gạch",
      waiter: "bàn được phục vụ",
      barista: "ly đồ uống",
      mechanic: "xe được kiểm tra",
    };
    return {
      performanceRatio: Number(ratio.toFixed(2)),
      triggeredRisk: risk,
      partsCost: s.partsCost || 0,
      hours: s.hours,
      work: {
        completed,
        total,
        quality: Number(quality.toFixed(2)),
        damages,
        mistakes: s.mistakes || 0,
        late: s.late || 0,
        clean,
        choices: s.choices || [],
        edition: 2,
      },
      gradeLabel: risk
        ? "Có thiệt hại thật trong ca"
        : clean
          ? "Khách hài lòng — làm chắc tay"
          : completed < total
            ? "Ca còn việc chưa xong"
            : "Xong việc, còn chỗ cần làm tốt hơn",
      detail: `Hoàn thành ${completed}/${total} ${labels[jobId]}. Chất lượng ${Math.round((quality / total) * 100)}% · Sai sót ${s.mistakes || 0} · Muộn ${s.late || 0} · Thiệt hại ${damages}${s.caught ? " · Bị tịch thu tờ rơi" : ""}. ${s.summaryText || "Công theo chất lượng, không thưởng thêm khi xác nhận."}`,
    };
  }
  function seedState(jobId, sim) {
    return {
      kind: "work-v2",
      jobId,
      seed: (sim.day * 13 + (sim.activeShift?.id || 1) * 7) % 97,
      started: false,
      paused: false,
      elapsed: 0,
      budget:
        ({
          scrap: 70,
          flyer: 65,
          mason: 65,
          waiter: 65,
          barista: 100,
          mechanic: 110,
        }[jobId] || 65) - (sim.activeShift?.conditions?.rain ? 8 : 0),
      stage: "choose",
      round: 0,
      completed: 0,
      total:
        jobId === "scrap"
          ? 9
          : jobId === "flyer"
            ? 8
            : jobId === "mechanic"
              ? sim.activeShift?.mode === "diagnostic"
                ? 1
                : 2
              : 3,
      quality: 0,
      damages: 0,
      mistakes: 0,
      combo: 0,
      comboBest: 0,
      late: 0,
      choices: [],
      partsCost: 0,
    };
  }
  function start(jobId, container, callbacks = {}) {
    if (!JOBS.includes(jobId))
      throw new Error("Unsupported workshop job " + jobId);
    const sim = callbacks.sim;
    let s = sim.activeShift?.progress;
    if (s?.kind !== "work-v2" || s.jobId !== jobId) s = seedState(jobId, sim);
    s.hold = 0;
    const art = global.NobodyJobArt,
      el = art.element;
    container.innerHTML = "";
    const scene = art.mount(container, jobId),
      host = scene.host;
    scene.root.classList.add("phone-work-layout");
    const hud = el("div", "work-hud"),
      timer = el("span", "mg-pill"),
      score = el("span", "mg-pill gold"),
      pause = el("button", "btn", "Tạm dừng");
    pause.type = "button";
    hud.append(timer, score, pause);
    const status = el(
      "p",
      "work-feedback",
      "Đọc hướng dẫn rồi chọn bắt đầu ca.",
    );
    status.setAttribute("aria-live", "polite");
    const board = el("div", "work-board"),
      actions = el("div", "work-actions");
    host.append(hud, status, board, actions);
    let ended = false,
      tickId,
      rafId,
      lastTime = gameNow();
    const save = () => {
      if (sim.activeShift) {
        sim.activeShift.progress = s;
        sim.saveToStorage();
      }
    };
    const say = (text) => {
      s.activePrompt = text;
      status.textContent = text;
    };
    function button(label, fn, tile, cls = "") {
      const b = el("button", "btn work-action " + cls);
      b.type = "button";
      if (tile !== undefined) b.append(art.prop(tile, label));
      b.append(el("span", "", label));
      b.addEventListener("click", () => {
        if (ended || s.paused) return;
        if (tile !== undefined) callbacks.sound?.playSfx("work");
        fn();
        if (!ended) {
          save();
          updateHud();
        }
      });
      return b;
    }
    const item = (label, tile, fn, cls = "") =>
      button(label, fn, tile, "work-item " + cls);
    function updateHud() {
      timer.textContent = s.started
        ? `${Math.max(0, Math.ceil(s.budget - s.elapsed))} giây · ${s.paused ? "đang nghỉ" : "đang làm"}`
        : "Chưa đếm giờ";
      score.textContent = `${s.completed}/${s.total} · Chuỗi ${s.combo || 0}`;
      pause.hidden = !s.started;
      pause.textContent = s.paused ? "Tiếp tục ca" : "Tạm dừng";
      board.inert = s.paused;
      actions.inert = s.paused;
      scene.root.classList.toggle("work-paused", s.paused);
      scene.root.dataset.stage = s.stage;
      board.querySelectorAll("[data-deadline]").forEach((e) => {
        const left = Math.ceil(Number(e.dataset.deadline) - s.elapsed);
        e.textContent = left > 0 ? `Còn ${left} giây` : "Khách đã chờ quá hẹn";
        e.classList.toggle("work-late", left <= 0);
      });
    }
    function finish() {
      if (ended) return;
      ended = true;
      clearInterval(tickId);
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", key);
      save();
      callbacks.onComplete(evaluate(jobId, s));
    }
    function reward(q = 1) {
      if (q >= 0.9) callbacks.sound?.playSfx("small-win");
      s.completed++;
      s.quality += q;
      s.combo = q >= 0.9 ? s.combo + 1 : 0;
      s.comboBest = Math.max(s.comboBest, s.combo);
    }
    function next() {
      s.round++;
      s.stage = "choose";
      s.selected = null;
      s.cup = null;
      s.tray = [];
      s.diagnosis = null;
      s.measuredCorrect = false;
      s.measurements = [];
      s.toolStep = 0;
      if (s.completed >= s.total || s.round >= s.total) {
        finish();
        return;
      }
      render();
    }
    pause.onclick = () => {
      if (ended) return;
      s.paused = !s.paused;
      save();
      updateHud();
    };
    function intro() {
      board.innerHTML = "";
      actions.innerHTML = "";
      board.append(
        el("h3", "work-title", instructions[jobId][0]),
        el("p", "modal-note", instructions[jobId][1]),
      );
      board.append(
        el(
          "p",
          "modal-note",
          "Đọc xong mới bấm bắt đầu. Tình huống thay đổi theo ngày; thời gian đọc và tạm dừng không bị trừ.",
        ),
      );
      actions.append(
        button("Bắt đầu ca tương tác", () => {
          s.started = true;
          s.stage = "choose";
          save();
          render();
        }),
      );
      updateHud();
    }
    function meter(target, width, caption) {
      const wrap = el("div", "work-meter"),
        track = el("div", "work-meter-track"),
        safe = el("div", "work-meter-safe"),
        pointer = el("div", "work-meter-pointer");
      safe.style.left = `${target - width / 2}%`;
      safe.style.width = `${width}%`;
      pointer.style.left = `${s.cursor || 0}%`;
      track.append(safe, pointer);
      wrap.append(el("p", "", caption), track);
      board.append(wrap);
    }
    const ctx = {
      s,
      sim,
      board,
      actions,
      el,
      art,
      button,
      item,
      save,
      say,
      reward,
      next,
      render,
      finish,
      meter,
    };
    function render() {
      if (ended) return;
      if (!s.started) {
        intro();
        return;
      }
      board.innerHTML = "";
      actions.innerHTML = "";
      global.NobodyWorkTasks[jobId](ctx);
      if (!ended)
        actions.append(
          button(
            "Kết thúc ca — quyết toán phần đã làm",
            () => {
              s.confirmFinish = true;
              render();
            },
            undefined,
            "work-end",
          ),
        );
      if (s.confirmFinish && !ended) {
        actions.innerHTML = "";
        actions.append(
          el(
            "p",
            "work-order",
            `Ca còn ${s.total - s.completed} việc. Chốt sớm vẫn chiếm đủ giờ ca trong game, chỉ nhận công phần đã làm.`,
          ),
          button("Tiếp tục làm", () => {
            s.confirmFinish = false;
            render();
          }),
          button("Chốt ca — chỉ tính phần đã làm", finish),
        );
      }
      updateHud();
    }
    function nudge(dir) {
      if (jobId === "mason" && s.stage === "carry") s.velocity += dir * 11;
    }
    function key(e) {
      if (s.paused || ended || !s.started) return;
      if (
        jobId === "mason" &&
        ["KeyA", "ArrowLeft", "KeyD", "ArrowRight"].includes(e.code)
      ) {
        e.preventDefault();
        nudge(["KeyA", "ArrowLeft"].includes(e.code) ? -1 : 1);
      }
    }
    ctx.nudge = nudge;
    window.addEventListener("keydown", key);
    function animate() {
      const now = gameNow();
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (s.started && !s.paused && !global.NobodyMobileOrientation?.blocked) {
        if (s.stage === "carry") {
          s.carryLeft -= dt;
          s.totalTicks++;
          const drift =
            Math.sin(s.seed + s.round * 2 + now * 0.0014) *
            (s.load === 4 ? 30 : 15);
          s.velocity = clamp(
            (s.velocity + (drift + (s.hold || 0) * 40) * dt) * 0.992,
            -32,
            32,
          );
          s.cursor = clamp(s.cursor + s.velocity * dt, 0, 100);
          if (Math.abs(s.cursor - 50) < (s.load === 4 ? 19 : 32)) s.goodTicks++;
          if (s.cursor < 4 || s.cursor > 96) {
            s.damages++;
            s.combo = 0;
            s.summaryText = "Gạch rơi trên ván, có gạch vỡ và đau lưng thật.";
            s.round++;
            s.stage = "choose";
            if (s.round >= 3) finish();
            else {
              say(s.summaryText);
              render();
            }
          } else if (s.carryLeft <= 0) {
            const steady = s.totalTicks ? s.goodTicks / s.totalTicks : 0;
            reward((s.load === 4 ? 1 : 0.82) * steady);
            next();
          }
        } else if (s.stage === "balance")
          s.cursor = (Math.sin(now * 0.003) + 1) * 50;
        else if (s.stage === "pour")
          s.cursor = clamp(s.cursor + dt * 23, 0, 100);
        const pointer = board.querySelector(".work-meter-pointer");
        if (pointer) pointer.style.left = `${s.cursor || 0}%`;
        const glass = board.querySelector(".work-glass");
        if (glass && s.stage === "pour") {
          glass.style.setProperty("--fill", `${s.cursor}%`);
          const label = glass.querySelector("span");
          if (label) label.textContent = `${Math.round(s.cursor)}% nền`;
        }
      }
      rafId = requestAnimationFrame(animate);
    }
    tickId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended || !s.started || s.paused) return;
      s.elapsed += 0.2;
      updateHud();
      save();
      if (s.elapsed >= s.budget) {
        say("Hết giờ ca: chỉ tính phần đã làm, không tạo thêm thiệt hại.");
        finish();
      }
    }, 200);
    render();
    save();
    rafId = requestAnimationFrame(animate);
    return () => {
      ended = true;
      clearInterval(tickId);
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", key);
    };
  }
  global.NobodyWorkGames = {
    JOBS,
    isWorkJob: (id) => JOBS.includes(id),
    start,
    evaluate,
    seedState,
  };
})(typeof window !== "undefined" ? window : globalThis);
