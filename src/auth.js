import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.TOKEN_SECRET) {
  throw new Error('Set the TOKEN_SECRET environment variable in production');
}

const SECRET = process.env.TOKEN_SECRET || 'local-development-only';
// Demo login for reviewers; it protects no personal data.
const USERNAME = process.env.DEMO_USERNAME || 'demo';
const PASSWORD = process.env.DEMO_PASSWORD || 'demo123';

const digest = (text) => createHash('sha256').update(String(text)).digest();
const safeEqual = (a, b) => timingSafeEqual(digest(a), digest(b));
const sign = (payload) => createHmac('sha256', SECRET).update(payload).digest('base64url');

/** Returns a signed token, or null if the credentials are wrong. */
export function login(username, password) {
  const valid = [safeEqual(username, USERNAME), safeEqual(password, PASSWORD)].every(Boolean);
  if (!valid) return null;
  const expires = Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sub: USERNAME, exp: expires })).toString('base64url');
  return { token: `${payload}.${sign(payload)}`, expiresIn: TOKEN_LIFETIME_SECONDS };
}

export function isValidToken(token) {
  const [payload, signature] = String(token).split('.');
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return false;
  return JSON.parse(Buffer.from(payload, 'base64url')).exp > Date.now() / 1000;
}
