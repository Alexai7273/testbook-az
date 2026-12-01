const { tbGet, checkKey, sendError } = require('./_lib/tb');

// GET /api/profile — poora user profile (A to Z)
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const r = await tbGet('v1/students/me', req, res);
    res.status(200).json(r);
  } catch (e) {
    sendError(res, e);
  }
};
