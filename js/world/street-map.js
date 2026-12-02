(function (global) {
  "use strict";

  const WIDTH = 760;
  const HEIGHT = 380;
  const PLACES = [
    { id: "alley", name: "Ngõ Trọ", x: 95, y: 110 },
    { id: "street", name: "Mặt Phố Cổ", x: 245, y: 108 },
    { id: "food_street", name: "Phố Ẩm Thực", x: 476, y: 105 },
    { id: "parking_office", name: "Phố Bãi Xe", x: 684, y: 112 },
    { id: "construction", name: "Công Trường", x: 650, y: 259 },
    { id: "market", name: "Chợ & Bến Xe", x: 501, y: 271 },
    { id: "park", name: "Công Viên Bờ Hồ", x: 262, y: 270 },
    { id: "night_alley", name: "Ngõ Đèn Mờ", x: 99, y: 262 },
  ];
  // These paths follow the pale streets on the atlas illustration.
  const BENDS = [
    [
      [128, 111],
      [193, 108],
    ],
    [
      [306, 103],
      [347, 99],
      [388, 100],
      [433, 105],
    ],
    [
      [541, 105],
      [598, 106],
      [624, 107],
      [646, 113],
    ],
    [
      [658, 117],
      [654, 128],
      [664, 160],
      [667, 204],
      [659, 237],
    ],
    [
      [629, 267],
      [593, 269],
      [543, 270],
    ],
    [
      [451, 269],
      [390, 268],
      [323, 269],
    ],
    [
      [206, 269],
      [149, 264],
      [118, 263],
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
  }

  function drawMini(canvas, current) {
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    ctx.fillStyle = "#ead5aa";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.fillStyle = "#729e8e";
    ctx.beginPath();
    ctx.ellipse(379, 201, 177, 55, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const street of STREETS) {
      path(ctx, street, 19, "#947955");
      path(ctx, street, 12, "#fdf0cc");
    }
    for (const place of PLACES) {
      const here = place.id === current;
      ctx.beginPath();
      ctx.arc(place.x, place.y, here ? 23 : 11, 0, Math.PI * 2);
      ctx.fillStyle = here ? "#205844" : "#995a40";
      ctx.fill();
      if (here) {
        ctx.strokeStyle = "#fff5d4";
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawRoute(canvas, current, selected) {
    const ctx = canvas.getContext("2d");
    const start = PLACES.findIndex((place) => place.id === current);
    const end = PLACES.findIndex((place) => place.id === selected);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (start < 0 || end < 0 || start === end) return;

    const streets = STREETS.slice(Math.min(start, end), Math.max(start, end));
    const points = streets.flatMap((street, i) =>
      i ? street.slice(1) : street,
    );
    ctx.save();
    ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    path(ctx, points, 9, "#fff2ce");
    path(ctx, points, 5, "#236653", [8, 7]);
    ctx.restore();
  }

  class StreetMap {
    constructor(app) {
      this.app = app;
      this.toggle = document.getElementById("btn-map");
      this.mini = document.getElementById("street-mini-map");
      this.paper = document.getElementById("street-map-drawing");
      this.destination = document.getElementById("street-map-destination");
      this.origin = document.getElementById("street-map-origin");
      this.fare = document.getElementById("street-map-fare");
      this.go = document.getElementById("street-map-go");
      this.pin = document.getElementById("street-map-pin");
      const places = document.getElementById("street-map-places");
      this.buttons = PLACES.map((place) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "street-map-place";
        button.classList.toggle("label-above", place.y < HEIGHT / 2);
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
      this.go.addEventListener("click", () => {
        const zone = global.HanoiZones.getZone(this.selected);
        const pin = app.sim.pinnedDest;
        const pinnedSpot = pin?.zoneId === zone.id && zone.spots.find(s => s.id === pin.spotId);
        const foodSpot = zone.spots.find(s => s.id === "rice_shop" || s.id === "banhmi_cart");
        app.travelToZone(zone.id, app.travelMode, { spawnX: (pinnedSpot || foodSpot)?.x });
      });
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
      drawMini(this.mini, id);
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
        ?.focus({ preventScroll: true });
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
      drawRoute(this.paper, world.zoneId, zone.id);
      this.origin.hidden = here;
      this.origin.textContent = `Từ ${PLACES.find((place) => place.id === world.zoneId)?.name || global.HanoiZones.getZone(world.zoneId).name}`;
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
        : `${cost} · ${global.HanoiZones.formatTravelDuration(plan.hours)} · ${plan.staminaDelta} thể lực${unaffordable ? " · Không đủ tiền" : ""}`;
      this.go.disabled = !plan.ok || unaffordable;
      this.go.textContent = here ? "Đang ở đây" : "Đi tới";
      this.pin.textContent = pinned === zone.id ? "Bỏ ghim" : "Ghim";
    }
  }

  global.HanoiStreetMap = StreetMap;
})(window);
