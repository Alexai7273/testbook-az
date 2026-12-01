const { tbGet, checkKey, sendError } = require('./_lib/tb');
const { fetchContent } = require('./_lib/content');

// Sabse important: ek hi call me poora account A-to-Z + CONTENT
// GET /api/all  (header: x-tb-token = user ka apna JWT — access ya refresh, dono chalte hain)
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const [profile, tests, schedule, doubts, targets, purchaseState, content] =
      await Promise.all([
        tbGet('v1/students/me', req, res),
        tbGet('v1/tests/registered', req, res),
        tbGet('v1/students/me/class-schedule', req, res),
        tbGet('v1/doubt/me', req, res),
        tbGet('v1/students/targets', req, res),
        tbGet('v1/goals/purchase-state', req, res),
        fetchContent(req, res, req.query && req.query.goalId),
      ]);

    const p = (profile && profile.data) || {};

    res.status(200).json({
      success: true,
      data: {
        profile: {
          _id: p._id,
          name: p.name,
          email: p.email,
          username: p.username,
          mobile: p.mobile,
          location: p.location,
          dob: p.dob,
          currentCourse: p.currentCourse,
          activeTargetIds: p.activeTargetIds,
          status: p.status,
          emailStatus: p.confirm && p.confirm.email && p.confirm.email.status,
          mobileStatus: p.confirm && p.confirm.mobile && p.confirm.mobile.status,
        },
        targets: targets,
        registeredTests: tests,
        classSchedule: schedule,
        doubts: doubts,
        purchaseState: purchaseState,
        content: content,
        fetchedAt: new Date().toISOString(),
      },
    });
  } catch (e) {
    sendError(res, e);
  }
};
