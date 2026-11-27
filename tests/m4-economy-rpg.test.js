'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');
require('../js/audio/soundscape.js');

const NobodySim = globalThis.NobodySim;
const HanoiSoundscape = globalThis.HanoiSoundscape;

test('M4: Hygiene drains during labor, gates service jobs below 55, and restores via bath/laundry', () => {
  const sim = new NobodySim();
  sim.skills.social = 14;
  sim.certificates.barista = true;

  // Heavy labor drains hygiene below 55
  sim.hygiene = 60;
  sim.resolveJobShift('mason', 1.0, false); // -22 hygiene -> 38
  assert.ok(sim.hygiene < 55);

  const waiterCheck = sim.canDoJob('waiter');
  const baristaCheck = sim.canDoJob('barista');
  assert.strictEqual(waiterCheck.ok, false);
  assert.strictEqual(baristaCheck.ok, false);
  assert.ok(waiterCheck.reasons.some((r) => r.includes('tắm giặt')));

  // Bath at water tap / lodging restores 100 hygiene
  sim.washAndClean('bath');
  assert.strictEqual(sim.hygiene, 100);
  assert.strictEqual(sim.canDoJob('waiter').ok, true);
  assert.strictEqual(sim.canDoJob('barista').ok, true);
});

test('M4: Clothing shop wishlist side story triggers when inspecting unaffordable outfit then buying later', () => {
  const sim = new NobodySim();
  assert.strictEqual(sim.outfit, 'workwear');

  // Cannot afford vest_turnaround (1.2M) initially -> sets wishlist side story
  const insp = sim.inspectOutfit('vest_turnaround');
  assert.strictEqual(insp.ok, true);
  assert.strictEqual(insp.wishlisted, true);
  assert.strictEqual(sim.flags.outfitWishlist, 'vest_turnaround');

  // Earn money and buy vest -> completes side story, boosts mood & rep, equips outfit
  sim.money = 1500000;
  const moodBefore = sim.mood;
  const repBefore = sim.reputation;
  const bought = sim.buyOutfit('vest_turnaround');
  assert.strictEqual(bought.ok, true);
  assert.strictEqual(bought.fulfilledWishlist, true);
  assert.strictEqual(sim.outfit, 'vest_turnaround');
  assert.strictEqual(sim.flags.outfitWishlist, null);
  assert.ok(sim.flags.completedSideStories.includes('wishlist_vest_turnaround'));
  assert.ok(sim.mood > moodBefore);
  assert.ok(sim.reputation > repBefore);

  // Can switch back to workwear freely
  assert.strictEqual(sim.equipOutfit('workwear').ok, true);
  assert.strictEqual(sim.outfit, 'workwear');
});

test('M4: Dexterity & Intelligence boost pay, chess learning, Ring Toss bonus, and Tai Xiu / Lottery edge', () => {
  const simLow = new NobodySim();
  const simSmart = new NobodySim();
  simSmart.skills.intelligence = 25;
  simSmart.skills.dexterity = 20;

  // Chess at park grants +2 intelligence
  const i0 = simLow.skills.intelligence;
  simLow.relaxAtPark('chess');
  assert.strictEqual(simLow.skills.intelligence, i0 + 2);

  // Dexterity & Intelligence improve job pay
  const payLow = simLow.resolveJobShift('scrap', 1.0, false).netMoney;
  const paySmart = simSmart.resolveJobShift('scrap', 1.0, false).netMoney;
  assert.ok(paySmart > payLow, 'High dexterity should raise scrap earnings');

  // Lucky numbers preview unlocks at intelligence >= 10
  assert.strictEqual(simLow.getLuckyNumbersPreview().length, 0);
  assert.strictEqual(simSmart.getLuckyNumbersPreview().length, 3);
  assert.ok(simSmart.getRingTossDexterityBonus() > 0);
  assert.ok(simSmart.getGamblingIntelligenceEdge() > 0.4);

  // Tai Xiu deterministic win & triple house loss
  simSmart.money = 500000;
  const winSeq = [0.85, 0.85, 0.5]; // dice: 6, 6, 4 = 16 (Tai)
  let wi = 0;
  const txWin = simSmart.playTaiXiu('tai', 50000, () => winSeq[wi++]);
  assert.strictEqual(txWin.ok, true);
  assert.strictEqual(txWin.won, true);
  assert.strictEqual(txWin.net, 50000);

  const tripleSeq = [0.5, 0.5, 0.5]; // dice: 4, 4, 4 = 12 (Triple -> House wins!)
  let ti = 0;
  const simPlain = new NobodySim();
  simPlain.money = 500000;
  const txTriple = simPlain.playTaiXiu('tai', 50000, () => tripleSeq[ti++]);
  assert.strictEqual(txTriple.isTriple, true);
  assert.strictEqual(txTriple.won, false);
  assert.strictEqual(txTriple.net, -50000);
});

test('M4: Save/Load v3 preserves hygiene, outfit, ownedOutfits, dexterity, intelligence, and side stories', () => {
  const store = new Map();
  const mockStorage = { setItem: (k, v) => store.set(k, v), getItem: (k) => store.get(k) || null };

  const sim = new NobodySim();
  sim.hygiene = 42;
  sim.skills.dexterity = 14;
  sim.skills.intelligence = 18;
  sim.money = 100000;
  sim.inspectOutfit('street_jacket');
  sim.money = 800000;
  sim.buyOutfit('street_jacket');
  sim.saveToStorage(mockStorage);

  const loaded = NobodySim.loadFromStorage(mockStorage);
  assert.strictEqual(loaded.hygiene, 42);
  assert.strictEqual(loaded.skills.dexterity, 14);
  assert.strictEqual(loaded.skills.intelligence, 18);
  assert.strictEqual(loaded.outfit, 'street_jacket');
  assert.ok(loaded.hasOutfit('street_jacket'));
  assert.ok(loaded.flags.completedSideStories.includes('wishlist_street_jacket'));
});

test('M6-audio: HanoiSoundscape runs safely in headless environment without AudioContext', () => {
  const s = new HanoiSoundscape();
  s.unlock();
  s.setContext({ zoneId: 'park', hour: 17, mood: 80 });
  s.playSfx('coin');
  const m1 = s.toggleMute();
  const m2 = s.toggleMute();
  assert.notStrictEqual(m1, m2);
});
