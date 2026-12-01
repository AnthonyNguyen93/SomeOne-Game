(function (global) {
  "use strict";

  const WIDTH = 760;
  const HEIGHT = 372;
  const PLACES = [
    { id: "alley", name: "Ngõ Trọ", x: 111, y: 107 },
    { id: "street", name: "Mặt Phố Cổ", x: 272, y: 85 },
    { id: "food_street", name: "Phố Ẩm Thực", x: 457, y: 77 },
    { id: "parking_office", name: "Phố Bãi Xe", x: 642, y: 104 },
    { id: "construction", name: "Công Trường", x: 652, y: 252 },
    { id: "market", name: "Chợ & Bến Xe", x: 494, y: 272 },
    { id: "park", name: "Công Viên Bờ Hồ", x: 303, y: 272 },
    { id: "night_alley", name: "Ngõ Đèn Mờ", x: 116, y: 252 },
  ];
  const BENDS = [
    [
      [154, 95],
      [213, 97],
    ],
    [
      [332, 80],
      [399, 92],
    ],
    [
      [511, 75],
      [578, 83],
    ],
    [
      [653, 145],
      [643, 196],
    ],
    [
      [602, 276],
      [545, 264],
    ],
    [
      [421, 260],
      [368, 278],
    ],
    [
      [235, 275],
      [175, 265],
    ],
  ];
  const STREETS = PLACES.slice(1).map((end, i) => [
    PLACES[i],
    ...BENDS[i].map(([x, y]) => ({ x, y })),
    end,
  ]);

  function path(ctx, points, width, color, dash = []) {
    ctx.beginPath();
    points.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function house(ctx, x, y, w, h, color, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.strokeStyle = "#756345";
    ctx.lineWidth = 1.4;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(w * 0.53, 0);
    ctx.lineTo(w, 9);
    ctx.lineTo(w - 1, h);
    ctx.lineTo(1, h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(w, 9);
    ctx.moveTo(w * 0.44, h);
    ctx.lineTo(w * 0.44, 15);
    ctx.lineTo(w * 0.63, 15);
    ctx.lineTo(w * 0.63, h);
    ctx.stroke();
    ctx.restore();
  }

  function tree(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "#6d7c55";
    ctx.fillStyle = "#c0c99e";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(0, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-0.5, 0, size * 0.51, size * 0.61, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function draw(canvas, current, selected, mini = false) {
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    ctx.fillStyle = "#eee1bc";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Light pencil blocks and small landmarks give orientation on the paper.
    for (const block of [
      [157, 137, 100, 76],
      [302, 127, 95, 72],
      [473, 125, 116, 82],
      [35, 155, 87, 61],
      [666, 142, 54, 80],
      [452, 320, 117, 28],
    ]) {
      const [x, y, w, h] = block;
      ctx.fillStyle = "#e5d6ad";
      ctx.fillRect(x, y, w, h);
      if (!mini)
        for (let i = 8; i < w; i += 9)
          path(
            ctx,
            [
              { x: x + i, y: y + 6 },
              { x: x + i - 4, y: y + h - 6 },
            ],
            1,
            "#c9b48b",
          );
    }
    ctx.beginPath();
    ctx.moveTo(269, 237);
    ctx.bezierCurveTo(239, 219, 249, 173, 274, 164);
    ctx.bezierCurveTo(315, 151, 342, 175, 378, 166);
    ctx.bezierCurveTo(420, 153, 450, 210, 414, 228);
    ctx.bezierCurveTo(366, 252, 316, 246, 269, 237);
    ctx.closePath();
    ctx.fillStyle = "#a9c6b5";
    ctx.fill();
    ctx.strokeStyle = "#789b8e";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (!mini) {
      for (const [x, y] of [
        [286, 181],
        [298, 213],
        [329, 200],
        [362, 182],
        [394, 211],
        [354, 228],
      ])
        path(
          ctx,
          [
            { x, y },
            { x: x + 9, y: y - 2 },
            { x: x + 21, y: y },
          ],
          1.6,
          "#789b8e",
        );
      ctx.fillStyle = "#45695d";
      ctx.font = "italic 18px 'Noto Serif VN', Georgia, serif";
      ctx.fillText("Hồ Hoàn Kiếm", 285, 197);
    }

    const branches = [
      [
        { x: 113, y: 107 },
        { x: 79, y: 134 },
        { x: 73, y: 215 },
        { x: 116, y: 252 },
      ],
      [
        { x: 272, y: 85 },
        { x: 281, y: 119 },
        { x: 277, y: 147 },
      ],
      [
        { x: 457, y: 77 },
        { x: 433, y: 122 },
        { x: 422, y: 149 },
      ],
      [
        { x: 494, y: 272 },
        { x: 486, y: 221 },
        { x: 492, y: 177 },
      ],
    ];
    for (const street of branches) path(ctx, street, 6, "#c0ac85", [5, 5]);
    for (const street of STREETS) {
      path(ctx, street, 13, "#b7a077");
      path(ctx, street, 9, "#fff4d5");
    }
    if (!mini) {
      const first = PLACES.findIndex((place) => place.id === current);
      const last = PLACES.findIndex((place) => place.id === selected);
      if (first >= 0 && last >= 0)
        for (let i = Math.min(first, last); i < Math.max(first, last); i++)
          path(ctx, STREETS[i], 3.5, "#39765f", [7, 5]);
      for (const houseData of [
        [92, 52, 29, 32, "#ba8266", -0.12],
        [127, 57, 21, 27, "#c49771", 0.15],
        [225, 34, 36, 30, "#c69876", -0.06],
        [269, 34, 27, 27, "#bd8871", 0.05],
        [418, 27, 31, 29, "#ba8266", -0.1],
        [454, 27, 35, 31, "#cb9c70", 0.04],
        [596, 49, 34, 31, "#afad85", 0.08],
        [635, 52, 24, 27, "#c39875", -0.05],
        [608, 198, 24, 32, "#d4b078", 0.03],
        [661, 201, 31, 32, "#c59968", 0.12],
        [499, 216, 34, 25, "#ba8266", -0.06],
        [539, 219, 32, 25, "#c18c6a", 0.09],
        [106, 195, 28, 27, "#a98e91", 0.14],
        [140, 201, 23, 29, "#be8d73", -0.06],
      ])
        house(ctx, ...houseData);
      for (const treeData of [
        [215, 247, 14],
        [244, 265, 12],
        [262, 235, 12],
        [294, 237, 10],
        [332, 246, 11],
        [392, 245, 12],
        [441, 239, 12],
        [51, 112, 13],
        [727, 230, 13],
      ])
        tree(ctx, ...treeData);
      ctx.fillStyle = "#756345";
      ctx.font = "bold 15px 'Noto Serif VN', Georgia, serif";
      ctx.fillText("B", 709, 48);
      path(
        ctx,
        [
          { x: 714, y: 78 },
          { x: 714, y: 54 },
          { x: 707, y: 64 },
        ],
        1.8,
        "#756345",
      );
      path(
        ctx,
        [
          { x: 714, y: 54 },
          { x: 721, y: 64 },
        ],
        1.8,
        "#756345",
      );
    } else {
      for (const place of PLACES) {
        ctx.beginPath();
        ctx.arc(
          place.x,
          place.y,
          place.id === current ? 21 : 10,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = place.id === current ? "#27664f" : "#976552";
        ctx.fill();
        if (place.id === current) {
          ctx.strokeStyle = "#fff5d4";
          ctx.lineWidth = 6;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  class StreetMap {
    constructor(app) {
      this.app = app;
      this.toggle = document.getElementById("btn-map");
      this.mini = document.getElementById("street-mini-map");
      this.paper = document.getElementById("street-map-drawing");
      this.destination = document.getElementById("street-map-destination");
      this.fare = document.getElementById("street-map-fare");
      this.go = document.getElementById("street-map-go");
      this.pin = document.getElementById("street-map-pin");
      const places = document.getElementById("street-map-places");
      this.buttons = PLACES.map((place) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "street-map-place";
        button.dataset.mapZone = place.id;
        button.style.left = `${(place.x / WIDTH) * 100}%`;
        button.style.top = `${(place.y / HEIGHT) * 100}%`;
        const dot = document.createElement("span");
        dot.className = "street-map-dot";
        dot.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.className = "street-map-name";
        label.textContent = place.name;
        button.append(dot, label);
        button.addEventListener("click", () => {
          this.selected = place.id;
          this.render();
        });
        places.appendChild(button);
        return button;
      });
      this.go.addEventListener("click", () =>
        this.app.travelToZone(this.selected, this.app.travelMode),
      );
      this.pin.addEventListener("click", () => {
        const zone = global.HanoiZones.ZONES[this.selected];
        const sim = this.app.sim;
        sim.setPinnedDest(
          sim.pinnedDest?.zoneId === zone.id
            ? null
            : {
                zoneId: zone.id,
                spotId: zone.spots[0]?.id || null,
                label: zone.name,
              },
        );
        sim.saveToStorage();
        this.app.renderStoryBanner();
        this.render();
      });
    }

    updateMini() {
      const id = this.app.world.zoneId;
      if (id === this.current) return;
      this.current = id;
      draw(this.mini, id, null, true);
      this.toggle.setAttribute(
        "aria-label",
        `Mở bản đồ phố cổ. Đang ở ${global.HanoiZones.getZone(id).name}`,
      );
    }

    open() {
      this.selected = this.app.sim.pinnedDest?.zoneId || this.app.world.zoneId;
      this.toggle.setAttribute("aria-expanded", "true");
      this.render();
      this.buttons
        .find((button) => button.dataset.mapZone === this.selected)
        ?.focus();
    }

    close() {
      this.toggle.setAttribute("aria-expanded", "false");
      this.toggle.focus({ preventScroll: true });
    }

    render() {
      const { world, sim, travelMode } = this.app;
      const zone = global.HanoiZones.getZone(this.selected);
      const here = zone.id === world.zoneId;
      const pinned = sim.pinnedDest?.zoneId;
      draw(this.paper, world.zoneId, zone.id);
      for (const button of this.buttons) {
        const id = button.dataset.mapZone;
        button.setAttribute("aria-pressed", String(id === zone.id));
        button.setAttribute(
          "aria-current",
          id === world.zoneId ? "location" : "false",
        );
        button.classList.toggle("is-pinned", id === pinned);
      }
      const title = document.createElement("h4");
      title.textContent = zone.name;
      const hint = document.createElement("p");
      hint.textContent = here
        ? "Bạn đang ở đây"
        : zone.id === "night_alley" && sim.hour < 18
          ? "Các quán mở từ 18:00."
          : zone.subtitle;
      this.destination.replaceChildren(title, hint);
      const plan = global.HanoiZones.computeTravelCost(
        world.zoneId,
        zone.id,
        travelMode,
        sim,
      );
      const cost = plan.ok ? global.NobodyFormatVND(plan.cost) : "";
      const unaffordable = plan.ok && plan.cost > sim.money;
      this.fare.textContent = here
        ? "Chạm tên phố để chọn điểm đến."
        : `${cost} · ${plan.hours ? plan.hours + " giờ" : "Đến ngay"}${plan.staminaDelta ? " · " + plan.staminaDelta + " thể lực" : ""}${unaffordable ? " · Không đủ tiền" : ""}`;
      this.go.disabled = !plan.ok || unaffordable;
      this.go.textContent = here ? "Đang ở đây" : "Đi tới";
      this.pin.textContent = pinned === zone.id ? "Bỏ ghim" : "Ghim";
    }
  }

  global.HanoiStreetMap = StreetMap;
})(window);
