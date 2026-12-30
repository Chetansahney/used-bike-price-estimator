import { RULES } from './rules.js';

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const roundTo100 = (n) => Math.round(n / 100) * 100;
const percent = (n) => `${Math.abs(n * 100).toFixed(1).replace('.0', '')}%`;
const km = (n) => `${Math.round(n).toLocaleString('en-IN')} km`;

/** Age in years. A missing month is treated as July, the middle of the year. */
export function bikeAge(year, month, now) {
  const months = (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - (month ?? 7));
  return Math.max(0, months / 12);
}

/** Share of the new price kept after `age` years. Continuous, so no birthday cliffs. */
export function ageRetention(age, segment) {
  const { depreciationSpeed } = RULES.segments[segment];
  const rates = RULES.yearlyDepreciation;
  let retention = 1 - RULES.registrationDrop;
  for (let year = 0; year < age; year++) {
    const rate = rates[Math.min(year, rates.length - 1)] * depreciationSpeed;
    retention *= (1 - rate) ** Math.min(1, age - year);
  }
  return retention;
}

function mileageFactor(input, age, segment) {
  const { kmPerYear, lifeKm } = RULES.segments[segment];
  const rule = RULES.mileage;
  const expected = kmPerYear * age;
  const adjustment = clamp(
    (-(input.kmDriven - expected) / lifeKm) * rule.weight, -rule.maxPenalty, rule.maxBonus,
  );
  const suspicious = age >= rule.suspiciousMinAge
    && input.kmDriven < expected * rule.suspiciousRatio
    && input.serviceHistory !== 'full';
  const comparison = `${km(input.kmDriven)} against about ${km(expected)} expected for its age and type`;

  return suspicious
    ? { adjustment: 0, suspicious, reason: `${comparison}. Low-km bonus withheld: no full service records to prove it` }
    : { adjustment, suspicious, reason: comparison };
}

/** Percentage adjustments, in the order they are applied. */
function buildFactors(input, bike, age, mileage) {
  const owners = Math.min(input.owners, 4);
  const factors = [
    ['age', 'Age', ageRetention(age, bike.segment) - 1, `${age.toFixed(1)} years old, ${bike.segment} depreciation curve`],
    ['mileage', 'KM driven', mileage.adjustment, mileage.reason],
    ['ownership', 'Ownership', RULES.owners[owners], owners === 1 ? 'Single owner' : `${owners}${owners === 4 ? ' or more' : ''} owners so far`],
    ['condition', 'Condition', RULES.condition[input.condition], `Overall condition: ${input.condition}`],
    ['accident', 'Accident history', RULES.accident[input.accidentHistory], `Accident damage: ${input.accidentHistory}`],
    ['service', 'Service history', RULES.serviceHistory[input.serviceHistory], `Service records: ${input.serviceHistory}`],
    ['demand', 'Model demand', RULES.demand[bike.demand], `${bike.demand[0].toUpperCase()}${bike.demand.slice(1)} resale demand for the ${bike.model}`],
  ];
  if (age >= RULES.registrationExpiry.ageYears) {
    factors.push(['registration', 'Registration expiry', RULES.registrationExpiry.adjustment, 'Past the 15-year registration period: renewal and fitness test needed']);
  }
  return factors;
}

/** Applies each step to a running total, recording the rupee effect of each. */
function calculateFairValue(input, bike, newPrice, factors) {
  let value = newPrice;
  const breakdown = [];
  const moveTo = (next, step) => {
    const rounded = Math.round(next);
    breakdown.push({ ...step, impact: rounded - value, valueAfter: rounded });
    value = rounded;
  };

  for (const [key, label, adjustment, reason] of factors) {
    moveTo(value * (1 + adjustment), { key, label, adjustment: Number(adjustment.toFixed(4)), reason });
  }
  if (input.insurance === 'expired') {
    const { cost } = RULES.expiredInsuranceCost.find((b) => b.maxCc === null || bike.cc <= b.maxCc);
    moveTo(value - cost, { key: 'insurance', label: 'Insurance', adjustment: null, reason: 'Expired: buyer must pay for third-party cover' });
  }

  const floor = newPrice * RULES.floorShare;
  const cap = newPrice * RULES.capShare;
  if (value < floor) {
    moveTo(floor, { key: 'floor', label: 'Minimum value', adjustment: null, reason: `Parts and scrap value: at least ${percent(RULES.floorShare)} of new price` });
  } else if (value > cap) {
    moveTo(cap, { key: 'cap', label: 'Maximum value', adjustment: null, reason: `A used bike is capped at ${percent(RULES.capShare)} of new price` });
  }
  if (roundTo100(value) !== value) {
    moveTo(roundTo100(value), { key: 'rounding', label: 'Rounding', adjustment: null, reason: 'Nearest ₹100' });
  }
  return { fairValue: value, breakdown };
}

