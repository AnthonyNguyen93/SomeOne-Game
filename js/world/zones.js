(function (global) {
  'use strict';

  const WORLD_W = 1280;
  const WORLD_H = 720;
  const SIDEWALK_Y = 635;

  const ZONES = {
    alley: {
      id: 'alley',
      order: 0,
      name: 'Ngõ Trọ Bình Dân',
      subtitle: 'Khu 1/4 • Ngõ sâu tường vàng ẩm thấp',
      img: 'assets/zone_alley.jpg',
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
      order: 1,
      name: 'Mặt Phố Cổ & Quán Trà Đá',
      subtitle: 'Khu 2/4 • Nhịp sống vỉa hè Phố Cổ Hà Nội',
      img: 'assets/zone_street.jpg',
      leftExit: { target: 'alley', spawnX: 1150, label: '◀ Vào Ngõ Trọ' },
      rightExit: { target: 'construction', spawnX: 110, label: 'Sang Công Trường ▶' },
      spots: [
        { id: 'tea_stall', label: 'Quán Trà Đá Chú Hùng', x: 465, width: 140, kind: 'life', desc: 'Uống chén trà đá 5k, nghe ngóng tin tức & xả stress.' },
        { id: 'home_gate', label: 'Cửa Nhà Phố Cổ', x: 650, width: 110, kind: 'story', desc: 'Gặp gỡ người dân phố cổ và nhận việc vặt.' },
        { id: 'rice_shop', label: 'Quán Cơm Bình Dân', x: 965, width: 160, kind: 'life', desc: 'Làm suất cơm bụi no bụng lấy sức cày tiếp.' }
      ]
    },
    construction: {
      id: 'construction',
      order: 2,
      name: 'Công Trường & Bãi Phế Liệu',
      subtitle: 'Khu 3/4 • Lao động tay chân kiếm từng đồng',
      img: 'assets/zone_construction.jpg',
      leftExit: { target: 'street', spawnX: 1150, label: '◀ Về Mặt Phố Cổ' },
      rightExit: { target: 'market', spawnX: 110, label: 'Tới Khu Chợ & Sửa Xe ▶' },
      spots: [
        { id: 'mason_job', label: 'Công Trường Phụ Hồ', x: 390, width: 210, kind: 'job', desc: 'Xúc vữa, vác gạch theo ca (lương khá, tốn nhiều thể lực).' },
        { id: 'flyer_job', label: 'Điểm Phát Tờ Rơi', x: 690, width: 120, kind: 'job', desc: 'Đứng ngã tư phát tờ rơi quảng cáo (luyện giao tiếp).' },
        { id: 'scrap_job', label: 'Thu Mua Ve Chai', x: 995, width: 200, kind: 'job', desc: 'Nhặt phân loại bìa carton, lon nhựa đổi tiền lẻ.' }
      ]
    },
    market: {
      id: 'market',
      order: 3,
      name: 'Khu Chợ, Tiệm Sửa Xe & Bến Xe',
      subtitle: 'Khu 4/4 • Học nghề nâng cao thu nhập & Chăm sóc y tế',
      img: 'assets/zone_market.jpg',
      leftExit: { target: 'construction', spawnX: 1150, label: '◀ Về Công Trường' },
      rightExit: null,
      spots: [
        { id: 'repair_shop', label: 'Tiệm Sửa Xe & Học Nghề', x: 250, width: 210, kind: 'job', desc: 'Học sửa xe máy / làm thợ kỹ thuật thu nhập cao.' },
        { id: 'shipper_hub', label: 'Khu Chợ & Trạm Shipper', x: 650, width: 195, kind: 'job', desc: 'Nhận đơn giao hàng quanh phố cổ.' },
        { id: 'pharmacy_market', label: 'Nhà Thuốc & Bến Xe', x: 1045, width: 175, kind: 'life', desc: 'Mua thuốc cảm, băng gạc và đồ ăn khô dự trữ.' }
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

  global.HanoiZones = {
    WORLD_W,
    WORLD_H,
    SIDEWALK_Y,
    ZONES,
    getZone,
    findNearbySpot
  };
})(typeof window !== 'undefined' ? window : globalThis);
