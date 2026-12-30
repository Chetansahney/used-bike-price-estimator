import { findVariant } from './data/catalog.js';
import { RULES } from './pricing/rules.js';

const MAX_KM = 300000;

const isWholeNumber = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

/**
 * Checks an estimate request and reports every problem at once.
 * Returns { errors } or { input, match }, where match is the catalogue entry.
 */
export function validateEstimate(body, now = new Date()) {
  const errors = [];
  const fail = (field, message) => errors.push({ field, message });
  const data = body && typeof body === 'object' && !Array.isArray(body) ? body : {};

  const requireText = (field) => {
    if (typeof data[field] === 'string' && data[field].trim()) return true;
    fail(field, `${field} is required`);
    return false;
  };
  const oneOf = (field, table, fallback) => {
    const value = data[field] ?? fallback;
    if (typeof value === 'string' && Object.hasOwn(table, value)) return value;
    fail(field, `${field} must be one of: ${Object.keys(table).join(', ')}`);
    return undefined;
  };

  // Make, model, variant
  let match = {};
  const hasBike = ['make', 'model', 'variant'].map(requireText).every(Boolean);
  if (hasBike) {
    match = findVariant(data.make, data.model, data.variant);
    if (!match.bike) fail('model', `${data.make} ${data.model} is not in the catalogue`);
    else if (!match.variant) fail('variant', `Unknown variant. Choose from: ${match.bike.variants.map((v) => v.name).join(', ')}`);
  }

  // Registration date
  const thisYear = now.getFullYear();
  const oldestYear = thisYear - RULES.maxAgeYears;
  const { registrationYear: year } = data;
  const month = data.registrationMonth ?? undefined;
  if (!isWholeNumber(year, oldestYear, thisYear)) {
    fail('registrationYear', `registrationYear must be a whole number from ${oldestYear} to ${thisYear}. Older bikes need a specialist valuation`);
  } else if (match.bike) {
    const { model, from, to } = match.bike;
    if (year < from) fail('registrationYear', `The ${model} was not sold before ${from}`);
    // Dealers can register leftover stock the year after a model ends.
    if (to && year > to + 1) fail('registrationYear', `The ${model} was discontinued in ${to}`);
  }
  if (month !== undefined) {
    if (!isWholeNumber(month, 1, 12)) fail('registrationMonth', 'registrationMonth must be from 1 to 12');
    else if (year === thisYear && month > now.getMonth() + 1) fail('registrationMonth', 'Registration date cannot be in the future');
  }

  // Usage and history
  if (!isWholeNumber(data.kmDriven, 0, MAX_KM)) fail('kmDriven', `kmDriven must be a whole number from 0 to ${MAX_KM}`);
  if (!isWholeNumber(data.owners, 1, 10)) fail('owners', 'owners must be a whole number from 1 to 10');

  const input = {
    registrationYear: year,
    registrationMonth: month,
    kmDriven: data.kmDriven,
    owners: data.owners,
    condition: oneOf('condition', RULES.condition, 'good'),
    accidentHistory: oneOf('accidentHistory', RULES.accident, 'none'),
    serviceHistory: oneOf('serviceHistory', RULES.serviceHistory, 'partial'),
    insurance: oneOf('insurance', { valid: 1, expired: 1 }, 'valid'),
  };
  return errors.length ? { errors } : { input, match };
}
