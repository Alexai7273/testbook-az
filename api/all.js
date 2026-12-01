const { tbGet, checkKey, sendError } = require('./_lib/tb');

// Sabse important: ek hi call me poora account A-to-Z
// GET /api/all  (header: x-tb-token = user ka apna JWT)
module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'GET only' });
  }
  if (!checkKey(req, res)) return;
  try {
    const [profile, tests, schedule, doubts, targets, purchaseState] =
      await Promise.all([
        tbGet('v1/students/me', req),
        tbGet('v1/tests/registered', req),
        tbGet('v1/students/me/class-schedule', req),
        tbGet('v1/doubt/me', req),
        tbGet('v1/students/targets', req),
        tbGet('v1/goals/purchase-state', req),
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
        fetchedAt: new Date().toISOString(),
      },
    });
  } catch (e) {
    sendError(res, e);
  }
};
