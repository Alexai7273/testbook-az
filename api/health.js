const { getToken, checkKey } = require('./_lib/tb');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;

  let mode = 'none';
  try {
    await getToken(req, res); // throw nahi hona chahiye — bas decide karne ke liye
    mode = (req.headers && req.headers['x-tb-token']) ? 'user-token' : 'env-token';
  } catch (e) {
    mode = 'none';
  }

  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      mode, // 'user-token' (koi bhi user apna token) | 'env-token' (owner) | 'none'
      envTokenSet: Boolean(process.env.TESTBOOK_TOKEN),
      apiKeySet: Boolean(process.env.API_KEY),
      time: new Date().toISOString(),
    },
  });
};
