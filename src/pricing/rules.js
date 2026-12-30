export const RULES = {
  maxAgeYears: 20,

  registrationDrop: 0.05,

  yearlyDepreciation: [0.12, 0.10, 0.09, 0.08, 0.08, 0.07],

  segments: {
    commuter: { depreciationSpeed: 0.9, kmPerYear: 9000, lifeKm: 100000 },
    scooter: { depreciationSpeed: 1.0, kmPerYear: 7000, lifeKm: 80000 },
    sport: { depreciationSpeed: 1.1, kmPerYear: 8000, lifeKm: 80000 },
    cruiser: { depreciationSpeed: 0.85, kmPerYear: 6000, lifeKm: 100000 },
    premium: { depreciationSpeed: 1.15, kmPerYear: 6000, lifeKm: 100000 },
    electric: { depreciationSpeed: 1.5, kmPerYear: 7000, lifeKm: 70000 },
  },

  mileage: {
    weight: 0.6,
    maxBonus: 0.06,
    maxPenalty: 0.3,
    suspiciousRatio: 0.3,
    suspiciousMinAge: 3,
    heavyUseKmPerYear: 40000,
  },

  owners: { 1: 0, 2: -0.07, 3: -0.14, 4: -0.22 },
  condition: { excellent: 0.04, good: 0, fair: -0.08, poor: -0.2 },
  accident: { none: 0, minor: -0.07, major: -0.25 },
  serviceHistory: { full: 0.02, partial: 0, none: -0.04 },
  demand: { high: 0.05, normal: 0, low: -0.08 },

  registrationExpiry: { ageYears: 15, adjustment: -0.2 },

  expiredInsuranceCost: [
    { maxCc: 150, cost: 700 },
    { maxCc: 350, cost: 1400 },
    { maxCc: null, cost: 2800 },
  ],

  floorShare: 0.08,
  capShare: 0.95,

  dealer: {
    retailPremium: 0.05,
    prepShareOfNewPrice: 0.02,
    paperworkCost: 1500,
    marginShare: 0.1,
    minMargin: 2500,
    minBuyShareOfFairValue: 0.6,
  },

  range: { base: 0.06, old: 0.03, majorAccident: 0.04, suspiciousKm: 0.04, lowDemand: 0.02, electric: 0.03 },
};
