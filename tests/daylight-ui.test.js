'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/story.js');
require('../js/core/sim.js');
require('../js/world/zones.js');
require('../js/world/npcs.js');
require('../js/world/sprite-loader.js');
require('../js/world/world-canvas.js');

const NobodySim = globalThis.NobodySim;
const Zones = globalThis.HanoiZones;
const Npcs = globalThis.HanoiNpcs;
const World = globalThis.HanoiWorld;

test('Daylight UI: Canonical 4-phase thresholds (06/11/14/18/22) match HUD clock and World Canvas', () => {
  const sim = new NobodySim();
  const world = new World({ getHour: () => sim.hour, getWeather: () => sim.weather });

  const cases = [
    { hour: 6, id: 'morning', label: 'Sáng', icon: '🌅', late: false },
    { hour: 10, id: 'morning', label: 'Sáng', icon: '🌅', late: false },
    { hour: 11, id: 'noon', label: 'Trưa', icon: '☀️', late: false },
    { hour: 13, id: 'noon', label: 'Trưa', icon: '☀️', late: false },
    { hour: 14, id: 'afternoon', label: 'Chiều', icon: '🌇', late: false },
    { hour: 17, id: 'afternoon', label: 'Chiều', icon: '🌇', late: false },
    { hour: 18, id: 'evening', label: 'Tối', icon: '🌙', late: false },
    { hour: 21, id: 'evening', label: 'Tối', icon: '🌙', late: false },
    { hour: 22, id: 'evening', label: 'Đêm khuya', icon: '🌃', late: true },
    { hour: 23, id: 'evening', label: 'Đêm khuya', icon: '🌃', late: true }
  ];

  for (const c of cases) {
    sim.hour = c.hour;
    const sp = sim.getDayPhase();
    const wp = world._getDayPhase(c.hour);
    assert.strictEqual(sp.id, c.id);
    assert.strictEqual(sp.label, c.label);
    assert.strictEqual(sp.icon, c.icon);
    assert.strictEqual(sp.isLateNight, c.late);
    assert.strictEqual(wp.id, c.id);
    assert.strictEqual(wp.isLateNight, c.late);

    const formatted = sim.getFormattedClock();
    assert.ok(formatted.includes(c.icon), `Clock at ${c.hour}h should contain icon ${c.icon}`);
    assert.ok(formatted.includes(c.label), `Clock at ${c.hour}h should contain label ${c.label}`);
    assert.ok(formatted.includes(`${String(c.hour).padStart(2, '0')}:00`));

    const lw = world._getTargetLightWeights(c.hour);
    assert.strictEqual(lw.m, c.id === 'morning' ? 1 : 0);
    assert.strictEqual(lw.n, c.id === 'noon' ? 1 : 0);
    assert.strictEqual(lw.a, c.id === 'afternoon' ? 1 : 0);
    assert.strictEqual(lw.e, c.id === 'evening' ? 1 : 0);
    assert.strictEqual(lw.late, c.late ? 1 : 0);
  }
});

test('Daylight UI: Ambient crowd filters by hour and quiets down at late night (>=22:00)', () => {
  for (const zId of ['alley', 'food_street', 'parking_office']) {
    const all = Npcs.getZoneAmbientLocals(zId);
    assert.ok(all.length >= 2);
    for (const h of [6, 12, 16, 20]) {
      const visible = Npcs.getZoneAmbientLocals(zId, h);
      assert.ok(visible.length >= 1, `${zId} should have visible locals at ${h}:00`);
    }
    const daytimePeak = Npcs.getZoneAmbientLocals(zId, 12).length;
    const lateNightCount = Npcs.getZoneAmbientLocals(zId, 23).length;
    assert.ok(
      lateNightCount <= daytimePeak,
      `${zId} late night crowd (${lateNightCount}) should not exceed daytime (${daytimePeak})`
    );
  }
});
