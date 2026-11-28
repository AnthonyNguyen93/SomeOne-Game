(function (global) {
  "use strict";
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const btn = (label, fn) => {
    const b = el("button", "btn", label);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  function deliveryOutcome(orders, elapsed, steps) {
    const delivery = {
      onTime: 0,
      late: 0,
      undelivered: 0,
      orders: orders.map((o) => ({
        name: o.name,
        status: o.status || "undelivered",
      })),
      steps,
      elapsed,
    };
    for (const o of orders) delivery[o.status || "undelivered"]++;
    return {
      performanceRatio:
        1 + (delivery.onTime === 2 ? Math.max(0, 0.18 - steps * 0.005) : 0),
      triggeredRisk: delivery.late + delivery.undelivered > 0,
      delivery,
      gradeLabel: delivery.undelivered
        ? "Còn đơn chưa giao"
        : delivery.late
          ? "Giao đủ, có khách đợi quá hẹn"
          : "Giao đủ đúng hẹn",
      detail:
        delivery.orders
          .map(
            (o) =>
              `${o.name}: ${{ onTime: "đúng hẹn", late: "muộn — chỉ 55% công đơn", undelivered: "chưa giao — không công đơn" }[o.status]}`,
          )
          .join(" · ") + ". Không có thiệt hại hàng, tiền đền 0đ.",
    };
  }
  function start(jobId, container, callbacks) {
    if (jobId === "mechanic") return mechanic(container, callbacks);
    const sim = callbacks.sim,
      shift = sim.activeShift;
    const special = ["broth", "finale"].includes(shift.mode);
    let state = shift.progress;
    if (!state) {
      const n = (sim.day + (sim.stats.jobAttemptCounts.shipper || 0)) % 4;
      state = {
        player: { r: 4, c: n },
        elapsed: 0,
        steps: 0,
        route: null,
        orders: special
          ? [
              {
                name:
                  shift.mode === "finale"
                    ? "Chị Hoa — giao bếp cho quán mới"
                    : "Chị Hoa — nồi nước dùng để mở hàng",
                r: 1,
                c: 4,
                deadline: 18,
              },
              {
                name:
                  shift.mode === "finale"
                    ? "Anh Tuấn — trả bộ dụng cụ lắp bếp"
                    : "Cô Lan — nhận lại nồi rỗng ở Chợ",
                r: 0,
                c: 1,
                deadline: 32,
              },
            ]
          : [
              { name: "Khách phố Hàng Đào", r: n % 3, c: 5, deadline: 20 },
              { name: "Khách Cầu Gỗ", r: 4, c: (n + 2) % 4, deadline: 36 },
            ],
      };
    }
    let ended = false,
      timer;
    const wrap = el("div", "mg-wrap campaign-shift");
    const info = el("div", "mg-parking-prompt");
    const grid = el("div", "mg-shipper-grid");
    const actions = el("div", "mg-actions");
    const feedback = el(
      "p",
      "mg-feedback",
      "Bạn chọn thứ tự giao bằng cách lái tới một trong hai điểm. Mỗi bước tốn 1 giây tuyến; thời gian đọc bản đồ trước khi chạy không bị trừ.",
    );
    wrap.append(info, grid, feedback, actions);
    container.appendChild(wrap);
    const blocks = new Set(["2,2", "2,3"]);
    const jams = new Set(["1,2", "3,3"]);
    function save() {
      shift.progress = state;
      sim.saveToStorage();
    }
    function end() {
      if (ended) return;
      ended = true;
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
      callbacks.onComplete(
        deliveryOutcome(state.orders, state.elapsed, state.steps),
      );
    }
    function render() {
      info.textContent = `Tuyến ${{ shortcut: "đường tắt", detour: "đường vòng" }[state.route] || "chưa chọn"} · Đã dùng ${state.elapsed.toFixed(1)}s/55s. ${state.orders.map((o, i) => `${i + 1}. ${o.name} (${o.r},${o.c}), hẹn ≤${o.deadline}s: ${{ onTime: "đúng hẹn", late: "muộn" }[o.status] || "đang đợi"}`).join(" | ")}`;
      grid.innerHTML = "";
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 6; c++) {
          const k = `${r},${c}`,
            order = state.orders.find(
              (o) => !o.status && o.r === r && o.c === c,
            );
          const cell = btn("", () =>
            move(r - state.player.r, c - state.player.c),
          );
          cell.className = "mg-map-cell";
          cell.dataset.row = r;
          cell.dataset.col = c;
          cell.setAttribute(
            "aria-label",
            `Ô ${r},${c}${order ? " " + order.name : ""}`,
          );
          if (state.player.r === r && state.player.c === c) {
            cell.textContent = "🛵";
            cell.classList.add("player");
          } else if (order) {
            cell.textContent = String(state.orders.indexOf(order) + 1);
            cell.classList.add("goal");
          } else if (blocks.has(k)) {
            cell.textContent = "🚧";
            cell.classList.add("block");
          } else if (jams.has(k) && state.route === "shortcut") {
            cell.textContent = "⚠️";
            cell.classList.add("jam");
          } else cell.textContent = "·";
          grid.appendChild(cell);
        }
    }
    function move(dr, dc) {
      if (ended || !state.route || Math.abs(dr) + Math.abs(dc) !== 1) return;
      const r = state.player.r + dr,
        c = state.player.c + dc,
        k = `${r},${c}`;
      if (r < 0 || r >= 5 || c < 0 || c >= 6 || blocks.has(k)) return;
      if (state.route === "detour" && jams.has(k)) {
        feedback.textContent =
          "Đã chọn đường vòng: ô vàng tắc xe không đi qua; vòng thêm bước, không mất phí kẹt xe.";
        return;
      }
      state.player = { r, c };
      state.steps++;
      state.elapsed += 1;
      if (jams.has(k)) {
        state.elapsed += 4;
        feedback.textContent = "Đường tắt qua nút tắc: mất 4 giây như đã báo.";
      }
      if (state.elapsed > 55) {
        save();
        end();
        return;
      }
      const order = state.orders.find(
        (o) => !o.status && o.r === r && o.c === c,
      );
      if (order) {
        order.status = state.elapsed <= order.deadline ? "onTime" : "late";
        feedback.textContent = `${order.name}: ${order.status === "onTime" ? "kịp giờ, khách cảm ơn" : "khách đã chờ, chỉ nhận 55% công đơn"}.`;
      }
      save();
      render();
      if (state.orders.every((o) => o.status)) end();
    }
    function onKey(e) {
      const dirs = {
        ArrowUp: [-1, 0],
        KeyW: [-1, 0],
        ArrowDown: [1, 0],
        KeyS: [1, 0],
        ArrowLeft: [0, -1],
        KeyA: [0, -1],
        ArrowRight: [0, 1],
        KeyD: [0, 1],
      };
      if (dirs[e.code]) {
        e.preventDefault();
        move(...dirs[e.code]);
      }
    }
    const startClock = (route) => {
      if (ended || timer) return;
      state.route = route;
      save();
      actions.innerHTML = "";
      for (const [label, dr, dc] of [
        ["↑", -1, 0],
        ["←", 0, -1],
        ["↓", 1, 0],
        ["→", 0, 1],
      ])
        actions.appendChild(btn(label, () => move(dr, dc)));
      actions.appendChild(btn("Kết thúc, quyết toán số đơn đã giao", end));
      window.addEventListener("keydown", onKey);
      timer = setInterval(() => {
        state.elapsed += 0.2;
        save();
        render();
        if (state.elapsed >= 55) end();
      }, 200);
      render();
    };
    actions.append(
      btn("Đường tắt — ô vàng +4 giây mỗi lần; bắt đầu", () =>
        startClock("shortcut"),
      ),
      btn("Đường vòng — tránh ô vàng, thêm bước; bắt đầu", () =>
        startClock("detour"),
      ),
    );
    render();
    if (state.route) startClock(state.route);
    return () => {
      ended = true;
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }
  function mechanic(container, callbacks) {
    let ended = false,
      method = null,
      step = 0;
    const wrap = el("div", "mg-wrap campaign-shift");
    container.appendChild(wrap);
    wrap.appendChild(
      el(
        "p",
        "modal-desc",
        "Wave của khách cần kịp đón con. Còi yếu, đề im: chọn cách chẩn đoán trước khi thay đồ. Không đếm giờ đọc.",
      ),
    );
    const actions = el("div", "mg-actions");
    wrap.appendChild(actions);
    const render = () => {
      actions.innerHTML = "";
      if (!method) {
        actions.append(
          btn(
            "Đo điện, siết cọc bình — 5h, phụ tùng 0đ; khách chờ lâu nhưng giữ bình cũ",
            () => {
              method = "test";
              render();
            },
          ),
          btn(
            "Thay bình có bảo hành — 4h, phụ tùng 80.000đ; khách kịp đón con",
            () => {
              method = "replace";
              render();
            },
          ),
        );
        return;
      }
      const tasks =
        method === "test"
          ? ["Đo điện áp", "Siết cọc bình", "Đề nổ và kiểm tra tải"]
          : ["Đo điện áp", "Thay bình có bảo hành", "Đề nổ và kiểm tra tải"];
      wrap.appendChild(
        el(
          "p",
          "mg-feedback",
          `${method === "test" ? "Khách chấp nhận đợi; ưu tiên tiết kiệm" : "Khách chọn thay mới để đón con"}. Bước ${step + 1}/3: ${tasks[step]}`,
        ),
      );
      actions.appendChild(
        btn(tasks[step], () => {
          if (ended) return;
          step++;
          if (step < 3) {
            render();
            return;
          }
          ended = true;
          callbacks.onComplete({
            performanceRatio: 1.06,
            triggeredRisk: false,
            partsCost: method === "replace" ? 80000 : 0,
            hours: method === "replace" ? 4 : 5,
            gradeLabel: "Sửa đúng nhu cầu khách",
            detail:
              method === "replace"
                ? "Khách kịp đón con, trả phụ tùng 80.000đ một lần."
                : "Khách chờ thêm một giờ; không phải mua bình mới.",
          });
        }),
      );
    };
    render();
    return () => {
      ended = true;
    };
  }
  global.NobodyCampaignJobs = { start, deliveryOutcome };
})(typeof window !== "undefined" ? window : globalThis);
