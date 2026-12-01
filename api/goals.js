const { tbGet, checkKey, sendError } = require('./_lib/tb');

// GET /api/goals — goals catalog (count + pehle 10 goals chhota karke)
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const r = await tbGet('v1/goals', req, res);
    const goals = (r.data && r.data.goals) || [];
    res.status(200).json({
      success: true,
      data: {
        count: (r.data && r.data.count) || goals.length,
        goals: goals.slice(0, 10).map((g) => ({
          _id: g._id,
          title: g.properties && g.properties.title,
          stage: g.stage,
        })),
      },
    });
  } catch (e) {
    sendError(res, e);
  }
};
