/**
 * Every number that drives a price lives here, so the model can be reviewed
 * and tuned without touching the engine. Served at GET /api/v1/pricing-rules.
 * Values are reasoned estimates, not fitted to sales data (see README).
 */
export const RULES = {
  maxAgeYears: 20,

  // Loses this the moment it is registered: a used bike is never worth a new one.
  registrationDrop: 0.05,

  // Share of remaining value lost in each year of age; the last entry repeats.
  yearlyDepreciation: [0.12, 0.10, 0.09, 0.08, 0.08, 0.07],

  segments: {
    // depreciationSpeed scales the yearly rate, kmPerYear is typical use,
    // lifeKm is the distance at which major engine/battery work is likely.
    commuter: { depreciationSpeed: 0.9, kmPerYear: 9000, lifeKm: 100000 },
    scooter: { depreciationSpeed: 1.0, kmPerYear: 7000, lifeKm: 80000 },
    sport: { depreciationSpeed: 1.1, kmPerYear: 8000, lifeKm: 80000 },
    cruiser: { depreciationSpeed: 0.85, kmPerYear: 6000, lifeKm: 100000 },
    premium: { depreciationSpeed: 1.15, kmPerYear: 6000, lifeKm: 100000 },
    electric: { depreciationSpeed: 1.5, kmPerYear: 7000, lifeKm: 70000 },
  },

  mileage: {
    weight: 0.6, // price change per lifeKm of deviation from expected km
    maxBonus: 0.06,
    maxPenalty: 0.3,
    suspiciousRatio: 0.3, // below 30% of expected km...
    suspiciousMinAge: 3, // ...on a bike at least this old
    heavyUseKmPerYear: 40000,
  },

  owners: { 1: 0, 2: -0.07, 3: -0.14, 4: -0.22 }, // 4 means "4 or more"
  condition: { excellent: 0.04, good: 0, fair: -0.08, poor: -0.2 },
  accident: { none: 0, minor: -0.07, major: -0.25 },
  serviceHistory: { full: 0.02, partial: 0, none: -0.04 },
  demand: { high: 0.05, normal: 0, low: -0.08 },

  // Private vehicle registration lasts 15 years, then needs renewal.
  registrationExpiry: { ageYears: 15, adjustment: -0.2 },

  // Approximate yearly third-party premium the buyer must pay, by engine size.
  expiredInsuranceCost: [
    { maxCc: 150, cost: 700 },
    { maxCc: 350, cost: 1400 },
    { maxCc: null, cost: 2800 },
  ],

  // Fair value limits as a share of the new price.
  floorShare: 0.08,
  capShare: 0.95,

  dealer: {
    retailPremium: 0.05, // inspection, warranty and paperwork are worth paying for
    prepShareOfNewPrice: 0.02, // standard service and detailing
    paperworkCost: 1500, // RC transfer
    marginShare: 0.1,
    minMargin: 2500,
    minBuyShareOfFairValue: 0.6, // sellers will not accept less than this
  },

  // Half-width of the price range; uncertainty adds up.
  range: { base: 0.06, old: 0.03, majorAccident: 0.04, suspiciousKm: 0.04, lowDemand: 0.02, electric: 0.03 },
};
