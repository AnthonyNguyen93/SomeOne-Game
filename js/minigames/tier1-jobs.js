(function (global) {
  'use strict';
  const gameNow = () => global.NobodyMobileOrientation?.now?.() ?? performance.now();

  const TIER1_JOBS = ['scrap', 'flyer', 'parking', 'mason'];

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  /**
   * Pure outcome evaluator for Tier-1 job minigames (unit-testable in Node).
   * Returns { performanceRatio, triggeredRisk, gradeLabel, detail }.
   */
  function computeJobOutcome(jobId, metrics = {}) {
    if (jobId === 'scrap') {
      const collected = Math.max(0, metrics.collected || 0);
      const hazardsHit = Math.max(0, metrics.hazardsHit || 0);
      const score = Math.max(0, metrics.score || collected * 12);
      const ratio = clamp(0.68 + (score / 180) * 0.62, 0.65, 1.3);
      const triggeredRisk = hazardsHit > 0;
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk,
        gradeLabel: triggeredRisk ? 'Bị đứt tay vì mảnh sành!' : (ratio >= 1.12 ? 'Thu gom cực nhanh' : 'Đạt chỉ tiêu'),
        detail: `Nhặt được ${collected} món ve chai${hazardsHit > 0 ? `, chạm nhầm ${hazardsHit} vật sắc nhọn` : ', an toàn tuyệt đối'}.`
      };
    }

    if (jobId === 'flyer') {
      const handed = Math.max(0, metrics.handed || 0);
      const target = Math.max(1, metrics.target || 10);
      const annoyed = Math.max(0, metrics.annoyed || 0);
      const caughtByGuard = Boolean(metrics.caughtByGuard);
      const rawRatio = 0.68 + (handed / target) * 0.56 - annoyed * 0.05;
      const ratio = clamp(rawRatio, 0.6, 1.3);
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk: caughtByGuard,
        gradeLabel: caughtByGuard ? 'Bị bảo vệ tịch thu tờ rơi!' : (handed >= target ? 'Phát sạch sành sanh' : 'Hoàn thành ca phát'),
        detail: `Phát được ${handed}/${target} tờ${annoyed > 0 ? `, làm phiền ${annoyed} người vội` : ''}${caughtByGuard ? ', bị bảo vệ bắt gặp' : ''}.`
      };
    }

    if (jobId === 'parking') {
      const direct = Math.max(0, metrics.direct ?? metrics.correct ?? 0);
      const checked = Math.max(0, metrics.checked || 0);
      const timedOut = Math.max(0, metrics.timedOut || 0);
      const damaged = Math.max(0, metrics.damaged ?? metrics.mistakes ?? 0);
      const correct = direct + checked;
      const total = Math.max(1, metrics.total || 3);
      const speedBonus = Math.min(0.18, Math.max(0, metrics.avgTimeLeft || 0) * 0.03) * direct / total;
      const ratio = clamp(0.55 + correct / total * 0.57 + speedBonus, 0.3, 1.3);
      const parking = { direct, checked, timedOut, damaged, total };
      return {
        performanceRatio: Number(ratio.toFixed(2)), triggeredRisk: damaged > 0, parking,
        gradeLabel: damaged ? 'Giao nhầm làm trầy xe — có tiền đền' : (timedOut ? 'Khách bỏ lượt — giảm công, không đền xe' : 'Đối chiếu đủ, trả xe an toàn'),
        detail: `Đúng trực tiếp ${direct} · Tra sổ rồi đúng ${checked} · Khách bỏ lượt ${timedOut} · Giao nhầm gây trầy xe ${damaged}. Tra sổ mất thưởng tốc độ lượt đó; chỉ thiệt hại thật mới đền ${global.NobodyFormatVND(global.NobodyConfig?.JOB_DEFS.parking.risk.fine || 90000)}/ca.`
      };
    }

    if (jobId === 'mason') {
      const roundsDone = Math.max(0, metrics.roundsDone || 0);
      const totalRounds = Math.max(1, metrics.totalRounds || 3);
      const drops = Math.max(0, metrics.drops || 0);
      const qualitySum = Math.max(0, metrics.qualitySum || 0); // 0..totalRounds
      const ratio = clamp(0.72 + (qualitySum / totalRounds) * 0.55, 0.6, 1.3);
      const triggeredRisk = drops > 0;
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk,
        gradeLabel: triggeredRisk ? 'Đổ chồng gạch & đau lưng!' : 'Thợ chính khen chắc tay',
        detail: `Hoàn thành ${roundsDone}/${totalRounds} lượt vác gạch${drops > 0 ? `, đánh rơi ${drops} lần` : ', giữ thăng bằng chuẩn'}.`
      };
    }

    return {
      performanceRatio: 1.0,
      triggeredRisk: false,
      gradeLabel: 'Hoàn thành ca',
      detail: ''
    };
  }

  function isTier1Job(jobId) {
    return TIER1_JOBS.includes(jobId);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /**
   * 1. NHẶT VE CHAI (Scrap Sorting - 18s)
   */
  function mountScrapGame(container, finish) {
    const GOOD_ITEMS = [
      { icon: '📦', name: 'Bìa carton', pts: 12 },
      { icon: '🥫', name: 'Lon nhôm', pts: 16 },
      { icon: '🧴', name: 'Chai nhựa', pts: 11 },
      { icon: '🔌', name: 'Dây đồng', pts: 24 }
    ];
    const HAZARDS = [
      { icon: '🔪', name: 'Mảnh kính vỡ' },
      { icon: '💉', name: 'Kim tiêm cũ' }
    ];

    let timeLeft = 18;
    let score = 0;
    let collected = 0;
    let hazardsHit = 0;
    let ended = false;

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const timerEl = el('span', 'mg-pill', `⏱ ${timeLeft}s`);
    const scoreEl = el('span', 'mg-pill gold', '📦 Đã nhặt: 0 (0đ)');
    const riskEl = el('span', 'mg-pill danger hidden', '🤕 Đứt tay!');
    head.append(timerEl, scoreEl, riskEl);

    const tip = el('p', 'mg-tip', 'Bấm nhặt nhanh Bìa, Lon, Chai nhựa, Dây đồng. TUYỆT ĐỐI tránh Mảnh kính & Kim tiêm!');
    const board = el('div', 'mg-scrap-grid');
    const feedback = el('div', 'mg-feedback', 'Sẵn sàng bới đống phế liệu đầu ngõ...');

    wrap.append(head, tip, board, feedback);
    container.appendChild(wrap);

    const slots = [];
    for (let i = 0; i < 9; i++) {
      const btn = el('button', 'mg-scrap-slot empty');
      btn.type = 'button';
      btn.dataset.slotIdx = String(i);
      slots.push({ btn, item: null, ttl: 0 });
      board.appendChild(btn);

      btn.addEventListener('click', () => {
        if (ended) return;
        const slot = slots[i];
        if (!slot.item) return;
        const picked = slot.item;
        clearSlot(slot);

        if (picked.isHazard) {
          hazardsHit++;
          riskEl.classList.remove('hidden');
          feedback.className = 'mg-feedback danger';
          feedback.textContent = `Á! Bấm nhầm ${picked.name} — Đứt tay (-8 Sức khỏe, giảm 30% công)!`;
          btn.classList.add('flash-danger');
          setTimeout(() => btn.classList.remove('flash-danger'), 320);
        } else {
          collected++;
          score += picked.pts;
          scoreEl.textContent = `📦 Đã nhặt: ${collected} (+${score}đ)`;
          feedback.className = 'mg-feedback good';
          feedback.textContent = `+${picked.pts}đ: Nhặt gọn ${picked.name}!`;
        }

        if (collected >= 14) {
          endGame();
        }
      });
    }

    function clearSlot(slot) {
      slot.item = null;
      slot.ttl = 0;
      slot.btn.className = 'mg-scrap-slot empty';
      slot.btn.innerHTML = '';
    }

    function spawnItem(forceHazard = false) {
      const empties = slots.filter((s) => !s.item);
      if (empties.length === 0) return;
      const target = empties[Math.floor(Math.random() * empties.length)];
      const isHazard = forceHazard || Math.random() < 0.27;
      const data = isHazard
        ? HAZARDS[Math.floor(Math.random() * HAZARDS.length)]
        : GOOD_ITEMS[Math.floor(Math.random() * GOOD_ITEMS.length)];

      target.item = { ...data, isHazard };
      target.ttl = isHazard ? 3.2 : 3.8;
      target.btn.className = `mg-scrap-slot ${isHazard ? 'hazard' : 'good'}`;
      target.btn.innerHTML = `<span class="mg-ico">${data.icon}</span><span class="mg-lbl">${data.name}</span>`;
    }

    // Initial items
    spawnItem(false);
    spawnItem(false);
    spawnItem(true);
    spawnItem(false);

    const tickMs = 200;
    let spawnAcc = 0;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended) return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;

      for (const s of slots) {
        if (s.item) {
          s.ttl -= tickMs / 1000;
          if (s.ttl <= 0) clearSlot(s);
        }
      }

      spawnAcc += tickMs;
      if (spawnAcc >= 620) {
        spawnAcc = 0;
        spawnItem(false);
      }

      if (timeLeft <= 0) {
        endGame();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      finish(computeJobOutcome('scrap', { collected, hazardsHit, score }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
    };
  }

  /**
   * 2. PHÁT TỜ RƠI (Flyer Handout - 20s)
   */
  function mountFlyerGame(container, finish) {
    const TARGET = 10;
    const TYPES = [
      { kind: 'receptive', icon: '🧑', label: 'Sinh viên', hint: 'Thân thiện', cls: 'receptive' },
      { kind: 'receptive', icon: '👩', label: 'Cô nội trợ', hint: 'Chịu nhận', cls: 'receptive' },
      { kind: 'receptive', icon: '👨', label: 'Khách chờ đèn', hint: 'Đang rảnh', cls: 'receptive' },
      { kind: 'busy', icon: '😤', label: 'Người vội', hint: 'Đang cáu!', cls: 'busy' },
      { kind: 'guard', icon: '👮', label: 'Bảo vệ', hint: 'CẤM PHÁT!', cls: 'guard' }
    ];

    let timeLeft = 20;
    let handed = 0;
    let annoyed = 0;
    let caughtByGuard = false;
    let ended = false;

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const timerEl = el('span', 'mg-pill', `⏱ ${timeLeft}s`);
    const countEl = el('span', 'mg-pill gold', `📄 Đã phát: 0/${TARGET}`);
    const guardEl = el('span', 'mg-pill', '👮 Bảo vệ: Chưa để ý');
    head.append(timerEl, countEl, guardEl);

    const tip = el('p', 'mg-tip', 'Bấm phát cho người thân thiện/đang rảnh. Tránh 😤 Người vội và né 👮 Bảo vệ (bị bắt = thu tờ rơi, -50% công)!');
    const street = el('div', 'mg-flyer-lanes');
    const feedback = el('div', 'mg-feedback', 'Đứng góc ngã tư chờ người qua đường...');

    wrap.append(head, tip, street, feedback);
    container.appendChild(wrap);

    const cards = [];
    for (let i = 0; i < 6; i++) {
      const btn = el('button', 'mg-ped-card empty');
      btn.type = 'button';
      cards.push({ btn, ped: null, ttl: 0 });
      street.appendChild(btn);

      btn.addEventListener('click', () => {
        if (ended) return;
        const slot = cards[i];
        if (!slot.ped) return;
        const p = slot.ped;
        clearCard(slot);

        if (p.kind === 'guard') {
          caughtByGuard = true;
          guardEl.className = 'mg-pill danger';
          guardEl.textContent = '👮 BỊ TỊCH THU!';
          feedback.className = 'mg-feedback danger';
          feedback.textContent = 'Thôi xong! Đưa nhầm vào tay Bảo vệ — bị tịch thu hết tờ rơi (-50% lương, -10 Tinh thần)!';
          endGame();
        } else if (p.kind === 'busy') {
          annoyed++;
          feedback.className = 'mg-feedback warn';
          feedback.textContent = '"Đang vội lắm, đi chỗ khác!" — Bị gắt làm mất nhịp.';
        } else {
          // If a guard is currently watching right next to them (any guard card active with warning)
          const activeGuard = cards.some((c) => c.ped && c.ped.kind === 'guard' && c.ped.watching);
          if (activeGuard) {
            caughtByGuard = true;
            guardEl.className = 'mg-pill danger';
            guardEl.textContent = '👮 BỊ TÓM!';
            feedback.className = 'mg-feedback danger';
            feedback.textContent = 'Bảo vệ đang nhìn chằm chằm mà vẫn phát! Bị đuổi khỏi sảnh (-50% lương)!';
            endGame();
            return;
          }
          handed++;
          countEl.textContent = `📄 Đã phát: ${handed}/${TARGET}`;
          feedback.className = 'mg-feedback good';
          feedback.textContent = `Đã dúi gọn 1 tờ cho ${p.label}!`;
          if (handed >= TARGET) {
            endGame();
          }
        }
      });
    }

    function clearCard(slot) {
      slot.ped = null;
      slot.ttl = 0;
      slot.btn.className = 'mg-ped-card empty';
      slot.btn.innerHTML = '';
    }

    function spawnPed() {
      const empties = cards.filter((c) => !c.ped);
      if (empties.length === 0) return;
      const slot = empties[Math.floor(Math.random() * empties.length)];
      const hasGuard = cards.some((c) => c.ped && c.ped.kind === 'guard');
      const r = Math.random();
      let tmpl;
      if (!hasGuard && r < 0.22) {
        tmpl = TYPES[4];
      } else if (r < 0.44) {
        tmpl = TYPES[3];
      } else {
        tmpl = TYPES[Math.floor(Math.random() * 3)];
      }
      const watching = tmpl.kind === 'guard';
      slot.ped = { ...tmpl, watching };
      slot.ttl = tmpl.kind === 'busy' ? 2.1 : (tmpl.kind === 'guard' ? 2.6 : 3.4);
      slot.btn.className = `mg-ped-card ${tmpl.cls}`;
      slot.btn.innerHTML = `<span class="mg-ico">${tmpl.icon}</span><strong>${tmpl.label}</strong><small>${tmpl.hint}</small>`;

      updateGuardBanner();
    }

    function updateGuardBanner() {
      const watching = cards.some((c) => c.ped && c.ped.kind === 'guard');
      if (caughtByGuard) return;
      if (watching) {
        guardEl.className = 'mg-pill warn';
        guardEl.textContent = '👮 Bảo vệ ĐANG NHÌN! Khoan phát!';
      } else {
        guardEl.className = 'mg-pill';
        guardEl.textContent = '👮 Bảo vệ đi khuất';
      }
    }

    spawnPed();
    spawnPed();
    spawnPed();

    const tickMs = 200;
    let spawnAcc = 0;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended) return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;

      let changed = false;
      for (const c of cards) {
        if (c.ped) {
          c.ttl -= tickMs / 1000;
          if (c.ttl <= 0) {
            clearCard(c);
            changed = true;
          }
        }
      }
      if (changed) updateGuardBanner();

      spawnAcc += tickMs;
      if (spawnAcc >= 650) {
        spawnAcc = 0;
        spawnPed();
      }

      if (timeLeft <= 0) {
        endGame();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      finish(computeJobOutcome('flyer', { handed, target: TARGET, annoyed, caughtByGuard }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
    };
  }

  /**
   * 3. TRÔNG XE MÁY (Motorbike Parking Memory & Return - with optional first-time practice)
   */
  function mountParkingGame(container, finish, callbacks = {}) {
    const sim = callbacks.sim || null;
    const needPractice = Boolean(!callbacks.skipPractice && sim && !sim.flags?.parkingPracticeDone);
    if (needPractice) {
      return mountParkingPractice(container, finish, callbacks);
    }
    return mountParkingRealShift(container, finish, callbacks);
  }

  function mountParkingPractice(container, finish, callbacks = {}) {
    let cleanupReal = null;
    const sampleBike = { model: 'Wave Đỏ', color: '#b5332a', icon: '🏍️', plate: '29B1-284.19', ticket: 28 };
    let paired = false;

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const phaseEl = el('span', 'mg-pill gold', '🎯 Lượt tập làm quen (0đ · 0h)');
    const timerEl = el('span', 'mg-pill', '⏱ Không đếm giờ');
    head.append(phaseEl, timerEl);

    const promptBox = el(
      'div',
      'mg-parking-prompt',
      `Khách đưa thẻ <strong>Vé phấn #${sampleBike.ticket}</strong> <span style="color:#ffe5a8">(Gợi ý: Nhìn số vé #${sampleBike.ticket} khớp với biển ${sampleBike.plate})</span>`
    );
    promptBox.innerHTML = `Khách đưa thẻ <strong>Vé phấn #${sampleBike.ticket}</strong><br><small style="color:#ffe5a8">💡 Gợi ý trực quan: Đối chiếu số <b>#${sampleBike.ticket}</b> ngay trên thẻ xe và biển số bên dưới để ghép 1 cặp.</small>`;

    const grid = el('div', 'mg-parking-grid');
    const feedback = el('div', 'mg-feedback', 'Bấm vào chiếc xe khớp với Vé phấn #28 để thử trả xe (hoặc Bỏ qua nếu đã quen tay).');
    const actionRow = el('div', 'mg-actions');

    const retryBtn = el('button', 'btn hidden', '🔄 Tập lại lượt này');
    const startRealBtn = el('button', 'btn primary', '✅ Đã hiểu — Bắt đầu ca thật ▶');
    const skipBtn = el('button', 'btn', '⏭️ Bỏ qua vào ca thật');
    retryBtn.type = 'button';
    startRealBtn.type = 'button';
    skipBtn.type = 'button';

    function renderPracticeCard() {
      grid.innerHTML = '';
      const card = el('button', 'mg-bike-card');
      card.type = 'button';
      card.style.borderColor = paired ? '#45b874' : '#e5b869';
      card.innerHTML = `
        <div class="mg-bike-badge" style="background:${sampleBike.color}">${sampleBike.icon} ${sampleBike.model}</div>
        <div class="mg-bike-plate">${sampleBike.plate}</div>
        <div class="mg-bike-ticket">Vé phấn: #${sampleBike.ticket} · 👈 Khớp thẻ #${sampleBike.ticket}!</div>
      `;
      card.addEventListener('click', () => {
        paired = true;
        feedback.className = 'mg-feedback good';
        feedback.textContent = 'Chuẩn rồi! Vào ca thật sẽ có 4 chiếc xe để bạn đọc bãi xe không giới hạn giờ, bấm Đã nhớ xong rồi trả đúng xe cho 3 khách.';
        retryBtn.classList.remove('hidden');
        renderPracticeCard();
      });
      grid.appendChild(card);
      global.NobodyJobArt?.decorateParking(grid);
    }

    function launchReal() {
      if (cleanupReal) return;
      if (callbacks.sim?.flags) {
        callbacks.sim.flags.parkingPracticeDone = true;
        if (typeof callbacks.sim.saveToStorage === 'function') {
          callbacks.sim.saveToStorage();
        }
      }
      container.innerHTML = '';
      cleanupReal = mountParkingRealShift(container, finish, callbacks);
    }

    retryBtn.addEventListener('click', () => {
      paired = false;
      feedback.className = 'mg-feedback';
      feedback.textContent = 'Thử bấm chọn lại cặp Vé phấn #28 — Wave Đỏ nhé!';
      retryBtn.classList.add('hidden');
      renderPracticeCard();
    });
    startRealBtn.addEventListener('click', launchReal);
    skipBtn.addEventListener('click', launchReal);

    actionRow.append(retryBtn, startRealBtn, skipBtn);
    wrap.append(head, promptBox, grid, feedback, actionRow);
    container.appendChild(wrap);
    renderPracticeCard();

    return () => {
      if (cleanupReal) cleanupReal();
    };
  }

  function mountParkingRealShift(container, finish, callbacks = {}) {
    const pickupBudget = callbacks.sim?.activeShift?.conditions?.rain ? 10 : 12;
    const saved = callbacks.sim?.activeShift?.progress?.kind === 'parking-v2' ? callbacks.sim.activeShift.progress : null;
    const MODELS = [
      { model: 'Wave Đỏ', color: '#b5332a', icon: '🏍️' },
      { model: 'Dream Nâu', color: '#6b4228', icon: '🛵' },
      { model: 'Vision Trắng', color: '#9ca8b8', icon: '🛵' },
      { model: 'Lead Xanh', color: '#2b5f7a', icon: '🛵' }
    ];

    // Pick 4 distinct bikes, test 3 pickups
    const bikes = [];
    const usedPlates = new Set();
    const usedTickets = new Set();
    for (let i = 0; i < 4; i++) {
      const m = MODELS[i];
      let plate;
      do {
        plate = `29B1-${100 + Math.floor(Math.random() * 899)}.${10 + Math.floor(Math.random() * 89)}`;
      } while (usedPlates.has(plate));
      usedPlates.add(plate);

      let ticket;
      do {
        ticket = 10 + Math.floor(Math.random() * 89);
      } while (usedTickets.has(ticket));
      usedTickets.add(ticket);

      bikes.push({ id: i, model: m.model, color: m.color, icon: m.icon, plate, ticket });
    }

    if (saved) bikes.splice(0, bikes.length, ...saved.bikes);
    // Shuffle pickup order for 3 guests
    const pickupQueue = [...bikes].sort(() => Math.random() - 0.5).slice(0, 3);

    if (saved) pickupQueue.splice(0, pickupQueue.length, ...saved.queue.map(id => bikes.find(b => b.id === id)));
    let phase = saved?.phase || 'memorize'; // memorize | read | pickup | handoff
    let roundIdx = saved?.roundIdx ?? 0;
    let timeLeft = saved?.timeLeft ?? 7.0;
    let correct = saved?.correct ?? 0;
    let mistakes = saved?.mistakes ?? 0;
    let checked = saved?.checked ?? 0;
    let direct = saved?.direct ?? 0;
    let timedOut = saved?.timedOut ?? 0;
    let lookedUp = saved?.lookedUp ?? false;
    let timeLeftSum = saved?.timeLeftSum ?? 0;
    let ended = false;
    function saveProgress() {
      if (ended || !callbacks.sim?.activeShift) return;
      callbacks.sim.activeShift.progress = { kind: 'parking-v2', bikes, queue: pickupQueue.map(b => b.id), phase, roundIdx, timeLeft, correct, mistakes, checked, direct, timedOut, lookedUp, timeLeftSum };
      callbacks.sim.saveToStorage();
    }

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const phaseEl = el('span', 'mg-pill gold', '📝 Pha 1: Ghi nhớ vé phấn');
    const timerEl = el('span', 'mg-pill', 'Đọc bãi xe — không đếm giờ');
    const scoreEl = el('span', 'mg-pill', 'Trả xe: 0/3');
    head.append(phaseEl, timerEl, scoreEl);

    const promptBox = el('div', 'mg-parking-prompt');
    const grid = el('div', 'mg-parking-grid');
    const feedback = el('div', 'mg-feedback', 'Ghi nhớ số vé phấn (hoặc biển số) của 4 chiếc xe đang gửi!');
    const actionRow = el('div', 'mg-actions');
    const readyBtn = el('button', 'btn primary', 'Đã nhớ xong — Mở cửa trả xe ▶');
    readyBtn.type = 'button';
    const lookupBtn = el('button', 'btn hidden', 'Tra sổ vé — khách đợi, mất thưởng tốc độ lượt này');
    const peekBtn = el('button', 'btn hidden', `Nhìn nhanh biển số — giữ thưởng, bắt đầu ${pickupBudget} giây`);
    lookupBtn.type = peekBtn.type = 'button';
    actionRow.append(readyBtn, peekBtn, lookupBtn);
    lookupBtn.addEventListener('click', () => {
      if (ended || !['pickup', 'read'].includes(phase)) return;
      lookedUp = true;
      phase = 'read';
      timerEl.textContent = '⏸ Đọc sổ — không đếm giờ';
      renderGrid(false);
      promptBox.textContent = `Sổ: Vé #${pickupQueue[roundIdx].ticket} — ${pickupQueue[roundIdx].plate}. Đọc xong bấm Tiếp tục; đồng hồ đang dừng.`;
      peekBtn.textContent = `Đã đối chiếu — Tiếp tục trả xe (${pickupBudget} giây, không thưởng tốc độ)`;
      peekBtn.classList.remove('hidden'); lookupBtn.classList.add('hidden'); saveProgress();
    });
    peekBtn.addEventListener('click', () => {
      if (ended || phase !== 'read') return;
      phase = 'pickup'; timeLeft = pickupBudget; timerEl.textContent = `⏱ ${pickupBudget}s`;
      peekBtn.classList.add('hidden'); lookupBtn.classList.remove('hidden');
      promptBox.textContent = `Khách ${roundIdx + 1}/3: vé ${roundIdx === 1 ? 'mờ — biển ' + pickupQueue[roundIdx].plate : '#' + pickupQueue[roundIdx].ticket}`;
      renderGrid( !lookedUp ); saveProgress();
    });

    wrap.append(head, promptBox, grid, feedback, actionRow);
    container.appendChild(wrap);

    function renderGrid(hideTicket) {
      grid.innerHTML = '';
      for (const b of bikes) {
        const card = el('button', 'mg-bike-card');
        card.type = 'button';
        card.disabled = phase === 'memorize';
        card.innerHTML = `
          <div class="mg-bike-badge" style="background:${b.color}">${b.icon} ${b.model}</div>
          <div class="mg-bike-plate">${b.plate}</div>
          <div class="mg-bike-ticket">${hideTicket ? 'Vé phấn: ???' : `Vé phấn: #${b.ticket}`}</div>
        `;
        if (phase === 'pickup') {
          card.addEventListener('click', () => handlePick(b));
        }
        grid.appendChild(card);
      }
      global.NobodyJobArt?.decorateParking(grid);
    }

    function startPickupPhase() {
      if (phase !== 'memorize' || ended) return;
      phase = 'pickup';
      readyBtn.classList.add('hidden');
      phaseEl.textContent = '🔑 Pha 2: Giờ tan tầm trả xe';
      feedback.textContent = 'Chọn đúng xe theo vé hoặc tra sổ khi cần.';
      nextCustomer();
    }

    function nextCustomer(restoring = false) {
      if (roundIdx >= pickupQueue.length) {
        endGame();
        return;
      }
      feedback.className = 'mg-feedback';
      feedback.textContent = 'Lượt khách mới: đọc vé, chọn xe rồi chọn lối dắt an toàn.';
      peekBtn.classList.add('hidden');
      phase = 'pickup';
      timeLeft = restoring ? Math.max(0, saved.timeLeft) : pickupBudget;
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;
      if (!restoring) lookedUp = false;
      lookupBtn.classList.remove('hidden');
      const guest = pickupQueue[roundIdx];
      // Alternate asking by ticket number or by model+ticket so memory really matters!
      const askByTicketOnly = roundIdx % 2 === 0;
      promptBox.innerHTML = askByTicketOnly
        ? `Khách ${roundIdx + 1}/3 đưa thẻ: <strong>"Em ơi lấy giúp anh xe Vé phấn #${guest.ticket}!"</strong>`
        : `Khách ${roundIdx + 1}/3 hỏi: <strong>"Cho chị lấy xe Vé phấn #${guest.ticket} (${guest.model})!"</strong>`;
      if (roundIdx === 1) {
        phase = 'read';
        timerEl.textContent = '⏸ Đọc vé mờ — không đếm giờ';
        promptBox.textContent = `${pickupBudget === 10 ? 'Vé phấn bị mưa nhòe.' : 'Số trên vé phấn đã mờ.'} Khách nhớ đầy đủ biển ${guest.plate}. Đối chiếu biển trên xe; chưa đếm giờ để bạn đọc.`;
        peekBtn.textContent = `Nhìn nhanh biển số — giữ thưởng, bắt đầu ${pickupBudget} giây`;
        peekBtn.classList.remove('hidden');
      }
      renderGrid(!lookedUp); saveProgress();
    }

    function handlePick(pickedBike) {
      if (ended || phase !== 'pickup') return;
      phase = 'handoff';
      grid.querySelectorAll('button').forEach(b => { b.disabled = true; });
      timerEl.textContent = '⏸ Xem lối dắt — không đếm giờ';
      lookupBtn.classList.add('hidden');
      promptBox.textContent = `Đã chọn ${pickedBike.model} (${pickedBike.plate}). Kiểm tra lối dắt: đụng xe chắn lối sẽ gây trầy và tiền đền. Có thể quay lại đối chiếu.`;
      const lanes = el('div', 'work-parking-lanes'); actionRow.appendChild(lanes);
      const blocked = (pickupQueue[roundIdx].ticket + roundIdx) % 3;
      ['Trái', 'Giữa', 'Phải'].forEach((label, i) => {
        const lane = el('button', 'btn work-parking-lane', `Lối ${label}`);
        lane.type = 'button';
        lane.dataset.blocked = String(i === blocked);
        lane.setAttribute('aria-description', i === blocked ? 'Một xe đỗ ngang vạch' : 'Vạch dắt xe');
        const path = el('span', 'parking-path');
        path.setAttribute('aria-hidden', 'true');
        if (i === blocked) {
          const obstacle = global.NobodyJobArt?.prop(13, '') || el('span', '', '🛵');
          path.append(obstacle);
        }
        lane.prepend(path);
        lane.onclick = () => { if (ended || phase !== 'handoff') return; lanes.remove(); finishPick(pickedBike, i === blocked); };
        lanes.appendChild(lane);
      });
      const back = el('button', 'btn', 'Quay lại đối chiếu (mất thưởng tốc độ lượt này)'); back.type = 'button';
      back.onclick = () => { if (ended || phase !== 'handoff') return; lanes.remove(); phase = 'pickup'; lookedUp = true; renderGrid(false); lookupBtn.classList.remove('hidden'); saveProgress(); };
      lanes.appendChild(back); saveProgress();
    }

    function finishPick(pickedBike, blockedLane) {
      timeLeft = Math.max(0, timeLeft - 2);
      const expected = pickupQueue[roundIdx];
      if (pickedBike.id === expected.id && !blockedLane) {
        correct++;
        if (lookedUp) checked++;
        else { direct++; timeLeftSum += Math.min(6, timeLeft / 2); }
        feedback.className = 'mg-feedback good';
        feedback.textContent = `Chuẩn! Đã trả đúng ${expected.model} (${expected.plate}) cho khách Vé #${expected.ticket}.`;
      } else {
        mistakes++;
        feedback.className = 'mg-feedback danger';
        feedback.textContent = blockedLane ? 'Dắt vào xe chắn lối làm trầy xe: có thiệt hại thật, ca có tiền đền.' : `Dắt nhầm xe Vé #${pickedBike.ticket}, va quệt lúc giao nhầm: có tiền đền.`;
      }
      scoreEl.textContent = `Trả xe: ${correct}/3`;
      roundIdx++;
      nextCustomer();
    }

    readyBtn.addEventListener('click', startPickupPhase);

    promptBox.innerHTML = '<strong>Khách gửi xe:</strong> Nhớ vé và biển. Khi trả, chọn đúng xe rồi chọn lối dắt không bị chắn.';
    if (saved && phase !== 'memorize') { readyBtn.classList.add('hidden'); nextCustomer(true); } else renderGrid(false);
    saveProgress();

    const tickMs = 200;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended || ['memorize', 'read', 'handoff'].includes(phase)) return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`; saveProgress();

      if (phase === 'memorize' && timeLeft <= 0) {
        startPickupPhase();
      } else if (phase === 'pickup' && timeLeft <= 0) {
        timedOut++;
        feedback.className = 'mg-feedback warn';
        feedback.textContent = 'Khách đợi hết giờ, bỏ lượt. Giảm công lượt này, không có thiệt hại nên không đền xe.';
        roundIdx++;
        nextCustomer();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      finish(computeJobOutcome('parking', {
        correct,
        total: pickupQueue.length,
        mistakes, direct, checked, timedOut, damaged: mistakes,
        avgTimeLeft: correct > 0 ? timeLeftSum / correct : 0
      }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
    };
  }

  /**
   * 4. PHỤ HỒ CÔNG TRƯỜNG (Mason Brick Carry & Balance - 3 rounds)
   */
  function mountMasonGame(container, finish) {
    const TOTAL_ROUNDS = 3;
    let round = 1;
    let subPhase = 'load'; // 'load' | 'balance'
    let loadCursor = 0; // 0..100
    let loadDir = 1;
    let balancePos = 50; // 0..100 (safe: 22..78)
    let balanceVel = 0;
    let driftDir = 1;
    let balanceTimer = 3.6;
    let balanceSafeFrames = 0;
    let balanceTotalFrames = 0;

    let roundsDone = 0;
    let drops = 0;
    let qualitySum = 0;
    let currentLoadQuality = 0.7;
    let ended = false;

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const roundEl = el('span', 'mg-pill gold', `🧱 Chuyến gạch: 1/${TOTAL_ROUNDS}`);
    const phaseEl = el('span', 'mg-pill', 'Bước 1: Căn nhịp bốc gạch');
    const riskEl = el('span', 'mg-pill danger hidden', '💥 Đổ gạch!');
    head.append(roundEl, phaseEl, riskEl);

    const tip = el('p', 'mg-tip', 'Bước 1: Bấm [Space] hoặc nút "Bốc gạch" đúng vùng xanh. Bước 2: Giữ thanh thăng bằng bằng [A]/[D] hoặc 2 nút Trái/Phải!');

    const meterWrap = el('div', 'mg-mason-stage');
    const meterTrack = el('div', 'mg-meter-track');
    const safeZone = el('div', 'mg-meter-safe');
    const cursorEl = el('div', 'mg-meter-cursor');
    meterTrack.append(safeZone, cursorEl);

    const statusBar = el('div', 'mg-mason-status', 'Đang căn nhịp xúc vữa & xếp gạch...');
    const ctrlRow = el('div', 'mg-actions');
    const btnLeft = el('button', 'btn hidden', '◀ Nghiêng Trái [A]');
    const btnAct = el('button', 'btn primary', '🧱 Bốc Gạch! [Space]');
    const btnRight = el('button', 'btn hidden', 'Nghiêng Phải [D] ▶');
    btnLeft.type = 'button';
    btnAct.type = 'button';
    btnRight.type = 'button';
    ctrlRow.append(btnLeft, btnAct, btnRight);

    const feedback = el('div', 'mg-feedback', 'Chồng gạch đang chờ bốc lên vai...');

    meterWrap.append(meterTrack, statusBar);
    wrap.append(head, tip, meterWrap, ctrlRow, feedback);
    container.appendChild(wrap);

    let keys = { left: false, right: false };

    function onKeyDown(e) {
      if (ended) return;
      if (e.code === 'Space' && subPhase === 'load') {
        e.preventDefault();
        triggerLoad();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keys.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keys.right = true;
      }
    }

    function onKeyUp(e) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    btnLeft.addEventListener('pointerdown', () => { keys.left = true; });
    btnLeft.addEventListener('pointerup', () => { keys.left = false; });
    btnLeft.addEventListener('pointerleave', () => { keys.left = false; });
    btnLeft.addEventListener('pointercancel', () => { keys.left = false; });
    btnLeft.addEventListener('click', () => { if (subPhase === 'balance') balanceVel -= 18; });

    btnRight.addEventListener('pointerdown', () => { keys.right = true; });
    btnRight.addEventListener('pointerup', () => { keys.right = false; });
    btnRight.addEventListener('pointerleave', () => { keys.right = false; });
    btnRight.addEventListener('pointercancel', () => { keys.right = false; });
    btnRight.addEventListener('click', () => { if (subPhase === 'balance') balanceVel += 18; });

    btnAct.addEventListener('click', () => {
      if (!ended && subPhase === 'load') triggerLoad();
    });

    function setupLoadPhase() {
      subPhase = 'load';
      loadCursor = 10;
      loadDir = 1;
      safeZone.style.left = '34%';
      safeZone.style.width = '32%';
      phaseEl.textContent = 'Bước 1: Bốc gạch đúng nhịp';
      btnAct.classList.remove('hidden');
      btnLeft.classList.add('hidden');
      btnRight.classList.add('hidden');
      statusBar.textContent = 'Canh con trỏ vào vùng xanh rồi bấm Bốc Gạch!';
    }

    function triggerLoad() {
      const dist = Math.abs(loadCursor - 50);
      if (dist <= 16) {
        currentLoadQuality = 1.0;
        feedback.className = 'mg-feedback good';
        feedback.textContent = 'Xếp gạch quá chuẩn! Giờ giữ thăng bằng vác lên giàn...';
      } else if (dist <= 30) {
        currentLoadQuality = 0.72;
        feedback.className = 'mg-feedback warn';
        feedback.textContent = 'Chồng gạch hơi lệch, ráng giữ thăng bằng nhé!';
      } else {
        currentLoadQuality = 0.48;
        feedback.className = 'mg-feedback warn';
        feedback.textContent = 'Bốc hụt nhịp! Chồng gạch lắc lư mạnh lắm!';
      }
      setupBalancePhase();
    }

    function setupBalancePhase() {
      subPhase = 'balance';
      balancePos = 50;
      balanceVel = (Math.random() < 0.5 ? -1 : 1) * 16;
      driftDir = Math.random() < 0.5 ? -1 : 1;
      balanceTimer = 3.5;
      balanceSafeFrames = 0;
      balanceTotalFrames = 0;

      safeZone.style.left = '22%';
      safeZone.style.width = '56%';
      phaseEl.textContent = `Bước 2: Giữ thăng bằng (${balanceTimer.toFixed(1)}s)`;
      btnAct.classList.add('hidden');
      btnLeft.classList.remove('hidden');
      btnRight.classList.remove('hidden');
    }

    let lastTs = gameNow();
    let rafId = null;

    function tick() {
      const now = gameNow();
      if (ended) return;
      if (global.NobodyMobileOrientation?.blocked) { rafId = requestAnimationFrame(tick); return; }
      const dt = Math.min(0.05, Math.max(0.005, (now - lastTs) / 1000));
      lastTs = now;

      if (subPhase === 'load') {
        loadCursor += loadDir * 125 * dt;
        if (loadCursor >= 96) { loadCursor = 96; loadDir = -1; }
        if (loadCursor <= 4) { loadCursor = 4; loadDir = 1; }
        cursorEl.style.left = `${loadCursor}%`;
      } else if (subPhase === 'balance') {
        balanceTimer -= dt;
        // Wind / uneven footing nudge
        if (Math.random() < 0.04) driftDir *= -1;
        const nudge = driftDir * (28 + (1 - currentLoadQuality) * 26);
        let control = 0;
        if (keys.left) control -= 82;
        if (keys.right) control += 82;

        balanceVel = (balanceVel + (nudge + control) * dt) * 0.96;
        balancePos += balanceVel * dt;
        cursorEl.style.left = `${clamp(balancePos, 2, 98)}%`;

        balanceTotalFrames++;
        if (balancePos >= 22 && balancePos <= 78) balanceSafeFrames++;

        phaseEl.textContent = `Bước 2: Giữ thăng bằng (${Math.max(0, balanceTimer).toFixed(1)}s)`;
        statusBar.textContent = balancePos < 22 || balancePos > 78
          ? '⚠️ SẮP NGÃ! Kéo ngược lại ngay!'
          : 'Đang vác ổn định trên giàn giáo...';

        if (balancePos <= 6 || balancePos >= 94) {
          drops++;
          roundsDone++;
          riskEl.classList.remove('hidden');
          feedback.className = 'mg-feedback danger';
          feedback.textContent = 'RẦM! Đổ chồng gạch giữa giàn — Đau lưng (-12 Sức khỏe, trừ 60k)!';
          advanceRound();
        } else if (balanceTimer <= 0) {
          roundsDone++;
          const steady = balanceTotalFrames > 0 ? balanceSafeFrames / balanceTotalFrames : 0.8;
          qualitySum += (currentLoadQuality * 0.45 + steady * 0.55);
          feedback.className = 'mg-feedback good';
          feedback.textContent = `Xong chuyến ${round}/${TOTAL_ROUNDS}! Cai thầu gật gù hài lòng.`;
          advanceRound();
        }
      }

      if (!ended) rafId = requestAnimationFrame(tick);
    }

    function advanceRound() {
      if (round >= TOTAL_ROUNDS) {
        endGame();
        return;
      }
      round++;
      roundEl.textContent = `🧱 Chuyến gạch: ${round}/${TOTAL_ROUNDS}`;
      setupLoadPhase();
    }

    setupLoadPhase();
    rafId = requestAnimationFrame(tick);

    function endGame() {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      finish(computeJobOutcome('mason', {
        roundsDone,
        totalRounds: TOTAL_ROUNDS,
        drops,
        qualitySum
      }));
    }

    return () => {
      ended = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  function start(jobId, container, callbacks = {}) {
    if (global.NobodyWorkGames?.isWorkJob(jobId)) return global.NobodyWorkGames.start(jobId, container, callbacks);
    container.innerHTML = '';
    if (global.NobodyJobArt && jobId === 'parking') container = global.NobodyJobArt.mount(container, jobId).host;
    const finish = (outcome) => {
      if (typeof callbacks.onComplete === 'function') {
        callbacks.onComplete(outcome);
      }
    };

    if (jobId === 'scrap') return mountScrapGame(container, finish);
    if (jobId === 'flyer') return mountFlyerGame(container, finish);
    if (jobId === 'parking') return mountParkingGame(container, finish, callbacks);
    if (jobId === 'mason') return mountMasonGame(container, finish);

    finish(computeJobOutcome(jobId, {}));
    return () => {};
  }

  global.NobodyTier1Minigames = {
    TIER1_JOBS,
    isTier1Job,
    computeJobOutcome,
    start
  };
})(typeof window !== 'undefined' ? window : globalThis);
