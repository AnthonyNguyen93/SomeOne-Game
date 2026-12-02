(function (global) {
  'use strict';

  const VIEW_W = 1280;
  const WORLD_H = 720;
  const SIDEWALK_Y = 635;

  const ZONES = {
    alley: {
      id: 'alley',
      journal: 'Qua bể nước chung đã nghe tiếng người gọi nhau về ăn.',
      order: 0,
      mapPos: { col: 1, row: 1 },
      name: 'Ngõ Trọ Bình Dân',
      subtitle: 'Khu 1/8 • Ngõ sâu tường vàng ẩm thấp',
      width: 1280,
      segments: [{ img: 'assets/painted-times/alley.webp', x: 0, w: 1280, flipX: false }],
      leftExit: null,
      rightExit: { target: 'street', spawnX: 110, label: 'Ra Mặt Phố Cổ ▶' },
      spots: [
        { id: 'lodging', label: 'Phòng Trọ Bình Dân', x: 340, width: 170, kind: 'life', desc: 'Nghỉ ngơi qua đêm hoặc nâng cấp chỗ ở.' },
        { id: 'water_tap', label: 'Bể Nước & Rửa Mặt', x: 640, width: 115, kind: 'life', desc: 'Rửa mặt cho tỉnh táo, giữ vệ sinh cơ thể.' },
        { id: 'debt_ledger', label: 'Bảng Tin & Sổ Nợ', x: 955, width: 155, kind: 'story', desc: 'Xem lịch chốt nợ tuần và trả bớt nợ.' }
      ]
    },
    street: {
      id: 'street',
      journal: 'Mùi trà mới rót kéo mình chậm lại một nhịp.',
      order: 1,
      mapPos: { col: 2, row: 1 },
      name: 'Mặt Phố Cổ & Trà Đá',
      subtitle: 'Khu 2/8 • Quán trà đá, ghi Lô Đề & Cơm bình dân',
      width: 1280,
      segments: [{ img: 'assets/painted-times/street.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'alley', spawnX: 1140, label: '◀ Vào Ngõ Trọ' },
      rightExit: { target: 'food_street', spawnX: 110, label: 'Sang Phố Ẩm Thực ▶' },
      spots: [
        { id: 'tea_stall', label: 'Quán Trà Đá Chú Hùng & Lô Đề', x: 465, width: 150, kind: 'life', desc: 'Uống trà đá 5k xả stress hoặc ghi con Lô/Đề chờ 19h mở thưởng.' },
        { id: 'home_gate', label: 'Cửa Nhà Phố Cổ', x: 665, width: 110, kind: 'story', desc: 'Gặp gỡ người dân phố cổ.' },
        { id: 'rice_shop', label: 'Quán Cơm Bình Dân', x: 970, width: 170, kind: 'life', desc: 'Làm suất cơm bụi no bụng lấy sức cày tiếp.' }
      ]
    },
    food_street: {
      id: 'food_street',
      journal: 'Mùi nước dùng len qua cả dãy hiên.',
      order: 2,
      mapPos: { col: 3, row: 1 },
      name: 'Phố Ẩm Thực & Trà Sữa',
      subtitle: 'Khu 3/8 • Quán Phở, Xe Bánh Mì & Tiệm Trà Sữa – Cafe',
      width: 1280,
      segments: [{ img: 'assets/painted-times/food.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'street', spawnX: 1140, label: '◀ Về Mặt Phố Cổ' },
      rightExit: { target: 'parking_office', spawnX: 110, label: 'Sang Phố Bãi Xe ▶' },
      spots: [
        { id: 'chi_hoa', label: 'Chị Hoa — Lời Hẹn', x: 410, width: 124, kind: 'story', desc: 'Gặp Chị Hoa để giao chìa khóa, hỏi chuyến nước dùng và việc quán mới.' },
        { id: 'waiter_job', jobId: 'waiter', label: 'Quán Phở — Bưng Bê', x: 275, width: 120, kind: 'job', desc: 'Nhớ order, bưng đồ ăn nhanh không đổ (Yêu cầu Giao tiếp >= 12).' },
        { id: 'banhmi_cart', label: 'Xe Bánh Mì Vỉa Hè', x: 675, width: 150, kind: 'life', desc: 'Mua ổ bánh mì trứng 20.000đ ăn vội cho đỡ đói.' },
        { id: 'barista_job', jobId: 'barista', label: 'Tiệm Trà Sữa – Cafe', x: 1005, width: 205, kind: 'job', desc: 'Pha chế đúng công thức cho khách trẻ (Yêu cầu Kỹ thuật >= 12 hoặc Chứng chỉ).' }
      ]
    },
    parking_office: {
      id: 'parking_office',
      journal: 'Tiếng chân chống xe lách cách ngoài bãi.',
      order: 3,
      mapPos: { col: 4, row: 1 },
      name: 'Phố Văn Phòng & Bãi Xe',
      subtitle: 'Khu 4/8 • Bãi Trông Xe Máy & Ngã Tư Phát Tờ Rơi',
      width: 1280,
      segments: [{ img: 'assets/painted-times/parking.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'food_street', spawnX: 1140, label: '◀ Về Phố Ẩm Thực' },
      rightExit: { target: 'construction', spawnX: 110, label: 'Sang Công Trường ▶' },
      spots: [
        { id: 'parking_job', jobId: 'parking', label: 'Bãi Trông Xe Máy', x: 390, width: 230, kind: 'job', desc: 'Ghi vé phấn, xếp xe và trả đúng chủ tránh mất đồ.' },
        { id: 'flyer_job', jobId: 'flyer', label: 'Ngã Tư Phát Tờ Rơi', x: 925, width: 210, kind: 'job', desc: 'Phát tờ rơi cho khách bộ hành, né bảo vệ.' }
      ]
    },
    construction: {
      id: 'construction',
      journal: 'Bụi vữa bám ngay lên gấu quần.',
      order: 4,
      mapPos: { col: 4, row: 2 },
      name: 'Công Trường & Bãi Phế Liệu',
      subtitle: 'Khu 5/8 • Lao động chân tay nặng nhọc',
      width: 1280,
      segments: [{ img: 'assets/painted-times/construction.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'parking_office', spawnX: 1140, label: '◀ Về Phố Bãi Xe' },
      rightExit: { target: 'market', spawnX: 110, label: 'Tới Khu Chợ & Sửa Xe ▶' },
      spots: [
        { id: 'mason_job', jobId: 'mason', label: 'Công Trường Phụ Hồ', x: 390, width: 210, kind: 'job', desc: 'Xúc vữa, vác gạch theo ca (lương cao nhưng nặng nhọc).' },
        { id: 'scrap_job', jobId: 'scrap', label: 'Thu Mua Ve Chai', x: 995, width: 200, kind: 'job', desc: 'Nhặt phân loại bìa carton, lon nhựa đổi tiền.' }
      ]
    },
    market: {
      id: 'market',
      journal: 'Người bán vải vẫn ngồi kiên nhẫn bên xấp hàng.',
      order: 5,
      mapPos: { col: 3, row: 2 },
      name: 'Khu Chợ, Tiệm Sửa Xe & Bến Xe',
      subtitle: 'Khu 6/8 • Học nghề, thuê xe máy & y tế',
      width: 1280,
      segments: [{ img: 'assets/painted-times/market.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'construction', spawnX: 1140, label: '◀ Về Công Trường' },
      rightExit: { target: 'park', spawnX: 110, label: 'Ra Công Viên Bờ Hồ ▶' },
      spots: [
        { id: 'repair_shop', jobId: 'mechanic', label: 'Tiệm Sửa Xe & Học Nghề', x: 225, width: 200, kind: 'job', desc: 'Học chứng chỉ nghề hoặc làm thợ sửa xe lương cao.' },
        { id: 'clothing_shop', label: 'Sạp Quần Áo & May Mặc Cô Lan', x: 475, width: 175, kind: 'life', desc: 'Ngắm, mua sắm hoặc thay quần áo mới để tăng phong độ & đi làm dịch vụ.' },
        { id: 'shipper_hub', jobId: 'shipper', label: 'Trạm Shipper & Thuê Xe', x: 755, width: 195, kind: 'job', desc: 'Thuê/mua xe máy và nhận đơn chạy Shipper Phố Cổ.' },
        { id: 'pharmacy_market', label: 'Nhà Thuốc & Sạp Chợ', x: 1045, width: 175, kind: 'life', desc: 'Mua thuốc trị chấn thương và thuốc bổ hồi sức khỏe.' }
      ]
    },
    park: {
      id: 'park',
      journal: 'Đứng bên hồ một lúc, mình nghe rõ tiếng gió.',
      order: 6,
      mapPos: { col: 2, row: 2 },
      name: 'Công Viên & Vườn Hoa Bờ Hồ',
      subtitle: 'Khu 7/8 • Hóng gió, rèn thể lực & Trò chơi dân gian',
      width: 1280,
      segments: [{ img: 'assets/painted-times/park.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'market', spawnX: 1140, label: '◀ Về Khu Chợ' },
      rightExit: { target: 'night_alley', spawnX: 110, label: 'Tới Ngõ Đèn Mờ ▶' },
      spots: [
        { id: 'park_bench', label: 'Ghế Đá Hóng Gió', x: 195, width: 165, kind: 'life', desc: 'Nghỉ miễn phí hồi Tinh thần và giải tỏa cơn say đỏ đen.' },
        { id: 'park_workout', label: 'Xà Đơn & Đánh Cờ Tướng', x: 485, width: 175, kind: 'life', desc: 'Tập xà rèn Thể chất hoặc ngồi xem các cụ đánh cờ tăng Thông minh.' },
        { id: 'ring_toss', label: 'Sạp Ném Vòng Hội Chợ', x: 870, width: 185, kind: 'game', desc: '15.000đ/lượt ném vòng cổ chai kiếm thưởng & xả stress.' },
        { id: 'bau_cua', label: 'Sới Bầu Cua & Tài Xỉu', x: 1135, width: 175, kind: 'game', desc: 'Đặt cược 10k–100k thử vận may vỉa hè (Thông minh cao giúp đọc vị).' }
      ]
    },
    night_alley: {
      id: 'night_alley',
      journal: 'Ban ngày cửa xếp im ắng, tối mới nghe tiếng người gọi nhau.',
      order: 7,
      mapPos: { col: 1, row: 2 },
      name: 'Ngõ Đèn Mờ (Tẩm Quất & Karaoke)',
      subtitle: 'Khu 8/8 • Mở cửa 18:00–24:00 (PG-13)',
      width: 1280,
      segments: [{ img: 'assets/painted-times/night.webp', x: 0, w: 1280, flipX: false }],
      leftExit: { target: 'park', spawnX: 1140, label: '◀ Về Công Viên' },
      rightExit: null,
      spots: [
        { id: 'massage_parlor', label: 'Quán Tẩm Quất Thư Giãn', x: 360, width: 175, kind: 'nightlife', desc: 'Mở 18h–24h: 180.000đ thư giãn gân cốt, hồi mạnh +32 Tinh thần.' },
        { id: 'karaoke_bar', label: 'Karaoke & Quán Rượu Đêm', x: 800, width: 175, kind: 'nightlife', desc: 'Mở 18h–24h: 350.000đ xả stress cực mạnh (+55 Tinh thần, -3 Uy tín).' }
      ]
    }
  };

  function getZone(id) {
    return ZONES[id] || ZONES.street;
  }

  function findNearbySpot(zoneId, playerX) {
    const z = getZone(zoneId);
    for (const sp of z.spots) {
      if (Math.abs(playerX - sp.x) <= sp.width * 0.55) {
        return sp;
      }
    }
    return null;
  }

  function formatTravelDuration(hours) {
    const minutes = Math.round(hours * 60);
    const wholeHours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (!wholeHours) return remainder ? `${remainder} phút` : '0 giờ';
    return remainder ? `${wholeHours} giờ ${remainder} phút` : `${wholeHours} giờ`;
  }

  function computeTravelCost(fromId, toId, mode, sim) {
    const from = getZone(fromId);
    const to = getZone(toId);
    if (from.id === to.id) return { ok: false, reason: 'SAME_ZONE' };

    const dist = Math.abs((from.order || 0) - (to.order || 0));
    if (mode === 'walk') {
      const hours = dist / 4;
      const staminaDelta = -dist;
      return { ok: true, mode, cost: 0, hours, staminaDelta, label: 'Đi bộ' };
    }
    if (mode === 'bus') {
      return { ok: true, mode, cost: 7000, hours: dist >= 3 ? 0.5 : 0, staminaDelta: 0, label: 'Xe buýt' };
    }
    if (mode === 'bike') {
      const hasOwn = sim && typeof sim.hasBike === 'function' && sim.hasBike();
      const cost = hasOwn ? 0 : 20000;
      return {
        ok: true,
        mode,
        cost,
        hours: 0,
        staminaDelta: 0,
        label: hasOwn ? 'Tự chạy xe máy' : 'Xe ôm'
      };
    }
    return { ok: false, reason: 'INVALID_MODE' };
  }

  global.HanoiZones = {
    VIEW_W,
    WORLD_W: VIEW_W, // backwards-compatible alias for viewport width
    WORLD_H,
    SIDEWALK_Y,
    ZONES,
    getZone,
    findNearbySpot,
    computeTravelCost,
    formatTravelDuration
  };
})(typeof window !== 'undefined' ? window : globalThis);
