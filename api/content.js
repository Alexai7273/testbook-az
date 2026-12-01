const { checkKey, sendError } = require('./_lib/tb');
const { fetchContent } = require('./_lib/content');

// GET /api/content            — content (goalId khud profile se)
// GET /api/content?goalId=xxx — kisi specific goal ka content
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const data = await fetchContent(req, res, req.query && req.query.goalId);
    res.status(200).json({ success: true, data });
  } catch (e) {
    sendError(res, e);
  }
};
