// Local test — bina deploy ke saare endpoints chala kar dekho
// Usage: node local-test.js
// Do modes test hote hain:
//   1) env mode  → TESTBOOK_TOKEN (ya ../testbook/token.txt)
//   2) header mode → x-tb-token (multi-user: koi bhi user apna token)

const fs = require('fs');
const path = require('path');

if (!process.env.TESTBOOK_TOKEN) {
  const candidates = [
    path.join(__dirname, 'token.txt'),
    path.join(__dirname, 'testbook', 'token.txt'),
    path.join(__dirname, '..', 'testbook', 'token.txt'),
  ];
  let loaded = null;
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) { loaded = { p, t: fs.readFileSync(p, 'utf8').trim() }; break; }
    } catch (e) { /* agla try karo */ }
  }
  if (loaded) {
    process.env.TESTBOOK_TOKEN = loaded.t;
    console.log('→ token ' + loaded.p + ' se load hua');
  } else {
    console.error('❌ Token nahi mila. TESTBOOK_TOKEN env set karo ya token.txt rakho (repo root me).');
    process.exit(1);
  }
}

const endpoints = ['health', 'profile', 'tests', 'schedule', 'doubts', 'targets', 'dashboard', 'goals', 'content', 'all'];

function mockRes() {
  return {
    _status: 200,
    _headers: {},
    status(c) { this._status = c; return this; },
    json(j) { this._body = j; return this; },
    setHeader(k, v) { this._headers[k] = v; },
    getHeader(k) { return this._headers[k]; },
  };
}

(async () => {
  console.log('\n═══ MODE 1: env token (owner) ═══');
  for (const name of endpoints) {
    const mod = require('./api/' + name);
    const req = { method: 'GET', query: {}, headers: {} };
    const res = mockRes();
    try {
      await mod(req, res);
      const body = JSON.stringify(res._body);
      const short = body.length > 140 ? body.slice(0, 140) + '…' : body;
      console.log(`[${res._status}] /api/${name}  ${short}`);
    } catch (e) {
      console.log(`[ERR] /api/${name}  ${e.message}`);
    }
  }

  console.log('\n═══ MODE 2: x-tb-token header (multi-user) ═══');
  const saved = process.env.TESTBOOK_TOKEN;
  delete process.env.TESTBOOK_TOKEN; // env hataya — sirf header se chalega

  // 2a) user ne sahi token header me bheja → 200
  {
    const mod = require('./api/profile');
    const req = { method: 'GET', query: {}, headers: { 'x-tb-token': saved } };
    const res = mockRes();
    await mod(req, res);
    console.log(`[${res._status}] /api/profile with x-tb-token  ${res._status === 200 ? '✅ user ka data aaya' : JSON.stringify(res._body).slice(0, 120)}`);
  }

  // 2b) koi token nahi → 401 (friendly message)
  {
    const mod = require('./api/profile');
    const req = { method: 'GET', query: {}, headers: {} };
    const res = mockRes();
    await mod(req, res);
    console.log(`[${res._status}] /api/profile without token  ${res._status === 401 ? '✅ 401 with message: ' + res._body.error : '❌ unexpected'}`);
  }

  // 2c) galat token → Testbook se error aayega
  {
    const mod = require('./api/profile');
    const req = { method: 'GET', query: {}, headers: { 'x-tb-token': 'abc.def.ghi' } };
    const res = mockRes();
    await mod(req, res);
    console.log(`[${res._status}] /api/profile with garbage token  ${res._status >= 400 ? '✅ reject hua' : '❌ unexpected ' + res._status}`);
  }

  process.env.TESTBOOK_TOKEN = saved; // wapas set
  console.log('\n✅ Saare tests done!');
})();
