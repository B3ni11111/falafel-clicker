/* ============================================================
   התקדמות הסיפור בקליקר: שלבים, מסמכי משרד הבריאות, והרגע שבו בנימין שולח את מאור.
   כאן רק הלוגיקה והקצב. הטקסטים ב-js/content/clicker.
   אין כאן שום התייחסות ללידה מחדש: ההחלטה עליה עוד פתוחה.
   ============================================================ */
(function (root) {
  'use strict';
  const C = root.CONTENT;

  /* total = כמה כדורים נאפו בסך הכול, wait = כמה דקות משחק אחרי השלב הקודם, news = כמה מפס החדשות שייך לסיפור */
  const STAGES = [
    { total: 0,    wait: 0,  news: 0 },       // 0: בסטה רגילה
    { total: 1e8,  wait: 0,  news: 0.05 },    // 1: הכדור נפל לפינה
    { total: 1e10, wait: 20, news: 0.15 },    // 2: משרד הבריאות חוקר
    { total: 5e11, wait: 20, news: 0.40 },    // 3: דאגה גוברת
    { total: 5e13, wait: 20, news: 0.65 },    // 4: משבר. מכאן מופיע בשדרוגים השלב הראשון של האירוע (data.js)
    { news: 0.90 },                           // 5: אפוקליפסה. מתחילה כשקונים את השלב הראשון של האירוע
  ];
  const APOC = 5, MAOR_WAIT = 10, CALM_NEWS = 0.5;          // MAOR_WAIT: דקות משחק מתחילת האפוקליפסה עד שבנימין שולח את מאור
  const BENNY_SHARE = [0, 0.1, 0.2, 0.35, 0.5, 0.65];       // כמה מהלחיצות על בנימין נותנות תגובה של העלילה

  function fresh() { return { stage: 0, since: 0, docs: {}, read: {}, said: {}, maor: 0, maorSeen: false }; }
  function sanitize(d) {
    const s = fresh();
    if (!d || typeof d !== 'object') return s;
    const num = function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; };
    if (num(d.stage)) s.stage = Math.min(APOC, Math.floor(d.stage));
    if (num(d.since)) s.since = d.since;
    if (num(d.maor)) s.maor = d.maor;
    s.maorSeen = !!d.maorSeen;
    if (d.docs && typeof d.docs === 'object') Object.keys(d.docs).forEach(function (k) { if (num(d.docs[k])) s.docs[k] = d.docs[k]; });
    ['read', 'said'].forEach(function (f) { if (d[f] && typeof d[f] === 'object') Object.keys(d[f]).forEach(function (k) { if (d[f][k]) s[f][k] = true; }); });
    return s;
  }

  /* המסמכים: כל מקבץ doc.<שם> ב-documents.js. {stage=} השלב שבו הוא מגיע, {after=} כמה דקות משחק אחרי תחילת השלב.
     השורה הראשונה היא הכותרת, והשאר הן הפסקאות */
  function docs() {
    return C.sections('doc.').filter(function (s) { return s.items.length; }).map(function (s) {
      return { key: s.name.slice(4), stage: +s.flags.stage || 2, after: +s.flags.after || 0, title: s.items[0], body: s.items.slice(1) };
    });
  }

  /* צעד אחד. ctx = { playMs, allTime, eventStage }. משנה את st ומחזיר מה קרה: { stage, docs: [...], maor } */
  function step(st, ctx) {
    const out = {};
    if (st.stage < APOC && ctx.eventStage >= 1) { st.stage = APOC; st.since = ctx.playMs; out.stage = APOC; }
    else if (st.stage < APOC - 1) {
      const next = STAGES[st.stage + 1];
      if (ctx.allTime >= next.total && ctx.playMs - st.since >= next.wait * 60000) { st.stage++; st.since = ctx.playMs; out.stage = st.stage; }
    }
    const due = docs().filter(function (d) { return st.docs[d.key] === undefined && (st.stage > d.stage || (st.stage === d.stage && ctx.playMs - st.since >= d.after * 60000)); });
    if (due.length) { due.forEach(function (d) { st.docs[d.key] = ctx.playMs; }); out.docs = due.map(function (d) { return d.key; }); }
    if (st.stage >= APOC && !st.maor && ctx.playMs - st.since >= MAOR_WAIT * 60000) { st.maor = ctx.playMs || 1; out.maor = true; }
    return out;
  }

  // למצב אדמין (לראות את הטקסטים בלי לחכות): צעד אחד קדימה. המסמך הבא של השלב, ואם אין, השלב הבא, ובסוף מאור
  function skip(st, ctx) {
    const next = docs().filter(function (d) { return st.docs[d.key] === undefined && d.stage <= st.stage; }).sort(function (a, b) { return a.stage - b.stage || a.after - b.after; })[0];
    if (next) { st.docs[next.key] = ctx.playMs; return { docs: [next.key] }; }
    if (st.stage < APOC) {
      st.stage++; st.since = ctx.playMs;
      const r = step(st, { playMs: ctx.playMs, allTime: 0, eventStage: ctx.eventStage });          // רק מה שמגיע מיד עם השלב
      r.stage = st.stage;
      return r;
    }
    if (!st.maor) { st.maor = ctx.playMs || 1; return { maor: true }; }
    return {};
  }

  // בזמן שהאירוע מורגע (בתשלום) החדשות נרגעות קצת
  function newsShare(stage, calm) { return stage >= APOC && calm ? CALM_NEWS : (STAGES[stage] || STAGES[0]).news; }
  function newsPools(stage, eventStage, calm) { const p = ['news.story.' + stage]; if (stage >= APOC && eventStage && !calm) p.push('news.event.' + eventStage); return p; }

  root.STORY = { STAGES: STAGES, APOC: APOC, MAOR_WAIT: MAOR_WAIT, fresh: fresh, sanitize: sanitize, docs: docs, step: step, skip: skip, newsShare: newsShare, newsPools: newsPools, bennyShare: function (stage) { return BENNY_SHARE[stage] || 0; } };
})(typeof window !== 'undefined' ? window : globalThis);
