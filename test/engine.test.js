import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIKES, findVariant } from '../src/data/catalog.js';
import { ageRetention, bikeAge, estimatePrice } from '../src/pricing/engine.js';
import { RULES } from '../src/pricing/rules.js';

const NOW = new Date(2026, 5, 15);
const SHINE = findVariant('Honda', 'Shine 125', 'Drum');
const base = {
  registrationYear: 2022, registrationMonth: 6, kmDriven: 36000, owners: 1,
  condition: 'good', accidentHistory: 'none', serviceHistory: 'partial', insurance: 'valid',
};
const estimate = (changes = {}, match = SHINE) => estimatePrice({ ...base, ...changes }, match, NOW);
const fair = (changes, match) => estimate(changes, match).prices.fairValue;

test('hand-worked example: a 4-year-old Shine at expected km', () => {
  // 79000 * 0.95 * (1-.108)(1-.09)(1-.081)(1-.072) = 51,955; +5% demand = 54,553
  assert.equal(fair(), 54600);
});

test('age: value falls smoothly and never rises', () => {
  for (const segment of Object.keys(RULES.segments)) {
    let last = 1;
    for (let age = 0; age <= 20; age += 0.25) {
      const now = ageRetention(age, segment);
      assert.ok(now < last && last - now < 0.06, `${segment} at ${age}`);
      last = now;
    }
  }
});

test('age: unknown month means mid-year and is never negative', () => {
  assert.equal(bikeAge(2025, undefined, new Date(2026, 6, 1)), 1);
  assert.equal(bikeAge(2026, undefined, new Date(2026, 0, 1)), 0);
});

test('each worse input lowers the price', () => {
  for (const worse of [
    { registrationYear: 2020, kmDriven: 54000 }, { kmDriven: 60000 }, { owners: 2 }, { condition: 'fair' },
    { accidentHistory: 'minor' }, { serviceHistory: 'none' }, { insurance: 'expired' },
  ]) assert.ok(fair(worse) < fair(), JSON.stringify(worse));
});

test('5 owners is priced like 4 or more', () => assert.equal(fair({ owners: 5 }), fair({ owners: 4 })));

test('suspiciously low km earns no bonus unless service records are full', () => {
  const step = (result) => result.breakdown.find((s) => s.key === 'mileage').adjustment;
  const doubtful = estimate({ kmDriven: 3000 });
  assert.equal(step(doubtful), 0);
  assert.match(doubtful.warnings.join(), /odometer/);
  assert.equal(step(estimate({ kmDriven: 3000, serviceHistory: 'full' })), RULES.mileage.maxBonus);
});

test('every bike and extreme input keeps the price rules true', () => {
  const extremes = [
    { registrationYear: 2026, kmDriven: 0, condition: 'excellent', serviceHistory: 'full' },
    { registrationYear: 2006, kmDriven: 300000, owners: 10, condition: 'poor', accidentHistory: 'major', serviceHistory: 'none', insurance: 'expired' },
    {},
  ];
  for (const bike of BIKES) for (const variant of bike.variants) for (const extreme of extremes) {
    const { prices: p, breakdown, dealerBreakdown: d } = estimate(extreme, { bike, variant });
    const name = `${bike.model} ${variant.name} ${JSON.stringify(extreme)}`;
    assert.ok(p.buyingPrice > 0 && p.buyingPrice < p.fairValue && p.fairValue < p.sellingPrice, name);
    assert.ok(p.sellingPrice <= variant.price, name);
    assert.ok(p.range.low < p.fairValue && p.fairValue < p.range.high, name);
    assert.equal(breakdown.reduce((sum, s) => sum + s.impact, variant.price), p.fairValue, name);
    assert.equal(p.sellingPrice - d.preparation - d.paperwork - d.margin, p.buyingPrice, name);
  }
});
