// Shared Testbook API helper — ye file endpoint nahi hai (underscore folder)

const API_BASE = 'https://api.testbook.com/api/';

// Token priority:
//   1) User ka apna token → x-tb-token header (multi-user mode)
//   2) Server env → TESTBOOK_TOKEN (owner/self mode)
function getToken(req) {
  const h = (req && req.headers) || {};
  const userTok = h['x-tb-token'] || h['X-Tb-Token'];
  if (userTok && String(userTok).includes('.')) return String(userTok).trim();
  const t = process.env.TESTBOOK_TOKEN;
  if (t && t.includes('.')) return t.trim();
  const err = new Error(
    'Token chahiye: dashboard me apna JWT paste karein, ya server par TESTBOOK_TOKEN set karein.'
  );
  err.status = 401;
  throw err;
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

async function tbGet(path, req) {
  const token = getToken(req);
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

module.exports = { tbGet, getToken, checkKey, sendError, API_BASE };
