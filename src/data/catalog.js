/**
 * Bike catalogue: make > model > variant.
 *
 * price      Approximate ex-showroom price (INR) of the variant bought new today,
 *            or the last known price if discontinued. ILLUSTRATIVE values, entered
 *            by hand: replace with a maintained price feed before real use.
 * from / to  Model years on sale. Used to reject impossible registration years.
 * demand     Resale demand: "high" | "normal" | "low".
 */
const bike = (make, model, segment, cc, from, to, demand, variants) => ({
  make, model, segment, cc, from, to, demand,
  variants: Object.entries(variants).map(([name, price]) => ({ name, price })),
});

export const BIKES = [
  bike('Hero', 'Splendor Plus', 'commuter', 97, 2004, null, 'high', { 'Drum': 74000, 'XTEC': 78000 }),
  bike('Hero', 'HF Deluxe', 'commuter', 97, 2005, null, 'normal', { 'Kick Start': 58000, 'Self Start': 64000 }),
  bike('Honda', 'Shine 125', 'commuter', 124, 2006, null, 'high', { 'Drum': 79000, 'Disc': 83000 }),
  bike('Honda', 'Activa', 'scooter', 110, 2001, null, 'high', { 'Standard': 75000, 'Deluxe': 84000 }),
  bike('Honda', "H'ness CB350", 'cruiser', 348, 2020, null, 'normal', { 'DLX': 192000, 'DLX Pro': 195000 }),
  bike('Bajaj', 'Pulsar 150', 'commuter', 149, 2001, null, 'high', { 'Single Disc': 105000, 'Twin Disc': 112000 }),
  bike('Bajaj', 'Pulsar NS200', 'sport', 199, 2012, null, 'normal', { 'Standard': 132000 }),
  bike('Bajaj', 'Discover 125', 'commuter', 124, 2004, 2020, 'low', { 'Drum': 58000, 'Disc': 62000 }),
  bike('TVS', 'Jupiter', 'scooter', 113, 2013, null, 'high', { 'Drum': 73000, 'Disc': 82000 }),
  bike('TVS', 'Apache RTR 160 4V', 'sport', 160, 2018, null, 'normal', { 'Standard': 116000, 'Special Edition': 123000 }),
  bike('Suzuki', 'Access 125', 'scooter', 124, 2007, null, 'high', { 'Standard': 78000, 'Special Edition': 85000 }),
  bike('Yamaha', 'R15', 'sport', 155, 2008, null, 'high', { 'V4': 166000, 'M': 181000 }),
  bike('Yamaha', 'MT-15', 'sport', 155, 2019, null, 'high', { 'Standard': 155000, 'Deluxe': 160000 }),
  bike('Royal Enfield', 'Classic 350', 'cruiser', 349, 2009, null, 'high', { 'Single Channel': 181000, 'Dual Channel': 200000 }),
  bike('Royal Enfield', 'Hunter 350', 'cruiser', 349, 2022, null, 'high', { 'Retro': 138000, 'Metro': 162000 }),
  bike('Royal Enfield', 'Interceptor 650', 'premium', 648, 2018, null, 'normal', { 'Standard': 332000 }),
  bike('KTM', '390 Duke', 'premium', 399, 2013, null, 'normal', { 'Standard': 295000 }),
  bike('Ather', '450X', 'electric', 0, 2020, null, 'normal', { '2.9 kWh': 147000, '3.7 kWh': 157000 }),
  bike('Ola', 'S1 Pro', 'electric', 0, 2021, null, 'low', { 'Standard': 120000 }),
];

const same = (a, b) => a.toLowerCase() === b.trim().toLowerCase();

/** Returns { bike, variant }; either is undefined when not found. */
export function findVariant(make, model, variantName) {
  const found = BIKES.find((b) => same(b.make, make) && same(b.model, model));
  return { bike: found, variant: found?.variants.find((v) => same(v.name, variantName)) };
}
