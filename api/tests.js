const { tbGet, checkKey, sendError } = require('./_lib/tb');

// GET /api/tests — registered tests & quizzes
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const r = await tbGet('v1/tests/registered', req, res);
    res.status(200).json(r);
  } catch (e) {
    sendError(res, e);
  }
};
