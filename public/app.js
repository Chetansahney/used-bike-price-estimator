const $ = (selector) => document.querySelector(selector);
const loginForm = $('#login-form');
const bikeForm = $('#bike-form');
const fields = bikeForm.elements;
const TOKEN_KEY = 'bike-estimator-token';
const MAX_AGE_YEARS = 20; // matches maxAgeYears in src/pricing/rules.js

let bikes = [];

// --- Helpers ---

async function api(path, body) {
  const headers = { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` };
  if (body) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(`/api/v1${path}`, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') showLogin('Your session has ended. Please log in again.');
    throw Object.assign(new Error(data.error?.message ?? 'Something went wrong'), { details: data.error?.details ?? [] });
  }
  return data;
}

/** Creates an element. Uses text nodes only, so data can never become HTML. */
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const rupees = (n) => `₹${Math.abs(n).toLocaleString('en-IN')}`;
const signed = (n) => (n === 0 ? '₹0' : `${n > 0 ? '+' : '−'}${rupees(n)}`);

function setOptions(select, options) {
  select.replaceChildren(...options.map(([value, label = value]) => new Option(label, value)));
}

async function whileBusy(form, task) {
  const button = form.querySelector('button');
  button.disabled = true;
  try { await task(); } finally { button.disabled = false; }
}

// --- Login ---

function showLogin(message = '') {
  sessionStorage.removeItem(TOKEN_KEY);
  $('#login-error').textContent = message;
  loginForm.hidden = false;
  $('#estimator').hidden = true;
  $('#logout').hidden = true;
}

async function showEstimator() {
  ({ bikes } = await api('/catalog'));
  setOptions(fields.make, [...new Set(bikes.map((b) => b.make))].sort().map((m) => [m]));
  updateModels();
  loginForm.hidden = true;
  $('#estimator').hidden = false;
  $('#logout').hidden = false;
}

loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  whileBusy(loginForm, async () => {
    $('#login-error').textContent = '';
    try {
      const { token } = await api('/auth/login', Object.fromEntries(new FormData(loginForm)));
      sessionStorage.setItem(TOKEN_KEY, token);
      await showEstimator();
      loginForm.reset();
    } catch (error) {
      $('#login-error').textContent = error.message;
    }
  });
});

$('#logout').addEventListener('click', () => showLogin());

// --- Bike form ---

const selectedBike = () => bikes.find((b) => b.make === fields.make.value && b.model === fields.model.value);

function updateModels() {
  setOptions(fields.model, bikes.filter((b) => b.make === fields.make.value).map((b) => [b.model]));
  updateVariants();
}

/** Only offers years in which the chosen model could have been registered. */
function updateVariants() {
  const bike = selectedBike();
  setOptions(fields.variant, bike.variants.map((v) => [v.name]));
  const thisYear = new Date().getFullYear();
  const newest = Math.min(thisYear, bike.to ? bike.to + 1 : thisYear);
  const oldest = Math.max(bike.from, thisYear - MAX_AGE_YEARS);
  const previous = fields.registrationYear.value;
  const years = Array.from({ length: newest - oldest + 1 }, (_, i) => String(newest - i));
  setOptions(fields.registrationYear, [['', 'Select'], ...years.map((y) => [y])]);
  if (years.includes(previous)) fields.registrationYear.value = previous;
}

const months = Array.from({ length: 12 }, (_, i) => [i + 1, new Date(2000, i).toLocaleString('en', { month: 'long' })]);
setOptions(fields.registrationMonth, [['', 'Not sure'], ...months]);
fields.make.addEventListener('change', updateModels);
fields.model.addEventListener('change', updateVariants);

function showFormErrors(message = '', details = []) {
  for (const field of fields) field.removeAttribute('aria-invalid');
  for (const { field } of details) fields[field]?.setAttribute('aria-invalid', 'true');
  $('#form-error').textContent = [message, ...details.map((d) => `• ${d.message}`)].join('\n');
}

/** Catches blank fields here with friendly wording; the server checks the rest. */
function findMissing(data) {
  const missing = [];
  if (!data.registrationYear) missing.push({ field: 'registrationYear', message: 'Select a registration year' });
  if (data.kmDriven === '') missing.push({ field: 'kmDriven', message: 'Enter the KM driven as a number' });
  return missing;
}

bikeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(bikeForm));
  const missing = findMissing(data);
  if (missing.length) return showFormErrors('Please complete the highlighted fields', missing);

  for (const name of ['registrationYear', 'kmDriven', 'owners']) data[name] = Number(data[name]);
  data.registrationMonth = data.registrationMonth ? Number(data.registrationMonth) : undefined;

  return whileBusy(bikeForm, async () => {
    showFormErrors();
    try {
      showResult(await api('/estimates', data));
    } catch (error) {
      showFormErrors(error.message, error.details);
    }
  });
});

// --- Result ---

const priceBox = (label, value, note, className = '') =>
  el('div', `price ${className}`, label, el('strong', '', rupees(value)), note);

const row = (label, note, amount, className = '') =>
  el('tr', className, el('td', '', label, note ? el('small', '', note) : ''), el('td', '', amount));

function stepRow(step) {
  const share = step.adjustment ? ` (${step.adjustment > 0 ? '+' : '−'}${Math.abs(step.adjustment * 100).toFixed(1)}%)` : '';
  const line = row(step.label, step.reason, `${signed(step.impact)}${share}`);
  if (step.impact) line.lastChild.className = step.impact > 0 ? 'up' : 'down';
  return line;
}

function showResult({ bike, prices, confidence, newPrice, breakdown, dealerBreakdown, warnings }) {
  const costs = dealerBreakdown;
  const content = [
    el('h2', '', `${bike.make} ${bike.model} ${bike.variant}`),
    el('div', 'prices',
      priceBox('Fair value', prices.fairValue, 'Between two individuals', 'main'),
      priceBox('Buying price', prices.buyingPrice, 'A dealer pays the owner'),
      priceBox('Selling price', prices.sellingPrice, 'A dealer charges a buyer')),
    el('p', 'hint', `Likely range ${rupees(prices.range.low)} to ${rupees(prices.range.high)}. Confidence: ${confidence}.`),
  ];
  if (warnings.length) content.push(el('ul', 'warnings', ...warnings.map((w) => el('li', '', w))));
  content.push(
    el('h3', '', 'How the fair value was worked out'),
    el('table', '',
      row('Price when new', 'Approximate ex-showroom price today', rupees(newPrice)),
      ...breakdown.map(stepRow),
      row('Fair value', '', rupees(prices.fairValue), 'total')),
    el('h3', '', 'From selling price to buying price'),
    el('table', '',
      row('Selling price', 'Fair value plus a premium for inspection and warranty', rupees(prices.sellingPrice)),
      row('Service and cleaning', '', signed(-costs.preparation)),
      row('Ownership transfer', '', signed(-costs.paperwork)),
      row('Dealer margin', '', signed(-costs.margin)),
      row('Buying price', '', rupees(prices.buyingPrice), 'total')),
  );
  $('#result').replaceChildren(...content);
  if (window.innerWidth <= 800) $('#result').scrollIntoView();
}

if (sessionStorage.getItem(TOKEN_KEY)) showEstimator().catch((error) => showLogin(error.message));
