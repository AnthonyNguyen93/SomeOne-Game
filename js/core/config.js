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

  const OUTFIT_DEFS = {
    workwear: {
      id: 'workwear',
      name: 'Áo khoác lao động cũ',
      cost: 0,
      payBonusMult: 0,
      hygieneDrainMult: 1.0,
      moodOnBuy: 0,
      repOnBuy: 0,
      tint: null,
      desc: 'Bộ đồ sờn vai mang từ quê lên, bền bỉ cày cuốc bụi bặm.'
    },
    casual_polo: {
      id: 'casual_polo',
      name: 'Áo Polo xanh trắng gọn gàng',
      cost: 220000,
      payBonusMult: 0.1,
      hygieneDrainMult: 0.9,
      moodOnBuy: 6,
      repOnBuy: 4,
      tint: { r: 46, g: 92, b: 146, strength: 0.72 },
      desc: 'Lịch sự, sạch sẽ khi tiếp khách (+10% lương nghề dịch vụ & phát tờ rơi).'
    },
    street_jacket: {
      id: 'street_jacket',
      name: 'Áo Bomber Phố Cổ',
      cost: 480000,
      payBonusMult: 0.12,
      hygieneDrainMult: 0.85,
      moodOnBuy: 10,
      repOnBuy: 5,
      tint: { r: 128, g: 44, b: 54, strength: 0.74 },
      desc: 'Trẻ trung bụi bặm cực hợp phố cổ (+12% lương dịch vụ, tăng tinh thần dạo phố).'
    },
    vest_turnaround: {
      id: 'vest_turnaround',
      name: 'Bộ Vest Đổi Đời',
      cost: 1200000,
      payBonusMult: 0.18,
      hygieneDrainMult: 0.5,
      moodOnBuy: 16,
      repOnBuy: 10,
      tint: { r: 30, g: 35, b: 46, strength: 0.82 },
      desc: 'Đẳng cấp người thành đạt (+18% lương dịch vụ, giảm 50% bám bẩn khi làm việc).'
    }
  };

  const JOB_DEFS = {
    scrap: {
      id: 'scrap',
      tier: 1,
      name: 'Nhặt ve chai',
      hours: 2,
      staminaCost: 10,
      hungerCost: 6,
      hygieneCost: 10,
      basePay: 125000,
      skillKey: 'craft',
      skillGain: 2,
      secondarySkillKey: 'dexterity',
      secondarySkillGain: 2,
      req: {},
      risk: { type: 'injury', label: 'Đứt tay vì mảnh sành', healthDelta: -8, moodDelta: -6, payMult: 0.7 }
    },
    flyer: {
      id: 'flyer',
      tier: 1,
      name: 'Phát tờ rơi',
      hours: 3,
      staminaCost: 14,
      hungerCost: 8,
      hygieneCost: 6,
      basePay: 185000,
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
      staminaCost: 18,
      hungerCost: 10,
      hygieneCost: 8,
      basePay: 260000,
      skillKey: 'social',
      skillGain: 2,
      secondarySkillKey: 'logistics',
      secondarySkillGain: 2,
      extraSkillDelta: { intelligence: 1 },
      req: {},
      risk: { type: 'fine', label: 'Nhầm vé / trầy xe phải đền', fine: 90000, healthDelta: 0, moodDelta: -8, payMult: 0.6 }
    },
    mason: {
      id: 'mason',
      tier: 1,
      name: 'Phụ hồ công trường',
      hours: 5,
      staminaCost: 30,
      hungerCost: 16,
      hygieneCost: 22,
      basePay: 445000,
      skillKey: 'physical',
      skillGain: 3,
      req: { physical: 5, health: 40 },
      risk: { type: 'injury', label: 'Đổ gạch & đau lưng', fine: 55000, healthDelta: -12, moodDelta: -7, payMult: 0.7 }
    },
    waiter: {
      id: 'waiter',
      tier: 2,
      name: 'Bưng bê quán ăn',
      hours: 3,
      staminaCost: 18,
      hungerCost: 10,
      hygieneCost: 5,
      basePay: 330000,
      skillKey: 'social',
      skillGain: 3,
      req: { social: 12, hygiene: 55 },
      risk: { type: 'fine', label: 'Nhầm bàn / vỡ bát đền chủ', fine: 50000, repDelta: -3, moodDelta: -10, payMult: 0.65 }
    },
    barista: {
      id: 'barista',
      tier: 2,
      name: 'Pha chế Trà sữa – Cafe',
      hours: 4,
      staminaCost: 20,
      hungerCost: 10,
      hygieneCost: 5,
      basePay: 450000,
      skillKey: 'craft',
      skillGain: 3,
      secondarySkillKey: 'dexterity',
      secondarySkillGain: 2,
      req: { craft: 12, cert: 'barista', hygiene: 55 }, // passes if (craft >= 12 OR cert) AND hygiene >= 55
      reqMode: 'any',
      risk: { type: 'fine', label: 'Pha sai công thức bị trừ nguyên liệu', fine: 35000, moodDelta: -8, payMult: 0.7 }
    },
    shipper: {
      id: 'shipper',
      tier: 3,
      name: 'Chạy Shipper Phố Cổ',
      hours: 5,
      staminaCost: 30,
      hungerCost: 14,
      hygieneCost: 11,
      basePay: 490000,
      skillKey: 'logistics',
      skillGain: 3,
      req: { logistics: 15, bike: true, cert: 'delivery' },
      risk: { type: 'fine', label: 'Trễ đơn bị khách bom hàng', fine: 85000, repDelta: -4, moodDelta: -10, payMult: 0.55 }
    },
    mechanic: {
      id: 'mechanic',
      tier: 3,
      name: 'Thợ sửa xe máy',
      hours: 5,
      staminaCost: 28,
      hungerCost: 14,
      hygieneCost: 18,
      basePay: 760000,
      skillKey: 'craft',
      skillGain: 4,
      secondarySkillKey: 'dexterity',
      secondarySkillGain: 2,
      extraSkillDelta: { intelligence: 2 },
      req: { craft: 22, cert: 'repair' },
      risk: { type: 'fine', label: 'Bắt sai bệnh hỏng phụ tùng', fine: 75000, moodDelta: -10, payMult: 0.65 }
    }
  };

  const CERTIFICATES = {
    barista: { id: 'barista', name: 'Chứng chỉ Pha chế cơ bản', cost: 150000, hours: 3, skillDelta: { craft: 6, dexterity: 2, intelligence: 1 } },
    delivery: { id: 'delivery', name: 'Đăng ký Shipper & Luật phố cổ', cost: 350000, hours: 3, skillDelta: { logistics: 6, intelligence: 2 } },
    repair: { id: 'repair', name: 'Bằng nghề Sửa xe máy', cost: 400000, hours: 4, skillDelta: { craft: 8, dexterity: 2, intelligence: 2 } }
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

  const QUEST_DEFS = {
    chu_hung_trust: {
      id: 'chu_hung_trust',
      npcId: 'chu_hung',
      title: 'Chữ Tín Đầu Phố',
      desc: 'Trả được ít nhất 1.000.000đ tiền nợ và đạt Uy tín >= 14 để chứng minh chí làm ăn.',
      rewardText: '+150.000đ lì xì mở hàng • +12 Tinh thần • +3 Uy tín',
      reward: { moneyDelta: 150000, moodDelta: 12, reputationDelta: 3 }
    },
    chi_hoa_kitchen: {
      id: 'chi_hoa_kitchen',
      npcId: 'chi_hoa',
      title: 'Phụ Quán Giờ Cao Điểm',
      desc: 'Ăn mặc chỉnh tề, tắm giặt sạch sẽ và hoàn thành 1 ca Bưng bê hoặc Pha chế không sự cố.',
      rewardText: '+200.000đ thưởng • +35 Độ no • +10 Tinh thần • +3 Giao tiếp',
      reward: { moneyDelta: 200000, hungerDelta: 35, moodDelta: 10, skillDelta: { social: 3 } }
    },
    anh_tuan_wheel: {
      id: 'anh_tuan_wheel',
      npcId: 'anh_tuan',
      title: 'Tay Lái 36 Phố Phường',
      desc: 'Mở khóa nghề Shipper và hoàn thành 1 chuyến Chạy Shipper Phố Cổ đúng hẹn.',
      rewardText: '+300.000đ thưởng • +5 Uy tín • +3 Khéo léo',
      reward: { moneyDelta: 300000, reputationDelta: 5, skillDelta: { dexterity: 3 } }
    }
  };

  const CORE_CONFIG = {
    MAX_DAYS: 30,
    HIGH_TIER_PAY_MULT_CAP: 1.4,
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
    EARLY_CLINIC_HEAL_COST: 55000,
    CLINIC_HEAL_COST: 90000,
    RING_TOSS_COST: 15000,
    SAVE_KEY: 'nobody_hanoi_save_v1',
    LODGING_TIERS,
    OUTFIT_DEFS,
    JOB_DEFS,
    CERTIFICATES,
    VEHICLE_DEFS,
    LOTTERY_CONFIG,
    NIGHTLIFE_SERVICES,
    BAU_CUA_MASCOTS,
    QUEST_DEFS
  };

  global.NobodyConfig = CORE_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
