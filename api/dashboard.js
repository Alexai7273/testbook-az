const { tbGet, checkKey, sendError } = require('./_lib/tb');

// GET /api/dashboard?type=home — dashboard info
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const type = (req.query && req.query.type) || 'home';
    const r = await tbGet('v1/dashboard-info?type=' + encodeURIComponent(type), req, res);
    res.status(200).json(r);
  } catch (e) {
    sendError(res, e);
  }
};
