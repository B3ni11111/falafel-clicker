/* ============================================================
   התקדמות הסיפור בקליקר. כאן רק הלוגיקה והקצב, הטקסטים ב-js/content/clicker.

   איך זה עובד:
   • אחרי נקודת התקדמות (TRIGGER) מופיעה בתגליות שבחנות אפשרות להתחיל. שום דבר לא מתחיל לבד.
   • כל שלב גדול (2 עד 4) נפתח במסמך "מפתח": המסמך מגיע אחרי זמן משחק, ורק פתיחה שלו מקדמת את הסיפור.
   • ההשלכות באות בהדרגה: בנימין מגיב קצת אחרי, אחר כך הכותרת, והחדשות מתמלאות לאט.
   • אחרי המסמך של שלב 4 האפוקליפסה מתחילה ומחמירה לבד (ev.level).
   • כשכל המכתבים הגיעו ונפתחו, מאור מופיע בתגליות, ואפשר לשלוח אותו (הדרישה לרמה 1 נבדקת ב-game.js).
   כל הזמנים כאן הם זמן משחק (playMs): הוא עומד כשהמשחק סגור.
   אין כאן שום התייחסות ללידה מחדש: ההחלטה עליה עוד פתוחה.
   ============================================================ */
(function (root) {
  'use strict';
  const C = root.CONTENT;

  const APOC = 4;
  const MODEL = 2;                            // מבנה העלילה בשמירה: 1 = חמישה שלבים ושמונה מסמכים, 2 = ארבעה שלבים וחמישה מסמכים
  const FROM_FIVE = [0, 1, 2, 3, 3, 4];       // שלב ישן ← שלב חדש (התכתובת הפנימית והחירום התאחדו לתקייה אחת)
  const TRIGGER = 'chain';                    // הבניין שהקנייה הראשונה שלו פותחת את האפשרות להתחיל
  const NEWS = [0, 0.05, 0.15, 0.45, 0.90];            // כמה מפס החדשות שייך לסיפור, לפי שלב
  const RAMP = 15;                            // דקות משחק עד שהחדשות מגיעות לחלק המלא של השלב
  const REACT_BENNY = 1, REACT_NEWS = 4;      // דקות משחק אחרי פתיחת מסמך: תגובה של בנימין, ואז כותרת
  const LEVEL_AT = [0, 15, 60, 120];          // דקות משחק מתחילת האפוקליפסה עד כל שלב של האירוע
  const CALM_NEWS = 0.5;                      // בזמן שהאירוע מורגע (בתשלום) החדשות נרגעות קצת
  const BENNY_SHARE = [0, 0.1, 0.2, 0.4, 0.65];        // כמה מהלחיצות על בנימין נותנות תגובה של העלילה

  // benny / news: עד איזה שלב כבר באה התגובה של בנימין והכותרת
  function fresh() { return { model: MODEL, avail: false, stage: 0, since: 0, docs: {}, read: {}, said: {}, benny: 0, news: 0, maor: 0, maorSeen: false }; }
  const num = function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; };
  function sanitize(d) {
    const s = fresh();
    if (!d || typeof d !== 'object') return s;
    if (d.model !== MODEL) d = fromFiveStages(d);
    if (num(d.stage)) s.stage = Math.min(APOC, Math.floor(d.stage));
    ['benny', 'news'].forEach(function (k) { if (num(d[k])) s[k] = Math.min(s.stage, Math.floor(d[k])); });
    if (num(d.since)) s.since = d.since;
    if (num(d.maor)) s.maor = d.maor;
    s.avail = !!d.avail || s.stage > 0;
    s.maorSeen = !!d.maorSeen;
    if (d.docs && typeof d.docs === 'object') Object.keys(d.docs).forEach(function (k) { if (num(d.docs[k])) s.docs[k] = d.docs[k]; });
    ['read', 'said'].forEach(function (f) { if (d[f] && typeof d[f] === 'object') Object.keys(d[f]).forEach(function (k) { if (d[f][k]) s[f][k] = true; }); });
    return s;
  }

  // שמירה מהזמן שהיו חמישה שלבים. מסמך מפתח של שלב שעוד לא הגיעו אליו צריך להיפתח שוב, אחרת העלילה נתקעת
  function fromFiveStages(d) {
    const out = Object.assign({}, d, { model: MODEL });
    ['stage', 'benny', 'news'].forEach(function (k) { if (num(d[k])) out[k] = FROM_FIVE[Math.min(5, Math.floor(d[k]))]; });
    out.read = Object.assign({}, d.read);
    docs().forEach(function (x) { if (x.isKey && x.stage > (out.stage || 0)) delete out.read[x.key]; });
    return out;
  }

  /* המסמכים: כל מקבץ doc.<שם> ב-documents.js. {stage=} השלב, {key} המסמך שפתיחתו פותחת את השלב, {after=} דקות משחק, {icon=} הציור בתגליות, {nohead} דף בלי הכותרת הקבועה.
     מסמך מפתח: after נספר מתחילת השלב שלפניו. מסמך רגיל: מתחילת השלב שלו. השורה הראשונה היא הכותרת, והשאר הן הפסקאות */
  function docs() {
    return C.sections('doc.').filter(function (s) { return s.items.length; }).map(function (s) {
      return { key: s.name.slice(4), stage: +s.flags.stage || 2, after: +s.flags.after || 0, isKey: !!s.flags.key, icon: s.flags.icon || 'letter', noHead: !!s.flags.nohead, title: s.items[0], body: s.items.slice(1) };
    });
  }
  function byKey(key) { return docs().filter(function (d) { return d.key === key; })[0] || null; }
  // מה שהגיע ועוד לא נפתח, ומתי נגמרו המכתבים (כולם הגיעו ונפתחו)
  function unread(st) { return docs().filter(function (d) { return st.docs[d.key] !== undefined && !st.read[d.key]; })[0] || null; }
  function lettersDone(st) { return st.stage >= APOC && docs().every(function (d) { return !!st.read[d.key]; }); }
  function maorOpen(st) { return !!st.maorSeen || lettersDone(st); }             // מאור בתגליות: אחרי המכתבים, ונשאר אחרי ששלחו אותו
  function minutes(ctx, from) { return (ctx.playMs - from) / 60000; }
  function due(d, st, age) {
    if (st.stage < 1) return false;
    if (d.isKey) return st.stage > d.stage - 1 || (st.stage === d.stage - 1 && age >= d.after);
    return st.stage > d.stage || (st.stage === d.stage && age >= d.after);
  }

  function ready(s) { return (s.owned[TRIGGER] || 0) > 0 || ((s.made && s.made[TRIGGER]) || 0) > 0; }       // made נשאר גם אחרי שמוכרים את הבניין

  function start(st, playMs) {
    if (st.stage !== 0 || !st.avail) return false;
    st.stage = 1; st.since = playMs;
    return true;
  }

  /* צעד אחד. ctx = { playMs, ready, ev: מצב האירוע ({ level, since }) }.
     משנה את st ואת ctx.ev ומחזיר מה קרה: { avail, docs: [...], benny, news, level, maor } */
  function step(st, ctx) {
    const out = {};
    if (st.stage === 0) {
      if (!st.avail && ctx.ready) { st.avail = true; out.avail = true; }
      return out;
    }
    const age = minutes(ctx, st.since);
    const list = docs().filter(function (d) { return st.docs[d.key] === undefined && due(d, st, age); });
    if (list.length) { list.forEach(function (d) { st.docs[d.key] = ctx.playMs; }); out.docs = list.map(function (d) { return d.key; }); }
    if (st.benny < st.stage && age >= REACT_BENNY) { st.benny = st.stage; out.benny = st.stage; }
    if (st.news < st.stage && age >= REACT_NEWS) { st.news = st.stage; out.news = st.stage; }
    if (st.stage >= APOC) {
      const ev = ctx.ev;
      if (ev.level < 3 && minutes(ctx, ev.since) >= LEVEL_AT[ev.level + 1]) { ev.level++; out.level = ev.level; }       // שלב אחד בכל פעם, כדי שכל אחד יוכרז
      if (!st.maorSeen) {                                       // st.maor: מתי הודיעו שמאור הופיע
        if (!lettersDone(st)) st.maor = 0;
        else if (!st.maor) { st.maor = ctx.playMs || 1; out.maor = true; }
      }
    }
    return out;
  }

  // פתיחת מסמך. רק מסמך המפתח של השלב הבא מקדם את הסיפור. מחזיר { stage } אם נפתח שלב
  function read(st, key, ctx) {
    const d = byKey(key);
    if (!d || st.docs[key] === undefined) return {};
    st.read[key] = true;
    if (!d.isKey || d.stage !== st.stage + 1) return {};
    st.stage = d.stage; st.since = ctx.playMs;
    if (st.stage === APOC) ctx.ev.since = ctx.playMs;
    return { stage: st.stage };
  }

  // מסמך המפתח שהגיע ועוד לא נפתח: בלעדיו הסיפור לא מתקדם
  function pending(st) {
    return docs().filter(function (d) { return d.isKey && d.stage === st.stage + 1 && st.docs[d.key] !== undefined && !st.read[d.key]; })[0] || null;
  }

  // לתפריט האדמין (לראות את הטקסטים בלי לחכות): צעד אחד קדימה. לא פותח מסמכים במקומך
  function skip(st, ctx) {
    if (st.stage === 0) {
      if (!st.avail) { st.avail = true; return { avail: true }; }
      start(st, ctx.playMs); return { started: true };
    }
    const next = docs().filter(function (d) { return st.docs[d.key] === undefined && (d.isKey ? d.stage <= st.stage + 1 : d.stage <= st.stage); })
      .sort(function (a, b) { return (a.isKey - b.isKey) || a.stage - b.stage || a.after - b.after; })[0];
    if (next) { st.docs[next.key] = ctx.playMs; return { docs: [next.key] }; }
    if (pending(st)) return { wait: pending(st).key };
    if (st.stage >= APOC && ctx.ev.level < 3) { ctx.ev.level++; return { level: ctx.ev.level }; }
    if (st.stage >= APOC && !st.maor && !st.maorSeen) {
      if (unread(st)) return { wait: unread(st).key };            // מאור מחכה עד שכל המכתבים נפתחו
      st.maor = ctx.playMs || 1; return { maor: true };
    }
    return {};
  }

  /* שמירה מגרסה 3 (הסיפור התקדם לבד, והאירוע התחיל בקנייה). bought = כמה שלבים של האירוע נקנו. מחזיר { story, level, since }.
     כלל: לא מחזירים אחורה, ולא מוסיפים מסמך פעמיים */
  function upgradeV3(old, bought, playMs) {
    const st = sanitize(old), list = docs();
    let level = 0, since = 0;
    const give = function (d) { if (st.docs[d.key] === undefined) st.docs[d.key] = playMs; };
    if (bought > 0 || st.stage >= APOC) {                       // כבר באירוע: אפוקליפסה, והמסמכים הקודמים בארכיון (לא נקראו)
      if (st.stage < APOC) st.since = playMs;
      st.stage = APOC; st.avail = true;
      level = bought; since = Math.max(0, playMs - LEVEL_AT[bought] * 60000);              // השלב הבא יגיע אחרי המרווח הרגיל
      list.filter(function (d) { return d.isKey || d.stage < APOC; }).forEach(give);
    } else if (st.stage >= 1) {                                 // באמצע הסיפור: נשאר באותו שלב
      list.filter(function (d) { return d.isKey && d.stage <= st.stage; }).forEach(give);
      list.filter(function (d) { return d.isKey && d.stage === st.stage + 1; }).forEach(function (d) { delete st.read[d.key]; });       // המסמך של השלב הבא: הפתיחה שלו היא מה שמקדם
    }
    st.benny = st.news = st.stage;                              // בלי גל של תגובות בטעינה
    return { story: st, level: level, since: since };
  }

  function newsShare(st, playMs, calm) {
    if (!st.stage) return 0;
    const k = Math.max(0, Math.min(1, (playMs - st.since) / 60000 / RAMP)), from = NEWS[st.stage - 1], share = from + (NEWS[st.stage] - from) * k;
    return calm && st.stage >= APOC ? Math.min(share, CALM_NEWS) : share;
  }
  // החדשות של שלב מצטרפות רק אחרי שהכותרת שלו כבר הגיעה (st.news)
  function newsPools(st, level, calm) { const p = ['news.story.' + st.news]; if (level && !calm) p.push('news.event.' + level); return p; }

  root.STORY = {
    APOC: APOC, TRIGGER: TRIGGER, LEVEL_AT: LEVEL_AT,
    fresh: fresh, sanitize: sanitize, docs: docs, byKey: byKey, ready: ready, start: start, step: step, read: read, pending: pending, skip: skip,
    unread: unread, lettersDone: lettersDone, maorOpen: maorOpen,
    upgradeV3: upgradeV3, newsShare: newsShare, newsPools: newsPools, bennyShare: function (stage) { return BENNY_SHARE[stage] || 0; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
