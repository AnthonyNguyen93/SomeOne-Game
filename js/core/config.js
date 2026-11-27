(function (global) {
  'use strict';

  const LODGING_TIERS = [
    {
      id: 0,
      name: 'Ngủ ngoài đường / Ghế đá',
      rentPerNight: 0,
      staminaRecover: 32,
      healthDelta: -14,
      moodDelta: -16,
      desc: 'Lạnh buốt và muỗi đốt, sức khỏe lẫn tinh thần giảm sút.'
    },
    {
      id: 1,
      name: 'Giường tầng xóm trọ ngõ nhỏ',
      rentPerNight: 35000,
      staminaRecover: 55,
      healthDelta: 2,
      moodDelta: -2,
      desc: 'Phòng chật bí nhưng có chỗ che mưa nắng qua đêm.'
    },
    {
      id: 2,
      name: 'Phòng trọ gác xép Phố Cổ',
      rentPerNight: 80000,
      staminaRecover: 75,
      healthDelta: 6,
      moodDelta: 6,
      desc: 'Riêng tư, thoáng mát, hồi phục thể lực và tinh thần tốt.'
    },
    {
      id: 3,
      name: 'Phòng khép kín tiện nghi',
      rentPerNight: 150000,
      staminaRecover: 95,
      healthDelta: 12,
      moodDelta: 14,
      desc: 'Giấc ngủ ngon lành giúp hồi phục gần như toàn bộ.'
    }
  ];

  const JOB_DEFS = {
    scrap: {
      id: 'scrap',
      tier: 1,
      name: 'Nhặt ve chai',
      hours: 4,
      staminaCost: 16,
      hungerCost: 10,
      basePay: 190000,
      skillKey: 'craft',
      skillGain: 2,
      req: {},
      risk: { type: 'injury', label: 'Đứt tay vì mảnh sành', healthDelta: -8, moodDelta: -6, payMult: 0.7 }
    },
    flyer: {
      id: 'flyer',
      tier: 1,
      name: 'Phát tờ rơi',
      hours: 4,
      staminaCost: 18,
      hungerCost: 10,
      basePay: 230000,
      skillKey: 'social',
      skillGain: 2,
      req: {},
      risk: { type: 'confiscated', label: 'Bị bảo vệ tịch thu tờ rơi', healthDelta: 0, moodDelta: -10, payMult: 0.5 }
    },
    parking: {
      id: 'parking',
      tier: 1,
      name: 'Trông xe máy',
      hours: 4,
      staminaCost: 20,
      hungerCost: 10,
      basePay: 260000,
      skillKey: 'social',
      skillGain: 2,
      secondarySkillKey: 'logistics',
      secondarySkillGain: 2,
      req: {},
      risk: { type: 'fine', label: 'Nhầm vé / trầy xe phải đền', fine: 90000, healthDelta: 0, moodDelta: -12, payMult: 0.6 }
    },
    mason: {
      id: 'mason',
      tier: 1,
      name: 'Phụ hồ công trường',
      hours: 4,
      staminaCost: 30,
      hungerCost: 14,
      basePay: 350000,
      skillKey: 'physical',
      skillGain: 3,
      req: { physical: 5, health: 40 },
      risk: { type: 'injury', label: 'Đổ gạch & đau lưng', fine: 60000, healthDelta: -12, moodDelta: -8, payMult: 0.65 }
    },
    waiter: {
      id: 'waiter',
      tier: 2,
      name: 'Bưng bê quán ăn',
      hours: 4,
      staminaCost: 22,
      hungerCost: 12,
      basePay: 400000,
      skillKey: 'social',
      skillGain: 3,
      req: { social: 12 },
      risk: { type: 'fine', label: 'Nhầm bàn / vỡ bát đền chủ', fine: 50000, repDelta: -3, moodDelta: -10, payMult: 0.65 }
    },
    barista: {
      id: 'barista',
      tier: 2,
      name: 'Pha chế Trà sữa – Cafe',
      hours: 4,
      staminaCost: 20,
      hungerCost: 10,
      basePay: 440000,
      skillKey: 'craft',
      skillGain: 3,
      req: { craft: 12, cert: 'barista' }, // passes if craft >= 12 OR cert === true
      reqMode: 'any',
      risk: { type: 'fine', label: 'Pha sai công thức bị trừ nguyên liệu', fine: 35000, moodDelta: -8, payMult: 0.7 }
    },
    shipper: {
      id: 'shipper',
      tier: 3,
      name: 'Chạy Shipper Phố Cổ',
      hours: 4,
      staminaCost: 24,
      hungerCost: 12,
      basePay: 560000,
      skillKey: 'logistics',
      skillGain: 3,
      req: { logistics: 15, bike: true, cert: 'delivery' },
      risk: { type: 'fine', label: 'Trễ đơn bị khách bom hàng', fine: 60000, repDelta: -4, moodDelta: -9, payMult: 0.6 }
    },
    mechanic: {
      id: 'mechanic',
      tier: 3,
      name: 'Thợ sửa xe máy',
      hours: 4,
      staminaCost: 24,
      hungerCost: 12,
      basePay: 640000,
      skillKey: 'craft',
      skillGain: 4,
      req: { craft: 22, cert: 'repair' },
      risk: { type: 'fine', label: 'Bắt sai bệnh hỏng phụ tùng', fine: 75000, moodDelta: -10, payMult: 0.65 }
    }
  };

  const CERTIFICATES = {
    barista: { id: 'barista', name: 'Chứng chỉ Pha chế cơ bản', cost: 150000, hours: 3, skillDelta: { craft: 6 } },
    delivery: { id: 'delivery', name: 'Đăng ký Shipper & Luật phố cổ', cost: 200000, hours: 3, skillDelta: { logistics: 6 } },
    repair: { id: 'repair', name: 'Bằng nghề Sửa xe máy', cost: 400000, hours: 4, skillDelta: { craft: 8 } }
  };

  const VEHICLE_DEFS = {
    none: { id: 'none', name: 'Đi bộ', rentPerNight: 0, buyCost: 0 },
    rented_bike: { id: 'rented_bike', name: 'Xe máy thuê ngày', rentPerNight: 60000, buyCost: 0 },
    owned_bike: { id: 'owned_bike', name: 'Xe Wave cũ chính chủ', rentPerNight: 0, buyCost: 3500000 }
  };

  const LOTTERY_CONFIG = {
    CUTOFF_HOUR: 18,
    DRAW_HOUR: 19,
    LO_PRICE_PER_POINT: 23000,
    LO_PAYOUT_PER_HIT: 80000,
    LO_MAX_POINTS: 10,
    DE_MIN_STAKE: 10000,
    DE_MAX_STAKE: 200000,
    DE_PAYOUT_MULT: 70,
    TOTAL_PRIZES: 27
  };

  const NIGHTLIFE_SERVICES = {
    massage: {
      id: 'massage',
      name: 'Tẩm quất thư giãn',
      openHour: 18,
      cost: 180000,
      hours: 2,
      moodDelta: 32,
      staminaDelta: 10,
      hungerDelta: -6,
      repDelta: 0
    },
    karaoke: {
      id: 'karaoke',
      name: 'Karaoke & Quán rượu đêm',
      openHour: 18,
      cost: 350000,
      hours: 3,
      moodDelta: 55,
      staminaDelta: -15,
      hungerDelta: -8,
      repDelta: -3
    }
  };

  const BAU_CUA_MASCOTS = ['Bầu', 'Cua', 'Tôm', 'Cá', 'Gà', 'Nai'];

  const CORE_CONFIG = {
    MAX_DAYS: 30,
    START_HOUR: 6,
    END_HOUR: 24,
    START_MONEY: 350000,
    START_DEBT: 15000000,
    WEEKLY_MIN_PAYMENT: 2000000,
    WEEKLY_CHECK_DAYS: [7, 14, 21],
    OVERDUE_PENALTY_DEBT: 1000000,
    MAX_OVERDUE_STRIKES: 2,
    FAINT_HOSPITAL_FEE: 180000,
    HUNGER_DRAIN_PER_HOUR: 4.2,
    CLINIC_HEAL_COST: 90000,
    RING_TOSS_COST: 15000,
    SAVE_KEY: 'nobody_hanoi_save_v1',
    LODGING_TIERS,
    JOB_DEFS,
    CERTIFICATES,
    VEHICLE_DEFS,
    LOTTERY_CONFIG,
    NIGHTLIFE_SERVICES,
    BAU_CUA_MASCOTS
  };

  global.NobodyConfig = CORE_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
