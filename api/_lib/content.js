// Content module — test series, classes, groups, faculty, subscription, notifications
// Goal id khud user ke profile se nikalta hai (v2.2/students/me → currentGoal)
// Readable data: full description HTML, FAQs, features, highlights, syllabus

const { tbGet } = require('./tb');

function stripHtml(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

// kuch fields array nahi hote (object/string aate hain) — sabko array banao
function asArray(v) {
  if (Array.isArray(v)) return v;
  if (v == null) return [];
  if (typeof v === 'object') return Object.values(v);
  return [v];
}

async function fetchContent(req, res, goalIdParam) {
  // 1) pehle apna profile (isme currentGoal hota hai)
  const me = await tbGet('v2.2/students/me', req, res);
  const md = (me && me.data) || {};
  const mid = md._id;
  const goalId = String(
    goalIdParam || md.currentGoal || (md.activeGoalIds || [])[0] || ''
  ).trim();
  const g = encodeURIComponent(goalId);

  // 2) content endpoints parallel me
  const jobs = {};
  if (goalId) {
    jobs.testSeries = tbGet(
      'v2/test-series?goalIds=' + g + '&skip=0&limit=24&notEnrolled=false', req, res);
    jobs.classes = tbGet(
      'v2.1/classes?goalIds=' + g + '&skip=0&limit=24', req, res);
    jobs.groups = tbGet(
      'v2/study-tab/groups?goalIds=' + g, req, res);
    jobs.faculties = tbGet(
      'v1/goals/' + g + '/faculty?goalId=' + g + '&skip=0&limit=16&type=allFaculty', req, res);
    jobs.subscription = tbGet(
      'v1/products/goal-subscription?gid=' + g, req, res);
  }
  jobs.notifications = mid
    ? tbGet('v2/students/' + mid + '/notification/count', req, res)
    : Promise.resolve({ data: {} });

  const keys = Object.keys(jobs);
  const vals = await Promise.allSettled(Object.values(jobs));
  const raw = {};
  keys.forEach((k, i) => {
    raw[k] =
      vals[i].status === 'fulfilled'
        ? vals[i].value
        : {
            success: false,
            error: String((vals[i].reason && vals[i].reason.message) || vals[i].reason),
          };
  });

  // 3) UI ke liye readable format (description pura, FAQs, features…)
  const ts = ((raw.testSeries || {}).data || {}).testSeries || [];
  const cl = ((raw.classes || {}).data || {}).classes || [];
  const gr = ((raw.groups || {}).data || {}).groups || [];
  const fa = ((raw.faculties || {}).data || {}).faculties || [];
  const sub = (raw.subscription || {}).data || {};
  const nt = (raw.notifications || {}).data || {};
  const subs = sub.subscriptions || [];

  const errors = {};
  Object.entries(raw).forEach(([k, v]) => {
    if (v && v.success === false) errors[k] = v.error;
  });

  return {
    goalId,
    goalFrom: goalIdParam ? 'param' : md.currentGoal ? 'currentGoal' : 'activeGoalIds',
    testSeries: ts.map((x) => {
      const det = x.details || {};
      return {
        id: det.id || x._id,
        name: det.name || x.title,
        slug: det.slug || '',
        // asli URL pattern: https://testbook.com/{slug}/test-series (verify kiya ✓)
        // slug na mile toh bhi Testbook search par bhej do — kabhi bhi "dead end" na aaye
        url: det.slug
          ? 'https://testbook.com/' + det.slug + '/test-series'
          : 'https://testbook.com/search?q=' + encodeURIComponent(det.name || x.title || ''),
        description: String(det.description || ''), // POORA readable HTML
        seoTitle: (det.seo || {}).metaTitle || '',
        isFree: Boolean(det.isFree),
        freeTestCount: det.freeTestCount,
        paidTestCount: det.paidTestCount,
        features: asArray(det.features).slice(0, 12).map((f) => ({
          title: f.title,
          subtitle: f.subtitle,
        })),
        faqs: asArray(det.faqs).slice(0, 16),
        sections: asArray(det.sections).map((s) => ({
          name: typeof s === 'object' && s ? s.name : s,
          subsections: asArray(s && s.subsections)
            .map((x) => (typeof x === 'object' && x ? x.name : x))
            .filter(Boolean),
        })),
      };
    }),
    classes: cl.map((x) => {
      const info = x.classInfo || {};
      const rating = (x.summary && x.summary.rating) || {};
      const modCount = (x.summary && x.summary.module && x.summary.module.count) || {};
      const slug = x.slug || info.slug || '';
      return {
        id: x._id,
        title: x.title,
        slug,
        // slug mile toh exact course page, warna Testbook search (hamesha ek valid raasta rahe)
        url: slug
          ? 'https://testbook.com/' + slug
          : 'https://testbook.com/search?q=' + encodeURIComponent(x.title || ''),
        exams: (x.specificExams || []).map((e) => e.name),
        rating: rating.value || rating.actual || 0,
        lessonCount: modCount.Lesson || 0,
        testCount: modCount.Test || 0,
        pitchPoints: x.pitchPoints || '',
        highlights: asArray(info.keyHighlights).slice(0, 8),
        features: asArray(info.features).slice(0, 8),
        syllabus: asArray(info.subjectWiseSyllabus).slice(0, 12),
      };
    }),
    groups: gr.map((x) => ({
      id: x._id,
      title: (x.properties || {}).title,
    })),
    faculties: fa.map((x) => ({
      id: x._id,
      name: (x.properties || {}).name,
      achievement: String((x.properties || {}).achievement || ''), // pura HTML (modal me)
      achievementShort: stripHtml((x.properties || {}).achievement),
    })),
    subscription: {
      title: sub.title || '',
      type: sub.type || '',
      count: subs.length,
      plans: subs.slice(0, 4).map((s) => ({
        title: s.title,
        cost: s.cost,
        minCost: s.minCost,
        type: s.type,
      })),
    },
    notifications: {
      total: nt.total || 0,
      unread: nt.unread || 0,
      unseen: nt.unseen || 0,
    },
    pass: {
      passProExpiry: (md.passProExpiry || {}).expiry || '',
      passOneExpiry: (md.passOneExpiry || {}).expiry || '',
      goalEnrolled: (md.goalEnrolled || []).length,
      selectedTargets: (md.selectedTargets || [])
        .map((t) => (Array.isArray(t.title) ? ((t.title[0] || {}).value) : t.title))
        .filter(Boolean)
        .slice(0, 8),
    },
    errors,
  };
}

module.exports = { fetchContent };
