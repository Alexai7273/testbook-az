// Shared Testbook API helper — ye file endpoint nahi hai (underscore folder)

const API_BASE = 'https://api.testbook.com/api/';

// ---------- JWT helpers ----------
function parseJwtPayload(tok) {
  try {
    const b = String(tok).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(b, 'base64').toString('utf8'));
  } catch (e) {
    return null;
  }
}

// Refresh token (aud=refresh) → Access token (aud=TB)
// ⚠️ Refresh tokens SINGLE-USE hain (rotation): har exchange me purana mar jata hai
//    aur naya refresh token milta hai — isliye naya token client ko wapas bhejte hain
//    (header: x-tb-new-refresh) taaki browser localStorage update kar sake.
const _fxCache = new Map();      // originalTok -> {at, newR, t}   (2-min cache)
const _fxInflight = new Map();   // parallel calls ke liye (ek hi exchange)

async function toAccessToken(tok) {
  const p = parseJwtPayload(tok);
  if (!p || p.aud !== 'refresh') return { at: tok }; // already an access token
  const hit = _fxCache.get(tok);
  if (hit && Date.now() - hit.t < 120000) return { at: hit.at, newR: hit.newR };
  if (_fxInflight.has(tok)) return _fxInflight.get(tok);

  const job = (async () => {
    const r = await fetch(API_BASE + 'v1/student/refresh/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Tb-Client': 'web,1.4',
        Accept: 'application/json',
        Origin: 'https://testbook.com',
        Referer: 'https://testbook.com/',
        'User-Agent': 'Mozilla/5.0',
      },
      body: JSON.stringify({ refreshToken: tok }),
    });
    const j = await r.json().catch(() => ({}));
    const at = j && j.data && j.data.accessToken;
    const newR = j && j.data && j.data.refreshToken;
    if (!r.ok || !at) {
      const err = new Error(
        r.status === 400
          ? 'Refresh token use ho chuka/expire — naya token paste karein.'
          : 'Refresh exchange fail (HTTP ' + r.status + ') — token check karein.'
      );
      err.status = 401;
      err.body = j;
      throw err;
    }
    _fxCache.set(tok, { at, newR, t: Date.now() });
    if (_fxCache.size > 40) _fxCache.delete(_fxCache.keys().next().value);
    return { at, newR };
  })();

  _fxInflight.set(tok, job);
  try {
    return await job;
  } finally {
    _fxInflight.delete(tok);
  }
}

// Token priority:
//   1) User ka apna token → x-tb-token header (multi-user mode)
//   2) Server env → TESTBOOK_TOKEN (owner/self mode)
// Dono me refresh token aaye toh khud access me convert + rotation propagate karta hai.
async function getToken(req, res) {
  const h = (req && req.headers) || {};
  let tok = h['x-tb-token'] || h['X-Tb-Token'];
  if (!(tok && String(tok).includes('.'))) {
    tok = process.env.TESTBOOK_TOKEN;
  }
  if (!(tok && String(tok).includes('.'))) {
    const err = new Error(
      'Token chahiye: dashboard me apna JWT paste karein, ya server par TESTBOOK_TOKEN set karein.'
    );
    err.status = 401;
    throw err;
  }
  const out = await toAccessToken(String(tok).trim());
  // rotation hui toh naya refresh token client ko bhejo (dashboard localStorage update karega)
  if (out.newR && res && typeof res.setHeader === 'function') {
    try {
      res.setHeader('x-tb-new-refresh', out.newR);
    } catch (e) { /* headers already sent — ignore */ }
  }
  return out.at;
}

// Agar API_KEY set hai to ?key= ya x-api-key header chahiye
function checkKey(req, res) {
  const key = process.env.API_KEY;
  if (!key) return true;
  const given =
    (req.query && req.query.key) ||
    (req.headers && req.headers['x-api-key']);
  if (given && String(given) === key) return true;
  res.status(401).json({
    success: false,
    error: 'API key chahiye. URL me ?key=APNI_KEY lagayein ya header x-api-key bhejein.',
  });
  return false;
}

async function tbGet(path, req, res) {
  const token = await getToken(req, res);
  const r = await fetch(API_BASE + path, {
    headers: {
      Authorization: 'Bearer ' + token,
      'X-Tb-Client': 'web,1.4',
      Accept: 'application/json',
      Origin: 'https://testbook.com',
      Referer: 'https://testbook.com/',
      'User-Agent': 'Mozilla/5.0',
    },
  });
  const text = await r.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch (e) {
    body = { raw: text.slice(0, 300) };
  }
  if (!r.ok) {
    const err = new Error('Testbook API error: HTTP ' + r.status);
    err.status = r.status;
    err.body = body;
    throw err;
  }
  return body;
}

function sendError(res, err) {
  res.status(err.status || 500).json({
    success: false,
    error: err.message,
    details: err.body || undefined,
  });
}

module.exports = { tbGet, getToken, toAccessToken, parseJwtPayload, checkKey, sendError, API_BASE };
