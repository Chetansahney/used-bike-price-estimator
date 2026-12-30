import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';

const year = new Date().getFullYear();
const valid = { make: 'honda', model: 'Shine 125', variant: 'Drum', registrationYear: year - 4, kmDriven: 30000, owners: 1 };
let server; let url; let token;

const send = async (path, body, auth = token) => {
  const response = await fetch(url + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth}` },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://localhost:${server.address().port}/api/v1`;
  token = (await send('/auth/login', { username: 'demo', password: 'demo123' })).body.token;
});
after(() => server.close());

test('login rejects wrong and missing credentials', async () => {
  assert.equal((await send('/auth/login', { username: 'demo', password: 'no' })).status, 401);
  assert.equal((await send('/auth/login', {})).status, 401);
});

test('protected routes need an untampered token', async () => {
  for (const bad of ['', 'abc', 'a.b', `${token}x`]) assert.equal((await send('/catalog', undefined, bad)).status, 401);
  assert.equal((await send('/catalog')).status, 200);
});

test('returns an estimate, with defaults for optional fields', async () => {
  const { status, body } = await send('/estimates', valid);
  assert.equal(status, 200);
  assert.equal(body.bike.make, 'Honda');
  assert.ok(body.prices.fairValue > 0);
});

test('an empty request reports every required field', async () => {
  const { status, body } = await send('/estimates', {});
  assert.equal(status, 422);
  assert.deepEqual(body.error.details.map((d) => d.field), ['make', 'model', 'variant', 'registrationYear', 'kmDriven', 'owners']);
});

test('rejects bad values against the right field', async () => {
  const cases = [
    ['model', { model: 'Nope' }], ['variant', { variant: 'Nope' }],
    ['registrationYear', { registrationYear: year + 1 }], ['registrationYear', { registrationYear: year - 21 }],
    ['registrationYear', { make: 'Royal Enfield', model: 'Hunter 350', variant: 'Retro', registrationYear: 2019 }],
    ['registrationYear', { make: 'Bajaj', model: 'Discover 125', variant: 'Drum', registrationYear: 2023 }],
    ['registrationMonth', { registrationMonth: 13 }],
    ['kmDriven', { kmDriven: -1 }], ['kmDriven', { kmDriven: '30000' }], ['kmDriven', { kmDriven: 1.5 }],
    ['owners', { owners: 0 }], ['condition', { condition: 'toString' }], ['insurance', { insurance: 'maybe' }],
  ];
  for (const [field, change] of cases) {
    const { status, body } = await send('/estimates', { ...valid, ...change });
    assert.equal(status, 422, JSON.stringify(change));
    assert.deepEqual(body.error.details.map((d) => d.field), [field], JSON.stringify(change));
  }
});

test('malformed JSON and unknown routes return JSON errors', async () => {
  assert.equal((await send('/estimates', '{bad')).body.error.code, 'INVALID_JSON');
  assert.equal((await send('/nope')).body.error.code, 'NOT_FOUND');
});
