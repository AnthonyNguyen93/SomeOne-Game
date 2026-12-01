(function (global) {
  "use strict";
  const tasks = (global.NobodyWorkTasks = global.NobodyWorkTasks || {});
  tasks.mason = function ({
    s,
    board,
    actions,
    el,
    item,
    button,
    reward,
    render,
    say,
    art,
    meter,
    nudge,
  }) {
    if (s.stage === "choose") {
      board.append(
        el(
          "p",
          "work-order",
          `Chuyến ${s.round + 1}/3 · ${(s.seed + s.round) % 2 ? "Gió ngang trên ván: tải nặng lắc nhanh hơn." : "Ván khô, vẫn cần giữ thăng bằng."}`,
        ),
      );
      for (const [count, label] of [
        [2, "2 chồng nhỏ — vùng giữ rộng, công chắc"],
        [4, "4 chồng đầy — công cao, vùng giữ hẹp"],
      ]) {
        const choice = item(label, 16, () => startCarry(count));
        const illustration = el("span", "work-brick-piles");
        illustration.setAttribute("aria-hidden", "true");
        choice.firstElementChild.replaceWith(illustration);
        for (let i = 0; i < count; i++) illustration.append(art.prop(16, ""));
        actions.append(choice);
      }
      return;
    }
    board.append(art.prop(16, "Chồng gạch đang vác"));
    meter(
      50,
      s.load === 4 ? 38 : 64,
      `Giữ gạch 4 giây. Dùng A/D hoặc hai nút nghiêng. Tải ${s.load}.`,
    );
    for (const [label, dir] of [
      ["◀ Nghiêng trái [A]", -1],
      ["Nghiêng phải [D] ▶", 1],
    ]) {
      const control = button(label, () => nudge(dir));
      control.addEventListener("pointerdown", (e) => {
        s.hold = dir;
        control.setPointerCapture?.(e.pointerId);
      });
      for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
        control.addEventListener(event, () => {
          s.hold = 0;
        });
      actions.append(control);
    }
    function startCarry(load) {
      s.hold = 0;
      s.load = load;
      s.stage = "carry";
      s.cursor = 50;
      s.velocity = (s.seed % 2 ? 1 : -1) * (load === 4 ? 14 : 8);
      s.carryLeft = 4;
      s.goodTicks = 0;
      s.totalTicks = 0;
      s.choices.push(load === 4 ? "Vác đầy" : "Vác nhẹ");
      say("Gạch đã lên vai. Giữ con trỏ trong vùng sáng để không đổ.");
      render();
    }
  };
  const dishes = [
    { id: "pho", name: "Phở nóng", tile: 18 },
    { id: "buncha", name: "Bún chả", tile: 28 },
    { id: "nem", name: "Nem rán", tile: 29 },
  ];
  function getTables(s) {
    return [0, 1, 2].map((i) => ({
      id: i + 1,
      deadline: i === 1 ? 18 : 46 + i * 7,
      order: [dishes[(s.seed + i) % 3], dishes[(s.seed + i + 1) % 3]],
    }));
  }
  tasks.waiter = function ({
    s,
    board,
    actions,
    el,
    item,
    button,
    reward,
    render,
    finish,
    say,
    art,
    meter,
    next,
  }) {
    const tables = getTables(s);
    s.served = s.served || [];
    if (s.stage === "choose") {
      const grid = el("div", "work-item-grid");
      for (const t of tables) {
        if (s.served.includes(t.id)) continue;
        const card = item(
          `Bàn ${t.id} — ${t.id === 2 ? "khách vội xe buýt" : "khách chờ được"} · hẹn ${t.deadline}s từ đầu ca · ${t.order.map((d) => d.name).join(" + ")}`,
          6 + (t.id % 3),
          () => {
            s.table = t.id;
            s.tray = [];
            s.stage = "tray";
            render();
          },
        );
        const clock = el("span", "work-deadline");
        clock.dataset.deadline = t.deadline;
        card.append(clock);
        grid.append(card);
      }
      board.append(grid);
      return;
    }
    const t = tables.find((t) => t.id === s.table);
    board.append(
      el(
        "p",
        "work-order",
        `Phiếu Bàn ${t.id}: ${t.order.map((d) => d.name).join(" + ")} · Khay ${s.tray?.length || 0}/2 · hẹn ${t.deadline}s`,
      ),
    );
    const clock = el("span", "work-deadline");
    clock.dataset.deadline = t.deadline;
    board.append(clock);
    if (s.stage === "balance") {
      meter(
        50,
        36,
        "Len qua lối giữa: dừng con trỏ trong vùng sáng để khay không đổ.",
      );
      actions.append(
        button("Giữ khay — bước qua", () => {
          if (Math.abs(s.cursor - 50) > 18) {
            s.damages++;
            s.combo = 0;
            say("Khay nghiêng, một bát vỡ thật: bị đền bát.");
            deliver(0.25);
          } else {
            say("Lách qua an toàn, bát còn nguyên.");
            deliver(1);
          }
        }),
      );
      return;
    }
    const tray = el("div", "work-tray");
    for (const id of s.tray || [])
      tray.append(
        art.prop(dishes.find((d) => d.id === id).tile, "Món trên khay"),
      );
    board.append(tray);
    if ((s.tray || []).length < 2) {
      const grid = el("div", "work-item-grid");
      for (const d of dishes)
        grid.append(
          item(d.name, d.tile, () => {
            if (!t.order.some((o) => o.id === d.id) || s.tray.includes(d.id)) {
              s.mistakes++;
              s.combo = 0;
              s.elapsed += 1;
              say(
                "Bếp nhắc phiếu: món này không thuộc bàn. Trả vào bếp, không làm vỡ bát.",
              );
            } else {
              s.tray.push(d.id);
              say("Đặt món lên khay.");
            }
            render();
          }),
        );
      board.append(grid);
      return;
    }
    actions.append(
      button("Đi vòng sau bàn (3 giây, không đổ)", () => {
        s.elapsed += 3;
        s.choices.push("Đi vòng giữ khay");
        say("Đi vòng giữ bát nguyên, khách nhận đúng món.");
        deliver(1);
      }),
      button("Len lối giữa (cần giữ thăng bằng, nhanh)", () => {
        s.choices.push("Len giữa giữ khay");
        s.stage = "balance";
        s.cursor = 10;
        render();
      }),
    );
    function deliver(q) {
      if (s.elapsed > t.deadline) {
        s.late++;
        q *= 0.65;
        say(
          "Món tới đủ nhưng khách đợi quá hẹn: giảm chất lượng, không tự phạt tiền bát.",
        );
      }
      reward(q);
      s.served.push(t.id);
      next();
    }
  };
  global.NobodyWorkTables = getTables;
})(typeof window !== "undefined" ? window : globalThis);
