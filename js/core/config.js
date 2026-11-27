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
    SAVE_KEY: 'nobody_hanoi_save_v1',
    LODGING_TIERS
  };

  global.NobodyConfig = CORE_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
