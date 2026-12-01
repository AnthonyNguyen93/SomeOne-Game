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
  function routeReachable(start, goals, blocks) {
    const seen = new Set(),
      queue = [start];
    while (queue.length) {
      const p = queue.shift(),
        k = `${p.r},${p.c}`;
      if (seen.has(k) || blocks.has(k)) continue;
      seen.add(k);
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const r = p.r + dr,
          c = p.c + dc;
        if (r >= 0 && r < 5 && c >= 0 && c < 6 && !seen.has(`${r},${c}`))
          queue.push({ r, c });
      }
    }
    return goals.every((g) => seen.has(`${g.r},${g.c}`));
  }
  function createRoute(state, seed) {
    let n = seed >>> 0;
    const random = () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
    const excluded = new Set(
      [state.player, ...state.orders].map((p) => `${p.r},${p.c}`),
    );
    const cells = [];
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 6; c++)
        if (!excluded.has(`${r},${c}`)) cells.push(`${r},${c}`);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const blocks = new Set();
    for (const cell of cells) {
      if (blocks.size === 5) break;
      blocks.add(cell);
      if (!routeReachable(state.player, state.orders, blocks))
        blocks.delete(cell);
    }
    const jams = new Set();
    for (const cell of [...cells].reverse()) {
      if (jams.size === 3) break;
      if (blocks.has(cell)) continue;
      jams.add(cell);
      if (
        !routeReachable(
          state.player,
          state.orders,
          new Set([...blocks, ...jams]),
        )
      )
        jams.delete(cell);
    }
    return { blocks: [...blocks], jams: [...jams] };
  }
  function start(jobId, container, callbacks) {
    if (jobId === "mechanic")
      return global.NobodyWorkGames
        ? global.NobodyWorkGames.start(jobId, container, callbacks)
        : mechanic(container, callbacks);
    if (global.NobodyJobArt)
      container = global.NobodyJobArt.mount(container, jobId).host;
    const sim = callbacks.sim,
      shift = sim.activeShift;
    const special = ["broth", "finale"].includes(shift.mode);
    let state = shift.progress;
    if (!state) {
      const n = (sim.day + (sim.stats.jobAttemptCounts.shipper || 0)) % 4;
      state = {
        player: { r: 4, c: n },
        cargo: "pending",
        cargoStops: 0,
        mistakes: 0,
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
    const deliveryBox = el("div", "work-delivery-box");
    const cargoCards = el("div", "work-order-cards");
    const feedback = el(
      "p",
      "mg-feedback",
      "Bạn chọn thứ tự giao bằng cách lái tới một trong hai điểm. Mỗi bước tốn 1 giây tuyến; thời gian đọc bản đồ trước khi chạy không bị trừ.",
    );
    wrap.append(info, cargoCards, grid, feedback, deliveryBox, actions);
    container.appendChild(wrap);
    if (!state.layout)
      state.layout = createRoute(state, sim.day * 1009 + shift.id * 97);
    if (!state.cargo) state.cargo = "secure"; // old in-flight save: keep its earned progress
    const blocks = new Set(state.layout.blocks);
    const jams = new Set(state.layout.jams);
    function save() {
      shift.progress = state;
      sim.saveToStorage();
    }
    function end() {
      if (ended) return;
      ended = true;
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
      const outcome = deliveryOutcome(state.orders, state.elapsed, state.steps);
      outcome.performanceRatio = Math.max(
        0.3,
        outcome.performanceRatio - Math.min(0.15, (state.mistakes || 0) * 0.03),
      );
      outcome.detail += ` ${state.cargo === "secure" ? "Đệm nồi chắc" : "Buộc nhanh"}; ${state.cargoStops || 0} lần dừng giữ hàng, ${state.mistakes || 0} lần chọn nhầm kiện.`;
      callbacks.onComplete(outcome);
    }
    function renderInfo() {
      info.textContent = `Tuyến ${{ shortcut: "đường tắt", detour: "đường vòng" }[state.route] || "chưa chọn"} · Đã dùng ${state.elapsed.toFixed(1)}s/55s. ${state.orders.map((o, i) => `${i + 1}. ${o.name} (${o.r},${o.c}), hẹn ≤${o.deadline}s: ${{ onTime: "đúng hẹn", late: "muộn" }[o.status] || "đang đợi"}`).join(" | ")}`;
    }
    function render() {
      renderInfo();
      cargoCards.innerHTML = "";
      state.orders.forEach((o, i) => {
        const card = el("div", "work-parcel-card");
        if (global.NobodyJobArt)
          card.append(global.NobodyJobArt.prop(i === 0 ? 18 : 11, o.name));
        card.append(
          el("strong", "", `Kiện ${i + 1}: ${o.name}`),
          el(
            "span",
            "",
            `Hẹn ${o.deadline}s · ${o.status === "onTime" ? "đúng hẹn" : o.status === "late" ? "muộn" : "chưa giao"}`,
          ),
        );
        cargoCards.append(card);
      });
      deliveryBox.innerHTML = "";
      if (state.awaiting !== undefined && state.awaiting !== null) {
        const recipient = state.orders[state.awaiting];
        deliveryBox.append(
          el(
            "p",
            "work-order",
            `Đã tới ${recipient.name}. Chọn đúng kiện để bàn giao; đồng hồ vẫn chạy.`,
          ),
        );
        state.orders.forEach((o, i) => {
          const hand = btn(`Giao kiện ${i + 1} — ${o.name}`, () => {
            if (
              ended ||
              state.awaiting === null ||
              state.awaiting === undefined
            )
              return;
            if (i !== state.awaiting) {
              state.mistakes = (state.mistakes || 0) + 1;
              state.elapsed += 2;
              feedback.textContent =
                "Khách chưa nhận: đưa nhầm kiện, mất 2 giây đối chiếu, không tạo phí đền hàng.";
              save();
              return;
            }
            recipient.status =
              state.elapsed <= recipient.deadline ? "onTime" : "late";
            state.awaiting = null;
            feedback.textContent = `${recipient.name}: ${recipient.status === "onTime" ? "kịp giờ, khách cảm ơn" : "khách đã đợi, chỉ nhận 55% công đơn"}.`;
            save();
            render();
            if (state.orders.every((o) => o.status)) end();
          });
          deliveryBox.append(hand);
        });
      }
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
      if (
        ended ||
        !state.route ||
        (state.awaiting !== undefined && state.awaiting !== null) ||
        Math.abs(dr) + Math.abs(dc) !== 1
      )
        return;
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
      state.elapsed += shift.conditions?.rain ? 1.35 : 1;
      if (jams.has(k)) {
        state.elapsed += 4 + (state.cargo === "fast" ? 2 : 0);
        if (state.cargo === "fast")
          state.cargoStops = (state.cargoStops || 0) + 1;
        feedback.textContent =
          state.cargo === "fast"
            ? "Tắc xe 4 giây + 2 giây giữ nồi buộc nhanh. Hàng chưa đổ, không bị đền."
            : "Tắc xe 4 giây; nồi được đệm nên không mất thêm giờ giữ hàng.";
      }
      if (state.elapsed > 55) {
        save();
        end();
        return;
      }
      const order = state.orders.find(
        (o) => !o.status && o.r === r && o.c === c,
      );
      if (order) state.awaiting = state.orders.indexOf(order);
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
      if (global.NobodyMobileOrientation?.blocked) return;
        state.elapsed += 0.2;
        save();
        renderInfo();
        if (state.elapsed >= 55) end();
      }, 200);
      render();
    };
    function routeChoices() {
      actions.innerHTML = "";
      actions.append(
        btn("Đường tắt — ô vàng +4 giây mỗi lần; bắt đầu", () =>
          startClock("shortcut"),
        ),
        btn("Đường vòng — tránh ô vàng, thêm bước; bắt đầu", () =>
          startClock("detour"),
        ),
      );
    }
    if (state.cargo === "pending") {
      feedback.textContent =
        "Nhìn tuyến trước khi chạy. Đệm nồi mất 3 giây đầu nhưng tránh phải dừng giữ hàng; buộc nhanh miễn phí, mỗi ô tắc thêm 2 giây.";
      actions.append(
        btn("Đệm nồi chắc (+3 giây, không dừng giữ hàng)", () => {
          state.cargo = "secure";
          state.elapsed += 3;
          save();
          routeChoices();
          render();
        }),
        btn("Buộc nhanh (0 giây đầu, ô tắc thêm 2 giây)", () => {
          state.cargo = "fast";
          save();
          routeChoices();
          render();
        }),
      );
    } else routeChoices();
    render();
    save();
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
  global.NobodyCampaignJobs = {
    start,
    deliveryOutcome,
    createRoute,
    routeReachable,
  };
})(typeof window !== "undefined" ? window : globalThis);
