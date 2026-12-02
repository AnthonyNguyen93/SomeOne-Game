(function (global) {
  "use strict";
  const tasks = (global.NobodyWorkTasks = global.NobodyWorkTasks || {});
  function recipe(s) {
    const tea = (s.seed + s.round) % 2 === 0;
    return {
      base: tea ? "tea" : "coffee",
      sugar: (s.seed + s.round) % 3,
      ice: (s.seed + s.round + 1) % 3,
      milk: true,
      pearls: tea,
    };
  }
  tasks.barista = function ({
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
    next,
  }) {
    const r = recipe(s);
    s.cup = s.cup || {
      base: null,
      milk: false,
      pearls: false,
      sugar: null,
      ice: null,
      dose: 0,
    };
    const cup = s.cup;
    const names = ["không", "ít", "vừa"];
    board.append(
      el(
        "p",
        "work-order",
        `Khách ${s.round + 1}/3: ${r.base === "tea" ? "trà sữa trân châu" : "cà phê sữa"} · đường ${names[r.sugar]} · đá ${names[r.ice]} · lượng nền 45–65%.`,
      ),
    );
    const glass = el("div", "work-glass");
    glass.style.setProperty("--fill", `${cup.dose}%`);
    glass.style.setProperty(
      "--drink",
      cup.base === "coffee" ? "#69472f" : "#bd9761",
    );
    glass.classList.toggle("has-milk", cup.milk);
    glass.classList.toggle("has-pearls", cup.pearls);
    glass.append(
      el("span", "", cup.base ? `${Math.round(cup.dose)}% nền` : "Ly trống"),
    );
    board.append(glass);
    if (s.stage === "pour") {
      meter(
        55,
        20,
        "Rót nền vào ly: bấm ngừng ở 45–65%; rót quá làm hao nguyên liệu.",
      );
      actions.append(
        button("Ngừng rót", () => {
          cup.dose = Math.max(0, Math.min(100, s.cursor));
          s.stage = "mix";
          if (cup.dose > 90) {
            s.damages++;
            say("Tràn ly: nguyên liệu hỏng, ca có phí nguyên liệu thật.");
          } else say("Đã rót nền, giờ hoàn thiện theo phiếu.");
          render();
        }),
      );
      return;
    }
    if (!cup.base) {
      actions.append(
        item("Chọn nền trà", 24, () => pour("tea")),
        item("Chọn nền cà phê", 19, () => pour("coffee")),
      );
      return;
    }
    const grid = el("div", "work-item-grid barista-toppings");
    grid.append(
      item(cup.milk ? "Đã thêm sữa" : "Thêm sữa", 20, () => {
        cup.milk = true;
        render();
      }),
      item(cup.pearls ? "Đã thêm trân châu" : "Thêm trân châu", 21, () => {
        cup.pearls = true;
        render();
      }),
    );
    board.append(grid);
    for (const [key, label] of [
      ["sugar", "Đường"],
      ["ice", "Đá"],
    ]) {
      const row = el("div", "work-preferences");
      row.dataset.preference = key;
      row.append(
        art.prop(key === "sugar" ? 26 : 25, label),
        el("strong", "", label + (cup[key] === null ? " · Chưa chọn" : "")),
      );
      for (let i = 0; i < 3; i++)
        row.append(
          button(
            names[i],
            () => {
              cup[key] = i;
              render();
            },
            undefined,
            cup[key] === i ? "active" : "",
          ),
        );
      board.append(row);
    }
    const serve = button("Giao ly cho khách", () => {
        const checks = [
          cup.base === r.base,
          cup.milk === r.milk,
          cup.pearls === r.pearls,
          cup.sugar === r.sugar,
          cup.ice === r.ice,
          cup.dose >= 45 && cup.dose <= 65,
        ];
        const q = checks.filter(Boolean).length / 6;
        if (q < 1) s.mistakes++;
        say(
          q === 1
            ? "Khách: Đúng vị tôi dặn, cảm ơn em!"
            : "Khách nhận ly nhưng vị chưa đúng phiếu. Công theo chất lượng, không tự phạt khi chưa đổ nguyên liệu.",
        );
        reward(q);
        next();
      });
    serve.disabled = cup.sugar === null || cup.ice === null;
    actions.append(
      serve,
      button("Đổ ly pha lại (hỏng nguyên liệu, tính phí ca)", () => {
        s.damages++;
        s.elapsed += 3;
        s.cup = null;
        s.stage = "choose";
        say("Đã đổ bỏ ly: mất nguyên liệu thật, không thể làm lại miễn phí.");
        render();
      }),
    );
    function pour(base) {
      cup.base = base;
      s.stage = "pour";
      s.cursor = 0;
      render();
    }
  };
  const cases = [
    {
      id: "battery",
      title: "Wave đề yếu, khách cần đón con",
      tile: 12,
      clue: "Còi lí nhí, đèn mờ khi bấm đề.",
      tool: "Đo điện áp",
      reading: "Điện áp 9,6V khi đề; cọc bình lỏng. Bánh vẫn đủ hơi.",
      diagnosis: "Bình yếu / cọc lỏng",
      steps: ["Ngắt cực âm", "Siết cọc bình", "Đề nổ và kiểm tra tải"],
      replaceSteps: [
        "Ngắt cực âm",
        "Thay bình có bảo hành",
        "Đề nổ và kiểm tra tải",
      ],
    },
    {
      id: "tire",
      title: "Dream dắt nặng sau khi qua công trường",
      tile: 13,
      clue: "Bánh sau xẹp, có vật nhỏ ở rãnh lốp.",
      tool: "Đo áp suất và soi lốp",
      reading: "Áp suất 0,4 bar; có đinh ở lốp sau. Điện bình 12,6V.",
      diagnosis: "Săm thủng vì đinh",
      steps: ["Tháo bánh sau", "Vá săm và lấy đinh", "Bơm rồi thử kín"],
      replaceSteps: ["Tháo bánh sau", "Thay săm mới", "Bơm rồi thử kín"],
    },
    {
      id: "fuel",
      title: "Xe hụt ga, máy giật khi lên cầu",
      tile: 15,
      clue: "Đèn và còi khỏe, xăng mới đổ nhưng máy hụt.",
      tool: "Kiểm tra lọc và bugi",
      reading: "Lọc gió bám bụi, bugi muội đen; bình điện vẫn khỏe.",
      diagnosis: "Lọc bẩn / bugi muội",
      steps: [
        "Tắt máy và khóa xăng",
        "Vệ sinh lọc gió",
        "Vệ sinh bugi rồi thử ga",
      ],
      replaceSteps: [
        "Tắt máy và khóa xăng",
        "Thay lọc và bugi",
        "Lắp lại rồi thử ga",
      ],
    },
  ];
  tasks.mechanic = function ({
    s,
    sim,
    board,
    actions,
    el,
    item,
    button,
    reward,
    render,
    say,
    art,
    next,
  }) {
    const special = sim.activeShift?.mode === "diagnostic";
    const c = cases[special ? 0 : (s.seed + s.round) % 3];
    board.append(el("p", "work-order", c.title + " · " + c.clue));
    const bike = el("div", "work-bike-case");
    bike.append(art.prop(c.tile, c.title));
    board.append(bike);
    if (!s.diagnosis) {
      const grid = el("div", "work-item-grid");
      for (const test of cases)
        grid.append(
          item(
            test.tool,
            test.id === "tire" ? 30 : test.id === "fuel" ? 31 : 23,
            () => {
              s.elapsed += 3;
              if (test.id === c.id) {
                s.measurements = [c.reading];
                s.measuredCorrect = true;
                say(c.reading);
              } else {
                s.measurements = [
                  test.id === "battery"
                    ? "Điện áp 12,6V, không thấy lỗi ở bình."
                    : test.id === "tire"
                      ? "Áp suất bình thường, chưa thấy thủng."
                      : "Lọc/bugi chưa thấy bất thường.",
                ];
                say(
                  "Dụng cụ chưa chỉ ra bệnh này. Tốn 3 giây đo, không hỏng đồ.",
                );
              }
              render();
            },
          ),
        );
      board.append(grid);
      if (s.measurements?.length)
        board.append(el("p", "work-reading", s.measurements[0]));
      for (const diag of cases)
        actions.append(
          button(diag.diagnosis, () => {
            if (diag.id !== c.id || !s.measuredCorrect) {
              s.mistakes++;
              s.elapsed += 2;
              say(
                "Cần số đo khớp triệu chứng trước khi tháo; chưa mất phụ tùng.",
              );
            } else {
              s.diagnosis = c.id;
              s.stage = "quote";
              render();
            }
          }),
        );
      return;
    }
    if (s.stage === "quote") {
      const choice = (replace) => {
        s.method = replace ? "replace" : "repair";
        s.pendingParts = replace ? 80000 : 0;
        s.hours = special ? (replace ? 4 : 5) : 5;
        s.toolStep = 0;
        s.stage = "tools";
        s.choices.push(replace ? "Thay mới 80.000đ" : "Sửa giữ phụ tùng cũ");
        say(
          replace
            ? "Khách đồng ý thay mới, cần kịp việc gia đình."
            : "Khách chấp nhận chờ để giữ phụ tùng cũ.",
        );
        render();
      };
      actions.append(
        button(
          special
            ? "Đo điện, siết cọc bình — 5h, phụ tùng 0đ"
            : "Sửa/giữ đồ cũ — 0đ phụ tùng, thao tác chậm hơn",
          () => choice(false),
          23,
        ),
        button(
          special
            ? "Thay bình có bảo hành — 4h, phụ tùng 80.000đ"
            : "Thay mới — 80.000đ phụ tùng, nhanh hơn 5 giây",
          () => choice(true),
          22,
        ),
      );
      return;
    }
    const steps = s.method === "replace" ? c.replaceSteps : c.steps,
      expected = steps[s.toolStep];
    board.append(
      el(
        "p",
        "work-reading",
        `Quy trình: ${steps.join(" → ")}. Bước ${s.toolStep + 1}/3.`,
      ),
    );
    const tools = el("div", "work-item-grid");
    const candidates = [...steps, "Vặn mạnh ngay khi máy đang chạy"].sort();
    for (const task of candidates)
      tools.append(
        item(task, task.includes("Thay") ? 22 : 23, () => {
          if (task !== expected) {
            s.mistakes++;
            if (task.includes("máy đang chạy")) {
              s.damages++;
              say(
                "Đụng khi máy chạy làm hỏng phụ tùng: tiền đền có thiệt hại thật.",
              );
            } else {
              s.elapsed += 2;
              say(
                "Chưa đúng thứ tự, dừng tay đo lại; không tự đền đồ khi chưa làm hỏng.",
              );
            }
            return;
          }
          if (s.method === "repair") s.elapsed += 1.7;
          if (s.method === "replace" && s.toolStep === 1) {
            s.partsCost += s.pendingParts || 0;
            s.pendingParts = 0;
          }
          s.toolStep++;
          say("Đã làm: " + task);
          if (s.toolStep >= 3) {
            reward();
            next();
          } else render();
        }),
      );
    board.append(tools);
  };
  global.NobodyWorkRecipe = recipe;
  global.NobodyWorkCases = cases;
})(typeof window !== "undefined" ? window : globalThis);
