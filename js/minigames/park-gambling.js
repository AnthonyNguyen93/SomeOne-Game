(function (global) {
  'use strict';
  const gameNow = () => global.NobodyMobileOrientation?.now?.() ?? performance.now();

  const CFG = global.NobodyConfig;
  const fmt = global.NobodyFormatVND;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /**
   * 1. SẠP NÉM VÒNG HỘI CHỢ (15.000đ / lượt, 3 vòng)
   */
  // Keep the current game intact while asking about a day-ending action.
  function guardAdvance(button, container, sim, hours, onOpenDebt) {
    let permitted = false;
    button.addEventListener('click', (event) => {
      if (permitted) { permitted = false; return; }
      const warning = sim.getDebtRolloverWarning(hours);
      if (!warning) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const children = [...container.children];
      const previousDisplay = children.map(n => n.style.display);
      children.forEach(n => { n.style.display = 'none'; });
      const panel = el('div', 'mg-summary-box danger');
      panel.appendChild(el('p', '', warning.text));
      const ledger = el('button', 'btn primary', 'Mở sổ nợ'); ledger.type = 'button';
      ledger.onclick = () => onOpenDebt?.();
      const proceed = el('button', 'btn danger', 'Vẫn làm và sang ngày'); proceed.type = 'button';
      let resolved = false;
      proceed.onclick = () => {
        if (resolved) return; resolved = true;
        panel.remove(); children.forEach((n,i) => { n.style.display = previousDisplay[i]; });
        permitted = true; button.click();
      };
      panel.append(ledger, proceed); container.appendChild(panel);
    }, true);
  }

  function mountRingToss(container, { sim, sound, onAfterAction, onVitalBlocked, onOpenDebt }) {
    container.innerHTML = '';
    if (global.NobodyJobArt) container = global.NobodyJobArt.mountActivity(container, 'Sạp ném vòng Bờ Hồ');
    const dexBonus = sim.getRingTossDexterityBonus ? sim.getRingTossDexterityBonus() : 0;
    const zoneHalf = Math.round(13 + dexBonus * 18); // wider target with high dexterity
    let targetCenter = 32;

    let playing = false;
    let ringIdx = 0;
    let hits = 0;
    let streak = 0;
    let longestStreak = 0;
    let cursor = 10;
    let dir = 1;
    let rafId = null;
    let lastTs = gameNow();

    const wrap = el('div', 'mg-wrap');
    const info = el(
      'p',
      'mg-note',
      `Vé 15.000đ/lượt (3 vòng) • Trúng 1/2/3 chai nhận 35k / 85k / 190k • Trúng liền 2/3 vòng: thêm 10k/20k • Khéo léo (${sim.skills.dexterity}) đang mở rộng vùng trúng (+${Math.round(dexBonus * 100)}%).`
    );

    const head = el('div', 'mg-header');
    const ringEl = el('span', 'mg-pill gold', '⭕ Lượt ném: Sẵn sàng');
    const hitEl = el('span', 'mg-pill', '🍾 Trúng: 0/3');
    head.append(ringEl, hitEl);

    const track = el('div', 'mg-meter-track');
    const safe = el('div', 'mg-meter-safe');
    safe.style.left = `${targetCenter - zoneHalf}%`;
    safe.style.width = `${zoneHalf * 2}%`;
    const cur = el('div', 'mg-meter-cursor');
    cur.style.left = '10%';
    track.append(safe, cur);

    const feedback = el('div', 'mg-feedback', 'Bấm "Mua vé & Bắt đầu ném (15k)" rồi canh đúng vùng xanh để tung vòng!');
    const actions = el('div', 'mg-actions');
    const startBtn = el('button', 'btn primary', '⭕ Mua vé & Ném vòng (15.000đ • 1h)');
    const throwBtn = el('button', 'btn primary hidden', '🎯 Tung Vòng! [Space]');
    startBtn.type = 'button';
    throwBtn.type = 'button';
    actions.append(startBtn, throwBtn);

    const bottles = el('div','work-ring-bottles');
    const hoop = el('span','work-ring-hoop');hoop.setAttribute('role','img');hoop.setAttribute('aria-label','Vòng đang ngắm');
    if(global.NobodyJobArt)for(let i=0;i<3;i++){const b=global.NobodyJobArt.prop(0,`Chai ${i+1}`);b.style.left=`${[32,55,73][i]}%`;b.dataset.bottle=i;bottles.append(b);}
    bottles.append(hoop);
    wrap.append(info, head, bottles, track, feedback, actions);
    container.appendChild(wrap);

    function tick() {
      const now = gameNow();
      if (!playing) return;
      if (global.NobodyMobileOrientation?.blocked) { rafId = requestAnimationFrame(tick); return; }
      const dt = Math.min(0.05, Math.max(0.005, (now - lastTs) / 1000));
      lastTs = now;
      const speed = 115 + ringIdx * 22;
      cursor += dir * speed * dt;
      if (cursor >= 96) { cursor = 96; dir = -1; }
      if (cursor <= 4) { cursor = 4; dir = 1; }
      cur.style.left = `${cursor}%`;
      hoop.style.left = `${cursor}%`;
      rafId = requestAnimationFrame(tick);
    }

    function throwOne() {
      if (!playing) return;
      ringIdx++;
      const dist = Math.abs(cursor - targetCenter);
      if (dist <= zoneHalf) {
        hits++;
        streak++;
        longestStreak = Math.max(longestStreak, streak);
        sound?.playSfx('coin');
        feedback.className = 'mg-feedback good';
        feedback.textContent = `Trúng cổ chai! ${hits}/${ringIdx} vòng${streak >= 2 ? ` · Chuỗi ${streak}` : ''}.`;
      } else {
        streak = 0;
        sound?.playSfx('click');
        feedback.className = 'mg-feedback warn';
        feedback.textContent = `Lệch nhẹ! Vòng nảy khỏi cổ chai.`;
      }
      hitEl.textContent = `🍾 Trúng: ${hits}/3`;

      if (ringIdx >= 3) {
        playing = false;
        cancelAnimationFrame(rafId);
        throwBtn.classList.add('hidden');
        startBtn.classList.remove('hidden');
        startBtn.textContent = '⭕ Chơi thêm lượt nữa (15.000đ)';
        const res = sim.playRingToss(hits, longestStreak);
        if (res.ok) {
          if (res.net > 0) sound?.playSfx('coin');
          else sound?.playSfx('error');
          feedback.className = res.net > 0 ? 'mg-feedback good' : 'mg-feedback danger';
          feedback.textContent = res.hits > 0
            ? `Tổng kết: Trúng ${res.hits}/3 chai -> Thưởng ${fmt(res.prize)} (lãi ${fmt(res.net)})${res.comboBonus ? ` · Gồm ${fmt(res.comboBonus)} thưởng chuỗi` : ''} · +1 Khéo léo.`
            : 'Trượt cả 3 vòng, mất 15.000đ tiền vé.';
          onAfterAction?.();
        }
      } else {
        targetCenter = [32,55,73][ringIdx];
        safe.style.left = `${targetCenter-zoneHalf}%`;
        bottles.querySelectorAll('.work-prop').forEach((b,i)=>b.classList.toggle('target',i===ringIdx));
        ringEl.textContent = `⭕ Lượt ném: ${ringIdx + 1}/3`;
      }
    }

    function onKeyDown(e) {
      if (playing && e.code === 'Space') {
        e.preventDefault();
        throwOne();
      }
    }

    window.addEventListener('keydown', onKeyDown);

    guardAdvance(startBtn, container, sim, 1, onOpenDebt);
    startBtn.addEventListener('click', () => {
      if (sim.checkVitalGate) {
        const gate = sim.checkVitalGate('game');
        if (!gate.ok) {
          onVitalBlocked?.(gate);
          return;
        }
      }
      if (!sim.canAfford(CFG.RING_TOSS_COST)) {
        sound?.playSfx('error');
        feedback.className = 'mg-feedback danger';
        feedback.textContent = 'Không đủ 15.000đ mua vé ném vòng!';
        return;
      }
      ringIdx = 0;
      targetCenter = 32; safe.style.left = `${targetCenter-zoneHalf}%`;
      bottles.querySelectorAll('.work-prop').forEach((b,i)=>b.classList.toggle('target',i===0));
      hits = 0;
      streak = 0;
      longestStreak = 0;
      cursor = 10;
      dir = 1;
      playing = true;
      lastTs = gameNow();
      ringEl.textContent = '⭕ Lượt ném: 1/3';
      hitEl.textContent = '🍾 Trúng: 0/3';
      startBtn.classList.add('hidden');
      throwBtn.classList.remove('hidden');
      feedback.className = 'mg-feedback';
      feedback.textContent = 'Canh con trỏ vào giữa vùng xanh và bấm Tung Vòng!';
      rafId = requestAnimationFrame(tick);
    });

    throwBtn.addEventListener('click', throwOne);

    return () => {
      playing = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }

  /**
   * 2. SỚI BẦU CUA TÔM CÁ & TÀI XỈU VỈA HÈ
   */
  function mountBauCuaTaiXiu(container, { sim, sound, onAfterAction, onVitalBlocked, onOpenDebt }) {
    container.innerHTML = '';
    if (global.NobodyJobArt) container = global.NobodyJobArt.mountActivity(container, 'Chiếu dân gian Bờ Hồ');
    let activeTab = 'baucua'; // 'baucua' | 'taixiu'
    let stakePerPick = 20000;
    const selectedMascots = new Set(['Cua']);
    let txSide = 'tai';

    const MASCOT_ICONS = {
      'Bầu': '🍐',
      'Cua': '🦀',
      'Tôm': '🦐',
      'Cá': '🐟',
      'Gà': '🐓',
      'Nai': '🦌'
    };

    container.closest('.work-park')?.classList.add('work-gambling');
    const wrap = el('div', 'mg-wrap mg-gambling-controls');
    const intel = sim.skills.intelligence || 5;
    const intelEdgePct = Math.round((sim.getGamblingIntelligenceEdge ? sim.getGamblingIntelligenceEdge() : 0) * 18);
    const intelNote = el(
      'p',
      'mg-note',
      `Thông minh ${intel} · ${intel >= 8 ? `+${intelEdgePct}% cơ hội đọc nhịp lắc` : 'Từ mức 8 có thể đọc nhịp lắc'}`
    );

    const tabs = el('div', 'mg-tabs');
    const tabBc = el('button', 'btn active', '🦀 Bầu Cua Tôm Cá');
    const tabTx = el('button', 'btn', '🎲 Tài Xỉu Vỉa Hè');
    tabBc.type = 'button';
    tabTx.type = 'button';
    tabs.append(tabBc, tabTx);

    const stakeRow = el('div', 'mg-actions mg-gambling-stakes');
    [10000, 20000, 50000, 100000].forEach((amt) => {
      const b = el('button', `btn${amt === stakePerPick ? ' active' : ''}`, fmt(amt));
      b.type = 'button';
      b.dataset.stakeAmt = String(amt);
      b.addEventListener('click', () => {
        stakePerPick = amt;
        stakeRow.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
        renderBoard();
      });
      stakeRow.appendChild(b);
    });

    const board = el('div', 'mg-wrap mg-gambling-board');
    const diceBox = el('div', 'mg-dice-row');
    const feedback = el('div', 'mg-feedback', 'Chọn cửa cược và mức tiền rồi xóc bát (tốn 1h).');

    const result = el('div', 'mg-gambling-result');
    result.setAttribute('aria-live', 'polite');
    result.append(diceBox, feedback);
    wrap.append(intelNote, tabs, stakeRow, board, result);
    container.appendChild(wrap);

    function renderBoard() {
      board.innerHTML = '';
      if (activeTab === 'baucua') {
        const grid = el('div', 'mg-mascot-grid');
        CFG.BAU_CUA_MASCOTS.forEach((m) => {
          const picked = selectedMascots.has(m);
          const btn = el('button', `mg-dish-btn${picked ? ' picked' : ''}`);
          btn.type = 'button';
          btn.innerHTML = `<span class="mg-ico">${MASCOT_ICONS[m] || '🎲'}</span><span class="mg-lbl">${m}</span>`;
          btn.addEventListener('click', () => {
            sound?.playSfx('click');
            if (selectedMascots.has(m)) {
              if (selectedMascots.size > 1) selectedMascots.delete(m);
            } else if (selectedMascots.size < 3) {
              selectedMascots.add(m);
            }
            renderBoard();
          });
          grid.appendChild(btn);
        });
        board.appendChild(grid);

        const totalStake = selectedMascots.size * stakePerPick;
        const rollBtn = el('button', 'btn primary', `🥣 Lắc Bát Bầu Cua (Tổng cược ${fmt(totalStake)} • 1h)`);
        rollBtn.type = 'button';
        guardAdvance(rollBtn, container, sim, 1, onOpenDebt);
    rollBtn.addEventListener('click', () => {
          if (sim.checkVitalGate) {
            const gate = sim.checkVitalGate('game');
            if (!gate.ok) {
              onVitalBlocked?.(gate);
              return;
            }
          }
          const bets = {};
          for (const m of selectedMascots) bets[m] = stakePerPick;
          const res = sim.playBauCua(bets);
          if (!res.ok) {
            sound?.playSfx('error');
            feedback.className = 'mg-feedback danger';
            feedback.textContent = `Không đủ ${fmt(totalStake)} để vào sới!`;
            return;
          }
          sound?.playSfx('dice');
          diceBox.innerHTML = res.dice.map((d) => `<span class="mg-die-chip">${MASCOT_ICONS[d] || ''} ${d}</span>`).join('');
          setTimeout(() => sound?.playSfx(res.net >= 0 ? 'coin' : 'error'), 260);
          feedback.className = res.net >= 0 ? 'mg-feedback good' : 'mg-feedback danger';
          feedback.textContent = res.net >= 0
            ? `Lãi ${fmt(res.net)}${res.readTell ? ' (đọc được nhịp lắc bát)' : ''}.`
            : `Mất ${fmt(-res.net)}.`;
          onAfterAction?.();
        });
        board.appendChild(rollBtn);
      } else {
        const sides = el('div', 'mg-parking-grid');
        const bTai = el('button', `mg-dish-btn${txSide === 'tai' ? ' picked' : ''}`);
        bTai.type = 'button';
        bTai.innerHTML = '<span class="mg-ico">🔥</span><span class="mg-lbl">TÀI (11 – 17 điểm)</span>';
        bTai.addEventListener('click', () => { txSide = 'tai'; renderBoard(); });

        const bXiu = el('button', `mg-dish-btn${txSide === 'xiu' ? ' picked' : ''}`);
        bXiu.type = 'button';
        bXiu.innerHTML = '<span class="mg-ico">❄️</span><span class="mg-lbl">XỈU (4 – 10 điểm)</span>';
        bXiu.addEventListener('click', () => { txSide = 'xiu'; renderBoard(); });
        sides.append(bTai, bXiu);
        board.appendChild(sides);

        const rollBtn = el('button', 'btn primary', `🥣 Xóc Đĩa Tài Xỉu (${txSide === 'tai' ? 'Tài' : 'Xỉu'} ${fmt(stakePerPick)} • 1h)`);
        rollBtn.type = 'button';
        guardAdvance(rollBtn, container, sim, 1, onOpenDebt);
    rollBtn.addEventListener('click', () => {
          if (sim.checkVitalGate) {
            const gate = sim.checkVitalGate('game');
            if (!gate.ok) {
              onVitalBlocked?.(gate);
              return;
            }
          }
          const res = sim.playTaiXiu(txSide, stakePerPick);
          if (!res.ok) {
            sound?.playSfx('error');
            feedback.className = 'mg-feedback danger';
            feedback.textContent = `Không đủ ${fmt(stakePerPick)} đánh Tài Xỉu!`;
            return;
          }
          sound?.playSfx('dice');
          diceBox.innerHTML = res.dice.map((d) => `<span class="mg-die-chip">🎲 ${d}</span>`).join('') + `<span class="mg-die-chip gold">Tổng ${res.sum}</span>`;
          setTimeout(() => sound?.playSfx(res.won ? 'coin' : 'error'), 260);
          feedback.className = res.won ? 'mg-feedback good' : 'mg-feedback danger';
          feedback.textContent = res.won
            ? `Thắng ${fmt(res.net)}${res.readTell ? ' (đọc được nhịp lắc bát)' : ''}.`
            : `${res.isTriple ? 'Ba mặt giống nhau. ' : ''}Mất ${fmt(-res.net)}.`;
          onAfterAction?.();
        });
        board.appendChild(rollBtn);
      }
    }

    function clearResult() {
      diceBox.replaceChildren();
      feedback.className = 'mg-feedback';
      feedback.textContent = 'Chọn cửa cược và mức tiền rồi xóc bát (tốn 1h).';
    }

    tabBc.addEventListener('click', () => {
      if (activeTab === 'baucua') return;
      clearResult();
      activeTab = 'baucua';
      tabBc.classList.add('active');
      tabTx.classList.remove('active');
      renderBoard();
    });
    tabTx.addEventListener('click', () => {
      if (activeTab === 'taixiu') return;
      clearResult();
      activeTab = 'taixiu';
      tabTx.classList.add('active');
      tabBc.classList.remove('active');
      renderBoard();
    });

    renderBoard();
    return () => {};
  }

  /**
   * 3. QUÁN TRÀ ĐÁ CHÚ HÙNG & BẢNG GHI LÔ ĐỀ 19H
   */
  function mountLotteryStall(container, { sim, sound, onAfterAction, onOpenDebt }) {
    container.innerHTML = '';
    if (global.NobodyJobArt) container = global.NobodyJobArt.mountActivity(container, 'Quán trà đá — Sổ vé 19h', global.HanoiZones.ZONES.street.segments[0].img);
    const wrap = el('div', 'mg-wrap');

    const teaBtn = el('button', 'btn primary', '🍵 Làm cốc trà đá (5.000đ • +12 Tinh thần • 1h)');
    teaBtn.type = 'button';
    guardAdvance(teaBtn, container, sim, 1, onOpenDebt);
    teaBtn.addEventListener('click', () => {
      const res = sim.applyAction({
        hours: 1,
        moneyDelta: -5000,
        moodDelta: 12,
        logText: 'Ngồi ghế nhựa làm cốc trà đá vỉa hè nghe chuyện phố cổ, đỡ căng thẳng hẳn.',
        tone: 'good'
      });
      if (!res.ok) {
        sound?.playSfx('error');
        sim.addLog('Không đủ 5.000đ uống trà đá...', 'warn');
      } else {
        sound?.playSfx('coin');
      }
      onAfterAction?.(true);
    });
    wrap.appendChild(teaBtn);

    // Soi cầu thông minh
    const lucky = sim.getLuckyNumbersPreview ? sim.getLuckyNumbersPreview() : [];
    const soiCauBox = el(
      'p',
      'mg-note',
      lucky.length > 0
        ? `🧠 Soi Cầu Thông Minh (${sim.skills.intelligence}): Hôm nay cầu sáng cặp số [${lucky.join(' • ')}] (+tỷ lệ ăn nhẹ khi quay 19h)`
        : `Bảng Lô Đề đóng sổ lúc ${CFG.LOTTERY_CONFIG.CUTOFF_HOUR}:00, quay 27 giải lúc ${CFG.LOTTERY_CONFIG.DRAW_HOUR}:00. (Thông minh >= 10 mở khóa Soi Cầu)`
    );
    wrap.appendChild(soiCauBox);

    const lottoCard = el('div', 'mg-lotto-box');
    const row1 = el('div', 'mg-actions');
    const typeSel = el('select', 'mg-input');
    typeSel.innerHTML = '<option value="lo">Đánh Lô (23k/đ -> 80k/nháy)</option><option value="de">Đánh Đề ĐB (10k-200k -> 70x)</option>';

    const numInput = el('input', 'mg-input');
    numInput.type = 'number';
    numInput.min = '0';
    numInput.max = '99';
    numInput.value = lucky[0] || '68';
    numInput.placeholder = 'Số 00-99';

    const amtInput = el('input', 'mg-input');
    amtInput.type = 'number';
    amtInput.min = '1';
    amtInput.max = '10';
    amtInput.value = '1';

    typeSel.addEventListener('change', () => {
      if (typeSel.value === 'lo') {
        amtInput.min = '1';
        amtInput.max = String(CFG.LOTTERY_CONFIG.LO_MAX_POINTS);
        amtInput.step = '1';
        amtInput.value = '1';
      } else {
        amtInput.min = String(CFG.LOTTERY_CONFIG.DE_MIN_STAKE);
        amtInput.max = String(CFG.LOTTERY_CONFIG.DE_MAX_STAKE);
        amtInput.step = '10000';
        amtInput.value = '20000';
      }
    });

    row1.append(typeSel, numInput, amtInput);
    const feedback = el('div', 'mg-feedback', sim.hour >= CFG.LOTTERY_CONFIG.CUTOFF_HOUR
      ? 'Đã qua 18:00 — bảng ghi lô đề hôm nay đã đóng sổ!'
      : 'Chọn số (00–99) và điểm lô / tiền đề muốn ghi:');

    const buyBtn = el('button', 'btn', '🎫 Ghi Vé Chờ 19:00 Mở Thưởng');
    buyBtn.type = 'button';
    buyBtn.disabled = sim.hour >= CFG.LOTTERY_CONFIG.CUTOFF_HOUR;
    buyBtn.addEventListener('click', () => {
      const n = Math.max(0, Math.min(99, parseInt(numInput.value, 10) || 0));
      const amt = parseInt(amtInput.value, 10) || 0;
      const res = sim.buyLottery(typeSel.value, n, amt);
      if (!res.ok) {
        sound?.playSfx('error');
        feedback.className = 'mg-feedback danger';
        feedback.textContent = res.reason === 'NO_MONEY' ? 'Không đủ tiền mặt ghi vé!' : 'Số điểm/tiền hoặc giờ ghi không hợp lệ.';
        return;
      }
      sound?.playSfx('coin');
      feedback.className = 'mg-feedback good';
      feedback.textContent = `Đã ghi vé ${typeSel.value.toUpperCase()} số ${String(n).padStart(2, '0')} (${fmt(res.cost)})!`;
      onAfterAction?.(false);
      renderPending();
    });

    const pendingDiv = el('div', 'mg-note');
    function renderPending() {
      const parts = [];
      if (sim.pendingLottery.length > 0) {
        parts.push(`Vé đang chờ 19h: ${sim.pendingLottery.map((t) => `${t.type.toUpperCase()} ${t.number} (${fmt(t.cost)})`).join(', ')}`);
      }
      if (sim.lastLotteryResult) {
        const r = sim.lastLotteryResult;
        parts.push(`KQXS gần nhất (Ngày ${r.day}): ĐB ${r.special} • ${r.totalWon > 0 ? `Trúng ${fmt(r.totalWon)}` : 'Trượt'}`);
      }
      pendingDiv.textContent = parts.length ? parts.join(' | ') : 'Chưa có vé nào chờ mở thưởng hôm nay.';
    }
    renderPending();

    lottoCard.append(row1, buyBtn, feedback, pendingDiv);
    wrap.appendChild(lottoCard);
    container.appendChild(wrap);
    return () => {};
  }

  global.NobodyParkGambling = {
    mountRingToss,
    mountBauCuaTaiXiu,
    mountLotteryStall
  };
})(typeof window !== 'undefined' ? window : globalThis);
