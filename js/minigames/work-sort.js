(function (global) {
  "use strict";
  const tasks = (global.NobodyWorkTasks = global.NobodyWorkTasks || {});
  const recycle = [
    { name: "Chai nhựa", tile: 0, bin: "plastic", value: 1 },
    { name: "Lon nhôm", tile: 1, bin: "metal", value: 1 },
    { name: "Bìa carton", tile: 2, bin: "paper", value: 1 },
    { name: "Dây đồng", tile: 3, bin: "metal", value: 1.25 },
  ];
  tasks.scrap = function ({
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
  }) {
    if (!s.pile)
      s.pile = Array.from({ length: 12 }, (_, i) =>
        i % 4 === 3
          ? { name: "Kính vỡ", tile: 4, hazard: true }
          : recycle[(s.seed + i) % 4],
      );
    const wave = Math.min(2, Math.floor((s.taken?.length || 0) / 4));
    board.append(
      el(
        "p",
        "work-order",
        `Đống hàng ${wave + 1}/3 — gắp bỏ kính trước khi kéo sang đống mới.`,
      ),
    );
    const grid = el("div", "work-item-grid");
    s.pile.forEach((it, i) => {
      if (s.taken?.includes(i) || Math.floor(i / 4) !== wave) return;
      const card = item(
        it.name,
        it.tile,
        () => {
          s.selected = i;
          render();
        },
        s.selected === i ? "selected" : "",
      );
      card.dataset.pick = i;
      grid.append(card);
    });
    board.append(grid);
    const selected = s.pile[s.selected];
    if (!selected) {
      actions.append(
        el("p", "modal-note", "Chọn một món trong đống phế liệu."),
      );
      return;
    }
    if (selected.hazard) {
      actions.append(
        button(
          "Dùng kẹp gắp bỏ kính (2 giây, an toàn)",
          () => {
            s.elapsed += 2;
            s.taken = [...(s.taken || []), s.selected];
            s.selected = null;
            say("Kính vào thùng nguy hại, không phải đền hay chữa tay.");
            if (s.taken.length === 12) {
              finish();
              return;
            }
            render();
          },
          5,
        ),
        button(
          "Nhặt tay không (đứt tay, giảm công và sức khỏe)",
          () => {
            s.damages++;
            s.taken = [...(s.taken || []), s.selected];
            s.selected = null;
            say("Mảnh kính cứa tay: ca bị tính chấn thương thật.");
            if (s.taken.length === 12) {
              finish();
              return;
            }
            render();
          },
          4,
        ),
      );
      return;
    }
    for (const [bin, label, tile] of [
      ["paper", "Bao giấy", 2],
      ["plastic", "Bao nhựa", 0],
      ["metal", "Bao kim loại", 3],
    ])
      actions.append(
        item(label, tile, () => {
          if (selected.bin === bin) {
            reward(selected.value);
            s.taken = [...(s.taken || []), s.selected];
            s.selected = null;
            say(
              selected.value > 1
                ? "Đồng phân đúng bao: chủ mua tính giá trị tốt hơn."
                : "Phân đúng loại, chủ thu mua nhận đủ giá.",
            );
            if (s.completed >= s.total && s.taken.length === 12) {
              finish();
              return;
            }
          } else {
            s.mistakes++;
            s.combo = 0;
            s.elapsed += 2;
            say(
              "Lẫn loại, chủ thu mua trả lại. Mất 2 giây, không có tiền đền.",
            );
          }
          render();
        }),
      );
  };
  const audience = {
    cafe: [
      { tile: 6, name: "Sinh viên", need: "Em cần chỗ có ổ cắm để làm bài tới tối" },
      { tile: 8, name: "Họa sĩ ký họa", need: "Tôi muốn ngồi yên phác lại dãy nhà ngoài phố" },
      { tile: 7, name: "Người dạy thêm", need: "Cô cần bàn rộng và yên để soạn giáo án" },
      { tile: 6, name: "Khách chờ xe", need: "Còn một giờ nữa mới chạy, có quán ngồi đọc sách không?" },
    ],
    lunch: [
      { tile: 7, name: "Nhân viên văn phòng", need: "Chỗ nào bán cơm trưa mang lên phòng làm việc?" },
      { tile: 8, name: "Cô bán hàng", need: "Cô muốn mua suất cơm nóng đem về sạp" },
      { tile: 6, name: "Thợ giao hàng", need: "Tôi chỉ có hai mươi phút ăn trưa, có hàng cơm gần đây không?" },
      { tile: 7, name: "Khách đi công tác", need: "Tìm giúp tôi chỗ ăn cơm gần tòa nhà với" },
    ],
    passing: [
      { tile: 8, name: "Bác hàng xóm", need: "Bác có cơm nhà rồi, đang vội về đón cháu" },
      { tile: 6, name: "Người chạy bộ", need: "Tôi chỉ vòng qua hồ, không ghé hàng đâu" },
      { tile: 7, name: "Người đi họp", need: "Tôi sắp muộn cuộc hẹn, xin phép đi trước nhé" },
      { tile: 8, name: "Khách đang gọi điện", need: "Xin lỗi, tôi đang có cuộc gọi" },
    ],
  };
  function visitors(s) {
    const kinds = ["cafe", "lunch", "passing"];
    return kinds.map((_, i) => {
      const kind = kinds[(s.seed + s.round + i) % kinds.length];
      const pool = audience[kind];
      const person = pool[(s.seed + s.round) % pool.length];
      return { ...person, offer: kind === "passing" ? null : kind };
    });
  }
  global.NobodyWorkVisitors = visitors;
  tasks.flyer = function ({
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
  }) {
    if (!s.offer) {
      board.append(el("h3", "work-title", "Chọn loại tờ rơi cho ca này"));
      actions.append(
        item("Quán cà phê có góc học bài", 19, () => {
          s.offer = "cafe";
          render();
        }),
        item("Suất cơm trưa văn phòng", 18, () => {
          s.offer = "lunch";
          render();
        }),
      );
      return;
    }
    const watching = s.round % 3 === 1 && s.place !== "corner";
    board.append(
      el(
        "p",
        "work-order",
        `${s.offer === "cafe" ? "Tờ rơi cà phê góc học bài" : "Tờ rơi cơm trưa"} · Lượt ${s.round + 1}/8 · ${s.place === "corner" ? "Ngã tư (khách thưa, thêm 1,5s/người)" : "Cổng văn phòng"}`,
      ),
    );
    if (watching) {
      const alert = el(
        "div",
        "work-warning",
        "Bảo vệ đang kiểm tra cổng. Phát tại đây sẽ bị tịch thu. Ra ngã tư mất 3 giây.",
      );
      alert.prepend(art.prop(9, "Bảo vệ"));
      board.append(alert);
    }
    const grid = el("div", "work-item-grid");
    const order = [0, 1, 2].map((i) => (i + s.seed + s.round) % 3);
    for (const i of order) {
      const person = visitors(s)[i];
      grid.append(
        item(`${person.name} — ${person.need}`, person.tile, () => {
          if (watching) {
            s.caught = true;
            say("Bảo vệ thấy phát trong khu cấm và tịch thu tập tờ rơi.");
            finish();
            return;
          }
          if (s.place === "corner") s.elapsed += 1.5;
          if (person.offer === s.offer) {
            reward();
            say(`${person.name}: Đúng thứ tôi đang cần, cảm ơn nhé!`);
          } else {
            s.mistakes++;
            s.combo = 0;
            say(
              `${person.name}: Tôi không cần món này. Đọc nhu cầu trước khi phát nhé.`,
            );
          }
          s.round++;
          if (s.round >= 8) {
            finish();
            return;
          }
          render();
        }),
      );
    }
    board.append(grid);
    if (watching)
      actions.append(
        button("Ra ngã tư phát (3 giây, tránh bảo vệ)", () => {
          s.place = "corner";
          s.elapsed += 3;
          s.choices.push("Ra ngã tư tránh bảo vệ");
          say("Đổi chỗ phát, không bị tịch thu; khách vẫn đi qua.");
          render();
        }),
      );
    if (s.place === "corner" && s.round >= 4)
      actions.append(
        button("Quay về cổng — thêm người qua lại, coi chừng bảo vệ", () => {
          s.place = "lobby";
          s.choices.push("Quay lại cổng");
          render();
        }),
      );
    actions.append(
      button("Chờ đợt khách sau (2 giây)", () => {
        s.elapsed += 2;
        s.round++;
        if (s.round >= 8) {
          finish();
          return;
        }
        render();
      }),
    );
  };
})(typeof window !== "undefined" ? window : globalThis);
