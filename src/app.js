import express from 'express';
import { fileURLToPath } from 'node:url';
import { isValidToken, login } from './auth.js';
import { BIKES } from './data/catalog.js';
import { estimatePrice } from './pricing/engine.js';
import { RULES } from './pricing/rules.js';
import { validateEstimate } from './validation.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

// Every error has the same shape: { error: { code, message, details? } }
const sendError = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, details } });

function requireLogin(req, res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme === 'Bearer' && isValidToken(token)) return next();
  return sendError(res, 401, 'UNAUTHORIZED', 'Please log in');
}

const api = express.Router();

api.get('/health', (req, res) => res.json({ status: 'ok' }));

api.post('/auth/login', (req, res) => {
  const session = login(req.body?.username, req.body?.password);
  if (!session) return sendError(res, 401, 'INVALID_CREDENTIALS', 'Wrong username or password');
  return res.json(session);
});

api.get('/catalog', requireLogin, (req, res) => res.json({ bikes: BIKES }));

api.get('/pricing-rules', requireLogin, (req, res) => res.json(RULES));

api.post('/estimates', requireLogin, (req, res) => {
  const now = new Date();
  const { errors, input, match } = validateEstimate(req.body, now);
  if (errors) return sendError(res, 422, 'VALIDATION_ERROR', 'Please correct the highlighted fields', errors);
  return res.json(estimatePrice(input, match, now));
});

app.use('/api/v1', api);
app.use((req, res) => sendError(res, 404, 'NOT_FOUND', 'Not found'));

// Express recognises error handlers by their four arguments.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'INVALID_JSON', 'Request body is not valid JSON');
  if (err.type === 'entity.too.large') return sendError(res, 413, 'TOO_LARGE', 'Request body is too large');
  console.error(err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong');
});

export default app;