/** Dealer view: sellingPrice - prep - paperwork - margin = buyingPrice, always. */
function calculateDealerPrices(fairValue, newPrice) {
  const rule = RULES.dealer;
  const sellingPrice = roundTo100(fairValue * (1 + rule.retailPremium));
  const preparation = roundTo100(newPrice * rule.prepShareOfNewPrice);
  const paperwork = rule.paperworkCost;
  const targetMargin = roundTo100(Math.max(sellingPrice * rule.marginShare, rule.minMargin));
  const buyingPrice = Math.max(
    sellingPrice - preparation - paperwork - targetMargin,
    roundTo100(fairValue * rule.minBuyShareOfFairValue),
  );
  const margin = sellingPrice - preparation - paperwork - buyingPrice;
  return { sellingPrice, buyingPrice, dealer: { preparation, paperwork, margin }, belowTarget: margin < targetMargin };
}

function calculateRange(fairValue, input, bike, age, suspiciousKm) {
  const r = RULES.range;
  let spread = r.base;
  if (age > 10) spread += r.old;
  if (input.accidentHistory === 'major') spread += r.majorAccident;
  if (suspiciousKm) spread += r.suspiciousKm;
  if (bike.demand === 'low') spread += r.lowDemand;
  if (bike.segment === 'electric') spread += r.electric;
  return {
    range: { low: roundTo100(fairValue * (1 - spread)), high: roundTo100(fairValue * (1 + spread)) },
    confidence: spread <= 0.065 ? 'high' : spread <= 0.105 ? 'medium' : 'low',
  };
}

function buildWarnings(input, bike, age, mileage, belowTarget) {
  const warnings = [];
  if (mileage.suspicious) warnings.push('The odometer reading is unusually low for this age. Check it against service or PUC records.');
  if (input.kmDriven / Math.max(age, 0.5) > RULES.mileage.heavyUseKmPerYear) warnings.push('Very high yearly use. Check the reading and whether the bike was used commercially.');
  if (age >= RULES.registrationExpiry.ageYears) warnings.push('Registration may have expired, and some cities (such as Delhi) restrict petrol vehicles over 15 years old.');
  if (bike.segment === 'electric') warnings.push('Battery health is not measured here. Get a battery report before agreeing a price.');
  if (input.accidentHistory === 'major') warnings.push('Get the frame and forks inspected before buying.');
  if (belowTarget) warnings.push('Low-value bike: fixed costs leave a dealer less than the target margin.');
  return warnings;
}

/**
 * Pure function: validated input + catalogue entry + date in, estimate out.
 * No I/O, so it is easy to test and to reuse.
 */
export function estimatePrice(input, { bike, variant }, now = new Date()) {
  const age = bikeAge(input.registrationYear, input.registrationMonth, now);
  const mileage = mileageFactor(input, age, bike.segment);
  const factors = buildFactors(input, bike, age, mileage);
  const { fairValue, breakdown } = calculateFairValue(input, bike, variant.price, factors);
  const { belowTarget, dealer, ...dealerPrices } = calculateDealerPrices(fairValue, variant.price);
  const { range, confidence } = calculateRange(fairValue, input, bike, age, mileage.suspicious);

  return {
    currency: 'INR',
    bike: { make: bike.make, model: bike.model, variant: variant.name, segment: bike.segment, ageYears: Number(age.toFixed(1)) },
    prices: { fairValue, ...dealerPrices, range },
    confidence,
    newPrice: variant.price,
    breakdown,
    dealerBreakdown: dealer,
    warnings: buildWarnings(input, bike, age, mileage, belowTarget),
  };
}
