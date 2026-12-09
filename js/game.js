/* ============================================================
   לוגיקת המשחק + ממשק.
   התוכן (בניינים, שדרוגים) נמצא ב-data.js, והטקסטים (חדשות, דיאלוגים, מסמכים) ב-js/content. העלילה: js/systems/story.js.
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAME, ART = window.ART, TXT = window.CONTENT, DLG = window.DIALOGUE, STORY = window.STORY;
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const mk = function (tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

  const SAVE_KEY = 'falafelClicker.save.v1';
  /* הגדרות עיצוב (נשמרות בנפרד מהמשחק, כדי שאיפוס לא ימחק אותן): rainBack = גשם אחורי, rainTop = גשם עליון, fullNumbers = ספרות מלאות במקום מיליון וטריליון */
  const SETTINGS_KEY = 'falafelClicker.settings.v1';
  const SETTINGS = { rainBack: true, rainTop: true, fullNumbers: false, halo: true };
  try { const st = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); Object.keys(SETTINGS).forEach(function (k) { if (typeof st[k] === 'boolean') SETTINGS[k] = st[k]; }); } catch (e) { /* ברירת מחדל */ }
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(SETTINGS)); } catch (e) { /* אחסון חסום */ } }
  function applyHalo() { document.body.classList.toggle('no-halo', !SETTINGS.halo); }          // ההילה (הזוהר) מאחורי הפלאפל הגדול: כיתה על ה-body, ו-style.css מסתיר אותה
  applyHalo();
  const GROWTH = G.GROWTH;                     // כמה המחיר עולה בכל קנייה (מוגדר ב-data.js, כי גם מחירי השדרוגים של בניינים נגזרים ממנו)
  const BY_ID = {}; G.BUILDINGS.forEach(function (b) { BY_ID[b.id] = b; });
  const UP_BY_ID = {}; G.UPGRADES.forEach(function (u) { UP_BY_ID[u.id] = u; });
  const ACH_BY_ID = {}; G.ACHIEVEMENTS.forEach(function (a) { ACH_BY_ID[a.id] = a; });

  /* מרקם הלכלוך של העיצוב. ב-CSS הוא SVG עם feTurbulence, וצבע כזה נוצר מחדש בכל פעם שאלמנט זז או משתנה (למשל במעבר עכבר),
     וזה עומס גרפי מיותר. כאן הוא נוצר פעם אחת כתמונה רגילה, וה-CSS משתמש בה במקום. */
  (function () {
    try {
      const N = 260, cv = document.createElement('canvas');
      cv.width = cv.height = N;
      const c = cv.getContext('2d'), img = c.createImageData(N, N), d = img.data;
      let s = 12345;
      const r = function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      for (let i = 0; i < N * N; i++) {
        d[i * 4] = 43; d[i * 4 + 1] = 26; d[i * 4 + 2] = 8;
        d[i * 4 + 3] = Math.round(255 * 0.55 * (r() + r() + r()) / 3);
      }
      c.putImageData(img, 0, 0);
      document.documentElement.style.setProperty('--grime', 'url("' + cv.toDataURL() + '")');
    } catch (e) { /* נשארים עם ה-SVG שב-CSS */ }
  })();

  /* ================= עיצוב מספרים ================= */
  /* שמות המספרים הגדולים: מיליון, מיליארד ... דסיליון, ואחריהם אונדסיליון, דואודסיליון ... ועד סנטיליון (10 בחזקת 303).
     כל שם הוא 1000 פעמים הקודם. המשחק עצמו נגמר ב-10 בחזקת 308 (הגבול של המחשב). */
  const BIG = ['', 'אלף', 'מיליון', 'מיליארד', 'טריליון', 'קוודריליון', 'קווינטיליון', 'סקסטיליון', 'ספטיליון', 'אוקטיליון', 'נוניליון', 'דסיליון'];
  (function () {
    const UNITS = ['', 'אונ', 'דואו', 'טרס', 'קווטור', 'קווינ', 'סקס', 'ספטנ', 'אוקטו', 'נובמ'];   // בלי אותיות סופיות באמצע מילה
    const TENS = ['', 'דס', 'ויגינט', 'טריגינט', 'קוודראגינט', 'קווינקווגינט', 'סקסגינט', 'ספטואגינט', 'אוקטוגינט', 'נונאגינט'];
    for (let idx = 12; idx <= 102; idx++) {            // idx 12 = 10^36
      const n = idx - 1;                               // ה"-יליון" ה-n
      if (n === 100) { BIG.push('סנטיליון'); continue; }
      if (n === 101) { BIG.push('אונסנטיליון'); continue; }
      const t = Math.floor(n / 10), u = n % 10;
      BIG.push((t === 1 && u === 3 ? 'טר' : UNITS[u]) + TENS[t] + 'יליון');
    }
  })();
  // מספר קצר: עד שלוש ספרות אחרי הנקודה, ושם לכל סדר גודל
  function fmt(n, dec) {
    if (!isFinite(n)) return '∞';
    if (n < 1e6) return dec ? n.toLocaleString('en-US', { maximumFractionDigits: dec }) : Math.floor(n).toLocaleString('en-US');
    if (SETTINGS.fullNumbers) return Math.floor(n).toLocaleString('en-US');                      // מספרים מלאים: ספרות במקום מיליון וטריליון
    if (n >= Math.pow(1000, BIG.length)) { const ex = Math.floor(Math.log10(n)); return parseFloat((n / Math.pow(10, ex)).toFixed(3)) + 'e' + ex; }          // אחרי השם האחרון (כל בניין עד 1000 מגיע למחירים כאלה): כתיב מדעי
    let idx = Math.min(Math.floor(Math.log10(n) / 3), BIG.length - 1);
    let s = (n / Math.pow(1000, idx)).toFixed(3);
    if (parseFloat(s) >= 1000 && idx < BIG.length - 1) { idx++; s = (n / Math.pow(1000, idx)).toFixed(3); }   // עיגול ל-1000.000 → הסדר הבא
    return parseFloat(s) + ' ' + BIG[idx];
  }
  function fmtTime(ms) {                                                     // זמן במילים, בלי מה שאפס: "2 ימים, 3 שעות ו-5 שניות", "דקה ו-12 שניות"
    const t = Math.floor(ms / 1000), units = [[Math.floor(t / 86400), 'יום', 'ימים'], [Math.floor((t % 86400) / 3600), 'שעה', 'שעות'], [Math.floor((t % 3600) / 60), 'דקה', 'דקות'], [t % 60, 'שנייה', 'שניות']];
    const parts = units.filter(function (u) { return u[0] > 0; }).map(function (u) { return u[0] === 1 ? u[1] : u[0].toLocaleString('en-US') + ' ' + u[2]; });
    if (!parts.length) return '0 שניות';
    const last = parts.pop();
    return parts.length ? parts.join(', ') + ' ' + (/^\d/.test(last) ? 'ו-' : 'ו') + last : last;
  }

  /* ================= מצב המשחק ================= */
  /* גרסת מבנה השמירה. כשמוסיפים שדה חדש לשמירה:
       1. מוסיפים אותו ל-fresh() ול-sanitize() (sanitize מעתיק רק שדות מוכרים, אז שדה שלא נוסף שם נעלם בטעינה).
       2. אם צריך להמיר נתונים ישנים, מעלים את SAVE_VERSION ומוסיפים פונקציה ב-MIGRATIONS (המפתח הוא הגרסה שממנה ממירים).
     לפני הטעינה הראשונה של שמירה מגרסה ישנה נשמר גיבוי חד-פעמי לפי הגרסה (BACKUP_KEY + '.v2' וכן הלאה), כדי שלעולם לא נאבד התקדמות אמיתית בגלל באג בהמרה. */
  const END_KEYS = ['playMs', 'rebirths', 'ach', 'achTotal', 'total', 'clicks', 'gold', 'buildings', 'upgrades', 'inspections', 'taxes', 'protections', 'doomBest', 'heaven', 'shop'];          // מה נשמר בסיכום הסיום (נשמר ברגע הסיום, לא משתנה אחר כך)
  const SAVE_VERSION = 5;
  const BACKUP_KEY = SAVE_KEY + '.backup';
  const MIGRATIONS = {
    1: function (d) { return d; },        // גרסה 1 אל 2: רק הוספנו שדות. sanitize ממלא להם ברירת מחדל
    2: function (d) { return d; },        // גרסה 2 אל 3: נוסף שדה העלילה (story)
    3: function (d) {                     // גרסה 3 אל 4: העלילה מתחילה בכפתור ומתקדמת בפתיחת מסמכים, והאירוע מתקדם לבד (ev.level) במקום בקנייה
      if (!d || typeof d !== 'object') return d;
      let bought = 0; for (let i = 1; i <= 3; i++) if (d.bought && d.bought['ev_' + i]) bought = i;
      const r = STORY.upgradeV3(d.story, bought, +d.playMs || 0);
      d.story = r.story;
      d.ev = Object.assign({}, d.ev, { level: r.level, since: r.since });
      return d;
    },
    4: function (d) { return d; },        // גרסה 4 אל 5: העלילה התקצרה לארבעה שלבים. ההמרה עצמה ב-STORY.sanitize (לפי story.model), והגרסה עלתה כדי שיישמר גיבוי
  };
  function migrate(d) {
    let v = (d && +d.v) || 1;
    while (v < SAVE_VERSION) { if (MIGRATIONS[v]) d = MIGRATIONS[v](d); v++; }
    return d;
  }
  function fresh() {
    return { v: SAVE_VERSION, name: G.DEFAULT_NAME, falafel: 0, total: 0, clicks: 0, clickMade: 0, made: {}, ev: { calmUntil: 0, pledges: 0, covenant: false, level: 0, since: 0 }, rebirths: 0, heavenLevel: 0, heavenSpent: 0, resetTotal: 0, tree: {}, perm: [], savedAt: 0, reborn: 0, golden: 0, goldClicks: 0, inspections: 0, taxes: 0, protections: 0, shop: {}, mk: null, mkMin: false, mkLight: false, mg: null, mgMin: false, plays: {}, owned: {}, bought: {}, seen: {}, ach: {}, min: {}, looks: {}, playMs: 0, ended: 0, endShown: false, endStats: null, story: STORY.fresh() };
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return fresh();
      const d = JSON.parse(raw);
      const from = (d && +d.v) || 1;
      if (from < SAVE_VERSION) backupOld(raw, from);                    // גיבוי חד-פעמי של השמירה הישנה
      return sanitize(migrate(d));
    } catch (e) { return fresh(); }
  }
  function backupOld(raw, v) { try { const k = BACKUP_KEY + '.v' + v; if (!localStorage.getItem(k)) localStorage.setItem(k, raw); } catch (e) { /* אין מקום לגיבוי: ממשיכים לטעון כרגיל */ } }
  function sanitize(d) {
    const s = fresh();
    if (!d || typeof d !== 'object') return s;
    if (typeof d.name === 'string' && d.name.trim()) s.name = d.name.slice(0, 24);
    if (s.name === 'הדוד') s.name = G.DEFAULT_NAME;                       // שם ברירת המחדל הישן
    ['falafel', 'total', 'clicks', 'clickMade', 'rebirths', 'heavenLevel', 'heavenSpent', 'resetTotal', 'savedAt', 'reborn', 'golden', 'goldClicks', 'inspections', 'taxes', 'protections', 'playMs'].forEach(function (k) { if (typeof d[k] === 'number' && isFinite(d[k]) && d[k] >= 0) s[k] = d[k]; });
    if (typeof d.goldClicks !== 'number') s.goldClicks = s.golden;                         // שמירה ישנה: עד עכשיו כל לחיצה נתנה מטבע, אז הספירות זהות
    G.BUILDINGS.forEach(function (b) {
      const mm = d.made && d.made[b.id];
      if (typeof mm === 'number' && isFinite(mm) && mm > 0) s.made[b.id] = mm;                // כמה כדורים ייצר כל בניין בסך הכול (הישגי "ייצור")
      const n = d.owned && d.owned[b.id];
      if (typeof n === 'number' && n > 0) s.owned[b.id] = Math.min(Math.floor(n), b.id === G.FINAL_BUILDING ? 1 : G.MAX_OWNED);          // תקרה לכל בניין
      if (d.seen && d.seen[b.id]) s.seen[b.id] = true;
      if (d.min && d.min[b.id]) s.min[b.id] = true;
      const lk = b.costumes && d.looks && d.looks[b.id];                                    // תחפושות שהוחלפו בקנייה: מספר היחידה ← שם
      if (lk && typeof lk === 'object') { s.looks[b.id] = {}; Object.keys(lk).forEach(function (i) { if (+i >= 0 && +i < G.MAX_OWNED && (lk[i] === 'original' || b.costumes.indexOf(lk[i]) >= 0)) s.looks[b.id][i] = lk[i]; }); }
    });
    // סדר הקנייה נשמר (הרשימה בסטטיסטיקות מוצגת לפיו). "פיתה חמה" הוחלפה בפלאפל הצהוב, באותו מחיר.
    if (d.bought && typeof d.bought === 'object') {
      Object.keys(d.bought).forEach(function (id) {
        if (!d.bought[id]) return;
        const nid = id === 'pita' ? 'fal_yellow' : id === 'fal_purple' ? 'fal_meat' : id;      // שדרוגים שהוחלפו
        if (UP_BY_ID[nid]) s.bought[nid] = true;
      });
    }
    s.mkMin = !!d.mkMin; s.mkLight = !!d.mkLight; s.mgMin = !!d.mgMin;
    if (typeof d.ended === 'number' && d.ended > 0) s.ended = d.ended; s.endShown = !!d.endShown;
    if (d.endStats && typeof d.endStats === 'object') { s.endStats = {}; END_KEYS.forEach(function (k) { if (typeof d.endStats[k] === 'number' && isFinite(d.endStats[k]) && d.endStats[k] >= 0) s.endStats[k] = d.endStats[k]; }); }
    if (d.mg && typeof d.mg.magic === 'number' && isFinite(d.mg.magic) && d.mg.magic >= 0) s.mg = { magic: d.mg.magic, t: typeof d.mg.t === 'number' ? d.mg.t : Date.now(), cast: typeof d.mg.cast === 'number' && d.mg.cast >= 0 ? Math.floor(d.mg.cast) : 0 };
    if (d.mk && typeof d.mk === 'object' && d.mk.st && typeof d.mk.st === 'object') {                       // בורסה: מחירים והיסטוריה
      s.mk = { t: typeof d.mk.t === 'number' ? d.mk.t : Date.now(), st: {}, hi: typeof d.mk.hi === 'number' ? d.mk.hi : 0, pr: typeof d.mk.pr === 'number' ? d.mk.pr : 0 };
      (G.STOCKS || []).forEach(function (sd) {
        const x = d.mk.st[sd.b]; if (!x || typeof x.p !== 'number' || !(x.p > 0)) return;
        s.mk.st[sd.b] = { p: x.p, m: x.m | 0, dur: x.dur | 0, held: Math.max(0, Math.floor(x.held) || 0), spent: Math.max(0, +x.spent || 0), h: Array.isArray(x.h) ? x.h.filter(function (v) { return typeof v === 'number'; }).slice(-60) : [] };
      });
    }
    (G.SHOP || []).forEach(function (it) { if (d.shop && d.shop[it.id]) s.shop[it.id] = true; });
    (G.SKINS || []).forEach(function (sk) { if (d.skins && d.skins[sk.id]) s.bought[sk.id] = true; });             // שמירה מהענף הישן: תחפושות של מאור נקנו בנפרד, עכשיו הן שדרוגים רגילים
    (G.HEAVEN || []).forEach(function (n) { if (d.tree && d.tree[n.id]) s.tree[n.id] = true; });                    // מתנות שנקנו בעץ של הלידה מחדש
    if (d.ev && typeof d.ev === 'object') {                                                                          // מצב האירוע: הרגעה, כמה פעמים הרגעת, חוזה קבוע, באיזה שלב הוא ומתי התחיל (בזמן משחק)
      s.ev.calmUntil = +d.ev.calmUntil > 0 ? +d.ev.calmUntil : 0; s.ev.pledges = Math.max(0, Math.floor(+d.ev.pledges) || 0); s.ev.covenant = !!d.ev.covenant;
      s.ev.level = Math.max(0, Math.min(3, Math.floor(+d.ev.level) || 0)); s.ev.since = +d.ev.since > 0 ? +d.ev.since : 0;
    }
    if (Array.isArray(d.perm)) s.perm = d.perm.filter(function (id) { return typeof id === 'string' && UP_BY_ID[id]; }).slice(0, 12);       // שדרוגים ששמורים בין לידות
    if (typeof d.goldSpent === 'number' && isFinite(d.goldSpent) && d.goldSpent >= 0) s.goldSpent = d.goldSpent;
    s.gl = {};
    if (d.gl && typeof d.gl === 'object') G.BUILDINGS.forEach(function (b) { const n = d.gl[b.id]; if (typeof n === 'number' && n > 0) s.gl[b.id] = Math.floor(n); });
    G.ACHIEVEMENTS.forEach(function (a) { if (d.ach && d.ach[a.id]) s.ach[a.id] = true; });
    if (d.achBackup && typeof d.achBackup === 'object') { s.achBackup = {}; G.ACHIEVEMENTS.forEach(function (a) { if (d.achBackup[a.id]) s.achBackup[a.id] = true; }); }       // אדמין: מה היה לפני "לפתוח את כל ההישגים"
    if (d.plays && typeof d.plays === 'object') {           // כמה פעמים שיחקו בכל מיני-גיים (קובע את רמת הקושי)
      Object.keys(d.plays).forEach(function (k) { const n = d.plays[k]; if (typeof n === 'number' && isFinite(n) && n >= 0) s.plays[k] = Math.floor(n); });
    }
    s.story = STORY.sanitize(d.story);
    return s;
  }
  function save(quiet) {
    try { S.savedAt = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); if (!quiet) floatText('נשמר ✔', innerWidth / 2, 100); } catch (e) { /* אחסון חסום – מתעלמים */ }
  }

  let S = load();
  let cps = 0, clickValue = 1, clickPct = 0, bMult = {}, gMult = 1, fingAdd = 0, bShare = {};
  let FX = G.heavenFx(S.tree);                                                    // מה המתנות של הלידה מחדש עושות עכשיו (מתעדכן ב-recalc)
  let GF = 1, GL = 1, GE = 1;                                                     // פלאפל זהוב: מכפיל להמתנה בין הופעות (קטן = תכוף), למשך ההישארות על המסך, ולמשך ההשפעות (מתעדכן ב-recalc, משדרוגי המזל)
  function achCount() { return Object.keys(S.ach).length; }                       // כל ההישגים שנפתחו (גם הסודיים) מעלים את הטחינה
  function catMilk() { return achCount() * G.MILK_PER_ACH * FX.catPower; }         // הטחינה כפי שחתולי הרחוב רואים אותה
  let buyAmt = 1;

  /* כמה כדורים נותן קליק עכשיו: הבסיס (1 כפול כל ההכפלות) ועוד אחוז מהייצור בשנייה (שדרוגי האגודל, כמו העכברים ב-Cookie Clicker), כפול בונוס קליקים זמני */
  function clickGain() { return (clickValue + clickPct * effCps()) * buffClick + buffClickFlat; }

  /* כמה כדורים מייצרת יחידה אחת של הבניין לפני כל ההכפלות. בכף יש "קו האצבעות" (כמו הסמן ב-Cookie Clicker): תוספת על כל בניין אחר שיש לך,
     והיא גדלה ככל שמשלימים את השדרוגים של הקו (fingAdd, ראו data.js SCOOP_LADDER). כך הכף החלשה נשארת רלוונטית עד סוף המשחק. */
  function unitBase(b) { return b.id === 'scoop' ? b.cps + fingAdd * (totalBuildings() - (S.owned.scoop || 0)) : b.cps; }

  function recalc() {
    let click = 1, pct = 0, fing = 0, gf = 1, gl = 1, ge = 1;
    FX = G.heavenFx(S.tree);
    const milk = catMilk(), tf = 2 + FX.tier;                                // טחינה: כל הישג מוסיף קצת, וחתולי הרחוב הופכים אותה לייצור. tf: כמה מכפיל שדרוג בניין (2, ובמתנות יותר)
    bMult = {};
    gMult = 1 + S.heavenLevel * G.HEAVEN_PCT;                                // דרגת הלידה מחדש: האצה קבועה לכל הייצור
    G.BUILDINGS.forEach(function (b) { bMult[b.id] = 1; });
    G.UPGRADES.forEach(function (u) {
      if (!S.bought[u.id]) return;
      if (u.cat) gMult *= 1 + u.cat * milk;
      else if (u.gold) { gf *= u.gold.freq || 1; gl *= u.gold.life || 1; ge *= u.gold.len || 1; }          // שדרוגי מזל
      else if (u.fingers) fing = fing ? fing * u.fingers : 0.1;                  // השדרוג הראשון בקו נותן 0.1 לכל בניין אחר, וכל הבאים מכפילים את התוספת
      else if (u.building) { bMult[u.building] *= tf; if (BY_ID[u.building].clickToo) click *= tf; }
      else if (u.click) click *= u.click;
      else if (u.clickPct) pct += u.clickPct;
      else if (u.global) gMult *= u.global;
    });
    // התחפושות של מאור: מאור מייצר כפול על כל תחפושת, והבניין הקשור מקבל אחוז על כל N מאורים
    G.SKINS.forEach(function (sk) {
      if (!S.bought[sk.id]) return;
      bMult[G.MAOR] *= 2;
      bMult[sk.building] *= 1 + (S.owned[G.MAOR] || 0) / sk.per / 100;
    });
    clickPct = pct;
    fingAdd = fing;
    GF = gf * FX.goldFreq; GL = gl; GE = ge * FX.goldLen;
    if (S.ev.covenant) gMult *= 0.95;                                        // חוזה קבוע עם האירוע: מחיר של קצת ייצור
    const radio = S.shop && S.shop.radio ? 1.05 : 1;                         // רדיו בפיצוציה: מושך לקוחות (+5% ייצור)
    cps = 0; bShare = {};
    G.BUILDINGS.forEach(function (b) {
      const c = (S.owned[b.id] || 0) * unitBase(b) * bMult[b.id] * (1 + 0.1 * ((S.gl && S.gl[b.id]) || 0)) * gMult * radio;
      bShare[b.id] = c; cps += c;                                            // bShare: כמה כל בניין תורם לשנייה (לספירת "ייצור" בהישגים)
    });
    clickValue = (1 + fingAdd * (totalBuildings() - (S.owned.scoop || 0))) * click * FX.clickMult;         // גם הקליק מקבל את תוספת האצבעות
    rebuildRain();
  }
  function costFor(b, owned, n) {
    return Math.ceil(b.base * Math.pow(GROWTH, owned) * (Math.pow(GROWTH, n) - 1) / (GROWTH - 1) * buffCost * FX.discount);
  }
  /* תקרה לכל בניין (MAX_OWNED, ב-data.js). "אתה" (FINAL) אחד בלבד, והוא נעול עד שכל שאר הבניינים במקסימום */
  const MAX_OWNED = G.MAX_OWNED, FINAL = G.FINAL_BUILDING;
  function capOf(b) { return b.id === FINAL ? 1 : MAX_OWNED; }
  function allMaxed() { return G.BUILDINGS.every(function (b) { return b.id === FINAL || (S.owned[b.id] || 0) >= MAX_OWNED; }); }
  function finalLocked(b) { return b.id === FINAL && !(S.owned[FINAL] > 0) && !allMaxed(); }
  /* מכירה: מקבלים 25% ממה שהיחידות האחרונות עלו (בלי תוספת "גורל מר"). המשפטים שבעל הבסטה אומר: js/content/clicker/benjamin.js (benny.sell). */
  const SELL_RATIO = 0.25;
  let sellMode = false;
  function sellValue(b, owned, n) {
    return Math.floor(b.base * Math.pow(GROWTH, owned - n) * (Math.pow(GROWTH, n) - 1) / (GROWTH - 1) * SELL_RATIO);
  }
  function totalBuildings() { let t = 0; G.BUILDINGS.forEach(function (b) { t += S.owned[b.id] || 0; }); return t; }
  function boughtCount() { return Object.keys(S.bought).length; }

  /* ================= איקונים (אמוג'י זמני / תמונות מהתיקייה assets) ================= */
  const artOk = {}, upArtOk = {};
  const darkCache = {};                       // צלליות כהות של הפלאפלים, לשכבה האחורית בגשם (מתנקה כשהציורים נבנים מחדש)
  const typeArt = {}, typeIcon = {};          // סוגי הפלאפל (שדרוגים עם u.falafel): ציור לגשם, ואיקון 48×48 לחנות. נוצרים בקוד מהציורים של הפלאפל
  function iconHTML(b) {
    return artOk[b.id] ? '<img src="assets/buildings/' + b.id + '.png" alt="" draggable="false">' : '<span>' + b.emoji + '</span>';
  }
  // איקון של שדרוג: קודם קובץ ייעודי (assets/upgrades/<id>.png), אחרת האיקון של הבניין, אחרת אמוג'י
  function upIconHTML(u) {
    if (upArtOk[u.id]) return '<img src="assets/upgrades/' + u.id + '.png" alt="" draggable="false">';
    if (typeIcon[u.id]) return '<img src="' + typeIcon[u.id] + '" alt="" draggable="false">';
    if (u.skin) return iconHTML(BY_ID.kid);                       // תחפושת של מאור שקשורה לבניין: האיקון הרגיל של מאור מהחנות (assets/buildings/kid.png)
    return u.building ? iconHTML(BY_ID[u.building]) : '<span>' + (u.emoji || '🌶️') + '</span>';
  }
  function upFrame(u) { return u.mat !== undefined ? u.mat : u.tier; }       // 0/undefined = בלי צבע מסגרת
  // התגית הקטנה על השדרוג: ×2 לבניין, "קליק", או כמה אחוזים הוא מוסיף לכל הייצור
  function upgBadge(u) {
    return u.ev ? 'אירוע' : u.skin ? 'מאור+' : u.gold ? 'מזל' : u.cat ? 'חתולים' : u.fingers ? 'כף+' : u.building ? '×2' : u.click ? 'קליק' : u.clickPct ? 'קליק +' + Math.round(u.clickPct * 100) + '%' : '+' + Math.round((u.global - 1) * 100) + '%';
  }

  // גרסאות גוף קטנות לעמודה האמצעית: assets/buildings/<id>_row_1.png, _row_2.png ...
  // כל יחידה מקבלת גרסה אחרת (בחירה "אקראית" אבל יציבה). אם אין – משתמשים באיקון של החנות.
  const rowArt = {};
  const PLAIN_LOOK = 'original';                           // שם ה"תחפושת" של מאור בלי תחפושת (kid_row_1)
  const costumeArt = {};                                   // תחפושות שנטענו (b.costumes), לפי הסדר ברשימה
  function rowPool(b) { return (rowArt[b.id] || []).concat((costumeArt[b.id] || []).filter(Boolean)); }
  /* אקראי אבל יציב: כל סבב של כל הציורים מעורבב מחדש, כך שאין שניים זהים זה ליד זה וכל הסוגים מופיעים לפני שמשהו חוזר */
  function bagPick(i, n) {
    const order = []; for (let k = 0; k < n; k++) order.push(k);
    let seed = (Math.floor(i / n) + 1) * 2654435761 >>> 0;
    for (let k = n - 1; k > 0; k--) { seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 374761393) >>> 0; const j = (seed >>> 8) % (k + 1), t = order[k]; order[k] = order[j]; order[j] = t; }
    return order[i % n];
  }
  /* תחפושות: בכל שלישייה אחד בלי תחפושת (הציור הרגיל), והשאר מתוך הסבב. קנייה יכולה להחליף ליחידה את התחפושת (S.looks) */
  function defaultLook(b, i) {
    const t = Math.floor(i / 3), plain = t ? ((t * 2654435761 >>> 0) >>> 8) % 3 : 0;         // הראשון תמיד רגיל
    return i % 3 === plain ? PLAIN_LOOK : b.costumes[bagPick(i - t - (i % 3 > plain ? 1 : 0), b.costumes.length)];
  }
  function lookOf(b, i) { return (S.looks[b.id] && S.looks[b.id][i]) || defaultLook(b, i); }
  function lookURL(b, name) { return (costumeArt[b.id] || [])[b.costumes.indexOf(name)] || (rowArt[b.id] || [])[0] || ''; }
  function rowIconHTML(b, i) {
    const v = rowPool(b);
    if (!v.length) return iconHTML(b);
    const url = b.costumes ? lookURL(b, lookOf(b, i)) || v[0] : v[(((i + 1) * 2654435761) >>> 0) % v.length];
    return '<img src="' + url + '" alt="" draggable="false">';
  }
  /* לפעמים, כשקונים משהו, אחד המאורים שרואים בשורה מחליף תחפושת */
  const LOOK_CHANCE = 0.35;
  function maybeSwapLook() {
    if (Math.random() >= LOOK_CHANCE) return;
    G.BUILDINGS.forEach(function (b) {
      const row = b.costumes && $('#view-stand .row[data-id="' + b.id + '"]');
      if (!row) return;
      const box = $('.row-icons', row).getBoundingClientRect(), units = $$('.mini', row), all = units.map(function (el, i) { return i; });
      const seen = all.filter(function (i) { const r = units[i].getBoundingClientRect(); return box.width > 0 && r.left > box.left && r.left < box.right; });
      const from = seen.length ? seen : all.slice(0, 30);                                     // כשהבסטה לא על המסך בוחרים מהראשונים
      if (!from.length) return;
      const i = from[Math.floor(Math.random() * from.length)], now = lookOf(b, i);
      let next = Math.random() < 1 / 3 ? PLAIN_LOOK : now;
      while (next === now) next = b.costumes[Math.floor(Math.random() * b.costumes.length)];
      (S.looks[b.id] = S.looks[b.id] || {})[i] = next;
      const img = $('img', units[i]);
      if (img) img.src = lookURL(b, next);
    });
  }
  /* טעינת הציורים האמיתיים: המשחק נסתר (body.loading) עד שכולם נטענו (או נכשלו, כי לא לכל פריט יש קובץ),
     כדי שלא יופיעו לרגע הציורים הזמניים (אמוג'י, ציורי הפלאפל שנוצרים בקוד) ואז יוחלפו. אחרי 2.5 שניות מציגים בכל מקרה. */
  let pendingArt = 0, artStarted = false, appRevealed = false;
  function revealApp() { if (appRevealed) return; appRevealed = true; document.body.classList.remove('loading'); }
  function artSettled() { if (artStarted && pendingArt === 0) revealApp(); }
  function loadArt(url, ok) {
    pendingArt++;
    const img = new Image();
    img.onload = function () { try { if (ok) ok(img); } finally { pendingArt--; artSettled(); } };
    img.onerror = function () { pendingArt--; artSettled(); };
    img.src = url;
    return img;
  }
  function probeRows(b, n) {                        // טוען _row_1, _row_2... עד שחסר קובץ
    const url = 'assets/buildings/' + b.id + '_row_' + n + '.png';
    loadArt(url, function () {
      (rowArt[b.id] = rowArt[b.id] || []).push(url);
      renderStand(true);
      if (n < 16) probeRows(b, n + 1);
    });
  }
  let costumeTimer = 0;
  function loadCostumes(b) {
    (b.costumes || []).forEach(function (name, k) {
      const url = 'assets/buildings/' + b.id + '_skins/' + name + '.png';
      loadArt(url, function () {
        (costumeArt[b.id] = costumeArt[b.id] || [])[k] = url;
        clearTimeout(costumeTimer); costumeTimer = setTimeout(function () { renderStand(true); }, 60);          // ציור אחד מחדש אחרי שכולם הגיעו, ולא אחד לכל קובץ
      });
    });
  }

  // איקון המטבע (פלאפל פיקסלי) במקום אמוג'י
  let curURL = '';
  function goldImg() { return '<img class="cur gold" alt="" src="' + curURL + '">'; }          // אייקון פלאפל זהב: הפלאפל בגוון זהב
  function curImg(cls) { return '<img class="cur' + (cls ? ' ' + cls : '') + '" alt="" src="' + curURL + '">'; }
  function updateCur() { const s = partSrc.whole; curURL = s.toDataURL ? s.toDataURL() : s.src; }
  function setHTML(el, html) { if (el._h !== html) { el.innerHTML = html; el._h = html; } }

  /* ================= אלמנטים ================= */
  const els = {
    count: $('#count'), countLabel: $('#countLabel'), cps: $('#cps'), standName: $('#standName'),
    falafel: $('#falafel'), falafelCanvas: $('#falafelCanvas'), steam: $('#steam'),
    vendor: $('#vendor'), vendorWrap: $('#vendorWrap'), bubble: $('#bubble'),
    ticker: $('#tickerText'), tip: $('#tooltip'), floaters: $('#floaters'),
  };
  // המונה והקצב מתעדכנים בכל פריים, אז כותבים ל-DOM רק כשהטקסט השתנה (כתיבה חוזרת של אותו טקסט מצייר מחדש בלי סיבה)
  let lastCount = '', lastCps = '';
  // כדי שהמונה לא יזוז בזמן שהמספר רץ: במספרים הגדולים תמיד שלוש ספרות אחרי הנקודה (גם אפסים), כל ספרה בתא ברוחב קבוע (style.css),
  // והגופן נקבע לפי שם הסדר ולא לפי הספרות של הרגע
  function steadyNum(t) { return t.replace(/^(\d+)(?:\.(\d*))? (?=\D)/, function (_, int, dec) { return int + '.' + ((dec || '') + '000').slice(0, 3) + ' '; }); }
  function setCountText(raw) {
    const t = steadyNum(raw);
    if (t === lastCount) return;
    lastCount = t;
    els.count.innerHTML = t.replace(/^[\d.,]+/, function (n) { return '<span class="num">' + n.replace(/\d/g, '<i>$&</i>') + '</span>'; });
    const unit = t.indexOf(' '), len = unit < 0 ? t.length : 8 + t.length - unit - 1;                  // 8 = המספר הארוך ביותר לפני שם הסדר ("000.000 ")
    const cap = len > 11 ? Math.max(15, Math.floor(46 * (unit < 0 ? 11 : 12) / len)) + 'px, ' : '';     // מספר ארוך מתכווץ כדי להיכנס במונה
    els.count.style.fontSize = 'min(var(--count-size), ' + cap + (100 / (len * (unit < 0 ? .56 : .47))).toFixed(2) + 'cqw)';          // ובעמודה צרה: לפי רוחב המונה (cqw)
  }

  /* ================= הצגת החנות ================= */
  const bldEls = {};
  function buildStore() {
    const box = $('#buildings');
    box.innerHTML = '';
    G.BUILDINGS.forEach(function (b) {
      const btn = mk('button', 'bld');
      btn.type = 'button';
      btn.dataset.id = b.id;
      btn.innerHTML = '<div class="ico"></div><div class="bld-main"><div class="bld-name"></div><div class="bld-cost"></div></div><div class="bld-count"></div>';
      box.appendChild(btn);
      bldEls[b.id] = { root: btn, ico: $('.ico', btn), name: $('.bld-name', btn), cost: $('.bld-cost', btn), count: $('.bld-count', btn) };
    });
    refreshIcons();
  }
  function refreshIcons() {
    G.BUILDINGS.forEach(function (b) { bldEls[b.id].ico.innerHTML = iconHTML(b); });
    renderUpgrades(true);
    renderStand(true);
    if (typeof refreshAchIcons === 'function' && Object.keys(achEls).length) refreshAchIcons();
  }
  function visState(b, i) {
    if (b.id === FINAL) return (S.owned[b.id] || 0) > 0 || (S.owned[G.BUILDINGS[i - 1].id] || 0) > 0 ? 'shown' : 'hidden';          // "אתה" מופיע נעול כשיש אופה מוח, ונפתח רק כשהכול במקסימום
    if (i === 0 || (S.owned[b.id] || 0) > 0 || S.total >= b.base * 0.7) return 'shown';
    const prev = G.BUILDINGS[i - 1];
    if ((S.owned[prev.id] || 0) > 0 || S.total >= prev.base * 0.7) return 'teaser';
    return 'hidden';
  }
  function updateStore() {
    G.BUILDINGS.forEach(function (b, i) {
      const e = bldEls[b.id], st = visState(b, i);
      e.root.hidden = st === 'hidden';
      if (st === 'hidden') return;
      const owned = S.owned[b.id] || 0, sn = Math.min(buyAmt, owned), left = Math.max(0, capOf(b) - owned), atMax = left <= 0, lockF = finalLocked(b);
      const cost = sellMode ? (sn ? sellValue(b, owned, sn) : 0) : costFor(b, owned, Math.min(buyAmt, left) || 1);
      const ok = sellMode ? sn > 0 : !atMax && !lockF && S.falafel >= cost;
      e.root.classList.toggle('locked', st === 'teaser' || lockF);
      e.root.classList.toggle('locked-final', lockF);
      e.root.classList.toggle('maxed', atMax && !sellMode);
      e.root.classList.toggle('can', st === 'shown' && ok);
      e.name.textContent = st === 'teaser' ? '???' : b.name;
      setHTML(e.cost, sellMode ? (sn ? '+' + curImg() + fmt(cost) : 'אין מה למכור') : lockF ? '🔒 נעול' : atMax ? '<span class="max-tag">MAX</span>' : curImg() + fmt(cost));
      e.count.textContent = owned || '';
    });
    $$('.upg').forEach(function (u) { u.classList.toggle('can', S.falafel >= UP_BY_ID[u.dataset.id].cost); });
  }

  let upKey = '';
  function renderUpgrades(force) {
    const list = G.UPGRADES.filter(function (u) { return !S.bought[u.id] && u.unlocked(S); })
      .sort(function (a, b) { return a.cost - b.cost; });
    const key = list.map(function (u) { return u.id; }).join(',');
    if (!force && key === upKey) return;
    upKey = key;
    $('#upCount').textContent = list.length ? '(' + list.length + ')' : '';
    $('#upWrap').classList.toggle('has', list.length > 0);
    const box = $('#upgrades');
    box.innerHTML = '';
    list.forEach(function (u) {
      const d = mk('button', 'upg' + (u.click || u.clickPct ? ' click' : '') + (u.global ? ' glob' : ''));
      d.type = 'button';
      d.dataset.id = u.id;
      d.dataset.badge = upgBadge(u);
      if (upFrame(u)) d.dataset.tier = upFrame(u);                   // צבע המסגרת: החומר (או הדרגה, בבניינים בלי איקונים בחומרים)
      d.innerHTML = '<div class="ico">' + upIconHTML(u) + '</div>';
      box.appendChild(d);
    });
    updateStore();
  }

  /* ================= עמודה מרכזית ================= */
  let standKey = '';
  let lookHover = null, lookPtr = null;                        // היחידה שהעכבר עליה בשורה הצפופה, ומקום העכבר
  const lookTag = document.createElement('div');               // השם שמעליה
  lookTag.className = 'look-tag';
  lookTag.hidden = true;
  document.body.appendChild(lookTag);
  const alphaMasks = new Map();
  /* העמודה האמצעית: שורה אחת לכל בניין, בלי שם ובלי ספירה (הכול כבר בחנות).
     שורה בגובה קבוע – כשיש יותר יחידות ממה שנכנס, הן פשוט ממשיכות מעבר לקצה ונחתכות.
     כפתור "מזער" בכל שורה מעביר את הבניין לרצועת איקונים בראש הרשימה; לחיצה על איקון מחזירה אותו. */
  const ROW_MAX_ICONS = 60, CROWD_MAX_ICONS = 90;             // שורה עם תחפושות צפופה יותר, אז נכנסות בה יותר יחידות
  function renderStand(force) {
    const key = G.BUILDINGS.map(function (b) { return (S.owned[b.id] || 0) + (S.min[b.id] ? 'm' : ''); }).join(',') + (doomOpen() ? ',doom' : '');
    if (!force && key === standKey) return;
    standKey = key;
    const box = $('#view-stand');
    lookHover = null;
    lookTag.hidden = true;
    box.innerHTML = '';
    const owned = G.BUILDINGS.filter(function (b) { return (S.owned[b.id] || 0) > 0; });
    if (!owned.length) {
      return;                                 // בלי הודעה "הבסטה ריקה": הבסטה פשוט נשארת ריקה
    }
    const mins = owned.filter(function (b) { return S.min[b.id]; });
    if (mins.length) {
      const bar = mk('div', 'minbar');
      mins.forEach(function (b) {
        const btn = mk('button', 'minico');
        btn.type = 'button';
        btn.dataset.id = b.id;
        btn.setAttribute('aria-label', b.name + ' (לחץ להרחבה)');
        btn.innerHTML = '<div class="ico">' + iconHTML(b) + '</div>';
        bar.appendChild(btn);
      });
      box.appendChild(bar);
    }
    owned.filter(function (b) { return !S.min[b.id]; }).forEach(function (b) {
      const crowd = !!b.costumes, shown = Math.min(S.owned[b.id], crowd ? CROWD_MAX_ICONS : ROW_MAX_ICONS);
      let icons = '';
      for (let i = 0; i < shown; i++) icons += '<div class="mini' + (crowd && i & 1 ? ' back' : '') + '"' + (crowd ? ' style="--i:' + i + '"' : '') + '>' + rowIconHTML(b, i) + '</div>';
      const row = mk('div', crowd ? 'row crowd' : 'row');
      row.dataset.id = b.id;
      row.innerHTML = '<div class="row-icons">' + icons + '</div><button type="button" class="row-min" title="מזער" aria-label="מזער">–</button>' +
        '<button type="button" class="row-gold" data-gold-row="' + b.id + '" aria-label="שדרוג בפלאפל זהב"></button>' + (S.owned[b.id] >= capOf(b) ? '<span class="row-max">MAX</span>' : '') +
        (b.id === 'tray' ? '<button type="button" class="row-mk" data-mk-toggle title="מזער או הצג את הבורסה"></button>' : b.id === 'former' ? '<button type="button" class="row-mk" data-mg-toggle title="מזער או הצג את ספר הכישופים"></button>' : '');
      if (b.id === 'kid' && doomOpen()) {                                  // כפתור הדום, משמאל לכפתור הרמה של מאור (כמו הבורסה אצל הבנק)
        const doom = mk('button', 'row-doom'), label = TXT.first('story.doom.button');
        doom.type = 'button'; doom.title = label; doom.setAttribute('aria-label', label);
        doom.innerHTML = '<img src="' + ART.doomButton() + '" alt="DOOM" draggable="false">';
        row.appendChild(doom); row.classList.add('has-doom');
      }
      box.appendChild(row);
    });
    attachMarket(box);
    syncMarketMin();
    attachGrimoire(box);
    syncGrimMin();
    updateRowGold();
    if (window.ROWBG) ROWBG.refit();                                       // הרקעים מצוירים לפי הרוחב האמיתי של השורה
    hoverLook();                                                           // השורה נבנתה מחדש מתחת לעכבר
  }
  /* ריחוף על מאור: הדמויות עולות אחת על השנייה, אז בוחרים את מי שבאמת רואים מתחת לעכבר: לפי הפיקסלים (לא לפי המלבן של התמונה)
     ובסדר השכבות (הקדמית מעל האחורית). הבחירה לפי המקומות במנוחה, כך שמי שגדל לא מסתיר את השכנים מהעכבר */
  function solidAt(img, x, y) {                                // x,y בין 0 ל-1
    let m = alphaMasks.get(img.src);
    if (!m) {
      if (!img.naturalWidth) return false;
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      try { m = { w: c.width, h: c.height, a: g.getImageData(0, 0, c.width, c.height).data }; } catch (err) { m = { w: 0 }; }        // בפתיחה מקובץ אין גישה לפיקסלים: מסתפקים במלבן
      alphaMasks.set(img.src, m);
    }
    return !m.w || m.a[(Math.floor(y * m.h) * m.w + Math.floor(x * m.w)) * 4 + 3] > 40;
  }
  function unitUnder(row, p) {
    const clip = $('.row-icons', row).getBoundingClientRect();
    if (p.x < clip.left || p.x > clip.right) return null;
    const units = $$('.mini', row);
    const order = units.map(function (el, i) { return i; }).sort(function (a, b) { return (a & 1) - (b & 1) || b - a; });          // מלמעלה למטה בציור
    for (let k = 0; k < order.length; k++) {
      const el = units[order[k]], img = $('img', el);
      if (!img) continue;
      const at = el.getBoundingClientRect(), left = at.left + img.offsetLeft, top = at.top + img.offsetTop, w = img.offsetWidth, h = img.offsetHeight;
      const x = (p.x - left) / w, y = (p.y - top) / h;
      if (x >= 0 && x < 1 && y >= 0 && y < 1 && solidAt(img, x, y)) return { i: order[k], el: el, mid: left + w / 2, top: top + h - h * 1.08 };
    }
    return null;
  }
  function hoverLook() {
    const under = lookPtr && document.elementFromPoint(lookPtr.x, lookPtr.y);
    const row = under && !under.closest('button') && under.closest('#view-stand .row.crowd');
    const hit = row ? unitUnder(row, lookPtr) : null;
    if (lookHover && (!hit || hit.el !== lookHover)) lookHover.classList.remove('hov');
    lookHover = hit && hit.el;
    lookTag.hidden = !hit;
    if (!hit) return;
    hit.el.classList.add('hov');
    const b = G.BUILDINGS.find(function (x) { return x.id === row.dataset.id; });
    lookTag.textContent = (b.costumeNames && b.costumeNames[lookOf(b, hit.i)]) || b.name;
    lookTag.style.left = Math.max(4, Math.min(window.innerWidth - lookTag.offsetWidth - 4, hit.mid - lookTag.offsetWidth / 2)) + 'px';
    lookTag.style.top = Math.max(4, hit.top - lookTag.offsetHeight - 3) + 'px';
  }
  $('#view-stand').addEventListener('pointermove', function (e) { lookPtr = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; hoverLook(); });
  $('#view-stand').addEventListener('pointerleave', function () { lookPtr = null; hoverLook(); });
  window.addEventListener('scroll', function () { if (lookPtr) hoverLook(); }, true);
  $('#view-stand').addEventListener('click', function (e) {
    const mini = e.target.closest('.minico'), minBtn = e.target.closest('.row-min');
    if (mini) { delete S.min[mini.dataset.id]; hideTip(); renderStand(true); save(true); }
    else if (minBtn) { S.min[minBtn.closest('.row').dataset.id] = true; renderStand(true); save(true); }
  });
  $('#view-stand').addEventListener('mouseover', function (e) {
    const mini = e.target.closest('.minico');
    if (mini) showTip('m', mini.dataset.id, mini); else if (tipKind === 'm') hideTip();
  });
  $('#view-stand').addEventListener('mouseleave', hideTip);
  $('#view-stand').addEventListener('mouseover', function (e) {
    const gb = e.target.closest('.row-gold');
    if (gb) showTip('g', gb.dataset.goldRow, gb); else if (tipKind === 'g') hideTip();
  });
  $('#buffs').addEventListener('mouseover', function (e) {
    const sq = e.target.closest('.buff-sq');
    if (sq) showTip('f', sq.dataset.id, sq); else if (tipKind === 'f') hideTip();
  });
  $('#buffs').addEventListener('mouseleave', function () { if (tipKind === 'f') hideTip(); });
  $('#goldCounter').addEventListener('mouseenter', function () { showTip('gc', 'x', $('#goldCounter')); });
  $('#goldCounter').addEventListener('mouseleave', hideTip);

  function updateStats() {
    const rows = [
      ['כדורים בבסטה', fmt(S.falafel)],
      ['סה"כ שנאפו', fmt(S.total)],
      ['קליקים', fmt(S.clicks)],
      ['כדורים לקליק', fmt(clickGain(), 1)],
      ['כדורים לשנייה', fmt(effCps(), 1)],
      ['פלאפלים זהובים', fmt(S.goldClicks || 0)],
      ['טחינה (מההישגים)', Math.round(achCount() * G.MILK_PER_ACH * 100) + '%'],
      ['ביקורות שעברת', fmt(S.inspections || 0)],
      ['ביקורי מס הכנסה', fmt(S.taxes || 0)],
      ['ביקורי פרוטקשן', fmt(S.protections || 0)],
      ['בניינים', fmt(totalBuildings())],
      ['שדרוגים', boughtCount() + ' / ' + G.UPGRADES.length],
      ['זמן משחק', fmtTime(S.playMs)],
    ];
    setHTML($('#statRows'), rows.map(function (r) { return '<div class="stat"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>'; }).join('') + (S.ended ? '<button type="button" class="btn end-again" data-end-again>מסך הסיום</button>' : ''));

    // למטה: כל השדרוגים שנקנו, כריבועים ברשימה מסודרת: קודם סוגי הפלאפל (מהרגיל למוגזם, לפי מחיר), אחריהם שדרוגי הבניינים מקובצים לפי בניין ודרגה
    // (כל השדרוגים של מאור יחד, וכו'), ובסוף שאר השדרוגים (קליק ומנות). מעבר עכבר (או נגיעה) מציג את המידע
    const ids = Object.keys(S.bought).filter(function (id) { return UP_BY_ID[id]; }).sort(ownedOrder);
    setHTML($('#statUps'),
      '<div class="section-title">שדרוגים שקנית (' + ids.length + ')</div>' +
      (ids.length ? '<div class="owned-grid">' + ids.map(ownedSquare).join('') + '</div>' : '<p class="dim owned-none">עוד לא קנית שדרוגים.</p>'));
  }
  /* ===== פלאפל זהב כמטבע =====
     כל לחיצה על פלאפל זהב מוסיפה אחד (S.golden). מוציאים אותם (S.goldSpent) על שדרוגי בניינים: כל רמה מוסיפה 10% לתפוקה של הבניין (S.gl[id]).
     רמה L עולה L+1 פלאפלים זהובים. מיניגיים של בניינים יתווספו כאן אחר כך. */
  function goldBalance() { return Math.floor(S.golden || 0) - Math.floor(S.goldSpent || 0); }
  function buyGold(id, el) {
    const lv = (S.gl && S.gl[id]) || 0, cost = G.GOLD_LEVEL_COST(lv);
    if (goldBalance() < cost) { if (el) nudge(el); return false; }
    S.goldSpent = (S.goldSpent || 0) + cost; S.gl = S.gl || {}; S.gl[id] = lv + 1;
    recalc(); updateStats(); renderStand(); updateRowGold(); renderDisc(); save(true);          // רמה ראשונה של מאור פותחת מיד את כפתור הדום, אם כבר שלחו אותו
    marketTick(); grimoireTick();                                           // השיפור הראשון של הבנק או של עמדת התפילין פותח את הבורסה או את ספר הכישופים מיד, עם כפתור המזעור
    return true;
  }
  function updateRowGold() {                                              // הכפתור בכל שורת בניין: שדרוג +10% בפלאפל זהב
    $$('.row-gold').forEach(function (b) {
      const lv = (S.gl && S.gl[b.dataset.goldRow]) || 0, cost = G.GOLD_LEVEL_COST(lv);
      setHTML(b, '<span class="g-lvl">LVL ' + lv + '</span><svg class="g-arrow" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 0 L10 5 H6.4 V12 H3.6 V5 H0 Z" fill="currentColor"/></svg>');
      b.classList.toggle('can', goldBalance() >= cost);
    });
    $$('.row-mk, .row-doom').forEach(function (d) { const g = d.parentNode.querySelector('.row-gold'); if (g && g.offsetWidth) d.style.right = (g.offsetWidth + (d.classList.contains('row-doom') ? 3 : 2)) + 'px'; });          // הבורסה, ספר הכישופים והדום צמודים לכפתור הרמה גם כשהמספר מתארך
    setHTML($('#goldCounter'), goldImg() + '<b>' + goldBalance() + '</b>');
  }
  $('#view-stand').addEventListener('click', function (e) {
    const btn = e.target.closest('.row-gold');
    if (btn) { e.stopPropagation(); buyGold(btn.dataset.goldRow, btn); }
  });
  // סדר הצגה של שדרוגים שנקנו, כל סוג ביחד ובסדר עולה: סוגי פלאפל, שדרוגי בניינים (לפי סדר הבניינים ואז הדרגה), הבגדים של מאור, אגודלים, קליק, תוספות (מנות), חתולים, מזל, אירועים, והשאר
  function ownedKey(u) {
    if (u.falafel) return [0, 0, u.cost];
    if (u.skin) return [2, 0, u.cost];                                           // הבגדים של מאור
    if (u.building) return [1, G.BUILDINGS.indexOf(BY_ID[u.building]), u.tier];
    if (u.clickPct) return [3, 0, u.cost];                                       // אגודלים
    if (u.click) return [4, 0, u.cost];                                          // שדרוגי קליק (עמבה, חריף, חמוצים)
    if (u.ev) return [8, 0, u.cost];
    if (u.cat) return [6, 0, u.cost];                                            // חתולים
    if (u.global) return [5, 0, u.cost];                                         // תוספות: סלט, סחוג, צ'יפס, קולה...
    if (u.gold) return [7, 0, u.cost];                                           // מזל
    return [9, 0, u.cost];
  }
  function ownedOrder(a, b) {
    const x = ownedKey(UP_BY_ID[a]), y = ownedKey(UP_BY_ID[b]);
    return (x[0] - y[0]) || (x[1] - y[1]) || (x[2] - y[2]);
  }
  function ownedSquare(id) {
    const u = UP_BY_ID[id];
    return '<div class="own' + (u.global ? ' glob' : '') + '" data-id="' + id + '" data-badge="' + upgBadge(u) + '"' + (upFrame(u) ? ' data-tier="' + upFrame(u) + '"' : '') + '>' +
      '<div class="ico">' + upIconHTML(u) + '</div></div>';
  }
  let tab = 'stand';
  $$('.tab').forEach(function (t) {
    t.addEventListener('click', function () {
      tab = t.dataset.tab;
      $$('.tab').forEach(function (x) { x.classList.toggle('active', x === t); });
      ['stand', 'stats', 'shop', 'docs'].forEach(function (k) { $('#view-' + k).hidden = k !== tab; });
      $('.tab-body').classList.toggle('dark-bg', tab === 'stats');
      if (tab === 'stats') updateStats();
      if (tab === 'shop') renderShop();
    });
  });

  /* ================= טולטיפ ================= */
  let tipKind = null, tipId = null, tipAnchor = null;
  function tipBuilding(b) {
    const i = G.BUILDINGS.indexOf(b), owned = S.owned[b.id] || 0;
    if (visState(b, i) === 'teaser') {
      return '<div class="tip-head"><div class="tip-icon silhouette">' + iconHTML(b) + '</div><div class="tip-title"><div class="tip-name">???</div></div></div><div class="tip-desc">עוד קצת פלאפל ותגלה מה זה.</div>';
    }
    if (finalLocked(b)) return '<div class="tip-head"><div class="tip-icon silhouette">' + iconHTML(b) + '</div><div class="tip-title"><div class="tip-name">' + b.name + '</div><div class="tip-owned">🔒 נעול</div></div></div><div class="tip-desc">' + G.ENDING.hint + '</div>';          // הרמז על "אתה" הנעול
    const left = Math.max(0, capOf(b) - owned), atMax = left <= 0, cost = costFor(b, owned, Math.min(buyAmt, left) || 1), each = unitBase(b) * bMult[b.id] * gMult, tot = each * owned;
    const sn = Math.min(buyAmt, owned), sval = sn ? sellValue(b, owned, sn) : 0;
    let html = '<div class="tip-head"><div class="tip-icon">' + iconHTML(b) + '</div>' +
      '<div class="tip-title"><div class="tip-name">' + b.name + '</div>' + (b.aka ? '<div class="tip-aka">שמו: ' + b.aka + '</div>' : '') + '<div class="tip-owned">בבעלותך: ' + owned + (atMax ? ' (MAX)' : '') + '</div></div>' +
      (sellMode
        ? '<div class="tip-cost ' + (sn ? 'ok' : 'no') + '">' + (sn ? '+' : '') + curImg() + fmt(sval) + '</div></div>'
        : atMax ? '<div class="tip-cost ok">MAX</div></div>' : '<div class="tip-cost ' + (S.falafel >= cost ? 'ok' : 'no') + '">' + curImg() + fmt(cost) + '</div></div>') +
      '<div class="tip-desc">' + b.desc + '</div><div class="tip-quote">' + b.quote + '</div>' +
      '<ul class="tip-stats"><li>כל אחד מייצר <b>' + fmt(each, 1) + '</b> כדורים בשנייה</li>';
    if (owned > 0) html += '<li>' + owned + ' יחידות מייצרות <b>' + fmt(tot, 1) + '</b> בשנייה' + (cps > 0 ? ' (' + parseFloat((tot / cps * 100).toFixed(1)) + '% מהסך)' : '') + '</li>';
    if (sellMode) html += '<li>' + (sn ? 'מכירה של ' + sn + ' ' + (sn === 1 ? 'יחידה' : 'יחידות') + ' מחזירה <b>' + parseFloat((SELL_RATIO * 100).toFixed(0)) + '%</b> ממחיר הקנייה' : 'אין מה למכור') + '</li>';
    buildingLinks(b).forEach(function (t) { html += '<li>' + t + '</li>'; });
    return html + '</ul>';
  }
  /* קשרים בין בניינים: נכתבים רק בטולטיפ של הבניין (בלי הדלקה על המסך): הכף עם כל שאר הבניינים (קו האצבעות), ומאור עם הבניינים שיש לו תחפושת שלהם */
  function buildingLinks(b) {                                           // כמו ב-Cookie Clicker: שם הבניין ואחוז, מודגשים. הבניין שתורם, ומה הוא נותן לבניין שמצביעים עליו
    const out = [], tip = function (name, pct) { return '<span class="tip-link">' + name + ' +' + parseFloat(pct.toFixed(pct >= 10 ? 0 : 1)) + '%</span>'; };
    if (b.id === 'scoop') {
      if (fingAdd > 0) {                                                // כל בניין אחר תורם לכף, והאחוז הוא החלק שלו מהייצור של כף אחת
        const base = unitBase(b);
        G.BUILDINGS.filter(function (x) { return x.id !== 'scoop' && (S.owned[x.id] || 0) > 0; })
          .map(function (x) { return { x: x, pct: fingAdd * S.owned[x.id] / base * 100 }; })
          .sort(function (p, q) { return q.pct - p.pct; }).slice(0, 8)
          .forEach(function (e) { out.push(tip(e.x.name, e.pct)); });
      } else out.push('בהמשך, אם תשלים את הקו של הכף, כל בניין אחר יחזק אותה.');
    }
    const sk = G.SKINS.filter(function (s) { return S.bought[s.id] && s.building === b.id; })[0];
    if (sk) out.push(tip(BY_ID[G.MAOR].name, (S.owned[G.MAOR] || 0) / sk.per));            // מאור בתחפושת של הבניין הזה
    return out;
  }
  function tipUpgrade(u) {
    const owned = !!S.bought[u.id];                                  // שדרוג שכבר נקנה (מעבר עכבר בסטטיסטיקות): בלי מחיר ובלי "לחץ כדי לקנות"
    return '<div class="tip-head"><div class="tip-icon">' + upIconHTML(u) + '</div>' +
      '<div class="tip-title"><div class="tip-name">' + u.name + '</div><div class="tip-owned">' + (u.falafel ? 'סוג פלאפל חדש' : 'שדרוג') + '</div></div>' +
      (owned ? '<div class="tip-cost ok">נקנה ✔</div></div>' : '<div class="tip-cost ' + (S.falafel >= u.cost ? 'ok' : 'no') + '">' + curImg() + fmt(u.cost) + '</div></div>') +
      '<div class="tip-desc">' + u.desc + '</div>' + (u.quote ? '<div class="tip-quote">' + u.quote + '</div>' : '') +
      (u.clickPct ? '<ul class="tip-stats"><li>בקליק אחד, עם הייצור הנוכחי: <b>+' + fmt(u.clickPct * effCps(), 1) + '</b> כדורים</li></ul>' : '') +
      (u.cat ? '<ul class="tip-stats"><li>הכפלה של כל הייצור, עם הטחינה שיש לך עכשיו: <b>×' + parseFloat((1 + u.cat * catMilk()).toFixed(2)) + '</b></li></ul>' : '') +
      (owned ? '' : '<div class="tip-hint">לחץ כדי לקנות</div>');
  }
  function tipAch(a) {
    const got = !!S.ach[a.id], hide = !got;                               // הישג שעוד לא נפתח נשאר מסתורי: לא השם ולא התנאי לפתיחה (גם בהישגי הבניינים והמספרים)
    return '<div class="tip-head"><div class="tip-icon">' + achBody(a, got) + '</div>' +
      '<div class="tip-title"><div class="tip-name">' + (hide ? '???' : a.name) + '</div><div class="tip-owned">' + (got ? 'הישג שנפתח' : 'עוד לא נפתח') + '</div></div></div>' +
      '<div class="tip-desc">' + (hide ? 'הישג מסתורי. תגלה בעצמך מה עומד מאחוריו.' : achDesc(a)) + '</div>';
  }
  function goldEach(b, lv) { return unitBase(b) * bMult[b.id] * gMult * (1 + 0.1 * lv); }
  function tipGold(b) {                                                   // טולטיפ הכפתור בשורת הבניין
    const lv = (S.gl && S.gl[b.id]) || 0, cost = G.GOLD_LEVEL_COST(lv), owned = S.owned[b.id] || 0, now = goldEach(b, lv), nxt = goldEach(b, lv + 1);
    return '<div class="tip-head"><div class="tip-icon">' + iconHTML(b) + '</div>' +
      '<div class="tip-title"><div class="tip-name">שדרוג ' + b.name + '</div><div class="tip-owned">רמה ' + lv + ' (+' + lv * 10 + '%)</div></div>' +
      '<div class="tip-cost ' + (goldBalance() >= cost ? 'ok' : 'no') + '">' + goldImg() + cost + '</div></div>' +
      '<div class="tip-desc">כל רמה מוסיפה 10% לתפוקה של ' + b.name + ' (רק שלו). משלמים בפלאפל זהב.</div>' +
      '<ul class="tip-stats"><li>כל אחד מייצר <b>' + fmt(now, 1) + '</b> בשנייה, ואחרי השדרוג <b>' + fmt(nxt, 1) + '</b></li>' +
      (owned ? '<li>' + owned + ' יחידות: <b>' + fmt(now * owned, 1) + '</b> ← <b>' + fmt(nxt * owned, 1) + '</b> בשנייה</li>' : '') + '</ul>' +
      (lv === 0 && b.minigame ? '<div class="tip-desc mg-note">מיני-גיים: <b>' + b.minigame.name + '</b> ייפתח אחרי השיפור הראשון. ' + b.minigame.desc + '</div>' : '') +
      '<div class="tip-hint">לחץ כדי לשדרג</div>';
  }
  function tipGoldInfo() {                                                // טולטיפ הקאונטר של פלאפל זהב
    return '<div class="tip-head"><div class="tip-icon">' + goldImg() + '</div><div class="tip-title"><div class="tip-name">פלאפל זהב</div><div class="tip-owned">יש לך ' + goldBalance() + '</div></div></div>' +
      '<div class="tip-desc">מטבע מיוחד. מקבלים אחד כשלוחצים על פלאפל זהוב והתוצאה טובה: תמיד כשקיבלת כדורים, ורק לפעמים רחוקות כשקיבלת מכפלה. גורל מר לא נותן מטבע, ופלאפל זהוב שכישוף זימן גם לא.</div>' +
      '<ul class="tip-stats"><li>משתמשים בו לשדרוג בניינים: כל רמה מוסיפה 10% לתפוקה של הבניין</li><li>נאספו בסך הכול ' + Math.floor(S.golden || 0) + ', הוצאת ' + Math.floor(S.goldSpent || 0) + '</li></ul>';
  }
  function tipTahini() {                                                  // טולטיפ של צנצנת הטחינה (ליד בנימין)
    const cats = G.UPGRADES.filter(function (u) { return u.cat && S.bought[u.id]; }), milk = catMilk();
    let total = 1; cats.forEach(function (u) { total *= 1 + u.cat * milk; });
    return '<div class="tip-head"><div class="tip-icon"><span>🫙</span></div><div class="tip-title"><div class="tip-name">קונטיינר טחינה</div><div class="tip-owned">הטחינה: ' + Math.round(achCount() * G.MILK_PER_ACH * 100) + '%</div></div></div>' +
      '<div class="tip-desc">כל הישג מעלה את הטחינה. חתולי הרחוב הופכים אותה לייצור: ככל שיש יותר טחינה, הם שווים יותר.</div>' +
      '<ul class="tip-stats"><li>חתולי רחוב שיש לך: <b>' + cats.length + '</b></li>' + (cats.length ? '<li>הכפלה של כל הייצור בגללם: <b>×' + fmt(total, 2) + '</b></li>' : '') + '</ul>';
  }
  const jarEl = $('#tahiniTank');                                         // קונטיינר הטחינה (מאחורי בנימין והגשם). מאחר שהוא מאחורי הכול, הטולטיפ נקבע לפי המיקום של העכבר ולא לפי אירוע עליו
  if (jarEl) {
    $('#main').addEventListener('mousemove', function (e) {
      const r = jarEl.getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (inside) { if (tipKind !== 'tj') showTip('tj', 'x', jarEl); } else if (tipKind === 'tj') hideTip();
    });
  }
  function placeWallStuff() {                                             // הקונטיינר והשוטגן עומדים מאחורי הגשם, אז הם ילדים של #main. כאן מצמידים אותם לאזור של בנימין (הדלפק והקיר שמאחוריו), בכל גודל מסך
    const vz = $('#vendorZone'), main = $('#main'), cf = $('.counter-front'), vwrap = $('#vendorWrap'), fb = $('#falafel'); if (!vz || !main || !cf || !vwrap) return;
    const v = vz.getBoundingClientRect(), m = main.getBoundingClientRect(); if (!v.width) return;
    if (jarEl) {
      // הקונטיינר צמוד לקיר השמאלי (לכיוון המלבנים), עם רווח עד הרדיו. הגובה נקבע לפי בנימין: ראש הזכוכית (איפה שהטחינה מגיעה במקסימום) עומד פי 1.75 מהגובה של בנימין מעל הדלפק, כלומר בין הפלאפל לבנימין. אם אין מקום לרוחב משמאל לרדיו, הוא קטן ביחס (אותו יחס גובה לרוחב)
      const cr = cf.getBoundingClientRect(), br = vwrap.getBoundingClientRect(), fr = fb ? fb.getBoundingClientRect() : { bottom: -1e9 };
      const benny = cr.top - br.top, wrapBottom = v.bottom - v.height * 0.2, W0 = jarEl.offsetWidth || 58, UNITS = 99, GAP = 12, WALL = 2;
      const glassTop = Math.max(cr.top - benny * 1.75, fr.bottom + 6), radioLeft = v.left - m.left + v.width * 0.5 - 125;
      const sc = Math.max(1, Math.min((wrapBottom - glassTop) / UNITS, (radioLeft - GAP - WALL) / W0));
      jarEl.style.setProperty('--tk-scale', sc.toFixed(3));
      jarEl.style.left = (WALL + W0 * (sc - 1) / 2) + 'px'; jarEl.style.bottom = (m.bottom - v.bottom + v.height * 0.2) + 'px';
    }
    const sg = $('#shotgunSpot'); if (sg) {                               // השוטגן תלוי גבוה, מעל הפתק של צנצנת הטיפים (שלא תסתיר אותו), וכולו בתוך הפאנל, בלי חיתוך
      const W = parseFloat(getComputedStyle(sg.querySelector('img') || sg).width) || 209;
      sg.style.left = Math.min(v.left - m.left + v.width * 0.54, m.width - 8 - W * 1.01) + 'px';
      sg.style.bottom = (m.bottom - v.bottom + v.height * 0.27 + 113) + 'px';
    }
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(function () { requestAnimationFrame(placeWallStuff); }); ['#main', '#stage', '#vendorZone', '#vendorWrap'].forEach(function (s) { const e = $(s); if (e) ro.observe(e); }); }
  window.addEventListener('resize', placeWallStuff); setTimeout(placeWallStuff, 0);
  function jarFill(n, total) {                                            // ביחס ישר לכל אורך הדרך: החלק המלא מול החלק הריק הוא בדיוק ההישגים שיש מול אלה שאין. קו האפס הוא המדד התחתון והמלא הוא העליון (style.css, .tk-liquid)
    return Math.max(0, Math.min(1, n / Math.max(1, total)));
  }
  function syncJar() { if (jarEl) { const n = achCount(); jarEl.style.setProperty('--fill', jarFill(n, G.ACHIEVEMENTS.length).toFixed(3)); jarEl.classList.toggle('tk-empty', n <= 0); } }          // בלי הישגים גם הקו העליון של הנוזל (שני פיקסלים) מוסתר
  function tipMini(b) {
    return '<div class="tip-head"><div class="tip-icon">' + iconHTML(b) + '</div><div class="tip-title"><div class="tip-name">' + b.name + '</div><div class="tip-owned">מוקטן. לחץ כדי להרחיב</div></div></div>';
  }
  function showTip(kind, id, anchor, force) {                        // force: מציגים גם במסך מגע (למשל לנגיעה בריבוע שדרוג בסטטיסטיקות)
    if (!force && window.matchMedia && matchMedia('(hover: none)').matches) return;
    tipKind = kind; tipId = id; tipAnchor = anchor;
    refreshTip();
  }
  function refreshTip() {
    if (!tipKind || !tipAnchor || !document.body.contains(tipAnchor)) { hideTip(); return; }
    const html = tipKind === 'd' ? tipDisc(tipId) : tipKind === 'b' ? tipBuilding(BY_ID[tipId]) :(tipKind === 'u' || tipKind === 's') ? tipUpgrade(UP_BY_ID[tipId]) : tipKind === 'm' ? tipMini(BY_ID[tipId]) : tipKind === 'g' ? tipGold(BY_ID[tipId]) : tipKind === 'gc' ? tipGoldInfo() : tipKind === 'f' ? tipBuff(tipId) : tipKind === 'k' ? tipStock(tipId) : tipKind === 'sp' ? tipSpell(tipId) : tipKind === 'mm' ? tipMeter() : tipKind === 'tj' ? tipTahini() : tipAch(ACH_BY_ID[tipId]);
    if (els.tip._h !== html) { els.tip.innerHTML = html; els.tip._h = html; }        // לא בונים מחדש את הטולטיפ (והתמונות שבו) כל רבע שנייה אם לא השתנה כלום
    els.tip.style.display = 'block';
    const r = tipAnchor.getBoundingClientRect(), p = $('#store').getBoundingClientRect();
    const tw = els.tip.offsetWidth, th = els.tip.offsetHeight;
    let x, y;
    if (tipKind === 'a' || tipKind === 'm' || tipKind === 's' || tipKind === 'g' || tipKind === 'gc' || tipKind === 'f' || tipKind === 'k' || tipKind === 'sp' || tipKind === 'mm' || tipKind === 'tj') {      // הישגים, רצועת המוקטנים ושדרוגים שנקנו (בסטטיסטיקות): ליד הפריט עצמו
      x = r.right + 8;
      if (tipKind === 'tj' || x + tw > innerWidth - 8) x = r.left - tw - 8;          // קונטיינר הטחינה: תמיד לשמאל, שלא יסתיר את בנימין
      y = r.top - 4;
    } else {                                                // חנות: בצד הפנימי של עמודת החנות
      x = (p.left + p.width / 2 < innerWidth / 2) ? p.right + 8 : p.left - tw - 8;
      y = r.top;
    }
    y = Math.max(8, Math.min(y, innerHeight - th - 8));
    els.tip.style.left = Math.max(8, Math.min(x, innerWidth - tw - 8)) + 'px';
    els.tip.style.top = y + 'px';
  }
  function hideTip() { tipKind = tipId = tipAnchor = null; els.tip.style.display = 'none'; }

  const storeEl = $('#store');
  storeEl.addEventListener('mouseover', function (e) {
    const b = e.target.closest('.bld'), u = e.target.closest('.upg'), d = e.target.closest('.disc');
    if (d) showTip('d', d.dataset.key, d);
    else if (b) showTip('b', b.dataset.id, b);
    else if (u) showTip('u', u.dataset.id, u);
    else hideTip();
  });
  storeEl.addEventListener('mouseleave', hideTip);
  storeEl.addEventListener('scroll', hideTip, true);
  const achView = $('#statAch');
  achView.addEventListener('mouseover', function (e) {
    const t = e.target.closest('.ach');
    if (t) showTip('a', t.dataset.id, t); else hideTip();
  });
  achView.addEventListener('mouseleave', hideTip);
  // סטטיסטיקות: ריבועי השדרוגים שנקנו. מעבר עכבר מציג מידע, ובמסך מגע נוגעים (ושוב כדי לסגור)
  const statUps = $('#statUps');
  statUps.addEventListener('mouseover', function (e) {
    const o = e.target.closest('.own');
    if (o) showTip('s', o.dataset.id, o); else if (tipKind === 's') hideTip();
  });
  statUps.addEventListener('mouseleave', hideTip);
  statUps.addEventListener('click', function (e) {
    const o = e.target.closest('.own');
    if (!o) { hideTip(); return; }
    if (tipKind === 's' && tipAnchor === o) hideTip(); else showTip('s', o.dataset.id, o, true);
  });

  /* ================= קנייה ================= */
  function afterChange() {
    recalc();
    renderUpgrades();
    updateStore();
    renderStand();
    refreshTip();
  }
  $('#buildings').addEventListener('click', function (e) {
    const btn = e.target.closest('.bld');
    if (!btn) return;
    if (btn.classList.contains('locked-final')) { nudge(btn); return; }
    if (btn.classList.contains('locked')) return;
    if (sellMode) { if (!sell(BY_ID[btn.dataset.id], buyAmt, e)) nudge(btn); return; }
    if (!buy(BY_ID[btn.dataset.id], buyAmt)) nudge(btn);
  });
  // מוכר n יחידות של בניין (או את כולן, אם יש פחות). ev – האירוע, להצגת "+כדורים" ליד העכבר
  function sell(b, n, ev) {
    const owned = S.owned[b.id] || 0;
    if (!owned) return false;
    n = Math.min(n, owned);
    const val = sellValue(b, owned, n);
    S.falafel += val;
    S.owned[b.id] = owned - n;
    afterChange();
    setCountText(fmt(S.falafel));
    if (ev) floatText('+' + fmt(val), ev.clientX, ev.clientY - 20);
    sayFrom(['benny.sell.' + b.id, 'benny.sell.any']);
    return true;
  }
  // קונה n יחידות של בניין (אם יש מספיק פלאפלים). משמש גם את כפתור "קנה" בחלון הקופץ.
  function buy(b, n) {
    const owned = S.owned[b.id] || 0;
    if (finalLocked(b)) return false;                                     // "אתה" נעול עד שהכול במקסימום
    n = Math.min(n, capOf(b) - owned); if (n < 1) return false;           // לא עוברים את התקרה
    const cost = costFor(b, owned, n);
    if (S.falafel < cost) return false;
    S.falafel -= cost;
    S.owned[b.id] = owned + n;
    maybeSwapLook();
    afterChange();
    if (b.id === FINAL && !S.ended) finishGame();
    if (Math.random() < 0.3) sayFrom('benny.buy');
    return true;
  }
  /* ================= סוף המשחק: קונים את "אתה" (רק כשכל שאר הבניינים במקסימום) =================
     קנייה → הישג "אתה" → אחרי רגע מסך הסיום (הישג "נגמר המשחק", ואז סיכום, תודות וקרדיטים). הסיכום נשמר ברגע הסיום ואפשר לראות אותו שוב בסטטיסטיקות.
     אם סגרו את הדף לפני שמסך הסיום הופיע, הוא יופיע בטעינה הבאה. המשחק ממשיך אחרי הסיום. הטקסטים ב-js/content/clicker/story.js (ending). */
  function doomBest() { try { return +localStorage.getItem('doom.best.v1') || 0; } catch (e) { return 0; } }
  function endSnapshot() {
    return { playMs: S.playMs, rebirths: S.rebirths || 0, ach: achCount(), achTotal: G.ACHIEVEMENTS.length, total: (S.resetTotal || 0) + S.total, clicks: S.clicks || 0, gold: S.goldClicks || 0,
      buildings: totalBuildings(), upgrades: boughtCount(), inspections: S.inspections || 0, taxes: S.taxes || 0, protections: S.protections || 0, doomBest: doomBest(),
      heaven: S.heavenLevel || 0, shop: Object.keys(S.shop || {}).filter(function (k) { return S.shop[k]; }).length };
  }
  function finishGame() {
    S.ended = Date.now(); unlockAch('x_you'); save(true);
    setTimeout(function () { openEnding(true); }, 1500);
  }
  function openEnding(first) {
    if (first) { unlockAch('x_end'); S.endStats = endSnapshot(); S.endShown = true; save(true); }
    const st = S.endStats || endSnapshot(), E = G.ENDING;
    const rows = [['זמן משחק', fmtTime(st.playMs)], ['לידות מחדש', fmt(st.rebirths)], ['הישגים', st.ach + ' / ' + st.achTotal], ['סה"כ שנאפו', fmt(st.total)], ['קליקים', fmt(st.clicks)],
      ['פלאפלים זהובים', fmt(st.gold)], ['בניינים', fmt(st.buildings)], ['שדרוגים בסוף', fmt(st.upgrades)], ['ביקורות של משרד הבריאות', fmt(st.inspections)], ['ביקורי מס הכנסה', fmt(st.taxes)],
      ['ביקורי פרוטקשן', fmt(st.protections)], ['השיא שלך בדום', fmt(st.doomBest)], ['דרגות לידה מחדש', fmt(st.heaven)], ['דברים מהפיצוציה', fmt(st.shop)]];
    const body = mk('div', 'end-body');
    body.innerHTML = '<p class="end-sub">' + E.sub + '</p><div class="end-h">הסיכום</div>' +
      rows.map(function (r) { return '<div class="end-row end-num"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>'; }).join('') +
      '<div class="end-h">תודות</div>' + E.thanks.map(function (x) { return '<p>' + x + '</p>'; }).join('') +
      '<div class="end-h">קרדיטים</div>' + E.credits.map(function (c) { return '<div class="end-row"><span>' + c.role + '</span><span>' + c.who + '</span></div>'; }).join('');
    modal({ title: E.title, body: body, cls: 'ending', buttons: [{ label: 'המשך לשחק' }] });
  }
  $('#statRows').addEventListener('click', function (e) { if (e.target.closest('[data-end-again]')) openEnding(false); });
  setTimeout(function () { if (S.ended && !S.endShown) openEnding(true); }, 2000);
  $('#upgrades').addEventListener('click', function (e) {
    const btn = e.target.closest('.upg');
    if (!btn) return;
    const u = UP_BY_ID[btn.dataset.id];
    if (S.bought[u.id]) return;
    if (S.falafel < u.cost) { nudge(btn); return; }
    doBuyUpgrade(u);
  });
  function doBuyUpgrade(u) {
    if (S.bought[u.id] || S.falafel < u.cost) return;
    S.falafel -= u.cost;
    S.bought[u.id] = true;
    hideTip();
    maybeSwapLook();
    afterChange();
  }
  function nudge(el) {
    if (el.animate) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 160 });
  }
  $$('.amt').forEach(function (b) {
    b.addEventListener('click', function () {
      buyAmt = parseInt(b.dataset.n, 10);
      $$('.amt').forEach(function (x) { x.classList.toggle('active', x === b); });
      updateStore(); refreshTip();
    });
  });
  // מתג קנייה / מכירה
  $$('.md').forEach(function (b) {
    b.addEventListener('click', function () {
      sellMode = b.dataset.mode === 'sell';
      $$('.md').forEach(function (x) { x.classList.toggle('active', x === b); });
      storeEl.classList.toggle('selling', sellMode);
      updateStore(); refreshTip();
    });
  });

  // השדרוגים והתגליות בחנות מוצגים בשורה אחת, וכשהעכבר מעליה כל הרשימה נפתחת ודוחפת למטה את מה שמתחתיה (CSS: .upg-wrap.min.hov ב-style.css).
  // אין כפתורים: זה תמיד כך. כשהטולטיפ של שדרוג מוצג והעכבר עוזב, הוא נסגר מעצמו (mouseleave של החנות).

  /* ================= הפלאפל הגדול ================= */
  function floatText(text, x, y, cls) {
    if (els.floaters.childElementCount > 40) return;
    const f = mk('div', 'floater' + (cls ? ' ' + cls : ''));
    f.textContent = text;
    f.style.left = x + 'px';
    f.style.top = y + 'px';
    f.addEventListener('animationend', function () { f.remove(); });
    els.floaters.appendChild(f);
  }
  function clickFalafel(x, y) {
    const cv = clickGain();
    S.falafel += cv; S.total += cv; S.clicks++; S.clickMade = (S.clickMade || 0) + cv;
    floatText(fmt(cv, 1), x + (Math.random() - 0.5) * 60, y - 24);              // המספר שצף בכל לחיצה: בלי פלוס
    els.falafel.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93) rotate(-2deg)' }, { transform: 'scale(1)' }], { duration: 130, easing: 'ease-out' });
    els.vendorWrap.animate([{ transform: 'translateX(-50%) translateY(0)' }, { transform: 'translateX(-50%) translateY(3px)' }, { transform: 'translateX(-50%) translateY(0)' }], { duration: 120 });
    popFalafel(x, y);                                          // כל לחיצה מוציאה פלאפל: אחד מהסוגים שקנינו, ואם אין עוד, הרגיל
    heat = Math.min(HEAT_MAX, heat + 1);
    heatIdle = 0;
    renderUpgrades();
    setCountText(fmt(S.falafel));
  }
  els.falafel.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clickFalafel(e.clientX, e.clientY);
  });
  els.falafel.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const r = els.falafel.getBoundingClientRect();
    clickFalafel(r.left + r.width / 2, r.top + r.height / 2);
  });
  els.falafel.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* ================= בעל הבסטה ================= */
  // בועה אחת: שורה רגילה מחליפה שורה רגילה. שורת עלילה (pri) לא נדרסת, והבאה אחריה מחכה בתור
  const bubble = DLG.channel(function (text, entry) { els.bubble.textContent = text; els.bubble.classList.add('show'); DLG.voice(entry); }, function () { els.bubble.classList.remove('show'); });
  function say(text, ms, pri, entry) { return !!text && bubble(text, ms, pri, entry); }
  // שורה אקראית מ-js/content, ממקבץ אחד או מכמה. textOf מחזיר רק את הטקסט, sayFrom אומר אותו בבועה
  function pickLine(pool) { return DLG.pick(pool, { s: S, cps: cps }, S.story.said); }
  function textOf(pool) { const e = pickLine(pool); return e ? e.show : ''; }
  function sayFrom(pool, ms, pri) { const e = pickLine(pool); return !!e && say(e.show, ms, pri, e); }
  const BENNY_FAST_CLICKS = 8, BENNY_FAST_MS = 1500, bennyClicks = [];         // הישג סודי: 8 לחיצות על בנימין בתוך שנייה וחצי
  els.vendorWrap.addEventListener('pointerdown', function () {
    if (!(Math.random() < STORY.bennyShare(S.story.benny) && sayFrom('benny.story.' + S.story.benny))) sayFrom('benny.click');      // בזמן העלילה חלק מהלחיצות מדברות עליה
    const now = Date.now();
    bennyClicks.push(now);
    while (bennyClicks.length && now - bennyClicks[0] > BENNY_FAST_MS) bennyClicks.shift();
    if (bennyClicks.length >= BENNY_FAST_CLICKS) unlockAch('x_benny');
  });
  function sizeFalafel() {
    const r = $('#stage').getBoundingClientRect();
    // 0.94 היה הגודל המקורי. בני ביקש להקטין ל-80% ממנו: 0.94 × 0.8 ≈ 0.75
    const s = Math.max(60, Math.floor(Math.min(r.width, r.height) * 0.752));
    els.falafel.style.width = els.falafel.style.height = s + 'px';
    els.steam.width = Math.max(1, Math.round(r.width));
    els.steam.height = Math.max(1, Math.round(r.height)) + STEAM_UP;     // האדים עולים מעל הפלאפל
  }
  function sizeVendor() {
    const zone = $('#vendorZone').getBoundingClientRect();
    const scale = Math.max(2, Math.floor(zone.height * 0.72 / els.vendor.height));
    els.vendor.style.width = els.vendor.width * scale + 'px';
    els.vendor.style.height = els.vendor.height * scale + 'px';
  }

  /* ================= איור ראשוני + קבצי תמונה אמיתיים (אם קיימים) ================= */
  const FALAFEL_FILES = { whole: 'assets/falafel.png', half: 'assets/falafel-half.png', bitten: 'assets/falafel-bitten.png' };
  const procSrc = {                           // הציורים שנוצרים בקוד (תמיד זמינים, גם אם אין קבצי תמונה)
    whole: ART.pixelFalafel('whole', 32),
    half: ART.pixelFalafel('half', 32),
    bitten: ART.pixelFalafel('bitten', 32),
  };
  const partSrc = { whole: procSrc.whole, half: procSrc.half, bitten: procSrc.bitten };   // ההחלפה לתמונות אמיתיות מתבצעת ב-probeArt

  /* סוגי הפלאפל: צובעים מחדש את ציורי הפלאפל (ART.tintSprite). נקרא שוב כשתמונה אמיתית נטענת.
     הגשם משתמש בציור עצמו, והחנות באיקון 48×48 (הציור במרכז, בגודל המקורי). */
  function buildTypeArt() {
    Object.keys(darkCache).forEach(function (k) { delete darkCache[k]; });
    typeArt.food_chip = ART.chipSprite();                                  // צ'יפס אחד (הפלפל נבנה אחרי שהציור של "חריף של סבתא" נטען, ב-probeArt)
    typeArt.food_eggplant = ART.eggplantSprite();                          // פרוסת חציל מטוגן
    G.UPGRADES.forEach(function (u) {
      if (!u.falafel) return;
      let sprite;
      try { sprite = ART.tintSprite(partSrc[u.falafel.shape], u.falafel); }
      catch (e) { sprite = ART.tintSprite(procSrc[u.falafel.shape], u.falafel); }       // תמונה שנחסמה (file://): חוזרים לציור שבקוד
      const ic = document.createElement('canvas');
      ic.width = ic.height = 48;
      ic.getContext('2d').drawImage(sprite, Math.round((48 - sprite.width) / 2), Math.round((48 - sprite.height) / 2));
      typeArt[u.id] = sprite;
      typeIcon[u.id] = ic.toDataURL();
    });
  }
  /* שדרוגי בניין עם איקונים בחומרים (מלקחיים, מאור, בנק, קורקינט) והחתולים: אותו סדר בכולם (ראו MATERIALS ב-art.js ו-MATERIAL_NAMES ב-data.js).
     שלוש גרסאות רגילות (u.plain 0 עד 2: הציור ושני צבעים שלו, ART.colorwaySprite), ואז חומר אחד לדרגה (u.mat 1 עד 12, ART.tierSprite).
     חתולים: 1 הציור עצמו (assets/upgrades/cat_1.png), 2 ו-3 צבעים רגילים, 4 עד 15 חומרים. קובץ assets/upgrades/<id>.png שקיים מחליף את הציור שנוצר. */
  const bldImg = {}, TIER_ART = { scoop: 'scoop', tongs: 'tongs', kid: 'person', chipser: 'chipser', fryer: 'franchise', tray: 'bank', former: 'station', ebike: 'scooter' };
  let catImg = null, thumbImg = null;
  function buildTierArt() {
    G.UPGRADES.forEach(function (u) {
      try {
        if (u.building && TIER_ART[u.building] && bldImg[u.building]) {
          if (u.mat) typeIcon[u.id] = ART.tierSprite(bldImg[u.building], TIER_ART[u.building], u.mat).toDataURL();
          else if (u.plain) typeIcon[u.id] = ART.colorwaySprite(bldImg[u.building], TIER_ART[u.building], u.plain).toDataURL();
        } else if (u.thumbN && thumbImg && !upArtOk[u.id]) {                    // אגודלים: כמו החתולים, 1 הציור עצמו, 2 ו-3 צבעי עור, 4 ואילך חומרים
          typeIcon[u.id] = (u.thumbN <= 3 ? ART.colorwaySprite(thumbImg, 'thumb', u.thumbN - 1) : ART.tierSprite(thumbImg, 'thumb', u.thumbN - 3)).toDataURL();
        } else if (u.catN && catImg && !upArtOk[u.id]) {
          typeIcon[u.id] = (u.catN <= 3 ? ART.colorwaySprite(catImg, 'cat', u.catN - 1) : ART.tierSprite(catImg, 'cat', u.catN - 3)).toDataURL();
        }
      } catch (e) { /* תמונה חסומה (file://): נשאר האיקון הרגיל */ }
    });
  }
  function refreshTypeArt() {
    buildTypeArt();
    renderUpgrades(true);
    if (tab === 'stats') updateStats();
  }
  buildTypeArt();
  ART.pixelFalafel('whole', 48, els.falafelCanvas);
  ART.drawVendor(els.vendor);
  updateCur();

  function probeArt() {
    // הפלאפל (שלם / חצוי / נגוס)
    Object.keys(FALAFEL_FILES).forEach(function (kind) {
      loadArt(FALAFEL_FILES[kind], function (img) {
        partSrc[kind] = img;
        refreshTypeArt();
        if (kind === 'whole') {
          img.alt = ''; img.draggable = false;
          els.falafelCanvas.replaceWith(img);
          updateCur(); renderStand(true);
        }
      });
    });
    // בעל הבסטה
    loadArt('assets/vendor.png', function (v) {
      els.vendor.width = v.width; els.vendor.height = v.height; groove.custom();
      const c = els.vendor.getContext('2d'); c.clearRect(0, 0, v.width, v.height); c.drawImage(v, 0, 0);
      sizeVendor();
    });
    // בניינים
    G.BUILDINGS.forEach(function (b) {
      loadArt('assets/buildings/' + b.id + '.png', function (img) { artOk[b.id] = true; if (TIER_ART[b.id]) { bldImg[b.id] = img; buildTierArt(); renderUpgrades(true); if (tab === 'stats') updateStats(); } refreshIcons(); });
    });
    G.BUILDINGS.forEach(function (b) { probeRows(b, 1); loadCostumes(b); });
    // שדרוגים
    G.UPGRADES.forEach(function (u) {
      loadArt('assets/upgrades/' + u.id + '.png', function (img) { upArtOk[u.id] = true; if (u.id === 'cat_1') { catImg = img; buildTierArt(); } else if (u.id === 'thumb_1') { thumbImg = img; buildTierArt(); } renderUpgrades(true); });
    });
    // פלפל שיפקה לגשם: מהפלפל הירוק בציור של "חריף של סבתא"
    loadArt('assets/upgrades/harif.png', function (img) {
      try { const p = ART.pepperSprite(img); if (p) typeArt.food_pepper = p; } catch (e) { /* תמונה חסומה (file://): בלי פלפל */ }
    });
    artStarted = true;
    artSettled();
  }

  /* ================= רקע הקליקר: גשם פלאפלים =================
     הקנבס נמצא בתוך עמודת הקליקר (#rain ב-index.html), מאחורי כל השאר: השלט, המונה, הפלאפל הגדול ובעל הבסטה.
     כמו בקוקי קליקר, יש כמה דברים:
       1. שכבה אחורית: גשם קבוע ואחיד של הפלאפל הרגיל השלם בלבד. גדול, איטי ומוצל קצת (עומק).
          העוצמה תלויה בייצור בשנייה (RAIN_POINTS למטה).
       2. שכבה עליונה: גשם דל מאוד של הפלאפלים המיוחדים (החצוי, הנגוס, וכל הסוגים שקנינו). קטן ומהיר.
          הוא מגיב ללחיצות: כשלוחצים הרבה (heat) הוא מהיר יותר וצפוף יותר.
       3. כשלוחצים על הפלאפל, לפעמים קופץ ממנו אחד הסוגים שקנינו: קצת למעלה ולצד, ואז נופל.
          הוא בשכבה נפרדת מעל הקליקר (#popLayer), לא מאחוריו. */
  const bg = $('#rain'), bctx = bg.getContext('2d');
  const popCv = $('#popLayer'), pctx = popCv.getContext('2d');               // שכבה מעל הקליקר, לפלאפלים שקופצים בלחיצה
  let parts = [], pops = [], spawnAcc = 0, specAcc = 0, nBack = 0, nTop = 0, rainW = 300, rainH = 600;
  let rainSpecial = [], rainPops = [];                                    // מה יורד בשכבה העליונה, ומה קופץ בלחיצה: רשימות של { k: מזהה הציור, w: משקל }
  function rebuildRain() {
    rainSpecial = [{ k: 'whole', w: 3 }, { k: 'half', w: 1 }, { k: 'bitten', w: 1 }]; rainPops = [];      // השכבה העליונה כוללת גם כדורים רגילים (ובהמשך כל הסוגים שנקנו)
    G.UPGRADES.forEach(function (u) {
      if (!u.falafel || !S.bought[u.id]) return;
      rainSpecial.push({ k: u.id, w: 1 });
      rainPops.push({ k: u.id, w: 1 });
    });
    G.FOODS.forEach(function (f) {                                          // צ'יפס ופלפל: נדירים, ורק אחרי שקונים את השדרוג שלהם
      if (!S.bought[f.upgrade]) return;
      rainSpecial.push({ k: f.id, w: f.w * 0.6 });                          // רק בגשם העליון (לא קופצים בלחיצות), נדירים יותר
    });
    if (rainPops.length) rainPops.push({ k: 'whole', w: 2 });               // כדורים רגילים קודם כל, ביחד עם הסוגים שנקנו
  }
  function pickW(list) {                                                  // בחירה אקראית לפי משקל
    let r = Math.random() * list.reduce(function (a, e) { return a + e.w; }, 0);
    for (let i = 0; i < list.length; i++) { r -= list[i].w; if (r < 0) return list[i].k; }
    return list[0].k;
  }
  function darkSprite(kind, src) {                                        // צללית כהה של הציור, לשכבה האחורית
    let d = darkCache[kind];
    if (!d) {
      d = document.createElement('canvas');
      d.width = src.naturalWidth || src.width; d.height = src.naturalHeight || src.height;     // לתמונה שמוצגת בדף (הקליקר הגדול) width הוא הגודל המוצג, לא המקורי
      const g = d.getContext('2d');
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(16, 9, 4, 0.32)';                                // הצללה עדינה: הרקע הכללי כבר כהה
      g.fillRect(0, 0, d.width, d.height);
      darkCache[kind] = d;
    }
    return d;
  }
  function resizeBg() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5), box = bg.parentNode;      // הגשם הוא רקע חלש: אין צורך ברזולוציה מלאה
    rainW = Math.max(1, box.clientWidth);
    rainH = Math.max(1, box.clientHeight);
    bg.width = Math.floor(rainW * dpr);
    bg.height = Math.floor(rainH * dpr);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    popCv.width = bg.width; popCv.height = bg.height;
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  /* כמה גשם יורד תלוי בכמה אנחנו מייצרים בשנייה (כמו המונה, כולל בונוסים זמניים).
     RAIN_POINTS = [ייצור בשנייה, כמה פלאפלים נופלים בשכבה האחורית בשנייה]. בין הנקודות העלייה חלקה (קנה מידה לוגריתמי).
     מתחת לנקודה הראשונה אין גשם בכלל: 100 בשנייה = פלאפל אחד כל 3 שניות. 100,000 = גשם בינוני.
     10,000,000 ומעלה = המקסימום (גשם עשיר, ובלי ערימות: חפיפה קלה לכל היותר). */
  const RAIN_POINTS = [[50, 1 / 3], [1e5, 3], [1e7, 9]];                  // השכבה האחורית: מתחילה כבר מ-50 בשנייה
  const TOP_POINTS = [[15, 0.12], [1e5, 0.7], [1e7, 1.8]];                // השכבה העליונה (קטנה ומהירה): מתחילה אפילו מוקדם יותר, מ-15 בשנייה
  function rainRate(c, pts) {
    pts = pts || RAIN_POINTS;
    if (!(c >= pts[0][0])) return 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (c <= b[0]) return a[1] * Math.pow(b[1] / a[1], (Math.log(c) - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0])));
    }
    return pts[pts.length - 1][1];
  }
  // שכבה אחורית: הפלאפל השלם הרגיל, גדול ומוצל קצת, אטום (לא שקוף). כולם יורדים באותה מהירות, כמו אנימציה אחידה,
  // ובוחרים לכל אחד מקום שלא חופף לפלאפלים שכבר ליד הקצה העליון, כך שהם לא נערמים אחד על השני.
  const BACK_SPEED = 62, BACK_GAP = 0.46;                      // BACK_GAP: כמה קרוב מותר (0.5 = בלי שום חפיפה, פחות = חפיפה קלה)
  function spawnBack(rate) {
    if (nBack > rate * 14 + 12) return;
    const size = 34 + Math.random() * 40;
    for (let tries = 0; tries < 14; tries++) {
      const x = Math.random() * rainW;
      let free = true;
      for (let i = 0; i < parts.length && free; i++) {
        const q = parts[i];
        if (q.back && q.y < size + q.size && Math.hypot(x - q.x, -size - q.y) < (size + q.size) * BACK_GAP) free = false;     // 0.5 = נוגעים בלבד
      }
      if (!free) continue;
      parts.push({ x: x, y: -size, vy: BACK_SPEED, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.8, size: size, a: 1, kind: 'whole', back: true });
      return;
    }                                                          // אין מקום פנוי כרגע: מדלגים (כך הצפיפות מוגבלת מעצמה)
  }
  // שכבה עליונה: פלאפלים מיוחדים, קטנים ומהירים. boost (0..1) – כמה לוחצים עכשיו: מהיר יותר
  function spawnTop(boost) {
    const kind = pickW(rainSpecial), isFood = G.FOODS.some(function (f) { return f.id === kind; });
    const size = (14 + Math.random() * 14) * (isFood ? 0.7 : 1);          // צ'יפס ופלפל קטנים מהכדורים
    parts.push({
      x: Math.random() * rainW, y: -size, vy: (130 + Math.random() * 120) * (1 + 0.7 * boost),
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 3, size: size, a: 1,
      kind: kind, back: false,
    });
  }
  // קפיצה בלחיצה: אחד הסוגים שקנינו קופץ מנקודת הלחיצה קצת למעלה ולצד, ונופל בכבידה. הוא בשכבה מעל הקליקר (#popLayer).
  // x, y – מיקום הלחיצה בחלון
  const POP_GRAVITY = 1100;
  function popFalafel(x, y) {
    if (pops.length >= 40) return;
    const popList = rainPops.length ? rainPops : [{ k: 'whole', w: 1 }];
    const r = bg.getBoundingClientRect(), f = els.falafel.getBoundingClientRect();
    let side = x >= f.left + f.width / 2 ? 1 : -1;               // לצד שבו לחצו (ולפעמים להפך)
    if (Math.random() < 0.3) side = -side;
    pops.push({
      x: x - r.left, y: y - r.top, vx: side * (90 + Math.random() * 120), vy: -(200 + Math.random() * 120),
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, size: 26 + Math.random() * 16,
      kind: pickW(popList),
    });
  }
  let popDirty = false;
  function popStep(dt) {
    if (!pops.length) {
      if (popDirty) { pctx.clearRect(0, 0, rainW, rainH); popDirty = false; }
      return;
    }
    popDirty = true;
    pctx.clearRect(0, 0, rainW, rainH);
    pctx.imageSmoothingEnabled = false;
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.vy += POP_GRAVITY * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > rainH + p.size) { pops.splice(i, 1); continue; }
      const src = typeArt[p.kind] || partSrc[p.kind];
      if (!src) continue;
      pctx.save();
      pctx.translate(p.x, p.y);
      pctx.rotate(p.rot);
      const ar = (src.naturalHeight || src.height) / (src.naturalWidth || src.width);
      pctx.drawImage(src, -p.size / 2, -p.size * ar / 2, p.size, p.size * ar);
      pctx.restore();
    }
  }
  let rainDirty = false;
  function bgStep(dt) {
    const rate = SETTINGS.rainBack ? rainRate(effCps()) : 0;                                 // הגדרות: אפשר לכבות את הגשם האחורי
    const boost = Math.min(1, heat / HEAT_MAX);                // כמה לוחצים עכשיו (0..1). מתקרר לבד כשמפסיקים ללחוץ
    spawnAcc = rate ? spawnAcc + rate * dt : 0;
    while (spawnAcc >= 1) { spawnAcc -= 1; spawnBack(rate); }
    const topRate = SETTINGS.rainTop ? rainRate(effCps(), TOP_POINTS) * (1 + 2.5 * boost) : 0;       // ...ואת העליון   // שכבה עליונה דלה, ועולה עד פי 3.5 כשלוחצים הרבה
    specAcc = topRate ? specAcc + topRate * dt : 0;
    while (specAcc >= 1) { specAcc -= 1; if (nTop < topRate * 14 + 3) spawnTop(boost); }
    if (!parts.length) {                                       // אין גשם: לא מציירים כלום (רק מנקים פעם אחת)
      if (rainDirty) { bctx.clearRect(0, 0, rainW, rainH); rainDirty = false; }
      return;
    }
    rainDirty = true;
    bctx.clearRect(0, 0, rainW, rainH);
    bctx.imageSmoothingEnabled = false;
    nBack = 0; nTop = 0;
    for (let i = parts.length - 1; i >= 0; i--) {              // תנועה, וספירה של כל שכבה
      const p = parts[i];
      p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > rainH + p.size) { parts.splice(i, 1); continue; }
      if (p.back) nBack++; else nTop++;
    }
    for (let pass = 0; pass < 2; pass++) {                     // קודם השכבה האחורית (מוצלת), ואז העליונה
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!!p.back !== (pass === 0)) continue;
        let src = typeArt[p.kind] || partSrc[p.kind];
        if (!src) continue;
        if (p.back) src = darkSprite(p.kind, src);
        bctx.save();
        bctx.translate(p.x, p.y);
        bctx.rotate(p.rot);
        bctx.globalAlpha = p.a;
        const ar = (src.naturalHeight || src.height) / (src.naturalWidth || src.width);      // שומרים על יחס הגובה-רוחב של התמונה
        bctx.drawImage(src, -p.size / 2, -p.size * ar / 2, p.size, p.size * ar);
        bctx.restore();
      }
    }
  }

  /* ================= כתמי עמבה וטחינה על הקיר (פיקסלים) =================
     קנבס קטן (פיקסל אחד = WALL_PIX פיקסלים בדף) שמצויר מחדש רק כשגודל העמודה משתנה.
     המיקומים והצורות קבועים (לפי seed), אז הכתמים לא קופצים. כל כתם: גוף עגלגל עם קצוות מרוטים,
     טיפות מסביב, וטפטופים שנוזלים למטה. הצבעים בפלטה של 5 גוונים (קצה, כהה, בינוני, בהיר, ברק). */
  const WALL_PIX = 4;
  const STAIN_AMBA = { edge: [150, 70, 4], dark: [196, 104, 8], mid: [236, 152, 16], light: [255, 196, 64], hi: [255, 228, 134] };
  const STAIN_TAHINI = { edge: [112, 84, 48], dark: [158, 126, 80], mid: [200, 170, 118], light: [226, 204, 156], hi: [243, 228, 190] };
  const STAIN_KETCHUP = { edge: [110, 14, 10], dark: [165, 25, 18], mid: [205, 40, 28], light: [232, 72, 50], hi: [250, 130, 105] };
  /* כל כתם יושב בתוך לבנה אחת, ולא על הרובה שבין הלבנים, וקטן מלבנה (לבנה = 29×15 פיקסלים בקנבס, הכתם עד 12 שורות).
     'pickle' = פרוסת מלפפון חמוץ שהחליקה, עם פס מיץ ישר מעליה. בתחתית הקיר גדל עובש (drawMold).
     [פלטה, מיקום אופקי 0..1 על הקיר, מיקום אנכי 0..1, הזזה בתוך הלבנה lx, ly (פיקסלים מפינתה), רדיוס, seed].
     המיקום על הקיר נבחר לפי היחס לרוחב ולגובה, והכתם נצמד ללבנה הקרובה (ראו brickSpot), כך שהכתמים מפוזרים על כל הקיר בכל רוחב. */
  const STAINS = [                       // המקום בתוך הלבנה (lx, ly) נקבע אקראית (לפי ה-seed, קבוע), ולא במרכז: ראו drawWall
    [STAIN_TAHINI, 0.58, 0.66, 0, 0, 2.5, 2], [STAIN_AMBA, 0.14, 0.60, 0, 0, 2.5, 1], [STAIN_KETCHUP, 0.80, 0.56, 0, 0, 2.5, 3],
    ['pickle', 0.74, 0.77, 0, 0, 3, 4], [STAIN_TAHINI, 0.46, 0.90, 0, 0, 2.5, 6],         // במרכז העליון נשאר מקום למסגרת התלויה (.frame), ובצד הימני העליון לשעון הקיר (#wallClock): הכתם שהיה שם עבר למרכז
  ];
  const wallHash = function (x, y) { return Math.abs(((x * 73856093) ^ (y * 19349663)) % 1000) / 1000; };
  function drawStain(g, pal, cx, cy, R, seed) {
    let s = seed * 7919 + 13;
    const rnd = function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const dot = function (x, y, c) { g.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const k1 = rnd() * 6.28, k2 = rnd() * 6.28;
    // גוף: הרדיוס משתנה לפי הזווית, וכך הקצוות לא עגולים
    for (let y = -Math.ceil(R * 1.4); y <= Math.ceil(R * 1.4); y++) {
      for (let x = -Math.ceil(R * 1.4); x <= Math.ceil(R * 1.4); x++) {
        const r = Math.hypot(x, y), a = Math.atan2(y, x);
        const edgeR = R * (0.78 + 0.16 * Math.sin(3 * a + k1) + 0.1 * Math.sin(7 * a + k2) + (rnd() - 0.5) * 0.1);
        if (r > edgeR) continue;
        if (r > edgeR - 1.1) { dot(cx + x, cy + y, pal.edge); continue; }
        const lit = 0.5 - (x * 0.5 + y * 0.6) / (R * 1.6) - (r / R) * 0.2 + (rnd() - 0.5) * 0.16;      // אור מלמעלה-שמאל
        dot(cx + x, cy + y, lit < 0.3 ? pal.dark : lit < 0.55 ? pal.mid : lit < 0.78 ? pal.light : pal.hi);
      }
    }
    // טיפות מסביב
    for (let i = 0, n = 2 + Math.floor(rnd() * 2); i < n; i++) {
      const a = rnd() * 6.28, d = R * (1.3 + rnd() * 0.4), tx = Math.round(cx + Math.cos(a) * d), ty = Math.round(cy + Math.sin(a) * d);
      dot(tx, ty, pal.mid); dot(tx + 1, ty + 1, pal.edge);                // טיפה של פיקסל או שניים
    }
    // טפטופים שנוזלים למטה, עם טיפה בסוף
    for (let i = 0, n = 1 + Math.floor(rnd() * 2); i < n; i++) {
      const x0 = Math.round(cx + (rnd() - 0.5) * R * 1.2), y0 = Math.round(cy + R * 0.55), len = Math.round(R * (0.5 + rnd() * 0.5));
      for (let y = 0; y < len; y++) { dot(x0, y0 + y, pal.dark); dot(x0 + 1, y0 + y, pal.light); }
      dot(x0, y0 + len, pal.mid); dot(x0 + 1, y0 + len, pal.mid); dot(x0, y0 + len + 1, pal.edge); dot(x0 + 1, y0 + len + 1, pal.edge);     // טיפה בסוף
    }
  }
  // פרוסת מלפפון חמוץ שדבוקה לקיר: היא החליקה למטה, ומעליה (מאחוריה) נשאר שובל של מיץ ירוק שקוף למחצה.
  function drawPickle(g, cx, cy, R) {
    const len = 6;                                                        // אורך פס המיץ בפיקסלים
    const dot = function (x, y, c) { g.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
    // השובל: צר ודק למעלה, רחב וצפוף יותר ליד הפרוסה. שקוף למחצה, עם פס בהיר באמצע
    // שובל ריאליסטי: פס ישר, דק למעלה ומתעבה כלפי הפרוסה, עם התעבות (טיפה שהתאספה) בשלב מסוים, קצה שמאלי כהה
    // (מיץ שחדר לאבן), פס ברק בצד ימין, וטיפות קטנות ליד הפס. שקוף למחצה, וחלש יותר בקצה העליון (שם המיץ נגמר).
    const prof = [1, 2, 2, 3, 4, 3];                                      // רוחב בכל שורה, מלמעלה למטה
    for (let k = 0; k < len; k++) {
      const y = cy - R - len + 1 + k, w = prof[k], x0 = cx - Math.floor(w / 2);
      g.globalAlpha = 0.3 + 0.45 * (k / (len - 1));
      g.fillStyle = 'rgb(86,128,40)';
      g.fillRect(x0, y, w, 1);                                             // גוף המיץ
      g.globalAlpha = Math.min(0.9, g.globalAlpha + 0.2);
      g.fillStyle = 'rgb(50,82,24)';
      g.fillRect(x0, y, 1, 1);                                             // קצה כהה
      if (w >= 3) { g.fillStyle = 'rgb(168,206,100)'; g.fillRect(x0 + w - 1, y, 1, 1); }      // ברק
    }
    g.globalAlpha = 0.55;
    g.fillStyle = 'rgb(86,128,40)';
    g.fillRect(cx + 2, cy - R - len + 3, 1, 1);                            // טיפות קטנות לצד השובל
    g.fillRect(cx - 3, cy - R - len + 5, 1, 1);
    g.globalAlpha = 1;
    // הפרוסה: קליפה ירוקה כהה, טבעת בהירה, בשר ירוק-צהבהב עם זרעים בטבעת
    for (let y = -R - 1; y <= R + 1; y++) {
      for (let x = -R - 1; x <= R + 1; x++) {
        const r = Math.hypot(x, y);
        if (r > R + 0.4) continue;
        let c;
        if (r > R - 1.1) c = (x + y) % 3 === 0 ? [50, 84, 24] : [28, 54, 14];            // קליפה כהה: מלפפון חמוץ, לא סתם מלפפון
        else if (r > R - 2.2) c = [92, 124, 44];
        else c = [122, 148, 60];                                                       // בשר כהה וחמוץ
        if (r > R - 2.2 && x + y < -R * 0.4 && r < R - 1.1) c = [108, 136, 52];      // ברק עדין מלמעלה-שמאל
        dot(cx + x, cy + y, c);
      }
    }
    for (let k = 0; k < 6; k++) {                                         // זרעים
      const a = k * 1.0472 + 0.3;
      dot(cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R * 0.45, [188, 188, 112]);
    }
    dot(cx, cy, [98, 126, 48]);
  }
  // מיקום בתוך לבנה, בפיקסלים של הקנבס. הקיר מצויר ב-style.css כאבנים של 116×60 בשורות מוזזות (מחזור של 120×64),
  // ואנחנו נכנסים פיקסל אחד פנימה מכל צד כדי שהכתם לא ייגע ברובה.
  // fx, fy – איפה על הקיר (0..1) רוצים את הכתם. W, H – גודל הקנבס. הכתם נצמד ללבנה הקרובה לנקודה הזו (שלמה, בתוך הקיר)
  function brickSpot(fx, fy, lx, ly, W, H) {
    const n = Math.max(0, Math.round((fy * H * WALL_PIX - 32) / 64));       // שורת הלבנים הקרובה לגובה הרצוי
    const xo = n % 2 ? 62 : 2;
    const mMax = Math.max(0, Math.floor((W * WALL_PIX - xo - 116) / 120));   // הלבנה האחרונה שנכנסת כולה
    const m = Math.max(0, Math.min(mMax, Math.round((fx * W * WALL_PIX - xo - 58) / 120)));
    const x0 = m * 120 + xo, y0 = n * 64 + 2;
    return { x: Math.ceil(x0 / WALL_PIX) + 1 + lx, y: Math.ceil(y0 / WALL_PIX) + 1 + ly };
  }
  // האם נקודה בקיר (בפיקסלים של הדף) נמצאת על הרובה שבין הלבנים. לפי הציור של הקיר ב-style.css (מחזור 240×128)
  function isGrout(px, py) {
    const tx = ((px % 240) + 240) % 240, ty = ((py % 128) + 128) % 128, row = ty < 64 ? 0 : 1, ry = ty - row * 64;
    if (ry < 2 || ry >= 62) return true;
    if (row === 0) return (tx >= 118 && tx < 122) || tx >= 238 || tx < 2;
    return (tx >= 58 && tx < 62) || (tx >= 178 && tx < 182);
  }
  /* עובש שצומח מהפינה התחתונה של הקיר באלכסון, לכיוון המרכז, ולא מגיע אליו. בינתיים עובש אחד.
     הוא מטפס קצת על פני הלבנים, והרבה יותר רחוק בתוך הרובה שביניהן (שם הוא נמשך כאצבעות דקות).
     הצבע בין ירוק לשחור: שחור יותר באמצע, והקצוות החיצוניים ירוקים יותר. הקצה מרוט, עם כתמים קטנים מסביב. */
  function drawMold(g, W, H) {
    const hash = function (x, y) { let h = (x * 374761393 + y * 668265263 + 1013) | 0; h = ((h ^ (h >>> 13)) * 1274126177) | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
    const vnoise = function (x, y) {
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
    const ox = -3, oy = H + 3;                                          // המוצא: מעט מחוץ לפינה השמאלית-תחתונה
    let dx = W / 2 - ox, dy = H / 2 - oy;
    const full = Math.hypot(dx, dy); dx /= full; dy /= full;            // כיוון הצמיחה: אל מרכז הקיר
    const reach = full * 0.6, wMax = reach * 0.34;                      // עד 60% מהדרך למרכז (לא מגיע), ורוחב מרבי ליד הפינה
    const col = [[16, 24, 14], [28, 42, 22], [44, 66, 30], [64, 92, 38], [92, 124, 52]];           // שחור-ירוק (מרכז) ← ירוק (קצה)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const vx = x - ox, vy = y - oy, along = vx * dx + vy * dy, perp = -vx * dy + vy * dx;
        if (along < -2) continue;
        const grout = isGrout(x * WALL_PIX + WALL_PIX / 2, y * WALL_PIX + WALL_PIX / 2);
        const t = along / (reach * (grout ? 1 : 0.7));                  // על הרובה הוא מגיע רחוק יותר
        const w = wMax * Math.pow(Math.max(0, 1 - t), 0.6) * (grout ? 2.2 : 1) + 1.5;
        const n = vnoise(x * 0.28, y * 0.28) * 0.7 + vnoise(x * 0.9, y * 0.9) * 0.3;
        const lvl = Math.min(1 - t, 1 - Math.abs(perp) / w) + (n - 0.5) * 0.4;           // 0 בקצה, 1 במרכז
        if (lvl <= 0) continue;
        const i = Math.max(0, Math.min(4, 4 - Math.floor(lvl * 5 + (hash(x, y) - 0.5) * 1.1)));    // רמה 4 = הכי ירוק (קצה)
        const c = col[i];
        g.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
        g.fillRect(x, y, 1, 1);
      }
    }
    // נקודות קטנות ליד הקצה: נבגים שמתחילים לצמוח
    for (let k = 0; k < 40; k++) {
      const a = hash(k, 7) * reach * 0.8, b = (hash(k, 11) - 0.5) * wMax * 2.2, x = Math.round(ox + a * dx - b * dy), y = Math.round(oy + a * dy + b * dx);
      if (x >= 0 && x < W && y >= 0 && y < H && hash(x, y + 5) < 0.5) { g.fillStyle = 'rgb(92,124,52)'; g.fillRect(x, y, 1, 1); }
    }
  }
  const wallCv = $('#wallStains');
  function drawWall() {
    const box = wallCv.parentNode;
    const w = Math.max(1, Math.ceil(box.clientWidth / WALL_PIX)), h = Math.max(1, Math.ceil(box.clientHeight / WALL_PIX));
    wallCv.width = w; wallCv.height = h;
    const g = wallCv.getContext('2d');
    STAINS.forEach(function (st) {
      // מיקום אקראי (אבל קבוע) בתוך הלבנה: לרוחב בכל הלבנה, ולגובה במה שמותר לפי גודל הכתם (למלפפון ולכתם הרוטב אין הרבה מקום לגובה)
      const seed = st[6], lx = 4 + Math.floor(wallHash(seed, 11) * 19), ly = (st[0] === 'pickle' ? 8 : 5) + Math.floor(wallHash(seed, 13) * (st[0] === 'pickle' ? 2 : 3));
      const c = brickSpot(st[1], st[2], lx, ly, w, h);
      if (c.x < 0 || c.x >= w || c.y >= h) return;                      // הקיר צר או נמוך: מדלגים על מה שלא נכנס
      if (st[0] === 'pickle') drawPickle(g, c.x, c.y, st[5]);
      else drawStain(g, st[0], c.x, c.y, st[5], st[6]);
    });
    drawMold(g, w, h);
    drawCan(g, w, h);
  }
  // פחית אדומה זרוקה על הרצפה: שוכבת על הצד, גוף אדום בשכבות צל (בהיר למעלה, כהה למטה), שני קצוות כסופים, לשונית קטנה ושלולית. סקיצה ראשונית, תוחלף בציור מאושר
  function drawCan(g, w, h) {
    const x = Math.floor(w * 0.58), y = h - 9;                                      // השורה האחרונה של הקנבס היא תחתית הקיר: הצל עליה, והפחית יושבת ישר מעליו
    if (x + 20 > w || y < 10) return;
    function R(c, a, b, cw, ch) { g.fillStyle = c; g.fillRect(x + a, y + b, cw, ch); }
    R('rgba(20,12,6,.35)', 1, 8, 16, 1);                                           // צל על הרצפה
    R('#4a0f0f', 1, 0, 14, 1); R('#4a0f0f', 1, 7, 14, 1);                          // קו מתאר: למעלה ולמטה
    R('#4a0f0f', 0, 2, 1, 4); R('#4a0f0f', 15, 2, 1, 4);                           // וקצוות (בלי פינות, כדי שיהיה עגול)
    ['#f0645c', '#dc3b36', '#c42a2a', '#c42a2a', '#a01f1f', '#751414'].forEach(function (c, i) { R(c, 2, 1 + i, 12, 1); });   // הגוף: ההצללות
    R('#ff9d94', 4, 1, 5, 1);                                                      // ברק
    R('#9a1c1c', 7, 3, 2, 1);                                                      // שקע קטן
    R('#c9cfd3', 1, 1, 1, 3); R('#8f969b', 1, 4, 1, 3);                            // קצה כסוף (התחתית של הפחית)
    R('#e3e7ea', 14, 1, 1, 3); R('#9aa1a6', 14, 4, 1, 3);                          // קצה כסוף (הפתח)
    R('#c9cfd3', 12, -1, 2, 1); R('#8f969b', 14, -1, 1, 1);                        // לשונית
    R('#5a1c10', 16, 6, 3, 1); R('#5a1c10', 17, 7, 2, 1);                          // שלולית שנשפכה
  }

  /* ================= המסגרת התלויה על הקיר =================
     המסמר שלה תמיד טיפה בתוך המלבן העליון של הבסטה: רצועת הבניינים הממוזערים אם יש, ואחרת השורה הראשונה של הבניינים.
     המיקום מחושב מחדש בכל שינוי בגובה או ברוחב של הבסטה (ResizeObserver). אם הבסטה ריקה: באותו מקום, כאילו כבר יש שורה. */
  const frameEl = $('.frame'), wallClock = $('#wallClock'), FRAME_NAIL_INSIDE = 12, FIRST_ROW_H = 96;       // FIRST_ROW_H: הגובה של שורת בניין (--row-h ב-style.css)
  function placeFrame() {
    const stand = $('#view-stand');
    if (!stand.offsetParent) return;                                // לשונית אחרת פתוחה: משאירים כמו שהיה
    const center = $('#center').getBoundingClientRect(), tb = $('.tab-body');
    const rect = $('.minbar', stand) || $('.row', stand);
    const bottom = rect ? rect.getBoundingClientRect().bottom : stand.getBoundingClientRect().top + FIRST_ROW_H;     // בסטה ריקה: כמו עם שורה ראשונה, כדי שהמסגרת והשעון לא יקפצו בקנייה הראשונה
    const nailY = bottom - center.top + tb.scrollTop - FRAME_NAIL_INSIDE;
    const frameTop = Math.round(nailY - frameEl.offsetWidth * 0.05);
    frameEl.style.top = frameTop + 'px';
    wallClock.style.top = Math.round(frameTop + frameEl.offsetWidth * 0.67 - wallClock.offsetHeight / 2) + 'px';       // שעון הקיר באותו גובה של המסגרת (מרכז הגוף שלה), בצד השני       // המסמר נמצא 5% מרוחב המסגרת מתחת לראשה (ה-SVG של החוט בגובה 34% מהרוחב, והמסמר ב-5/34 ממנו)
  }

  /* ================= חדשות הבסטה ================= */
  // כמה מהשורות שייכות לעלילה תלוי בשלב שלה (STORY.newsShare). השאר: חדשות רגילות
  function nextTicker() {
    const calm = calmed();
    let e = Math.random() < STORY.newsShare(S.story, S.playMs, calm) ? pickLine(STORY.newsPools(S.story, evStage(), calm)) : null;
    if (!e) e = pickLine('news.normal');
    if (e) setTicker(e.show);
  }
  function setTicker(text) {
    els.ticker.textContent = text;
    els.ticker.title = text;
    els.ticker.classList.remove('in');
    void els.ticker.offsetWidth;
    els.ticker.classList.add('in');
  }

  /* ================= חלונות קופצים ================= */
  function modal(opts) {                                       // opts.body: אלמנט מותאם (למשל רשימת הגדרות)
    const root = $('#modal-root');
    const ov = mk('div', 'overlay'), box = mk('div', 'modal');
    if (opts.cls) box.classList.add(opts.cls);
    const h3 = mk('h3'); h3.textContent = opts.title; box.appendChild(h3);
    if (opts.text) { const p = mk('p'); p.textContent = opts.text; box.appendChild(p); }
    let input = null;
    if (opts.input) {
      input = mk(opts.input === 'textarea' ? 'textarea' : 'input');
      input.value = opts.value || '';
      if (opts.readonly) input.readOnly = true;
      if (opts.maxlength) input.maxLength = opts.maxlength;
      box.appendChild(input);
    }
    if (opts.body) box.appendChild(opts.body);
    const actions = mk('div', 'actions');
    const btns = [];
    opts.buttons.forEach(function (bt) {
      const b = mk('button', 'btn' + (bt.danger ? ' danger' : ''));
      b.type = 'button';
      b.textContent = bt.label;
      b.addEventListener('click', function () {
        if (bt.onClick && bt.onClick(input ? input.value : null, input) === false) return;
        close();
      });
      actions.appendChild(b); btns.push(b);
    });
    box.appendChild(actions); ov.appendChild(box);
    ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
    function onKey(e) {
      if (e.key === 'Escape') close();
      else if (e.key === 'Enter' && opts.input === 'text') btns[0].click();
    }
    function close() { ov.remove(); document.removeEventListener('keydown', onKey); }
    document.addEventListener('keydown', onKey);
    root.appendChild(ov);
    if (input) { input.focus(); input.select(); }
    return close;
  }
  function encodeSave() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function decodeSave(str) { return JSON.parse(decodeURIComponent(escape(atob(str.trim())))); }

  function applyRainSettings() {                                // כיבוי שכבה: מנקים גם את מה שכבר יורד
    parts = parts.filter(function (p) { return p.back ? SETTINGS.rainBack : SETTINGS.rainTop; });
  }
  function openSettings() {
    const body = mk('div', 'set-list');
    [['rainBack', 'גשם פלאפל אחורי', 'הכדורים הגדולים שיורדים ברקע של הקליקר'], ['rainTop', 'גשם פלאפל עליון', 'הכדורים הקטנים והמהירים (חצאים, נגוסים והסוגים שקנית)'], ['fullNumbers', 'מספרים מלאים', 'המספר עצמו, חי על המסך, במקום מיליון וטריליון'], ['halo', 'הילה סביב הפלאפל', 'הזוהר החם שמאחורי הפלאפל הגדול']].forEach(function (r) {
      const lab = mk('label', 'set-row'), cb = mk('input'); cb.type = 'checkbox'; cb.checked = !!SETTINGS[r[0]];
      cb.addEventListener('change', function () {
        SETTINGS[r[0]] = cb.checked; saveSettings();
        if (r[0] === 'fullNumbers') { lastCount = null; setCountText(fmt(S.falafel)); updateStore(); renderUpgrades(true); if (tab === 'stats') updateStats(); } else if (r[0] === 'halo') applyHalo(); else applyRainSettings();
      });
      const t = mk('span'); t.innerHTML = r[1] + '<small>' + r[2] + '</small>'; lab.appendChild(cb); lab.appendChild(t); body.appendChild(lab);
    });
    modal({ title: 'הגדרות', body: body, buttons: [{ label: 'סגור' }] });
  }
  $('#btnSettings').addEventListener('click', openSettings);

  function renameStand() {
    modal({
      title: 'איך קוראים לבסטה?', text: 'הפלאפל של...', input: 'text', value: S.name, maxlength: 24,
      buttons: [
        { label: 'שמור', onClick: function (v) {
          const nm = (v || '').trim() || G.DEFAULT_NAME, changed = nm !== S.name;
          S.name = nm; els.standName.textContent = S.name; save(true);
          if (changed) unlockAch('x_rename');                                  // הישג סודי: שינוי שם בפעם הראשונה
        } },
        { label: 'ביטול' },
      ],
    });
  }
  $('#sign').addEventListener('click', renameStand);
  $('#btnSave').addEventListener('click', function () { save(); });
  $('#btnExport').addEventListener('click', function () {
    modal({
      title: 'ייצוא שמירה', text: 'העתק את הקוד ושמור אותו אצלך. אפשר לטעון אותו מחדש דרך "ייבוא".', input: 'textarea', value: encodeSave(), readonly: true,
      buttons: [
        { label: 'העתק', onClick: function (v, input) { input.select(); try { document.execCommand('copy'); floatText('הועתק ✔', innerWidth / 2, 100); } catch (e) { /* ignore */ } return false; } },
        { label: 'סגור' },
      ],
    });
  });
  $('#btnImport').addEventListener('click', function () {
    modal({
      title: 'ייבוא שמירה', text: 'הדבק כאן קוד שמירה. השמירה הנוכחית תוחלף.', input: 'textarea', value: '',
      buttons: [
        { label: 'טען', onClick: function (v) {
          try { S = sanitize(migrate(decodeSave(v))); } catch (e) { floatText('קוד לא תקין', innerWidth / 2, 100); return false; }              // גם קוד ישן עובר המרה
          recalc(); checkAch(true); reloadClean();
        } },
        { label: 'ביטול' },
      ],
    });
  });
  $('#btnReset').addEventListener('click', function () {
    modal({
      title: 'מחיקת שמירה', text: 'למחוק את כל ההתקדמות ולהתחיל מאפס? אי אפשר לבטל. (זו לא "לידה מחדש" עם מתנה: כאן הכול נמחק.)',
      buttons: [
        { label: 'כן, תמחק הכול', danger: true, onClick: function () { try { localStorage.removeItem(BACKUP_KEY); for (let v = 1; v < SAVE_VERSION; v++) localStorage.removeItem(BACKUP_KEY + '.v' + v); } catch (e) { /* אחסון חסום */ } S = fresh(); recalc(); reloadClean(); } },
        { label: 'ביטול' },
      ],
    });
  });
  // איפוס וייבוא: שומרים וטוענים את הדף מחדש, כדי שלא יישאר שום מצב ישן על המסך (הרדיו והשוטגאן על הקיר, הבורסה, ספר הכישופים, בונוסים, פלאפלים זהובים...).
  // לפני זה ניסיתי לרענן ידנית, ונשארו דברים שנקנו קודם (שוטגאן ורדיו שנראו על הקיר אחרי איפוס)
  function reloadClean() {
    save(true);
    location.reload();
  }

  /* ================= חלונות קופצים (הישגים, קנייה ראשונה של בניין, מס הכנסה) =================
     אין הודעה כשבניין נפתח בחנות. הקנייה הראשונה של בניין (וכל אבן דרך של כמות) היא הישג רגיל, עם התמונה של הבניין.
     החלונות נשארים על המסך עד שסוגרים אותם ב-X, חוץ מהישגים: הישג שהגיע לתחתית נעלם אחרי 5 שניות (ראו armBottomPopup).
     הם בתחתית המסך (כדי לא להסתיר את הממשק), עד POPUP_MAX בבת אחת, והשאר מחכים בתור. מעל הערימה מופיע "+N" (כמה מחכים).
     כשסוגרים חלון, החלונות שמעליו יורדים והבא בתור עולה, וה-N קטן. רק כשיש 3 הודעות על המסך מופיעה שורה עם כפתור "נקה הכל" ו-N בצד (בלי רקע, עם קו מתאר). */
  const POPUP_MAX = 3;
  const popupQueue = [];
  function popupBox() { return $('#popups'); }
  function shownPopups() { return $$('.popup', popupBox()); }
  function updatePopupTools() {    // שורה מעל הערימה, רק כשיש POPUP_MAX הודעות על המסך: "+N" (כמה מחכים בתור, בלי רקע) בצד, וכפתור "נקה הכל"
    const box = popupBox(), total = shownPopups().length + popupQueue.length;
    let tools = $('.pop-tools', box);
    if (total < POPUP_MAX) { if (tools) tools.remove(); return; }
    if (!tools) {
      tools = mk('div', 'pop-tools');
      tools.innerHTML = '<div class="pop-more" title="חלונות שמחכים בתור"></div><button type="button" class="btn pop-clear">נקה הכל</button>';
      $('.pop-clear', tools).addEventListener('click', closeAllPopups);
      box.appendChild(tools);
    }
    const more = $('.pop-more', tools);
    more.hidden = !popupQueue.length;
    more.textContent = '+' + popupQueue.length;
  }
  /* הישג שמגיע לתחתית הערימה נעלם מעצמו אחרי ACH_POP_MS. הם נערמים, ובכל רגע רק התחתון סופר: כשהוא נעלם, הבא יורד למטה ומתחיל את הטיימר שלו.
     חלונות אחרים (מס, ביקורת...) נשארים עד שסוגרים אותם ב-X, ואם אחד מהם בתחתית, ההישגים שמעליו מחכים. */
  const ACH_POP_MS = 5000;
  let bottomPop = null, bottomTimer = null;
  function armBottomPopup() {
    const first = shownPopups()[0] || null;                                 // #popups הוא column-reverse: הראשון ב-DOM הוא התחתון
    if (first === bottomPop) return;                                         // אותו חלון: הטיימר שלו ממשיך
    clearTimeout(bottomTimer); bottomPop = first;
    if (first && first.classList.contains('ach-pop')) bottomTimer = setTimeout(function () { if (first.isConnected) dismissPopup(first); }, ACH_POP_MS);
  }
  function addPopup(w) {           // מציג חלון קופץ, ואם כבר יש POPUP_MAX על המסך, מכניס אותו לתור
    if (shownPopups().length < POPUP_MAX) popupBox().insertBefore(w, $('.pop-tools', popupBox()));      // לפני השורה העליונה, כדי שהיא תישאר למעלה
    else popupQueue.push(w);
    updatePopupTools(); armBottomPopup();
  }
  function dismissPopup(w) {       // סוגר חלון (מהמסך או מהתור), והבא בתור עולה במקומו
    const qi = popupQueue.indexOf(w);
    if (qi >= 0) popupQueue.splice(qi, 1); else w.remove();
    while (popupQueue.length && shownPopups().length < POPUP_MAX) popupBox().insertBefore(popupQueue.shift(), $('.pop-tools', popupBox()));
    updatePopupTools(); armBottomPopup();
  }
  function closeAllPopups() {      // "נקה הכל": מוחק את כל החלונות שעל המסך ואת התור
    popupQueue.length = 0;
    shownPopups().forEach(function (p) { p.remove(); });
    updatePopupTools(); armBottomPopup();
  }
  /* ================= הישגים =================
     bake: כמה פלאפלים נאפו בסך הכול. cps: כמה כדורים בשנייה (קבוע, בלי בונוס זמני).
     bld: כמה יחידות יש ממסוים בניין (1, 10, 25, 50, 100, 150, 200, 300, 400), עם התמונה של הבניין. הקנייה הראשונה פותחת את ההישג הראשון.
     הרשימה נמצאת ב-data.js. כשמסתיים הישג נפתח חלון קופץ. */
  function achDesc(a) {
    if (a.kind === 'secret') return a.desc;
    if (a.kind === 'bake') return a.value === 1 ? 'אפית כדור פלאפל אחד' : 'אפית ' + fmt(a.value) + ' כדורי פלאפל בסך הכול';
    if (a.kind === 'bld') return a.count === 1 ? 'קנית את הראשון' : 'יש לך ' + a.count + ' ' + BY_ID[a.building].name;
    if (a.kind === 'made') return 'ייצרת ' + fmt(a.value) + ' כדורים רק מ' + BY_ID[a.building].name;
    if (a.kind === 'blds') return 'יש לך ' + a.count + ' בניינים בסך הכול';
    if (a.kind === 'ups') return 'קנית ' + a.count + ' שדרוגים';
    if (a.kind === 'all') return a.count === 1 ? 'יש לך לפחות אחד מכל בניין' : 'יש לך לפחות ' + a.count + ' מכל בניין';
    if (a.kind === 'gold') return a.count === 1 ? 'לחצת על פלאפל זהוב' : 'לחצת על ' + a.count + ' פלאפלים זהובים';
    if (a.kind === 'click') return 'הרווחת ' + fmt(a.value) + ' כדורים מקליקים';
    return 'ייצרת ' + fmt(a.value) + (a.value === 1 ? ' כדור' : ' כדורים') + ' בשנייה';
  }
  const achState = {};                                                        // המצב שנבדק מול כל הישג (נבנה פעם אחת לכל בדיקה, לא לכל הישג)
  function achMet(a) { return G.achMet(a, achState); }
  function achIconHTML(a) { return a.building ? iconHTML(BY_ID[a.building]) : '<span>' + a.emoji + '</span>'; }       // הישג בניין: התמונה של הבניין
  const achEls = {};
  // ההישגים בעמוד הסטטיסטיקות: כותרת עם הספירה, ומתחתיה רשת אחת של ריבועים, בלי הפרדה לקבוצות. הסדר: כדורים שנאפו, קצב ייצור, בניינים (לפי סדר הבניינים), וסודיים בסוף
  // הישג שעוד לא נפתח מסומן בסימן שאלה
  const achBody = function (a, got) { return got ? achIconHTML(a) : '<span class="q">?</span>'; };
  function buildAch() {
    const box = $('#statAch');
    box.innerHTML = '';
    const t = mk('div', 'section-title'); t.id = 'achTitle'; box.appendChild(t);
    const grid = mk('div', 'ach-grid');
    box.appendChild(grid);
    G.ACHIEVEMENTS.forEach(function (a) {
      const d = mk('div', 'ach');
      d.dataset.id = a.id;
      d.innerHTML = '<div class="ico"></div>';
      grid.appendChild(d);
      achEls[a.id] = d;
    });
    updateAch();
  }
  function refreshAchIcons() {                                      // כשתמונות הבניינים נטענות (או משתנות)
    G.ACHIEVEMENTS.forEach(function (a) {
      if (a.building && achEls[a.id] && S.ach[a.id]) achEls[a.id].firstChild.innerHTML = achIconHTML(a);
    });
  }
  function updateAch() {
    let n = 0;
    G.ACHIEVEMENTS.forEach(function (a) {
      const got = !!S.ach[a.id], el = achEls[a.id];
      if (got) n++;
      if (el._got !== got) { el._got = got; el.classList.toggle('got', got); el.firstChild.innerHTML = achBody(a, got); }
    });
    $('#achTitle').textContent = 'הישגים (' + n + ' / ' + G.ACHIEVEMENTS.length + ')';
    syncJar();                                                          // הצנצנת מתמלאת עם כל הישג
  }
  function unlockAch(id) {                                          // הישגים סודיים: נפתחים באירוע (שינוי שם, לחיצות מהירות על בנימין...)
    const a = ACH_BY_ID[id];
    if (!a || S.ach[id]) return;
    S.ach[id] = true;
    recalc(); if (bldEls.tongs) renderUpgrades();
    updateAch();
    showAchPopup(a.name, achDesc(a), achIconHTML(a));
    save(true);
  }
  function showAchPopup(title, desc, icon) {                        // icon: אמוג'י, או HTML של תמונה (מתחיל ב-<)
    const w = mk('div', 'popup ach-pop');
    w.innerHTML =
      '<div class="pop-title"><span>הישג נפתח!</span><button type="button" class="pop-x" aria-label="סגור">×</button></div>' +
      '<div class="pop-body"><div class="ico">' + (String(icon).charAt(0) === '<' ? icon : '<span>' + icon + '</span>') + '</div>' +
      '<div class="pop-info"><div class="pop-name">' + title + '</div><div class="pop-desc">' + desc + '</div></div></div>';
    $('.pop-x', w).addEventListener('click', function () { dismissPopup(w); });
    addPopup(w);
  }
  function checkAch(silent) {
    const got = [];
    achState.owned = S.owned; achState.total = S.total; achState.cps = cps; achState.made = S.made; achState.bought = S.bought; achState.goldClicks = S.goldClicks; achState.clickMade = S.clickMade;
    G.ACHIEVEMENTS.forEach(function (a) {
      if (!S.ach[a.id] && achMet(a)) { S.ach[a.id] = true; got.push(a); }
    });
    if (!got.length) return;
    recalc(); if (bldEls.tongs) renderUpgrades();                            // הטחינה עלתה: המכפיל של חתולי הרחוב משתנה, ואולי נפתח חתול חדש. (בטעינה החנות עוד לא נבנתה, ושם renderUpgrades רץ בהמשך)
    updateAch();
    if (silent) return;
    if (got.length <= 3) got.forEach(function (a) { showAchPopup(a.name, achDesc(a), achIconHTML(a)); });
    else showAchPopup('נפתחו ' + got.length + ' הישגים!', 'האחרון: ' + got[got.length - 1].name, '🏆');
  }

  /* ================= תפריט אדמין =================
     כפתור בסרגל העליון שפותח חלון אחד: עריכת כמות הפלאפל והפלאפל הזהב, התחלת העלילה והקדמה שלה, והפעלת אירועים לבדיקה. */
  // "1500000", "1,500,000", "1.5e6", "5 מיליון" ...
  function parseCount(str) {
    const m = String(str || '').trim().replace(/,/g, '').match(/^(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)\s*([^\d\s]+)?$/i);
    if (!m) return NaN;
    let n = parseFloat(m[1]);
    if (m[2]) {
      const idx = BIG.indexOf(m[2]);
      if (idx < 1) return NaN;
      n *= Math.pow(1000, idx);
    }
    return isFinite(n) && n >= 0 ? n : NaN;
  }
  function setFalafel(n) {
    S.falafel = n;
    if (S.total < n) S.total = n;                 // כדי שבניינים ושדרוגים ייפתחו בהתאם
    setCountText(fmt(S.falafel));
    afterChange(); save(true);
  }
  function setGoldBalance(n) {
    S.golden = Math.floor(n) + Math.floor(S.goldSpent || 0);            // היתרה = שהרווחת פחות מה שהוצאת
    updateRowGold(); afterChange(); save(true);
  }
  function startStoryNow() {                                             // בלי לחכות לתגלית: פותחים את העלילה מיד
    if (S.story.stage !== 0) return;
    S.story.avail = true;
    if (STORY.start(S.story, S.playMs)) { renderDisc(); save(true); floatText('העלילה התחילה', innerWidth / 2, 100); }
  }
  function adminAchRefresh() { recalc(); renderUpgrades(); updateStore(); updateAch(); syncJar(); if (tab === 'stats') updateStats(); save(true); }
  function adminAllAch() {                                               // לפתוח את כל ההישגים (כדי לקרוא את כולם). מה שהיה קודם נשמר, וכפתור ההחזרה מחזיר אותו
    if (!S.achBackup) S.achBackup = Object.assign({}, S.ach);
    G.ACHIEVEMENTS.forEach(function (a) { S.ach[a.id] = true; });
    adminAchRefresh(); floatText('כל ההישגים פתוחים', innerWidth / 2, 100);
  }
  function adminAchBack() {
    if (!S.achBackup) return;
    S.ach = S.achBackup; delete S.achBackup;
    adminAchRefresh(); checkAch(true); floatText('ההישגים חזרו למה שהיה', innerWidth / 2, 100);
  }
  function openAdmin() {
    const body = mk('div', 'admin-body');
    let close = null;
    const field = function (title, value, apply) {
      const row = mk('div', 'admin-field'), lab = mk('span'), input = mk('input'), b = mk('button', 'btn');
      lab.textContent = title; input.type = 'text'; input.value = String(value); input.setAttribute('aria-label', title); b.type = 'button'; b.textContent = 'קבע';
      const go = function () {
        const n = parseCount(input.value);
        input.classList.toggle('bad', isNaN(n));
        if (isNaN(n)) return;
        apply(n);
        b.textContent = 'נקבע'; setTimeout(function () { b.textContent = 'קבע'; }, 900);
      };
      b.addEventListener('click', go);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      row.appendChild(lab); row.appendChild(input); row.appendChild(b); body.appendChild(row);
    };
    const group = function (title, list) {                                // כל כפתור כאן סוגר את התפריט, כדי שרואים מה קרה
      const sec = mk('div', 'admin-group'), h = mk('h4'), box = mk('div');
      h.textContent = title; sec.appendChild(h);
      list.forEach(function (x) {
        const b = mk('button', 'btn'); b.type = 'button'; b.textContent = x[0]; b.disabled = !x[1];
        b.addEventListener('click', function () { close(); x[1](); });
        box.appendChild(b);
      });
      sec.appendChild(box); body.appendChild(sec);
    };
    field('כדורי פלאפל', Math.floor(S.falafel), setFalafel);
    field('פלאפל זהב', goldBalance(), setGoldBalance);
    group('עלילה', [
      S.story.stage === 0 ? ['להתחיל את העלילה', startStoryNow] : ['העלילה כבר התחילה', null],
      ['צעד קדימה בעלילה', storySkip],
    ]);
    group('הישגים', [
      ['לפתוח את כל ההישגים', adminAllAch],
      ['להחזיר למה שהיה', S.achBackup ? adminAchBack : null],
    ]);
    group('להפעיל עכשיו', [
      ['פלאפל זהוב', function () { spawnGolden(false); }],
      ['פלאפל זהוב טוב', function () { spawnGolden('good'); }],
      ['גורל מר', function () { spawnGolden('bad'); }],
      ['5 פלאפלים זהובים', function () { summonGolden(5); }],
      ['מס הכנסה', function () { fireTax(); }],
      ['פרוטקשן', function () { fireProtection(); }],
      ['ביקורת: מבוך', function () { startInspection('maze'); }],
      ['ביקורת: וורדל', function () { startInspection('wordle'); }],
    ]);
    close = modal({ title: 'תפריט אדמין', body: body, cls: 'admin-modal', buttons: [{ label: 'סגור' }] });
  }
  $('#btnAdmin').addEventListener('click', openAdmin);

  /* ================= פלאפל זהוב (כמו "העוגייה הזהובה") =================
     מופיע במקום אקראי על המסך כל כמה דקות, נשאר 13 שניות. לחיצה עליו נותנת בונוס.
     לתצוגה מקדימה: פותחים את הדף עם ?golden בסוף הכתובת – הוא יופיע כל כמה שניות. */
  /* תדירות כמו ב-Cookie Clicker: ההמתנה בין שתי הופעות היא בין GOLDEN_TMIN ל-GOLDEN_TMAX שניות, וההסתברות להופיע בכל רגע עולה בחזקה חמישית ככל שהזמן עובר.
     (בממוצע בערך שבע דקות וחצי.) שדרוגי המזל מכפילים את שני הגבולות ב-GF (מתחת ל-1 = יותר תכוף) ואת משך ההישארות על המסך ב-GL. */
  const GOLDEN_TMIN = 300, GOLDEN_TMAX = 900;
  const GOLDEN_PREVIEW = /[?&]golden/.test(location.search);
  const GOLDEN_LIFE = 13;                              // כמה זמן הוא נשאר על המסך
  const GOLD_COIN_MULT = 0.1;                          // מטבע (פלאפל זהב): תוצאה טובה נותנת אחד תמיד, חוץ ממכפלה (mult), שנותנת אותו רק לפעמים נדירות
  const goldenGap = function () {
    if (GOLDEN_PREVIEW) return 5 + Math.random() * 4;
    const tmin = GOLDEN_TMIN * GF, T = (GOLDEN_TMAX - GOLDEN_TMIN) * GF;
    const t = Math.pow(-Math.pow(T, 5) * Math.log(1 - Math.random()) / 5, 1 / 6);                // דגימה מההתפלגות (1 - exp(-5 t^6 / T^5))
    return tmin + Math.min(t, T);
  };
  const goldens = [];                                  // כל הפלאפלים הזהובים שעל המסך עכשיו: { el, bad, left }. יכולים להיות כמה בבת אחת (כישופים בעתיד)
  let goldenIn = goldenGap();
  let buffs = [], buffProd = 1, buffClick = 1, buffCost = 1, buffClickFlat = 0;
  const FORCE_CURSE = /[?&]golden=bad/.test(location.search);
  const GOLDEN_SAFE_MS = 5 * 60 * 1000;                // כמה זמן משחק בתחילת המשחק בלי גורלות מרים בכלל
  const GOLDEN_MAX_ON_SCREEN = 20;

  function effCps() { return cps * buffProd; }
  // בונוס/קללה: prod = מכפיל ייצור, click = מכפיל קליקים, cost = מכפיל מחירי בניינים (bad = גורל מר)
  function recalcBuffs() {
    buffProd = 1; buffClick = 1; buffCost = 1; buffClickFlat = 0;
    buffs.forEach(function (b) {
      if (b.clickFlat) buffClickFlat += b.clickFlat;                                  // אצבע מקוללת: כל קליק שווה סכום קבוע
      if (b.prod != null) buffProd *= b.prod;
      if (b.click != null) buffClick *= b.click;
      if (b.cost != null) buffCost *= b.cost;
    });
    $('#main').classList.toggle('boosted', buffProd > 1 || buffClick > 1);                  // הילה זהובה סביב אזור הקליקר כשיש בונוס פעיל
    if (typeof updateStore === 'function' && bldEls.tongs) updateStore();
  }
  function addBuff(b) {
    if (b.gold && GE !== 1) { b.left *= GE; b.total *= GE; }                // שדרוגי מזל ומתנות מזל: כל השפעות הפלאפל הזהוב (גם הרעות) נמשכות יותר
    const ex = buffs.filter(function (x) { return x.id === b.id; })[0];
    if (ex) { ex.left = b.left; ex.total = b.total; } else buffs.push(b);
    recalcBuffs(); renderBuffs();
  }
  /* בונוסים פעילים: ריבוע קטן עם אייקון (הפלאפל הזהוב, או אדום-כהה לגורל מר) ומעליו מחוג: מה שהמחוג עבר עליו מוחשך.
     ההסבר והזמן שנשאר מוצגים בטולטיפ (hover). הרכיבים נשארים במקומם ומתעדכנים (כך שהטולטיפ לא נעלם בכל רענון). */
  function buffSweep(b) { const p = clamp01(1 - b.left / b.total) * 360; return 'conic-gradient(rgba(8,4,0,.72) 0deg ' + p.toFixed(1) + 'deg, transparent ' + p.toFixed(1) + 'deg 360deg)'; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function renderBuffs() {
    const box = $('#buffs'), have = {};
    Array.prototype.forEach.call(box.children, function (el) { have[el.dataset.id] = el; });
    buffs.forEach(function (b) {
      let el = have[b.id];
      if (!el) {
        el = mk('div', 'buff-sq' + (b.bad ? ' bad' : ''));
        el.dataset.id = b.id;
        el.innerHTML = '<img alt="" draggable="false" src="' + curURL + '"><i class="buff-sweep"></i>';
        box.appendChild(el);
      }
      delete have[b.id];
      el.lastChild.style.background = buffSweep(b);
    });
    Object.keys(have).forEach(function (id) { have[id].remove(); });
    placeBuffs();
  }
  function placeBuffs() {                                                   // מתחת למונה, בלי להשפיע על שום דבר אחר
    const cb = $('.counter-box'), main = $('#main');
    if (cb && main) $('#buffs').style.top = Math.round(cb.getBoundingClientRect().bottom - main.getBoundingClientRect().top + 10) + 'px';
  }
  window.addEventListener('resize', placeBuffs);
  function tipBuff(id) {
    const b = buffs.filter(function (x) { return x.id === id; })[0];
    if (!b) return '';
    const i = b.name.indexOf(': '), title = i > 0 ? b.name.slice(0, i) : b.name, desc = i > 0 ? b.name.slice(i + 2) : '';
    return '<div class="tip-head"><div class="tip-icon buff-ico' + (b.bad ? ' bad' : '') + '"><img alt="" src="' + curURL + '"></div>' +
      '<div class="tip-title"><div class="tip-name">' + title + '</div><div class="tip-owned">נשארו ' + Math.ceil(b.left) + ' שניות</div></div></div>' +
      (desc ? '<div class="tip-desc">' + desc + '</div>' : '');
  }
  // ===== פלאפל זהוב כמו ב-Cookie Clicker: אותן תוצאות ואותם סיכויים (w = משקל יחסי). מוסיפים את האופי שלנו: ביקורת, מס הכנסה ופרוטקשן. =====
  function pickWeighted(list) {
    const ok = list.filter(function (f) { return !f.ok || f.ok(); });
    let roll = Math.random() * ok.reduce(function (a, f) { return a + f.w; }, 0);
    for (let i = 0; i < ok.length; i++) { if (roll < ok[i].w) return ok[i]; roll -= ok[i].w; }
    return ok[0];
  }
  function bigBuildings() { return G.BUILDINGS.filter(function (b) { return (S.owned[b.id] || 0) >= 10; }); }       // אירוע בניין דורש 10 מהבניין לפחות
  const gLucky = { w: 40, name: 'יום מזל!', good: true, run: function () {                          // הנמוך מבין 15% מהבנק ל-15 דקות ייצור, ועוד 13
    const g = Math.min(S.falafel * 0.15, effCps() * 900) + 13; S.falafel += g; S.total += g;
    return 'קיבלת ' + fmt(g) + ' כדורים';
  } };
  const gBuilding = { w: 9.4, name: 'ברכה לבניין!', good: true, mult: true, ok: function () { return bigBuildings().length > 0; }, run: function () {
    const list = bigBuildings(), b = list[Math.floor(Math.random() * list.length)], n = S.owned[b.id], m = 1 + n / 10;
    addBuff({ id: 'bsp_' + b.id, name: 'ברכה ל' + b.name + ': כל הייצור פי ' + parseFloat(m.toFixed(1)), left: 30, total: 30, prod: m, gold: true });
    return b.name + ': כל הייצור פי ' + parseFloat(m.toFixed(1)) + ' ל-30 שניות';
  } };
  const gDebuff = { w: 0.3, name: 'קללה על בניין', good: false, ok: function () { return bigBuildings().length > 0; }, run: function () {
    const list = bigBuildings(), b = list[Math.floor(Math.random() * list.length)], m = 1 / (1 + S.owned[b.id] / 10);
    addBuff({ id: 'bsd_' + b.id, name: 'קללה על ' + b.name + ': כל הייצור יורד', left: 30, total: 30, prod: m, bad: true, gold: true });
    return b.name + ': הייצור יורד ל-30 שניות';
  } };
  const gClick = { w: 3.7, name: 'קליקים מטורפים!', good: true, mult: true, run: function () {
    addBuff({ id: 'clicks', name: 'קליקים מטורפים: כל קליק פי 777', left: 13, total: 13, click: 777, gold: true });
    return 'כל קליק פי 777 למשך 13 שניות';
  } };
  const gStorm = { w: 0.8, name: 'סערת פלאפלים זהובים!', good: true, run: function () { storm = { left: 7, acc: 0 }; return 'פלאפלים זהובים בכל המסך, כל אחד שווה כמה דקות ייצור'; } };
  const gChain = { w: 0.8, name: 'שרשרת!', good: true, ok: function () { return allTime() >= 1e5; }, run: function () {      // כל פלאפל הבא שווה פי 10 ועוד 7 מהקודם, עד שהשרשרת נשברת
    const v = 7 * Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, S.falafel)) - 9)));
    chain = { val: v, n: 0 };
    return chainStep(v);
  } };
  const gBlab = { w: 0.004, name: 'הודעה', good: true, run: function () { return textOf('golden.message'); } };
  const GOLDEN_GOOD = [
    gLucky, { w: 40, name: 'פלאפל מטורף!', good: true, mult: true, run: function () {
      addBuff({ id: 'frenzy', name: 'פלאפל מטורף: כל הייצור פי 7', left: 77, total: 77, prod: 7, gold: true });
      return 'הייצור פי 7 למשך 77 שניות';
    } },
    gBuilding, gClick, gStorm, gChain, gBlab,
  ];
  // "גורל מר" (ב-Cookie Clicker: העוגייה האדומה). מופיע לפי שלב האירוע (wrathShare). רוב התוצאות רעות, אבל לא כולן
  const GOLDEN_WRATH = [
    { w: 25, name: 'גורל מר: הכול נפל', good: false, run: function () {
      const g = Math.min(S.falafel * 0.05 + 13, effCps() * 600 + 13), lost = Math.min(S.falafel, g); S.falafel -= lost;
      return 'מגש שלם נפל על הרצפה. הפסדת ' + fmt(lost) + ' כדורים';
    } },
    { w: 25, name: 'גורל מר: הייצור בחצי', good: false, run: function () {
      addBuff({ id: 'curse_halve', name: 'גורל מר: הייצור בחצי', left: 66, total: 66, prod: 0.5, bad: true, gold: true });
      return 'הייצור יורד בחצי למשך 66 שניות';
    } },
    Object.assign({}, gLucky, { w: 25 }),
    { w: 6, name: 'גורל מר הפוך!', good: true, mult: true, run: function () {
      addBuff({ id: 'elder', name: 'גורל מר הפוך: כל הייצור פי 666', left: 6, total: 6, prod: 666, gold: true });
      return 'הייצור פי 666 למשך 6 שניות';
    } },
    Object.assign({}, gChain, { w: 6.4 }), Object.assign({}, gBuilding, { w: 4.1 }), gDebuff,
    { w: 2.4, name: 'גורל מר: אצבע מקוללת', good: false, run: function () {
      const raw = cps, secs = 10;
      addBuff({ id: 'cursed', name: 'אצבע מקוללת: אין ייצור, אבל כל קליק שווה ' + fmt(raw * secs * GE), left: secs, total: secs, prod: 0, clickFlat: raw * secs * GE, bad: true, gold: true });
      return 'הייצור נעצר, וכל קליק שווה עכשיו הרבה';
    } },
    Object.assign({}, gClick, { w: 2.4 }), Object.assign({}, gStorm, { w: 0.44 }), Object.assign({}, gBlab, { w: 0.002 }),
  ];
  // האופי שלנו (נוסף מעל התוצאות של Cookie Clicker). ביקורת משרד הבריאות (מיני-גיים) ומס הכנסה מגיעים רק מכאן, ופרוטקשן הכי נדיר
  const GOLDEN_CHAR = [
    { w: 30, name: 'גורל מר: ביקורת משרד הבריאות', good: false, run: function () {
      startInspection();                                                       // עם כפפות הביקורת עדיין מגיעה (הודעה ואירוע), אבל בחלון שלה יש כפתור ויתור בלי קנס, ובלי פרס
      return S.shop && S.shop.gloves ? 'המפקח בדלת. יש לך כפפות: אפשר לוותר' : 'המפקח כבר בדלת. תתכונן';
    } },
    { w: 10, name: 'גורל מר: מס הכנסה', good: false, run: function () {
      const r = fireTax();
      return 'הפקיד לקח ' + fmt(r.take) + ' כדורים';
    } },
    { w: 2, name: 'גורל מר: פרוטקשן', good: false, run: function () {
      const r = fireProtection();
      return r.armed ? 'באו לגבות פרוטקשן. השוטגאן הבהיר להם' : 'הם לקחו ' + fmt(r.take) + ' כדורים';
    } },
  ];
  let storm = null, chain = null;                                         // סערה (7 שניות של פלאפלים זהובים) ושרשרת (כל פלאפל מזמן את הבא)
  const CHAR_SHARE = 0.10;                                                // כמה מההופעות הן אירוע של האופי שלנו (ביקורת, מס, פרוטקשן)
  function wrathShare() { return calmed() ? 0 : [0, 1 / 3, 2 / 3, 1][evStage()]; }          // כמה מהפלאפלים הזהובים הם גורל מר: לפי שלב האירוע (0%, 33%, 66%, 100%, כמו ב-Grandmapocalypse)
  function rollKind(mode) {                                               // 'good' / 'wrath' / 'char'
    if (mode === 'bad') return 'wrath';
    if (mode === 'good') return 'good';
    if (FORCE_CURSE) return 'wrath';
    if (S.playMs < GOLDEN_SAFE_MS) return 'good';                         // בדקות הראשונות של המשחק הוא תמיד טוב: לומדים בלי גורל מר
    if (Math.random() < CHAR_SHARE) return 'char';
    return Math.random() < wrathShare() ? 'wrath' : 'good';
  }
  function chainStep(v) {                                                 // תגמול אחד בשרשרת, ואז מחליטים אם היא נמשכת
    S.falafel += v; S.total += v;
    const cap = Math.min(effCps() * 3600 * 6, S.falafel * 0.5), next = v * 10 + 7;
    chain.n++;
    if (next > cap || Math.random() < 0.01) { chain = null; return 'השרשרת נגמרה. קיבלת ' + fmt(v) + ' כדורים'; }
    chain.val = next;
    setTimeout(function () { if (chain) spawnGolden('good', true, { chain: true, life: 6 * GL }); }, 3000);
    return 'קיבלת ' + fmt(v) + ' כדורים. הבא בדרך';
  }

  function spawnGolden(mode, noCoin, opts) {                             // mode: 'bad' / 'good' / בלי: הגרלה רגילה. noCoin: פלאפל זהוב שהכישוף זימן לא נותן מטבע (אחרת כישוף ישלם על הכישוף הבא)
    if (goldens.length >= GOLDEN_MAX_ON_SCREEN) return;
    opts = opts || {};
    const kind = rollKind(mode);
    const size = opts.storm ? 56 : 84, el = mk('button', 'golden'), item = { el: el, kind: kind, bad: kind !== 'good', left: opts.life || GOLDEN_LIFE * GL, noCoin: !!noCoin, storm: !!opts.storm, chain: !!opts.chain };
    el.type = 'button';
    el.setAttribute('aria-label', 'פלאפל זהוב');
    el.innerHTML = '<img alt="" draggable="false" src="' + curURL + '">';
    el.style.width = el.style.height = size + 'px';
    el.style.left = Math.round(24 + Math.random() * Math.max(10, innerWidth - size - 48)) + 'px';
    el.style.top = Math.round(110 + Math.random() * Math.max(10, innerHeight - size - 150)) + 'px';
    el.addEventListener('pointerdown', function (e) { e.stopPropagation(); clickGolden(item); });
    document.body.appendChild(el);
    goldens.push(item);
    if (goldens.length === 1 && !opts.storm) setTicker(textOf('news.golden'));
  }
  // זימון כמה פלאפלים זהובים בבת אחת (בשביל הכישופים בעמדת התפילין, ובשביל האדמין). כולם טובים, אלא אם mode = 'bad'. noCoin: של כישוף
  function summonGolden(n, mode, noCoin) { for (let i = 0; i < n; i++) spawnGolden(mode || 'good', noCoin); }
  function removeGolden(item) {
    const i = goldens.indexOf(item);
    if (i >= 0) goldens.splice(i, 1);
    item.el.remove();
    if (!goldens.length && !storm && !chain) goldenIn = goldenGap();
    if (item.chain && !item.clicked) chain = null;                        // פלאפל בשרשרת שנעלם בלי שלחצו עליו: השרשרת נשברת
  }
  function clickGolden(item) {
    if (goldens.indexOf(item) < 0) return;
    item.clicked = true;
    const r = item.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (item.storm) {                                                      // פלאפל מסערה: שווה בין דקה לשבע דקות ייצור, לא נספר כלחיצה על פלאפל זהוב ולא נותן מטבע
      const g = effCps() * 60 * (1 + Math.floor(Math.random() * 7)); S.falafel += g; S.total += g;
      removeGolden(item); floatText('+' + fmt(g), x, y - 14, 'slow'); return;
    }
    let eff, note;
    if (item.chain) { eff = gChain; note = chain ? chainStep(chain.val) : ''; }
    else { eff = pickWeighted(item.kind === 'char' ? GOLDEN_CHAR : item.kind === 'wrath' ? GOLDEN_WRATH : GOLDEN_GOOD); note = eff.run(); }
    S.goldClicks = (S.goldClicks || 0) + 1;
    // מטבע רק על תוצאה טובה (לא על גורל מר: ביקורת, מס, פרוטקשן...): תמיד כשזו לא מכפלה, ובמכפלה רק לפעמים. לא על פלאפל זהוב שכישוף זימן, ובשרשרת רק על הראשון
    const bad = !eff.good, gotCoin = eff.good && !item.noCoin && !item.chain && (!eff.mult || Math.random() < GOLD_COIN_MULT);
    if (gotCoin) S.golden = (S.golden || 0) + 1;
    removeGolden(item);
    updateRowGold();
    floatText(eff.name, x, y - 14, (bad ? 'bad ' : '') + 'slow');
    floatText(note, x, y + 22, (bad ? 'bad ' : '') + 'slow');
    if (gotCoin) floatText('+1 פלאפל זהב', x, y + 54, 'slow');                // רק בלחיצות שנתנו מטבע
    setTicker(eff.name + ' ' + note);
    sayFrom(bad ? 'benny.golden.bad' : 'benny.golden.good');
  }

  /* ================= חום: קומבו לחיצות =================
     כל לחיצה מוסיפה "חום". מ-15 לחיצות הפלאפל מתחיל להשחיר, מ-35 (עוד 20) הוא מושחר עוד יותר
     ויוצאים ממנו אדים מפוקסלים. כשמפסיקים ללחוץ, החום יורד לאט והפלאפל חוזר להיות כמו שהיה.
     --burn: 0 = רגיל, 1 = מושחר, 2 = מושחר מאוד (משתנה חלק בין המדרגות). */
  const STEAM_UP = 70;                        // כמה פיקסלים מעל הבמה אפשר לצייר אדים (תואם ל-CSS של .steam)
  const HEAT_LEVEL1 = 40, HEAT_LEVEL2 = 90;   // כמה לחיצות לכל דרגה (הוגדל: השחרה איטית יותר)
  const HEAT_MAX = 110;                       // תקרה, כדי שלא ייקח נצח לחזור
  const HEAT_IDLE = 0.8;                      // שניות בלי לחיצה לפני שמתחיל להתקרר
  const HEAT_COOL = 5;                        // כמה "לחיצות" יורדות בשנייה בזמן שמתקררים
  let heat = 0, heatIdle = 0, burnShown = 0, sweatOn = false, lastBurn = '';
  const steamParts = [];
  let steamAcc = 0;
  const PUFFS = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, -1]], [[0, 0], [1, 0], [0, -1]], [[-1, 0], [0, 0], [1, 0], [0, -1]]];

  function burnTarget() {                     // 0 / 1 / 2, עם מעבר קצר (3 לחיצות) בין הדרגות
    const ramp = function (v, a, b) { return v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); };
    return ramp(heat, HEAT_LEVEL1 - 3, HEAT_LEVEL1) + ramp(heat, HEAT_LEVEL2 - 3, HEAT_LEVEL2);
  }
  function heatStep(dt) {
    heatIdle += dt;
    if (heat > 0 && heatIdle > HEAT_IDLE) heat = Math.max(0, heat - HEAT_COOL * dt);
    burnShown += (burnTarget() - burnShown) * Math.min(1, dt * 7);
    if (Math.abs(burnShown) < 0.001) burnShown = 0;
    const burnText = burnShown.toFixed(3);
    if (burnText !== lastBurn) { els.falafel.style.setProperty('--burn', burnText); lastBurn = burnText; }

    // בנימין מזיע רק בזמן שהפלאפל מעלה אדים (עם היסטרזיס, כדי שלא יהבהב)
    const sweating = burnShown > (sweatOn ? 1.0 : 1.08);
    if (sweating !== sweatOn) { sweatOn = sweating; els.vendorWrap.classList.toggle('sweating', sweatOn); }

    // אדים: רק בדרגה השנייה, ויותר ככל שהפלאפל שחור יותר
    const cv = els.steam, g = cv.getContext('2d');
    const rate = Math.max(0, (burnShown - 1.05) * 20);
    steamAcc += rate * dt;
    const R = (parseFloat(els.falafel.style.width) || 200) / 2, cx = cv.width / 2, cy = STEAM_UP + (cv.height - STEAM_UP) / 2;
    while (steamAcc >= 1) {
      steamAcc -= 1;
      if (steamParts.length > 60) break;
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);                 // קשת עליונה של הפלאפל
      steamParts.push({
        x: cx + Math.cos(ang) * R * (0.55 + Math.random() * 0.35), y: cy + Math.sin(ang) * R * 0.85,
        vy: 28 + Math.random() * 30, ph: Math.random() * 6.28, life: 0, max: 1.1 + Math.random() * 0.9,
        puff: PUFFS[Math.floor(Math.random() * PUFFS.length)], size: Math.random() < 0.4 ? 8 : 6,
      });
    }
    if (!steamParts.length && !rate) { if (cv._dirty) { g.clearRect(0, 0, cv.width, cv.height); cv._dirty = false; } return; }
    g.clearRect(0, 0, cv.width, cv.height);
    cv._dirty = true;
    for (let i = steamParts.length - 1; i >= 0; i--) {
      const p = steamParts[i];
      p.life += dt; p.y -= p.vy * dt;
      if (p.life >= p.max) { steamParts.splice(i, 1); continue; }
      const t = p.life / p.max, a = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.72;
      const x = p.x + Math.sin(p.life * 2.4 + p.ph) * 7, s = p.size;
      g.fillStyle = 'rgba(' + (236 - Math.floor(t * 40)) + ',' + (236 - Math.floor(t * 40)) + ',' + (242 - Math.floor(t * 30)) + ',' + a.toFixed(3) + ')';
      for (let k = 0; k < p.puff.length; k++) {                            // כל "פאף" הוא כמה ריבועים, צמודים לרשת
        g.fillRect(Math.round((x + p.puff[k][0] * s) / 4) * 4, Math.round((p.y + p.puff[k][1] * s) / 4) * 4, s, s);
      }
    }
  }

  /* ================= ביקורת משרד הבריאות =================
     הביקורת לא קופצת לבד: היא אחד מהגורלות המרים של הפלאפל הזהוב (ראו GOLDEN_CURSES). לוחצים על פלאפל זהוב, וזה הימור.
     כשהיא מגיעה, השחקן צריך לסיים מיני-גיים בזמן (המשחקים נמצאים ב-js/minigames.js).
     הצלחה: "תעודת היגיינה" (בונוס ייצור). כישלון: קנס.
     לתצוגה מקדימה: ?inspect בסוף הכתובת (או ?inspect=wordle / ?inspect=maze): אז היא כן קופצת לבד כל כמה שניות. אפשר גם מתפריט האדמין. */
  let INSPECT_MIN = 360, INSPECT_MAX = 720;       // שניות בין ביקורות (בתצוגה המקדימה בלבד)
  const inspectParam = location.search.match(/[?&]inspect(?:=([\w-]+))?/);
  const levelParam = location.search.match(/[?&]level=(\d+)/);        // ?inspect=maze&level=3 מציג את רמת הקושי הרביעית
  if (inspectParam) { INSPECT_MIN = 6; INSPECT_MAX = 25; }
  const inspectGap = function () { return INSPECT_MIN + Math.random() * (INSPECT_MAX - INSPECT_MIN); };
  let inspectIn = inspectGap(), insp = null;
  const pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  const INSPECT_ALERT_MS = 2000;                  // כמה זמן ההודעה הגדולה על המסך, לפני שהמשחק קופץ
  const INSPECT_PRIZE_PCT = 0.25;                 // פרס על ביקורת שעברת: 25% מהכדורים שיש באותו רגע
  // כפפות סטריליות (פיצוציה): הביקורת כן מגיעה, אבל בחלון שלה יש כפתור 'יש לי כפפות' שמוותר עליה בלי קנס, בלי פרס ובלי תעודת היגיינה (ראו finishInspection)
  function startInspection(gameId) {
    if (insp || !window.MINIGAMES || !window.MINIGAMES.length) return;
    const list = window.MINIGAMES;
    let mg = gameId ? list.filter(function (m) { return m.id === gameId; })[0] : null;
    if (!mg) mg = pick(list);
    insp = { mg: mg, ov: null, alertEl: null, phase: 'alert', left: mg.seconds, total: mg.seconds, cleanup: null };   // חוסם ביקורת נוספת ופלאפל זהוב
    // הודעה גדולה של שתי שניות, עם אורות אדומים מהבהבים וסירנות
    const a = mk('div', 'insp-alert');
    a.innerHTML = '<div class="siren sl"></div><div class="siren sr"></div><div class="alert-text">ביקורת<br>משרד הבריאות!</div>';
    $('#inspect-root').appendChild(a);
    insp.alertEl = a;
    setTicker(textOf('news.inspection'));
    sayFrom('benny.inspection.start');
    setTimeout(function () { openInspection(mg); }, INSPECT_ALERT_MS);
  }
  function openInspection(mg) {                   // אחרי ההודעה: חלון המשחק קופץ ישר, והזמן מתחיל מיד
    if (!insp || insp.phase !== 'alert') return;
    if (insp.alertEl) { insp.alertEl.remove(); insp.alertEl = null; }
    const ov = mk('div', 'insp-overlay'), says = textOf('inspector.enter');
    ov.innerHTML =
      '<div class="insp-box">' +
        '<div class="insp-head"><span class="insp-clip">📋</span><span>ביקורת משרד הבריאות: ' + mg.name + '</span></div>' +
        '<div class="insp-play">' +
          '<p class="insp-hint"><i>"' + says + '"</i><br>' + mg.intro + '</p>' +
          '<div class="insp-timer"><i></i><span></span></div>' +
          '<div class="insp-game"></div>' +
          '<button type="button" class="btn danger insp-giveup">ויתור (קנס)</button>' +
          (S.shop && S.shop.gloves ? '<button type="button" class="btn insp-gloves">🧤 יש לי כפפות: לוותר על הביקורת (בלי קנס, אבל גם בלי פרס)</button>' : '') +
        '</div>' +
        '<div class="insp-result" hidden></div>' +
      '</div>';
    $('#inspect-root').appendChild(ov);
    insp.ov = ov;
    insp.phase = 'ready';
    $('.insp-giveup', ov).addEventListener('click', function () { finishInspection(false, 'ויתרת באמצע'); });
    const gb = $('.insp-gloves', ov); if (gb) gb.addEventListener('click', function () { finishInspection(false, '', true); });
    beginInspection();
  }
  function beginInspection() {
    if (!insp || insp.phase !== 'ready') return;
    insp.phase = 'play';
    const id = insp.mg.id, played = S.plays[id] || 0;
    S.plays[id] = played + 1;                                       // המשחק הבא באותו סוג יהיה קשה יותר (למשל מבוך גדול יותר)
    save(true);
    insp.cleanup = insp.mg.start($('.insp-game', insp.ov), {
      win: function () { finishInspection(true); },
      lose: function (note) { finishInspection(false, note); },
      falafelSrc: curURL,
      plays: levelParam ? parseInt(levelParam[1], 10) : played,    // כמה פעמים שיחקו בו קודם (0 = הפעם הראשונה). ?level=N לתצוגה מקדימה
      setSeconds: function (s) { insp.left = s; insp.total = s; },
    });
    updateInspTimer();
  }
  function updateInspTimer() {
    const t = $('.insp-timer', insp.ov);
    $('i', t).style.width = Math.max(0, insp.left / insp.total * 100).toFixed(1) + '%';
    $('span', t).textContent = Math.ceil(Math.max(0, insp.left)) + ' שניות';
    t.classList.toggle('low', insp.left < 10);
  }
  function finishInspection(won, note, skip) {
    if (!insp || insp.phase === 'result') return;
    insp.phase = 'result';
    if (insp.cleanup) { insp.cleanup(); insp.cleanup = null; }
    if (!skip) unlockAch(won ? 'x_insp_win' : 'x_insp_lose');
    let title, extra;
    if (skip) { title = 'הכפפות עשו את שלהן'; extra = 'המפקח ראה כפפות סטריליות, ולכן ויתרת על הביקורת: בלי קנס, אבל גם בלי פרס ובלי תעודת היגיינה.'; }
    else if (won) {
      S.inspections = (S.inspections || 0) + 1;
      addBuff({ id: 'clean', name: 'תעודת היגיינה: ייצור ×1.5', left: 90, total: 90, prod: 1.5 });
      const prize = Math.floor(S.falafel * INSPECT_PRIZE_PCT);                 // פרס כספי: 25% מהכדורים שיש באותו רגע (לא מקבלים אותו עם כפפות)
      S.falafel += prize; S.total += prize;
      setCountText(fmt(S.falafel)); updateStore();
      if (prize >= 1) floatText('+' + fmt(prize), innerWidth / 2, 140);
      title = 'עברת את הביקורת!';
      extra = 'קיבלת תעודת היגיינה: הייצור ×1.5 למשך 90 שניות' + (prize >= 1 ? ', ופרס של ' + fmt(prize) + ' כדורים.' : '.');
    } else {
      const fine = Math.min(S.falafel * 0.15, effCps() * 600);
      S.falafel = Math.max(0, S.falafel - fine);
      title = 'נכשלת בביקורת';
      extra = (fine >= 1 ? 'קנס: ' + fmt(fine) + ' כדורים.' : 'אזהרה בכתב, בלי קנס.') + (note ? ' ' + note + '.' : '');
    }
    $('.insp-play', insp.ov).hidden = true;
    const res = $('.insp-result', insp.ov);
    res.hidden = false;
    res.innerHTML = '<h3 class="insp-result-title ' + (won || skip ? 'ok' : 'bad') + '">' + title + '</h3>' +
      '<p class="insp-says">"' + textOf('inspector.' + (skip ? 'skip' : won ? 'win' : 'lose')) + '"</p><p class="insp-extra">' + extra + '</p>' +
      '<button type="button" class="btn insp-close">המשך לטגן</button>';
    $('.insp-close', res).addEventListener('click', function () {
      insp.ov.remove();
      insp = null;
      inspectIn = inspectGap();
      sayFrom('benny.inspection.' + (skip ? 'skip' : won ? 'win' : 'lose'));
    });
  }

  /* ================= מס הכנסה =================
     פקיד של מס הכנסה לוקח בין 10% ל-50% מהכדורים שיש בבסטה באותו רגע.
     הוא לא קופץ לבד: זה גורל מר נדיר של הפלאפל הזהוב (נדיר יותר מביקורת משרד הבריאות, ראו GOLDEN_CURSES).
     הטקסטים: js/content (news.tax, benny.tax, taxman.popup).
     לתצוגה מקדימה: ?tax בסוף הכתובת (הפקיד מגיע כל כמה שניות), או הכפתור "מס הכנסה" בתפריט האדמין. */
  let TAX_MIN = 6, TAX_MAX = 14;                     // שניות בין ביקורים (בתצוגה המקדימה בלבד)
  const TAX_MIN_PCT = 0.25, TAX_MAX_PCT = 0.25;      // מס הכנסה לוקח 25% מהכדורים שבבסטה (כך ביקש בני)
  const taxParam = /[?&]tax/.test(location.search);
  const taxGap = function () { return TAX_MIN + Math.random() * (TAX_MAX - TAX_MIN); };
  let taxIn = taxGap();
  function fireTax() {
    taxIn = taxGap();
    const pct = TAX_MIN_PCT + Math.random() * (TAX_MAX_PCT - TAX_MIN_PCT);
    const take = Math.floor(S.falafel * pct);
    S.falafel -= take;
    S.taxes = (S.taxes || 0) + 1;
    setCountText(fmt(S.falafel));
    updateStore();
    floatText('-' + fmt(take), innerWidth / 2, 140, 'bad');
    setTicker(textOf('news.tax'));
    sayFrom('benny.tax', 3600);
    const w = mk('div', 'popup tax-pop');
    w.innerHTML =
      '<div class="pop-title"><span>מס הכנסה!</span><button type="button" class="pop-x" aria-label="סגור">×</button></div>' +
      '<div class="pop-body"><div class="ico"><span>🧾</span></div>' +
      '<div class="pop-info"><div class="pop-name">לקחו לך ' + fmt(take) + ' כדורים</div>' +
      '<div class="pop-desc">' + Math.round(pct * 100) + '% ממה שהיה בבסטה. ' + textOf('taxman.popup') + '</div></div></div>';
    $('.pop-x', w).addEventListener('click', function () { dismissPopup(w); });
    addPopup(w);
    unlockAch('x_tax');
    save(true);
    return { take: take, pct: pct };
  }

  /* ================= פרוטקשן =================
     גורל מר נדיר מאוד של הפלאפל הזהוב (נדיר יותר מכל השאר, משקל 2). לוקח 50% מהכדורים, אלא אם קנית שוטגאן בפיצוציה.
     הטקסטים כאן זמניים, בני כותב את הבדיחות. */
  function fireProtection() {
    S.protections = (S.protections || 0) + 1;
    const armed = !!(S.shop && S.shop.shotgun), take = armed ? 0 : Math.floor(S.falafel * 0.5);
    S.falafel -= take;
    setCountText(fmt(S.falafel)); updateStore();
    const w = mk('div', 'popup tax-pop');
    w.innerHTML =
      '<div class="pop-title"><span>פרוטקשן!</span><button type="button" class="pop-x" aria-label="סגור">×</button></div>' +
      '<div class="pop-body"><div class="ico"><span>' + (armed ? '🔫' : '🕶️') + '</span></div>' +
      '<div class="pop-info"><div class="pop-name">' + (armed ? 'השוטגאן עשה את שלו' : 'לקחו לך ' + fmt(take) + ' כדורים') + '</div>' +
      '<div class="pop-desc">' + (armed ? 'הם באו, ראו את השוטגאן, והלכו.' : '50% ממה שהיה בבסטה. אפשר להגן על עצמך בפיצוציה.') + '</div></div></div>';
    $('.pop-x', w).addEventListener('click', function () { dismissPopup(w); });
    addPopup(w);
    if (take) floatText('-' + fmt(take), innerWidth / 2, 140, 'bad');
    unlockAch(armed ? 'x_prot_safe' : 'x_prot_paid');
    save(true);
    return { take: take, armed: armed };
  }

  /* ================= הפיצוציה ממול (לשונית) =================
     קניות חד פעמיות (G.SHOP). הרדיו מנגן את השירים מ-G.RADIO_SONGS (הוספה ב-data.js). */
  /* ----- נגן הרדיו -----
     כל תחנה היא שיר אחד שמתנגן בלופ, וכל התחנות "משדרות" כל הזמן: המקום בשיר נקבע לפי השעון (Date.now), גם כשלא מקשיבים וגם בין רענונים.
     מעבר לתחנה קופץ למקום שבו היא נמצאת עכשיו, כך שהשיר הקודם לא מחכה לך. התחנה והווליום נשמרים בדפדפן.
     הקובץ נטען כולו לזיכרון (blob) כדי שאפשר לקפוץ לאמצע גם בשרת בלי תמיכה בטווחים (serve.py). */
  const RADIO_KEY = 'falafelClicker.radio';
  const radio = (function () {
    let d = {}; try { d = JSON.parse(localStorage.getItem(RADIO_KEY)) || {}; } catch (e) { /* ברירת מחדל */ }
    return { st: d.st > 0 ? Math.floor(d.st) : 0, vol: d.vol >= 0 && d.vol <= 1 ? d.vol : 0.6, muted: !!d.muted };
  })();
  let radioAudio = null, radioOn = false, radioAsk = 0, radioFailed = false;
  const radioUrls = {};
  function radioStations() { return G.RADIO_SONGS.length ? G.RADIO_SONGS : G.RADIO_TEMP; }
  function radioStation() { const n = radioStations().length; radio.st = ((radio.st % n) + n) % n; return radioStations()[radio.st]; }
  function radioKeep() { try { localStorage.setItem(RADIO_KEY, JSON.stringify(radio)); } catch (e) { /* אחסון חסום */ } }
  function tempLoop(t) {                                                     // תחנה זמנית (עד שיש שירים): לופ קצר שנבנה בקוד כקובץ WAV
    const rate = 11025, beat = 60 / t.bpm / 2, steps = t.notes.length * 4, n = Math.round(rate * beat * steps), buf = new DataView(new ArrayBuffer(44 + n * 2));
    const text = function (o, s) { for (let i = 0; i < s.length; i++) buf.setUint8(o + i, s.charCodeAt(i)); };
    text(0, 'RIFF'); buf.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt '); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
    buf.setUint32(24, rate, true); buf.setUint32(28, rate * 2, true); buf.setUint16(32, 2, true); buf.setUint16(34, 16, true); text(36, 'data'); buf.setUint32(40, n * 2, true);
    const wave = function (ph) { return t.wave === 'square' ? (ph % 1 < 0.5 ? 0.6 : -0.6) : t.wave === 'saw' ? (ph % 1) * 1.4 - 0.7 : Math.sin(ph * 6.2832); };
    for (let i = 0; i < n; i++) {
      const s = Math.floor(i / rate / beat), local = i / rate - s * beat, part = Math.floor(s / t.notes.length);            // ארבעה חלקים, כל אחד קצת שונה, כדי שיישמע איפה בשיר נמצאים
      const semi = t.notes[s % t.notes.length] + [0, 3, 5, -2][part], f = t.base * Math.pow(2, semi / 12), env = Math.exp(-local * 7);
      let v = wave(i / rate * f) * env * 0.5;
      if (s % 2 === 0) v += Math.sin(local * 6.2832 * (110 - local * 400)) * Math.exp(-local * 22) * 0.5;                // תוף
      if (part % 2 === 1) v += wave(i / rate * f * 2) * env * 0.18;
      buf.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 20000, true);
    }
    return URL.createObjectURL(new Blob([buf.buffer], { type: 'audio/wav' }));
  }
  function radioUrl(st) {                                                    // כתובת מקומית לשיר (נטען פעם אחת)
    const key = st.src || 'temp:' + st.name;
    if (!radioUrls[key]) radioUrls[key] = st.src ? fetch(st.src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return URL.createObjectURL(b); })
      .catch(function (e) { delete radioUrls[key]; throw e; }) : Promise.resolve(tempLoop(st));
    return radioUrls[key];
  }
  function radioSync() { const d = radioAudio.duration; if (d > 0 && isFinite(d)) radioAudio.currentTime = (Date.now() / 1000) % d; }
  function radioVolume() { if (radioAudio) radioAudio.volume = radio.vol; }          // הווליום של השירים נקבע רק מהסליידר בנגן. שום דבר במשחק לא משנה אותו
  function radioPlay() {
    const st = radioStation(), ask = ++radioAsk;
    if (!radioAudio) { radioAudio = new Audio(); radioAudio.loop = true; radioAudio.addEventListener('loadedmetadata', radioSync); radioAudio.addEventListener('playing', function () { groove.sync(); }); }
    radioOn = true; radioKeep(); radioRefresh();
    radioUrl(st).then(function (url) {
      if (ask !== radioAsk || !radioOn) return;                              // בינתיים עברו תחנה או כיבו
      if (radioAudio.src !== url) radioAudio.src = url; else radioSync();
      radioVolume();
      return radioAudio.play();
    }).catch(function (e) { if (ask !== radioAsk || (e && e.name === 'AbortError')) return; if (e && e.name === 'NotAllowedError') return; radioOn = false; radioFailed = true; radioRefresh(); floatText('התחנה לא נטענה', innerWidth / 2, 100); });
  }
  function radioIcon(muted) {                                               // אייקון רמקול בפיקסלים (SVG): עם גלי קול, או עם X כשמושתק
    return '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 6h3l4-3v10l-4-3H2z"/>' +
      (muted ? '<path fill="none" stroke="currentColor" stroke-width="1.6" d="M11 6l4 4M15 6l-4 4"/>'
             : '<path fill="none" stroke="currentColor" stroke-width="1.4" d="M11 6.2q1.4 1.8 0 3.6M12.8 4.4q3 3.6 0 7.2"/>') + '</svg>';
  }
  document.addEventListener('pointerdown', function () { if (radioWanted() && radioAudio && radioAudio.paused && radioOn && radioAudio.src) { radioSync(); radioAudio.play().catch(function () {}); } }, true);
  function radioStop() { radioOn = false; radioAsk++; if (radioAudio) radioAudio.pause(); radioRefresh(); }
  /* הרדיו מנגן מעצמו כל הזמן כשהוא על הדלפק (קנו אותו, או שידור חירום), חוץ מכשהוא מושתק. מושתק = השיר עוצר לגמרי ולא נטען,
     כדי לא לעבוד סתם. כשמבטלים השתקה הוא ממשיך מהמקום שבו השיר "משודר" עכשיו (לפי השעון).
     דפדפנים לא מנגנים לפני שהשחקן נגע בדף, אז אם זה נחסם, מנסים שוב בלחיצה הראשונה */
  let radioAuto = false;
  function radioWanted() { return !radio.muted && !radioFailed && !radioSpot.hidden; }
  function radioAutoSync() {
    if (radioAuto) return; radioAuto = true;
    try { if (radioWanted() && !radioOn) radioPlay(); else if (!radioWanted() && radioOn) radioStop(); } finally { radioAuto = false; }
  }
  function radioMute(m) { radio.muted = m; radioKeep(); radioFailed = false; radioRefresh(); }
  function radioToggle() { radioMute(!radio.muted); }
  function radioTune(i) { radio.st = i; radioFailed = false; radio.muted = false; radioKeep(); radioPlay(); }
  function radioNext() { radioTune(radio.st + 1); }
  const radioBox = $('#radioPlayer');
  function radioDraw() {
    if (radioBox.hidden) return;
    radioStation();
    $('#rpStations').innerHTML = radioStations().map(function (s, i) { return '<button type="button" class="rp-st' + (i === radio.st ? ' sel' : '') + (i === radio.st && radioOn ? ' on' : '') + '" data-st="' + i + '"><span></span></button>'; }).join('');
    $$('#rpStations .rp-st span').forEach(function (el, i) { el.textContent = radioStations()[i].name; });
    const mb = $('#rpMute'); mb.innerHTML = radioIcon(radio.muted); mb.classList.toggle('muted', radio.muted); mb.setAttribute('aria-label', radio.muted ? 'ביטול השתקה' : 'השתקה');
    $('#rpVol').value = Math.round(radio.vol * 100);
  }
  function radioPlace() {                                                    // הנגן יושב מעל הרדיו, בצד שמאל
    if (radioBox.hidden) return;
    const m = $('#main').getBoundingClientRect(), r = radioSpot.getBoundingClientRect();
    radioBox.style.bottom = Math.min(Math.round(m.bottom - r.top + 8), Math.max(8, m.height - radioBox.offsetHeight - 8)) + 'px';
  }
  function radioOpen(open) { radioBox.hidden = !open; if (open) { radioDraw(); radioPlace(); } }
  function radioRefresh() { radioDraw(); renderShop(); syncRadioSpot(); radioAutoSync(); if (typeof groove !== 'undefined') groove.sync(); }
  radioBox.addEventListener('click', function (e) {
    const st = e.target.closest('[data-st]');
    if (st) { radioTune(+st.dataset.st); return; }
    if (e.target.closest('#rpMute')) radioToggle(); else if (e.target.closest('.rp-x')) radioOpen(false);
  });
  $('#rpVol').addEventListener('input', function (e) { radio.vol = e.target.value / 100; radioVolume(); radioKeep(); });
  document.addEventListener('pointerdown', function (e) { if (!radioBox.hidden && !e.target.closest('#radioPlayer, #radioSpot, #view-shop')) radioOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !radioBox.hidden) radioOpen(false); });
  window.addEventListener('resize', function () { radioPlace(); });
  const radioSpot = $('#radioSpot');
  /* ================= בנימין נהנה מהרדיו (אושר בסקיצה benny-music-sketch.html) =================
     כשהרדיו מנגן: הראש של בנימין מתנדנד לאט (בערך 100 פעימות בדקה), כל כמה שניות הוא עוצם עיניים בהנאה (ART.vendorBliss),
     ומהרדיו עולים תווים קטנים בפיקסלים, חיוורים, שמתפתלים כמו עשן ונעלמים. כשהרדיו נכבה הכול חוזר לרגיל. */
  const groove = (function () {
    const NOTE_SHAPES = [
      ['..11', '..1.1', '..1', '..1', '111', '111', '.1.'],
      ['.1111', '.1..1', '.1..1', '.1..1', '11.11', '11.11'],
      ['.1', '.11', '.1.1', '.1', '11', '11'],
    ];
    const PX = 2, NW = 90, NH = 110;                                         // התווים: קנבס קטן מעל הרדיו, כל פיקסל = 2 פיקסלי מסך
    const nc = document.createElement('canvas'); nc.width = NW; nc.height = NH; nc.className = 'radio-notes';
    $('#main').appendChild(nc);
    const ng = nc.getContext('2d');
    let base = null, bliss = null, custom = false, showing = 'base';
    let raf = 0, last = 0, t0 = 0, blinkUntil = 0, nextBlink = 0, nextNote = 0;
    const notes = [];
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frames() {                                                      // נבנה פעם אחת, מהציור שבקוד (לא כשיש assets/vendor.png)
      if (base || custom) return;
      base = document.createElement('canvas'); base.width = els.vendor.width; base.height = els.vendor.height;
      base.getContext('2d').drawImage(els.vendor, 0, 0);
      bliss = ART.vendorBliss(base);
    }
    function show(which) {
      if (custom || which === showing || !base) return;
      showing = which;
      const c = els.vendor.getContext('2d'); c.clearRect(0, 0, els.vendor.width, els.vendor.height); c.drawImage(which === 'bliss' ? bliss : base, 0, 0);
    }
    function place() {                                                       // התחתית של קנבס התווים נוגעת בחלק העליון של הרדיו
      const m = $('#main').getBoundingClientRect(), r = radioSpot.getBoundingClientRect();
      nc.style.left = Math.round(r.left - m.left + r.width / 2 - NW * PX / 2) + 'px';
      nc.style.top = Math.round(r.top - m.top - NH * PX + 30) + 'px';
    }
    function playing() { return radioOn && radioAudio && !radioAudio.paused && !radioSpot.hidden; }
    function tick(t) {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const on = playing();
      if (on) {
        const beat = (t - t0) / 1000 * (100 / 60) * Math.PI;
        els.vendor.style.rotate = (Math.sin(beat) * 3).toFixed(2) + 'deg';
        els.vendor.style.translate = '0 ' + (Math.abs(Math.cos(beat)) * -3).toFixed(1) + 'px';
        if (t > nextBlink) { blinkUntil = t + 900 + Math.random() * 700; nextBlink = t + 3500 + Math.random() * 4500; }
        show(t < blinkUntil ? 'bliss' : 'base');
        if (t > nextNote) { notes.push({ x: NW / 2 - 8 + Math.random() * 14, y: NH - 12, s: Math.floor(Math.random() * 3), age: 0, life: 3 + Math.random() * 1.5, ph: Math.random() * 6 }); nextNote = t + 650 + Math.random() * 700; }
      } else { els.vendor.style.rotate = ''; els.vendor.style.translate = ''; show('base'); }
      if (notes.length) place();
      ng.clearRect(0, 0, NW, NH);
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i]; n.age += dt;
        if (n.age > n.life) { notes.splice(i, 1); continue; }
        n.y -= dt * 14; n.x += Math.sin(n.ph + n.age * 2.2) * dt * 9 + dt * 3;
        ng.globalAlpha = Math.min(1, n.age * 3) * (1 - n.age / n.life) * 0.8;
        NOTE_SHAPES[n.s].forEach(function (row, y) {
          for (let x = 0; x < row.length; x++) if (row[x] === '1') {
            const X = Math.round(n.x) + x, Y = Math.round(n.y) + y;
            ng.fillStyle = 'rgb(28,18,12)'; ng.fillRect(X + 1, Y + 1, 1, 1);
            ng.fillStyle = 'rgb(246,232,200)'; ng.fillRect(X, Y, 1, 1);
          }
        });
      }
      ng.globalAlpha = 1;
      raf = (on || notes.length) ? requestAnimationFrame(tick) : 0;
    }
    return {
      sync: function () {                                                    // נקרא בכל שינוי ברדיו, ובכל פעם שהשיר מתחיל או נעצר
        if (still || raf || !playing()) return;
        frames(); last = t0 = performance.now(); nextBlink = t0 + 2500; nextNote = t0;
        raf = requestAnimationFrame(tick);
      },
      custom: function () { custom = true; base = bliss = null; },       // יש assets/vendor.png: בלי עצימת עיניים (הפריים לא מתאים לתמונה אחרת)
    };
  })();
  /* ================= צנצנת הטיפים (פיצוציה) =================
     צנצנת על הדלפק עם שטרות ומטבעות, ומקל שמבצבץ ממנה עם פתק. הטקסט בפתק נבחר פעם אחת בכל רענון מהרשימה tipjar.note (js/content/clicker/stand.js).
     אחרי הקנייה, מדי פעם לקוח משאיר טיפ: ערך של TIP_SECONDS שניות ייצור, כל כ-TIP_EVERY שניות. */
  const tipJarEl = $('#tipJar'), TIP_EVERY = 45, TIP_SECONDS = 12, tipParam = location.search.match(/[?&]tipnote=(\d+)/), tipPreview = /[?&]tipjar/.test(location.search) || !!tipParam;       // לתצוגה מקדימה: ?tipjar מציג את הצנצנת בלי לקנות, ו-?tipnote=2 מציג את הפתק מספר 2 מהרשימה (מתחילים מ-0)
  let tipIn = TIP_EVERY * (0.5 + Math.random() * 0.5);
  /* הפתק: נבחר באקראי מתוך כל הטקסטים (tipjar.note) וכל הציורים שבתיקייה assets/tipjar/ (כל תמונה png/jpg/jpeg/webp/gif, כל שם).
     רשימת הציורים נקראת מהשרת (רשימת התיקייה). ?tipnote=N: קודם הטקסטים לפי הסדר, אחריהם הציורים לפי שם הקובץ */
  (function () {
    const texts = G.TIPJAR_NOTES || [], note = $('#tipNote');
    function show(pool) {
      if (!pool.length) { note.textContent = 'טיפים בבקשה'; return; }
      const it = pool[tipParam ? (+tipParam[1]) % pool.length : Math.floor(Math.random() * pool.length)];
      const box = note.parentNode;
      if (it.pic) { note.textContent = ''; const im = new Image(); im.alt = ''; im.draggable = false; im.src = 'assets/tipjar/' + it.pic; note.appendChild(im); box.classList.add('pic'); }
      else { note.textContent = it.txt; box.classList.remove('pic'); }      // בלי title: הפתק קטן וצריך להתאמץ לקרוא אותו, זה חלק מהבדיחה
    }
    const pool = texts.map(function (t) { return { txt: t }; });
    show(pool);                                                              // טקסט מיד, ואם יש ציורים מגרילים שוב מכל הרשימה
    fetch('assets/tipjar/', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }).then(function (html) {
      const pics = [], re = /href="([^"?#]+\.(?:png|jpe?g|webp|gif))"/gi; let m;
      while ((m = re.exec(html))) { const f = decodeURIComponent(m[1]).replace(/^.*\//, ''); if (pics.indexOf(f) < 0) pics.push(f); }
      if (!pics.length) return;
      pics.sort(); show(pool.concat(pics.map(function (f) { return { pic: encodeURIComponent(f) }; })));
    });
  })();
  function tipTick(dt) {
    if (!(S.shop && S.shop.tipjar)) return;
    tipIn -= dt; if (tipIn > 0) return;
    tipIn = TIP_EVERY * (0.7 + Math.random() * 0.6);
    const tip = Math.max(5, effCps() * TIP_SECONDS); S.falafel += tip; S.total += tip; setCountText(fmt(S.falafel));
    const r = tipJarEl.getBoundingClientRect(); floatText('+' + fmt(tip), r.left + r.width / 2, r.top - 10);
    tipJarEl.classList.remove('jig'); void tipJarEl.offsetWidth; tipJarEl.classList.add('jig');
  }
  function syncRadioSpot() {                                                // הרדיו שליד בנימין: מופיע רק אחרי הקנייה
    tipJarEl.hidden = !((S.shop && S.shop.tipjar) || tipPreview);
    radioSpot.hidden = !((S.shop && S.shop.radio) || (S.story.stage >= STORY.APOC && !calmed()));          // בזמן האפוקליפסה הרדיו משדר גם למי שלא קנה
    $('#shotgunSpot').hidden = !(S.shop && S.shop.shotgun);                  // שוטגאן שנקנה נתלה על הקיר מאחורי בנימין
    radioSpot.classList.toggle('on', !$('#radioNews').hidden);          // הרדיו קופץ רק בזמן שידור חירום
    radioAutoSync();                                                         // הרדיו הופיע או נעלם: מתחיל או מפסיק לנגן מעצמו
  }
  radioSpot.addEventListener('click', function () {
    if (S.shop && S.shop.radio) radioOpen(radioBox.hidden);                // הנגן: תחנות, ווליום והפעלה
    if (apocOn()) broadcast();                                             // בזמן האפוקליפסה לחיצה משמיעה גם את השידור
  });
  function renderShop() {
    const box = $('#view-shop');
    let h = '<div class="section-title">הפיצוציה ממול</div><p class="dim shop-note">קניות חד פעמיות, נשארות איתך לכל המשחק.</p><div class="shop-list">';
    G.SHOP.forEach(function (it) {
      const own = !!(S.shop && S.shop[it.id]);
      h += '<div class="shop-item' + (own ? ' own-it' : '') + '"><div class="shop-ico"><img src="assets/shop/' + it.id + '.png" alt="" draggable="false" onerror="this.parentNode.textContent = \'' + it.emoji + '\'"></div><div class="shop-txt"><b>' + it.name + '</b><span>' + it.desc + '</span></div>' +
        (own ? '<div class="shop-done">נקנה ✔</div>' : '<button type="button" class="shop-buy' + (S.falafel >= it.cost ? ' can' : '') + '" data-shop="' + it.id + '">' + fmt(it.cost) + '</button>') + '</div>';
    });
    h += '</div>';
    h += evShopHTML();
    if (S.shop && S.shop.radio) {
      h += '<div class="section-title">הרדיו</div><div class="radio"><span class="radio-name">' + radioStation().name + '</span><button type="button" class="rp-mute' + (radio.muted ? ' muted' : '') + '" data-radio="toggle" aria-label="' + (radio.muted ? 'ביטול השתקה' : 'השתקה') + '">' + radioIcon(radio.muted) + '</button><button type="button" data-radio="next">⏭</button></div>';
    }
    setHTML(box, h);
  }
  $('#view-shop').addEventListener('click', function (e) {
    const evb = e.target.closest('[data-ev]');
    if (evb) { if (evAction(evb.dataset.ev) === false) nudge(evb); return; }
    const b = e.target.closest('[data-shop]'), r = e.target.closest('[data-radio]');
    if (r) { if (r.dataset.radio === 'toggle') radioToggle(); else radioNext(); return; }
    if (!b) return;
    const it = G.SHOP.filter(function (x) { return x.id === b.dataset.shop; })[0];
    if (!it || (S.shop && S.shop[it.id])) return;
    if (S.falafel < it.cost) { nudge(b); return; }
    S.falafel -= it.cost; S.shop = S.shop || {}; S.shop[it.id] = true;
    setCountText(fmt(S.falafel)); recalc(); updateStore(); renderShop(); syncRadioSpot(); save(true);
    unlockAch({ radio: 'x_radio', gloves: 'x_gloves', shotgun: 'x_shotgun' }[it.id]);
  });
  syncRadioSpot(); updateRowGold();


  /* ================= בורסת הפלאפל (מיניגיים של הבנק) =================
     כמו שוק המניות ב-Cookie Clicker: לכל בניין שנפתח יש מניה. המחיר ב"דולרים" ($), וכל דולר שווה דקת ייצור שלך (cps × 60),
     כך שהרווחים גדלים איתך. כל חצי דקה המחירים זזים (אקראי עם מצבים: יציב, עולה, יורד, זינוק, צניחה, וחזרה איטית לממוצע).
     נפתח אחרי השיפור הראשון של הבנק (LVL 1) בפלאפל זהב. לתצוגה מקדימה: ?market בסוף הכתובת.
     הפאנל מופיע בלשונית הבסטה, מתחת לשורת הבנק. מחירים: S.mk. הגדרת המניות: G.STOCKS (data.js). */
  const MARKET_TICK_MS = 30000, MARKET_HIST = 60, MARKET_PARAM = /[?&]market/.test(location.search);
  const marketEl = mk('div', 'market');
  let marketBuilt = false, marketUnlocked = false;
  function marketOpen() { return MARKET_PARAM || ((S.gl && S.gl.tray) || 0) >= 1; }
  function stockUnit() { return Math.max(1, cps) * 60; }                      // כמה כדורים שווה דולר אחד
  function stockCap(sd) { return 6 + (S.owned[sd.b] || 0) * 2; }              // כמה מניות מותר להחזיק (גדל עם כמות הבניין)
  function mkInit() {
    S.mk = { t: Date.now(), st: {}, hi: 0, pr: 0 };
    G.STOCKS.forEach(function (sd, i) { S.mk.st[sd.b] = newStock(sd, i); });
  }
  function newStock(sd, i) {                                                  // מניה חדשה עם היסטוריה קצרה, כדי שהגרף לא יתחיל ריק
    const x = { p: sd.rest * (0.85 + Math.random() * 0.3), m: 0, dur: 2 + (i % 4), held: 0, spent: 0, h: [] };
    for (let k = 0; k < MARKET_HIST + 2; k++) stockStep(sd, x);
    return x;
  }
  function stockStep(sd, x) {
    if (x.dur <= 0) {                                                         // בוחרים מצב חדש
      const r = Math.random() * 100;
      x.m = r < 40 ? 0 : r < 60 ? 1 : r < 80 ? 2 : r < 90 ? 3 : 4; x.dur = 3 + Math.floor(Math.random() * 10);
    }
    x.dur--;
    const rnd = Math.random();
    let ch = x.m === 0 ? (rnd - .5) * .07 : x.m === 1 ? .015 + rnd * .05 : x.m === 2 ? -.015 - rnd * .05 : x.m === 3 ? .05 + rnd * .09 : -.05 - rnd * .09;
    x.p = x.p * (1 + ch) + (sd.rest - x.p) * 0.03;
    x.p = Math.max(1, Math.min(x.p, sd.rest * 6));
    x.h.push(+x.p.toFixed(2)); if (x.h.length > MARKET_HIST) x.h.shift();
  }
  function marketTick() {
    if (!marketOpen()) { marketUpdate(); return; }                         // נעולה: מציגים את הפאנל הנעול
    if (!S.mk) mkInit();
    G.STOCKS.forEach(function (sd, i) {                                       // מניה חדשה נוספת כשהבניין נפתח
      if (!S.mk.st[sd.b]) S.mk.st[sd.b] = newStock(sd, i);
      const x = S.mk.st[sd.b]; while (x.h.length < 2) x.h.push(+x.p.toFixed(2));
    });
    let steps = 0;
    while (Date.now() - S.mk.t >= MARKET_TICK_MS && steps < 20) { G.STOCKS.forEach(function (sd) { stockStep(sd, S.mk.st[sd.b]); }); S.mk.t += MARKET_TICK_MS; steps++; }
    if (steps) { drawCharts(); save(true); }
    if (Date.now() - S.mk.t > MARKET_TICK_MS * 20) S.mk.t = Date.now();       // אחרי היעדרות ארוכה לא מנסים להשלים הכול
    marketUpdate();
  }
  function attachMarket(box) {                                                // נקרא אחרי כל בנייה מחדש של הבסטה
    const row = $('.row[data-id="tray"]', box);
    if (!row) { marketEl.remove(); return; }
    row.after(marketEl);
    marketBuilt = false; marketUnlocked = null;
    marketTick();
  }
  // ===== תצוגת הבורסה, בסגנון Cookie Clicker: אריחים למעלה (6 שורות: מחיר, מניות, קנה, מכור), גרף אחד גדול למטה עם אייקון בסוף כל קו =====
  const STOCK_COLORS = ['#8fe05a', '#ffd23a', '#ff8a5a', '#5ad6ff', '#c58aff', '#ff5a8a', '#ffffff', '#7ae0b0', '#ffb05a', '#a0a8ff', '#e8e05a', '#ff7a7a', '#5affd0', '#d0ff5a', '#ffa0e0'];
  function stockColor(sd) { return STOCK_COLORS[G.STOCKS.indexOf(sd) % STOCK_COLORS.length]; }
  const STOCK_BY_B = {}; G.STOCKS.forEach(function (sd) { STOCK_BY_B[sd.b] = sd; });
  const stockImgs = {};                                                       // אייקונים קטנים בקצה הקו (כרגע התמונות של הבניינים, עד שיאושרו אייקונים משלהם)
  function stockImg(b) {
    if (stockImgs[b] !== undefined) return stockImgs[b];
    stockImgs[b] = null;
    const img = new Image(); img.onload = function () { stockImgs[b] = img; drawAllChart(); }; img.src = 'assets/buildings/' + b + '.png';
    return null;
  }
  // עיצוב כהה או בהיר לבורסה (S.mkLight). הקווים תמיד ירוקים כשהמחיר עולה ואדומים כשהוא יורד, בלי צבע שונה לכל מניה
  function applyMarketTheme() {
    marketEl.classList.toggle('chart-light', !!S.mkLight);                  // רק הגרף עצמו נהיה בהיר
    const b = $('.mk-mode', marketEl); if (b) b.textContent = S.mkLight ? 'גרף: בהיר' : 'גרף: כהה';
  }
  /* הגרף חלק (לא מפוקסל): קווים מוחלקים ברזולוציית המסך. דווקא כאן, בכוונה, כדי שיהיה מגוון של סגנונות במשחק */
  function chartSize() { const cv = $('.mk-chart', marketEl); return cv ? { cv: cv, w: parseFloat(cv.style.width) || 200, h: parseFloat(cv.style.height) || 250 } : null; }
  function drawAllChart() {
    const sz = chartSize(); if (!sz || !S.mk) return;
    const cv = sz.cv, w = sz.w, h = sz.h, dpr = cv.width / w, g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const list = G.STOCKS.filter(function (sd) { return (S.owned[sd.b] || 0) > 0 && S.mk.st[sd.b]; });
    let hi = 10; list.forEach(function (sd) { S.mk.st[sd.b].h.forEach(function (v) { if (v > hi) hi = v; }); }); hi *= 1.08;
    const padR = 36, X = function (i, n) { return (w - padR) - (n - 1 - i) * (w - padR - 4) / (MARKET_HIST - 1); };
    const Y = function (v) { return (h - 5) - v / hi * (h - 10); };
    g.strokeStyle = S.mkLight ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.06)'; g.lineWidth = 1;                                                                    // קווי רשת
    for (let k = 1; k < 8; k++) { const yy = Math.round(k * h / 8) + .5; g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); }
    const hl = marketEl._hl, ends = [];
    list.forEach(function (sd) {
      const hist = S.mk.st[sd.b].h, dim = hl && sd.b !== hl;
      drawLine(g, hist, X, Y, sd, dim ? .25 : 1, sd.b === hl ? 3.4 : 2);
      ends.push({ b: sd.b, y: Y(hist[hist.length - 1]), x: X(hist.length - 1, hist.length), sd: sd });
    });
    if (hl && marketEl._hlIdx != null && S.mk.st[hl]) {                                                                           // נקודה על הקו שמתחת לעכבר
      const hh = S.mk.st[hl].h, ii = Math.min(marketEl._hlIdx, hh.length - 1);
      g.fillStyle = S.mkLight ? '#222' : '#fff'; g.beginPath(); g.arc(X(ii, hh.length), Y(hh[ii]), 4.5, 0, 6.283); g.fill();
      g.strokeStyle = S.mkLight ? '#fff' : '#000'; g.lineWidth = 1; g.stroke();
    }
    ends.sort(function (a, b) { return a.y - b.y; });                                                                             // אייקון בסוף כל קו, בלי חפיפה
    let prevY = -99;
    ends.forEach(function (e) {
      const iy = Math.max(e.y, prevY + 24); prevY = iy;
      const img = stockImg(e.b); g.globalAlpha = hl && e.b !== hl ? .35 : 1;
      if (img) { g.imageSmoothingEnabled = false; g.drawImage(img, e.x + 5, iy - 12, 24, 24); }
      else { g.fillStyle = S.mkLight ? '#667' : '#aab'; g.beginPath(); g.arc(e.x + 17, iy, 7, 0, 6.283); g.fill(); }
      g.globalAlpha = 1;
    });
  }
  function drawLine(g, hist, X, Y, sd, alpha, th) {
    g.globalAlpha = alpha; g.lineWidth = th; g.lineJoin = 'round'; g.lineCap = 'round';
    for (let i = 1; i < hist.length; i++) {
      g.strokeStyle = S.mkLight ? (hist[i] >= hist[i - 1] ? '#1f9d2a' : '#d9302a') : (hist[i] >= hist[i - 1] ? '#4fd64a' : '#ff4f3f');
      g.beginPath(); g.moveTo(X(i - 1, hist.length), Y(hist[i - 1])); g.lineTo(X(i, hist.length), Y(hist[i])); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function drawCharts() { drawAllChart(); }
  function fmtD(v) { return '$' + (v >= 100 ? Math.round(v) : v.toFixed(2)); }
  const BUY_N = { b1: 1, b10: 10, b100: 100, bmax: 1e9 }, SELL_N = { s1: 1, s10: 10, s100: 100, sall: 1e9 };
  function sizeChart() {                                                      // רוחב לפי הפאנל, ברזולוציית המסך (dpr) כדי שהקווים יהיו חלקים
    const cv = $('.mk-chart', marketEl); if (!cv) return;
    const cw = Math.max(160, marketEl.clientWidth - 18), ch = 250, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (parseFloat(cv.style.width) !== cw || cv.width !== Math.round(cw * dpr)) {
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; drawAllChart();
    }
  }
  function marketUpdate() {
    syncMarketMin();                                                          // כפתור המזעור בשורת הבנק מופיע ברגע שהבורסה נפתחת (בלי רענון)
    const open = marketOpen(), shown = open && !S.mkMin;
    marketEl.style.display = shown ? '' : 'none';                              // לפני השיפור הראשון של הבנק הבורסה לא מופיעה בכלל (גם לא כמסגרת נעולה)
    const prevRow = marketEl.previousElementSibling; if (prevRow) prevRow.classList.toggle('joined', shown);      // שורת הבנק והבורסה מחוברות, בלי רווח ביניהן
    marketEl.classList.toggle('chart-light', !!S.mkLight);
    if (marketUnlocked !== open) { marketUnlocked = open; marketBuilt = false; }
    if (!open || S.mkMin) return;
    const list = G.STOCKS.filter(function (sd) { return (S.owned[sd.b] || 0) > 0 && S.mk && S.mk.st[sd.b]; });
    const key = list.map(function (sd) { return sd.b; }).join(',');
    if (!marketBuilt || marketEl._key !== key) {
      marketEl._key = key; marketBuilt = true;
      const btn = function (a, t, title) { return '<button type="button" data-a="' + a + '"' + (title ? ' title="' + title + '"' : '') + '>' + t + '</button>'; };
      marketEl.innerHTML = '<div class="mk-head"><div class="mk-title"><b>S &amp; PITA</b><span>בורסת הפלאפל</span></div></div><div class="mk-info"></div>' +
        '<div class="mk-list">' + list.map(function (sd) {
          return '<div class="stk" data-b="' + sd.b + '"><div class="stk-h"><span class="stk-ico">' + iconHTML(BY_ID[sd.b]) + '</span><b class="stk-sym">' + sd.sym + '</b><span class="stk-delta"></span></div>' +
            '<div class="stk-v">שווי: <b class="stk-p"></b></div><div class="stk-s">מניות: <b class="stk-own"></b></div>' +
            '<div class="stk-r"><span>קנה</span>' + btn('b1', '1') + btn('b10', '10') + btn('b100', '100') + btn('bmax', 'מקס') + '</div>' +
            '<div class="stk-r"><span>מכור</span>' + btn('s1', '1') + btn('s10', '10') + btn('s100', '100') + btn('sall', 'הכול') + '</div></div>';
        }).join('') + '</div><div class="mk-chartwrap"><canvas class="mk-chart" width="140" height="84"></canvas><button type="button" class="mk-mode" data-mode></button></div>';
      applyMarketTheme(); sizeChart(); drawAllChart();
    } else sizeChart();
    const left = Math.max(0, Math.ceil((MARKET_TICK_MS - (Date.now() - S.mk.t)) / 1000)), inf = $('.mk-info', marketEl);
    if (inf) {
      const pr = S.mk.pr || 0;
      setHTML(inf, 'הרווחים: <b class="' + (pr > 0 ? 'pl-up' : pr < 0 ? 'pl-down' : '') + '">' + (pr < 0 ? '-' : pr > 0 ? '+' : '') + fmtD(Math.abs(pr)) + '</b>. כל המחירים ב"דולרים" (שווי דקת ייצור שלך). העדכון הבא בעוד ' + left + ' שניות.');
    }
    const unit = stockUnit();
    list.forEach(function (sd) {
      const el = $('.stk[data-b="' + sd.b + '"]', marketEl); if (!el) return;
      const x = S.mk.st[sd.b], cap = stockCap(sd), prev = x.h.length > 1 ? x.h[x.h.length - 2] : x.p;
      const pr = $('.stk-p', el), dl = $('.stk-delta', el), ow = $('.stk-own', el);
      const pt = fmtD(x.p), dt = Math.abs((x.p / prev - 1) * 100).toFixed(2) + '%' + (x.p >= prev ? '▲' : '▼');
      const ot = x.held + '/' + cap;
      if (pr.textContent !== pt) pr.textContent = pt;
      if (dl.textContent !== dt) { dl.textContent = dt; dl.className = 'stk-delta ' + (x.p >= prev ? 'up' : 'down'); }
      if (ow.textContent !== ot) ow.textContent = ot;
      $$('button', el).forEach(function (b) {
        const a = b.dataset.a, ok = BUY_N[a] ? (x.held < cap && S.falafel >= x.p * unit) : x.held > 0;
        b.classList.toggle('dis', !ok);
      });
    });
  }
  function syncMarketMin() {                                                  // כפתור המזעור בשורת הבנק
    const b = $('.row-mk[data-mk-toggle]');
    if (!b) return;
    b.hidden = !marketOpen();
    const t = (S.mkMin ? '▸ ' : '▾ ') + 'בורסה';
    if (b.textContent !== t) b.textContent = t;
  }
  $('#view-stand').addEventListener('click', function (e) {
    if (!e.target.closest('[data-mk-toggle]')) return;
    S.mkMin = !S.mkMin; syncMarketMin(); marketBuilt = false; marketUpdate(); save(true);
  });
  const MOODS = ['יציב', 'עולה', 'יורד', 'מזנק', 'צונח'];
  function tipStock(b) {                                                      // טולטיפ מניה, כמו ב-Cookie Clicker
    const sd = STOCK_BY_B[b], x = S.mk && S.mk.st[b]; if (!sd || !x) return '';
    const unit = stockUnit(), cap = stockCap(sd), bn = BY_ID[b].name, prev = x.h.length > 1 ? x.h[x.h.length - 2] : x.p, up = x.p >= prev;
    return '<div class="tip-head"><div class="tip-icon">' + iconHTML(BY_ID[b]) + '</div><div class="tip-title"><div class="tip-name">' + sd.name + ' <small>(מתוך ' + bn + ')</small></div>' +
      '<div class="tip-owned"><span class="tip-sym">' + sd.sym + '</span> <span class="stk-delta ' + (up ? 'up' : 'down') + '">' + Math.abs((x.p / prev - 1) * 100).toFixed(2) + '%' + (up ? '▲' : '▼') + '</span></div></div></div>' +
      '<div class="tip-quote">' + sd.info + '</div>' +
      '<ul class="tip-stats"><li>' + sd.name + ': שווה כרגע <b>' + fmtD(x.p) + '</b> ליחידה (<b>' + fmt(x.p * unit) + '</b> כדורים)</li>' +
      '<li>יש לך כרגע <b>' + x.held + '</b> מניות (שוות <b>' + fmtD(x.held * x.p) + '</b>)' + (x.held ? '. עלות ממוצעת ' + fmtD(x.spent / x.held) : '') + '</li>' +
      '<li>המחסן שלך מכיל עד <b>' + cap + '</b> מניות</li>' +
      '<li>מצב השוק עכשיו: <b>' + MOODS[x.m] + '</b></li>' +
      '<li>אפשר להגדיל את המחסן באמצעות קנייה של עוד ' + bn + '.</li>' +
      '<li>המחיר הממוצע של המניה (<b>' + fmtD(sd.rest) + '</b>) ועד כמה היא יכולה לטפס תלויים בבניין שהיא קשורה אליו.</li></ul>';
  }
  marketEl.addEventListener('mouseover', function (e) {
    const el = e.target.closest('.stk');
    const b = el ? el.dataset.b : null;
    if (b) showTip('k', b, el); else if (tipKind === 'k') hideTip();
    if (marketEl._hl !== b) { marketEl._hl = b; drawAllChart(); }
  });
  marketEl.addEventListener('mouseleave', function () { if (tipKind === 'k') hideTip(); if (marketEl._hl) { marketEl._hl = null; drawAllChart(); } });
  /* מעבר עכבר על קו בגרף: הקו מודגש וכרטיס מידע קטן עוקב אחרי העכבר (כמו ב-Cookie Clicker) */
  const mkFollow = mk('div', 'mk-follow'); mkFollow.style.display = 'none'; document.body.appendChild(mkFollow);
  function ageText(ticksAgo) {
    if (ticksAgo <= 0) return 'עכשיו';
    const s = ticksAgo * MARKET_TICK_MS / 1000;
    return s < 60 ? 'לפני ' + s + ' שניות' : 'לפני ' + Math.round(s / 60) + (Math.round(s / 60) === 1 ? ' דקה' : ' דקות');
  }
  marketEl.addEventListener('mousemove', function (e) {
    const cv = e.target.closest('.mk-chart'); if (!cv || !S.mk) return;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, w = r.width, h = r.height, padR = 36;
    const hi0 = (function () { let m = 10; G.STOCKS.forEach(function (sd) { if ((S.owned[sd.b] || 0) > 0 && S.mk.st[sd.b]) S.mk.st[sd.b].h.forEach(function (v) { if (v > m) m = v; }); }); return m * 1.08; })();
    let best = null, bd = 16;
    G.STOCKS.forEach(function (sd) {
      const x = S.mk.st[sd.b]; if (!x || !(S.owned[sd.b] || 0)) return;
      const n = x.h.length, i = Math.max(0, Math.min(n - 1, Math.round(n - 1 - ((w - padR) - mx) * (MARKET_HIST - 1) / (w - padR - 4))));
      const d = Math.abs(((h - 5) - x.h[i] / hi0 * (h - 10)) - my);
      if (d < bd) { bd = d; best = { b: sd.b, i: i, n: n }; }
    });
    if (!best) { if (marketEl._hl) { marketEl._hl = null; marketEl._hlIdx = null; drawAllChart(); } mkFollow.style.display = 'none'; return; }
    const sd = STOCK_BY_B[best.b], v = S.mk.st[best.b].h[best.i];
    if (marketEl._hl !== best.b || marketEl._hlIdx !== best.i) { marketEl._hl = best.b; marketEl._hlIdx = best.i; drawAllChart(); }
    const html = '<div class="mkf-t">' + iconHTML(BY_ID[best.b]) + '<b>' + sd.name + '</b></div><div class="mkf-v">שווי ' + fmtD(v) + '</div><div class="mkf-a">' + ageText(best.n - 1 - best.i) + '</div>';
    if (mkFollow._h !== html) { mkFollow.innerHTML = html; mkFollow._h = html; }
    mkFollow.style.display = 'block';
    const fw = mkFollow.offsetWidth;
    mkFollow.style.left = Math.min(innerWidth - fw - 6, e.clientX + 16) + 'px'; mkFollow.style.top = (e.clientY + 16) + 'px';
  });
  marketEl.addEventListener('mouseout', function (e) {
    if (e.target.closest('.mk-chart') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.mk-chart'))) { mkFollow.style.display = 'none'; if (marketEl._hl) { marketEl._hl = null; marketEl._hlIdx = null; drawAllChart(); } }
  });
  marketEl.addEventListener('click', function (e) {
    if (e.target.closest('[data-mode]')) { S.mkLight = !S.mkLight; applyMarketTheme(); drawAllChart(); save(true); return; }
    const b = e.target.closest('button[data-a]'), el = e.target.closest('.stk');
    if (!b || !el || !S.mk) return;
    const sd = STOCK_BY_B[el.dataset.b], x = S.mk.st[sd.b], unit = stockUnit(), cap = stockCap(sd), a = b.dataset.a;
    if (BUY_N[a]) {
      const room = cap - x.held, afford = Math.floor(S.falafel / (x.p * unit)), n = Math.min(BUY_N[a], room, afford);
      if (n <= 0) { nudge(b); return; }
      S.falafel -= n * x.p * unit; x.held += n; x.spent += n * x.p;
    } else {
      const n = Math.min(SELL_N[a], x.held);
      if (n <= 0) { nudge(b); return; }
      const avg = x.spent / x.held, gain = n * x.p * unit, profit = (x.p - avg) * n;
      S.falafel += gain; S.total += Math.max(0, profit * unit);                                  // רק הרווח נספר ב"סה"כ שנאפו"
      S.mk.pr = (S.mk.pr || 0) + profit; x.spent -= avg * n; x.held -= n; S.mk.hi = Math.max(S.mk.hi || 0, gain);
    }
    setCountText(fmt(S.falafel)); updateStore(); marketUpdate(); save(true);
  });


  /* ================= ספר הכישופים (מיניגיים של עמדת התפילין, כמו מגדל הקוסמים ב-Cookie Clicker) =================
     נקודות קסם (S.mg.magic) שמתמלאות לאט ככל שהן פחותות יותר, עם תקרה שגדלה עם כמות העמדות ועם הרמה (S.gl.former).
     עלות כל כישוף תלויה בתקרה (G.SPELLS). מילוי מלא: פלאפל זהב אחד (כמו גוש הסוכר ב-Cookie Clicker), וכך אפשר לעשות קומבו עם בונוסים ופלאפל זהוב.
     נפתח אחרי השיפור הראשון של עמדת התפילין (LVL 1). לתצוגה מקדימה: ?magic בסוף הכתובת. הפאנל מופיע מתחת לשורת העמדה. */
  const GRIM_PARAM = /[?&]magic/.test(location.search);
  const grimEl = mk('div', 'market grim');
  let grimBuilt = false, grimUnlocked = null;
  function grimOpen() { return GRIM_PARAM || ((S.gl && S.gl.former) || 0) >= 1; }
  function mgMax() { return Math.floor(6 + Math.pow(S.owned.former || 0, 0.6) + ((S.gl && S.gl.former) || 0) * 1.5); }
  function mgRate(m, max) { return Math.max(0.01, 0.045 * Math.sqrt(m / Math.max(max, 20))); }       // נקודות לשנייה: איטי כשריק, מהיר יותר כשמלא
  function mgCost(sp) { return Math.max(sp.min, Math.floor(mgMax() * sp.pct)); }
  function grimoireTick() {
    if (!grimOpen()) { grimUpdate(); return; }
    const max = mgMax(), now = Date.now();
    if (!S.mg) S.mg = { magic: max, t: now, cast: 0 };
    let dt = Math.min(3600, Math.max(0, (now - S.mg.t) / 1000)); S.mg.t = now;
    for (let k = 0; k < 8 && dt > 0; k++) { const step = dt / (8 - k); S.mg.magic = Math.min(max, S.mg.magic + mgRate(S.mg.magic, max) * step); dt -= step; }
    S.mg.magic = Math.min(max, S.mg.magic);
    grimUpdate();
  }
  function attachGrimoire(box) {
    const row = $('.row[data-id="former"]', box);
    if (!row) { grimEl.remove(); return; }
    row.after(grimEl);
    grimBuilt = false; grimUnlocked = null;
    grimoireTick();
  }
  function syncGrimMin() {
    const b = $('.row-mk[data-mg-toggle]'); if (!b) return;
    b.hidden = !grimOpen();
    const t = (S.mgMin ? '▸ ' : '▾ ') + 'כישופים';
    if (b.textContent !== t) b.textContent = t;
  }
  $('#view-stand').addEventListener('click', function (e) {
    if (!e.target.closest('[data-mg-toggle]')) return;
    S.mgMin = !S.mgMin; syncGrimMin(); grimBuilt = false; grimUpdate(); save(true);
  });
  function grimUpdate() {
    syncGrimMin();                                                            // כפתור המזעור בשורת העמדה מופיע ברגע שספר הכישופים נפתח (בלי רענון)
    const open = grimOpen(), shown = open && !S.mgMin;
    grimEl.style.display = shown ? '' : 'none';                                // לפני השיפור הראשון של עמדת התפילין ספר הכישופים לא מופיע בכלל
    const prevRow = grimEl.previousElementSibling; if (prevRow) prevRow.classList.toggle('joined', shown);       // מחובר לשורת העמדה, בלי רווח
    if (grimUnlocked !== open) { grimUnlocked = open; grimBuilt = false; }
    if (!open || S.mgMin || !S.mg) return;
    if (!grimBuilt) {                                                         // כמו ב-Cookie Clicker: שורת ריבועי כישופים, ומתחתיה מד הקסם
      grimBuilt = true;
      grimEl.innerHTML = '<div class="mk-head"><div class="mk-title"><b>ספר הכישופים</b><span>עמדת תפילין</span></div></div>' +
        '<div class="mg-list">' + G.SPELLS.map(function (sp) {
          return '<div class="sp" data-sp="' + sp.id + '"><span class="sp-ico">' + sp.emoji + '</span><span class="sp-cost"></span></div>';
        }).join('') + '</div>' +
        '<div class="mg-meterwrap"><div class="mg-meter" data-meter><span class="mg-orb">🔮</span><span class="mg-num"></span></div></div>' +
        '<div class="mg-cast"></div>';
    }
    const max = mgMax(), m = S.mg.magic, meter = $('.mg-meter', grimEl), num = $('.mg-num', meter);
    const nt = Math.floor(m) + '/' + max + ' (+' + mgRate(m, max).toFixed(2) + '/ש׳)'; if (num.textContent !== nt) num.textContent = nt;
    meter.style.setProperty('--p', Math.max(0, Math.min(100, m / max * 100)).toFixed(1) + '%');
    const ct = 'כישופים שהוטלו: ' + (S.mg.cast || 0), ce = $('.mg-cast', grimEl); if (ce.textContent !== ct) ce.textContent = ct;
    $$('.sp', grimEl).forEach(function (b) {
      const sp = SPELL_BY_ID[b.dataset.sp], c = mgCost(sp), ok = m >= c && c <= max;
      const cs = $('.sp-cost', b); if (cs.textContent !== String(c)) cs.textContent = c;
      b.classList.toggle('dis', !ok);
    });
  }
  const SPELL_BY_ID = {}; G.SPELLS.forEach(function (sp) { SPELL_BY_ID[sp.id] = sp; });
  function spellBackfire(sp) { return Math.min(0.95, 0.15 + (sp.id === 'hand' ? 0.15 * goldens.length : 0)); }
  const SPELL_RUN = {
    conjure: function (bf) {
      if (bf) { const l = Math.min(S.falafel * 0.15, effCps() * 900); S.falafel -= l; return 'הכישוף נכשל: אבדו ' + fmt(l) + ' כדורים'; }
      const g = Math.min(S.falafel * 0.15, effCps() * 1800) + 13; S.falafel += g; S.total += g; return 'קיבלת ' + fmt(g) + ' כדורים';
    },
    hand: function (bf) { summonGolden(1, bf ? 'bad' : 'good', true); return bf ? 'הכישוף נכשל: הגיע גורל מר' : 'פלאפל זהוב על המסך'; },
    stretch: function (bf) {
      buffs.forEach(function (b) { b.left = Math.max(1, b.left + ((b.bad ? -1 : 1) * (bf ? -1 : 1)) * b.total * 0.10); });
      recalcBuffs(); renderBuffs();
      return buffs.length ? (bf ? 'הכישוף נכשל: הבונוסים התקצרו' : 'הבונוסים הפעילים הוארכו') : 'אין בונוסים פעילים, הקסם התבזבז';
    },
    haggle: function (bf) {
      if (bf) { addBuff({ id: 'haggle_bad', name: 'כישלון הרוכל: מחירי הבניינים גבוהים ב-2%', left: 3600, total: 3600, cost: 1.02, bad: true }); return 'הכישוף נכשל: המחירים גבוהים ב-2% לשעה'; }
      addBuff({ id: 'haggle', name: 'קסם הרוכל: מחירי הבניינים נמוכים ב-2%', left: 60, total: 60, cost: 0.98 }); return 'מחירי הבניינים נמוכים ב-2% לדקה';
    },
    edifice: function (bf) {
      const own = G.BUILDINGS.filter(function (b) { return (S.owned[b.id] || 0) > (bf ? 0 : 0) && (bf || S.owned[b.id] < 400); });
      if (!own.length) return 'אין בניין לבנות';
      const b = own[Math.floor(Math.random() * own.length)]; S.owned[b.id] += bf ? -1 : 1; recalc(); renderStand(true); updateStore();
      return bf ? 'הכישוף נכשל: אבדה יחידה של ' + b.name : 'קיבלת ' + b.name + ' בחינם';
    },
  };
  function tipSpell(id) {                                                     // כמו ב-Cookie Clicker: עלות, סיכוי כישלון, אפקט (ירוק) וכישלון (אדום)
    const sp = SPELL_BY_ID[id]; if (!sp || !S.mg) return '';
    const c = mgCost(sp), max = mgMax(), bfc = Math.round(spellBackfire(sp) * 100);
    return '<div class="tip-head"><div class="tip-icon sp-ico-big">' + sp.emoji + '</div><div class="tip-title"><div class="tip-name">' + sp.name + '</div>' +
      '<div class="tip-owned">עלות קסם: <b class="' + (S.mg.magic >= c ? 'tip-ok' : 'tip-bad') + '">' + c + '</b> <small>(' + sp.min + ' קסם או ' + Math.round(sp.pct * 100) + '% מהתקרה, הגבוה מביניהם)</small></div>' +
      '<div class="tip-owned">סיכוי להיכשל: <b class="tip-bad">' + bfc + '%</b></div></div></div>' +
      '<div class="tip-desc"><b>אפקט:</b> <span class="tip-ok">' + sp.desc + '</span></div>' +
      '<div class="tip-desc"><b>כישלון:</b> <span class="tip-bad">' + sp.bf + '</span></div>' +
      (c > max ? '<div class="tip-desc tip-bad">התקרה שלך נמוכה מדי לכישוף הזה. היא גדלה עם עוד עמדות ועם שדרוג בפלאפל זהב.</div>' : '');
  }
  function tipMeter() {                                                       // טולטיפ מד הקסם
    return '<div class="tip-desc">זהו מד הקסם שלך. כל כישוף עולה קסם.</div>' +
      '<div class="tip-desc">התקרה של הקסם משתנה לפי כמות <b>עמדות התפילין</b> שיש לך והרמה שלהן.</div>' +
      '<div class="tip-desc">הקסם מתמלא עם הזמן. ככל שהמד נמוך יותר, הוא מתמלא לאט יותר.</div>' +
      '<div class="tip-hint">לחיצה: מילוי מלא בפלאפל זהב אחד (יש לך ' + goldBalance() + ')</div>';
  }
  grimEl.addEventListener('mouseover', function (e) {
    const b = e.target.closest('.sp'), mt = e.target.closest('[data-meter]');
    if (b) showTip('sp', b.dataset.sp, b); else if (mt) showTip('mm', 'x', mt); else if (tipKind === 'sp' || tipKind === 'mm') hideTip();
  });
  grimEl.addEventListener('mouseleave', function () { if (tipKind === 'sp' || tipKind === 'mm') hideTip(); });
  grimEl.addEventListener('click', function (e) {
    if (!S.mg) return;
    const mt = e.target.closest('[data-meter]');
    if (mt) {                                                                 // לחיצה על המד: מילוי מלא בפלאפל זהב אחד
      if (goldBalance() < 1 || S.mg.magic >= mgMax()) { nudge(mt); return; }
      S.goldSpent = (S.goldSpent || 0) + 1; S.mg.magic = mgMax(); updateRowGold(); grimUpdate(); save(true); return;
    }
    const b = e.target.closest('.sp'); if (!b) return;
    const sp = SPELL_BY_ID[b.dataset.sp], c = mgCost(sp);
    if (S.mg.magic < c || c > mgMax()) { nudge(b); return; }
    S.mg.magic -= c; S.mg.cast = (S.mg.cast || 0) + 1;
    unlockAch('x_spell');
    const bf = Math.random() < spellBackfire(sp), note = SPELL_RUN[sp.id](bf);
    setCountText(fmt(S.falafel)); updateStore(); grimUpdate(); save(true);
    const r = b.getBoundingClientRect(); floatText(sp.name + ': ' + note, r.left + r.width / 2, r.top - 8, bf ? 'bad slow' : 'slow');
    setTicker(sp.name + ': ' + note);
  });

  /* ================= לידה מחדש עם מתנה =================
     אחרי שההתקדמות מאטה, מופיע כפתור בסרגל העליון. לידה מחדש מאפסת כדורים, בניינים ושדרוגים, ומשאירה: הישגים (ולכן טחינה), רמות שנקנו בפלאפל זהב,
     מטבעות שלא הוצאו, קניות בפיצוציה, מתנות מהעץ, ושדרוגים שנשמרו במגירות. בתמורה מקבלים דרגות: כל דרגה מזרזת את כל הייצור לתמיד (HEAVEN_PCT),
     והן גם מטבע לקניית מתנות בעץ (G.HEAVEN ב-data.js). ייצור כשהמשחק סגור נפתח בלידה הראשונה (G.heavenFx: offRate, offCap). לא קשור ל"מחיקת שמירה". */
  function allTime() { return (S.resetTotal || 0) + S.total; }
  function rebirthGain() { return Math.max(0, G.prestigeLevel(allTime()) - S.heavenLevel); }
  function rebirthReady() { return rebirthGain() >= G.REBIRTH_MIN; }
  function chipsFree() { return S.heavenLevel - (S.heavenSpent || 0); }
  const btnRebirth = $('#btnRebirth');
  function rebirthWorth() { return rebirthReady() && rebirthGain() >= S.heavenLevel * G.REBIRTH_WORTH; }       // כדאי באמת: הדרגות החדשות הן חלק משמעותי ממה שיש
  function syncRebirthBtn() { btnRebirth.hidden = !(rebirthReady() || S.rebirths > 0); btnRebirth.classList.toggle('can', rebirthWorth()); }
  function showInfoPopup(title, text, icon) {                                  // חלון קופץ רגיל (נשאר עד שסוגרים אותו ב-X)
    const w = mk('div', 'popup');
    w.innerHTML = '<div class="pop-title"><span>' + title + '</span><button type="button" class="pop-x" aria-label="סגור">×</button></div>' +
      '<div class="pop-body"><div class="ico"><span>' + icon + '</span></div><div class="pop-info"><div class="pop-desc">' + text + '</div></div></div>';
    $('.pop-x', w).addEventListener('click', function () { dismissPopup(w); });
    addPopup(w);
  }
  function nightKey() { const it = G.SHOP.filter(function (x) { return x.night; })[0]; return it && S.shop && S.shop[it.id] ? it.night : null; }       // המפתח המשוכפל מהפיצוציה
  function claimAway() {                                                       // ייצור בזמן שהמשחק היה סגור: אחרי הלידה הראשונה (בהתחלה קטן וקצר), או עם מפתח משוכפל
    const key = nightKey();
    if ((!S.rebirths && !key) || !S.savedAt) return;
    const away = (Date.now() - S.savedAt) / 1000;
    if (away < 60) return;
    const born = S.rebirths ? Math.min(away, FX.offCap) : 0;                   // הזמן של מתנות הלידה מחדש, ואחריו המפתח משלים עד השעות שלו
    const gain = cps * (born * FX.offRate + (key ? Math.max(0, Math.min(away, key.cap) - born) * key.rate : 0));
    S.savedAt = Date.now();
    if (!(gain > 0)) return;
    S.falafel += gain; S.total += gain;
    last = performance.now();
    showInfoPopup('בזמן שלא היית', 'הבסטה המשיכה לעבוד והרוויחה ' + fmt(gain) + ' כדורים.', '🌙');
  }
  function performRebirth() {
    const gain = rebirthGain();
    if (gain < 1) return;
    S.resetTotal = (S.resetTotal || 0) + S.total;
    S.heavenLevel += gain; S.rebirths = (S.rebirths || 0) + 1; S.reborn = gain;
    const start = {}; Object.keys(FX.start).forEach(function (k) { start[k] = FX.start[k]; });
    S.owned = start; S.falafel = 0; S.total = 0;
    const keep = {}; (S.perm || []).slice(0, FX.slots).forEach(function (id) { if (S.bought[id]) keep[id] = true; });
    S.bought = keep;
    S.mk = null; S.mg = null;                                                  // הבורסה וספר הכישופים מתחילים מחדש
    S.ev = { calmUntil: 0, pledges: 0, covenant: false, level: 0, since: S.playMs };       // האירוע מתאפס בלידה (ההישגים שלו נשארים), ובאפוקליפסה הוא חוזר לבד
    recalc();                                                                  // אחרת הייצור הישן ממשיך לרוץ בשברירי השנייה עד שהדף נטען מחדש
    reloadClean();                                                           // שומר וטוען את הדף מחדש, כדי שלא יישאר שום מצב ישן על המסך (כמו בייבוא)
  }
  function confirmRebirth(gain) {
    modal({
      title: 'לידה מחדש', text: 'הכדורים, הבניינים והשדרוגים נמחקים (חוץ ממה ששמרת במגירות). נשארים: ההישגים, הרמות שקנית בפלאפל זהב, המטבעות שלא הוצאת, מה שקנית בפיצוציה והמתנות. תקבל ' + gain + ' דרגות חדשות. אי אפשר לבטל.',
      buttons: [{ label: 'כן, נולד מחדש', danger: true, onClick: function () { performRebirth(); } }, { label: 'ביטול' }],
    });
  }
  function openSlotPicker(i, done) {                                           // בחירת שדרוג שיישאר בין לידות
    const list = mk('div', 'heaven');
    const ids = Object.keys(S.bought).filter(function (id) { return UP_BY_ID[id]; }).sort(function (a, b) { return UP_BY_ID[b].cost - UP_BY_ID[a].cost; }).slice(0, 80);
    list.innerHTML = ids.length ? ids.map(function (id) {
      return '<div class="shop-item"><div class="shop-txt"><b>' + UP_BY_ID[id].name + '</b><span>' + fmt(UP_BY_ID[id].cost) + '</span></div><button type="button" class="shop-buy can" data-pick="' + id + '">שמור</button></div>';
    }).join('') : '<p class="dim">עוד לא קנית שדרוגים.</p>';
    modal({ title: 'איזה שדרוג יישאר?', body: list, buttons: [{ label: 'ביטול' }] });
    list.addEventListener('click', function (e) {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      S.perm = S.perm || []; S.perm = S.perm.filter(function (id, k) { return k !== i && id !== b.dataset.pick; });
      S.perm.splice(i, 0, b.dataset.pick);
      save(true); done();
      list.closest('.modal').querySelector('.actions .btn').click();
    });
  }
  function openHeaven() {
    const body = mk('div', 'heaven');
    function state(n) { if (S.tree[n.id]) return 'own'; if (n.needs && !S.tree[n.needs]) return 'locked'; return chipsFree() >= n.cost ? 'can' : 'poor'; }
    function render() {
      let h = '<div class="section-title">דרגה ' + S.heavenLevel + ', דרגות פנויות: ' + chipsFree() + '</div>' +
        '<p class="dim shop-note">כל דרגה מזרזת את כל הייצור, תמיד. את הדרגות הפנויות קונים בהן מתנות שנשארות לתמיד.</p>';
      let branch = '';
      G.HEAVEN.forEach(function (n) {
        if (n.branch !== branch) { branch = n.branch; h += '<div class="section-title">' + branch + '</div>'; }
        const st = state(n);
        h += '<div class="shop-item' + (st === 'own' ? ' own-it' : st === 'locked' ? ' locked' : '') + '"><div class="shop-txt"><b>' + n.name + '</b><span>' + n.desc + '</span></div>' +
          (st === 'own' ? '<div class="shop-done">✔</div>' : st === 'locked' ? '' : '<button type="button" class="shop-buy' + (st === 'can' ? ' can' : '') + '" data-hv="' + n.id + '">' + n.cost + '</button>') + '</div>';
      });
      if (FX.slots > 0) {
        h += '<div class="section-title">שדרוגים ששמורים</div>';
        for (let i = 0; i < FX.slots; i++) {
          const id = (S.perm || [])[i], u = id && UP_BY_ID[id];
          h += '<div class="shop-item"><div class="shop-txt"><b>' + (u ? u.name : 'מגירה ריקה') + '</b></div><button type="button" class="shop-buy can" data-slot="' + i + '">' + (u ? 'החלף' : 'בחר') + '</button></div>';
        }
      }
      body.innerHTML = h;
    }
    body.addEventListener('click', function (e) {
      const b = e.target.closest('[data-hv]'), sl = e.target.closest('[data-slot]');
      if (b) {
        const n = G.HEAVEN.filter(function (x) { return x.id === b.dataset.hv; })[0];
        if (!n || state(n) !== 'can') { nudge(b); return; }
        S.tree[n.id] = true; S.heavenSpent = (S.heavenSpent || 0) + n.cost;
        recalc(); updateStore(); save(true); render();
      } else if (sl) openSlotPicker(+sl.dataset.slot, render);
    });
    render();
    const gain = rebirthGain();
    modal({
      title: 'לידה מחדש', text: rebirthWorth() ? 'כדאי להיוולד מחדש: תקבל ' + gain + ' דרגות חדשות.' : rebirthReady() ? 'אפשר להיוולד מחדש (' + gain + ' דרגות חדשות), אבל זה עוד לא ממש משתלם. עדיף לחכות שיצטברו יותר.' : 'עוד אי אפשר להיוולד מחדש. כשיהיה אפשר, תראה כאן כמה דרגות תקבל.', body: body,
      buttons: [
        { label: 'לידה מחדש', onClick: function () { if (!rebirthReady()) return false; confirmRebirth(gain); return false; } },
        { label: 'סגור' },
      ],
    });
  }
  btnRebirth.addEventListener('click', openHeaven);

  /* ================= האירוע: הפלאפל המורעל (כמו ה-Grandmapocalypse ב-Cookie Clicker) =================
     השלב (S.ev.level, 0 עד 3) עולה לבד כשהעלילה באפוקליפסה (js/systems/story.js). כל שלב מעלה את חלק הפלאפלים הזהובים שהם גורל מר (wrathShare).
     השדרוגים ev_1 עד ev_3 (data.js) הם בונוס ייצור שנפתח אחרי שהאירוע הגיע לאותו שלב.
     אחרי השלב השלישי אפשר להרגיע (Elder Pledge, זמני, המחיר עולה פי 8 בכל פעם) או לעצור לתמיד (Elder Covenant, עולה 5% מהייצור). */
  const PLEDGE_BASE = 64, COVENANT_COST = 6.66667e13, REVOKE_COST = 6.66667e9, CALM_MS = 30 * 60 * 1000;
  function evStage() { return S.ev.level || 0; }
  function calmed() { return !!(S.ev.covenant || Date.now() < S.ev.calmUntil); }
  function pledgeCost() { return PLEDGE_BASE * Math.pow(8, Math.min(S.ev.pledges, 12)); }
  function onEventStage(n) {
    unlockAch('x_ev' + n);
    const first = TXT.first('news.event.' + n); if (first) setTicker(first);
    sayFrom('benny.event.' + n, 4000, 2);
  }
  function evAction(kind) {
    if (kind === 'calm') {
      const c = pledgeCost(); if (S.falafel < c) return false;
      S.falafel -= c; S.ev.pledges++; S.ev.calmUntil = Date.now() + CALM_MS;
      unlockAch('x_calm');
    } else if (kind === 'cov') {
      if (S.falafel < COVENANT_COST || S.ev.pledges < 1 || S.ev.covenant) return false;
      S.falafel -= COVENANT_COST; S.ev.covenant = true;
      unlockAch('x_cov');
    } else if (kind === 'revoke') {
      if (S.falafel < REVOKE_COST || !S.ev.covenant) return false;
      S.falafel -= REVOKE_COST; S.ev.covenant = false;
    }
    recalc(); updateStore(); renderShop(); save(true);
    return true;
  }
  function evShopHTML() {                                                  // מקטע בפיצוציה: הרגעה וחוזה קבוע (מהשלב השלישי)
    if (evStage() < 3) return '';
    const left = Math.max(0, S.ev.calmUntil - Date.now()), btn = function (kind, cost, label, can) { return '<button type="button" class="shop-buy' + (can ? ' can' : '') + '" data-ev="' + kind + '">' + label + ' ' + fmt(cost) + '</button>'; };
    let h = '<div class="section-title">האירוע</div><p class="dim shop-note">' + (S.ev.covenant ? 'חוזה קבוע עם האירוע. הוא לא חוזר, והייצור קצת נמוך.' : left > 0 ? 'רגוע עוד ' + Math.ceil(left / 60000) + ' דקות.' : 'האירוע בעיצומו.') + '</p><div class="shop-list">';
    if (S.ev.covenant) h += '<div class="shop-item"><div class="shop-txt"><b>לבטל את החוזה</b><span>האירוע חוזר, והייצור חוזר לרגיל.</span></div>' + btn('revoke', REVOKE_COST, '', S.falafel >= REVOKE_COST) + '</div>';
    else {
      h += '<div class="shop-item"><div class="shop-txt"><b>להרגיע אותם</b><span>פלאפל זהוב חוזר להיות טוב. לזמן מוגבל, והמחיר עולה בכל פעם.</span></div>' + btn('calm', pledgeCost(), '', S.falafel >= pledgeCost()) + '</div>';
      if (S.ev.pledges >= 1) h += '<div class="shop-item"><div class="shop-txt"><b>חוזה קבוע</b><span>עוצר את האירוע לתמיד, במחיר של קצת ייצור.</span></div>' + btn('cov', COVENANT_COST, '', S.falafel >= COVENANT_COST) + '</div>';
    }
    return h + '</div>';
  }

  /* ================= העלילה: הכדור שנפל לפינה =================
     הקצב והשלבים ב-js/systems/story.js, והטקסטים ב-js/content/clicker. כאן רק מה שרואים: התגליות בחנות, חדשות, תגובות של בנימין,
     לשונית המסמכים, מאור והכניסה לדום, ומה שקורה אחרי המסמך האחרון (אווירה ושידורי חירום). */
  function storyCtx() { return { playMs: S.playMs, ready: STORY.ready(S), ev: S.ev }; }
  function storyTick() { storyShow(STORY.step(S.story, storyCtx())); renderDisc(); syncApoc(); }
  function storySkip() {                                                      // תפריט האדמין: לראות את הטקסטים בלי לחכות. מסמכים פותחים לבד
    const r = STORY.skip(S.story, storyCtx());
    if (r.wait) { floatText('קודם פותחים את המסמך שמחכה', innerWidth / 2, 100); return; }
    if (r.started) { renderDisc(); save(true); return; }
    storyShow(r);
  }
  function popImg(src) { return '<img class="pop-pix" src="' + src + '" alt="">'; }
  function docFrom(d) { return textOf('paper.from.' + d.icon); }                        // ממי המסמך, לפי הנייר שלו
  function storyShow(r) {
    if (!Object.keys(r).length) return;
    if (r.avail) showInfoPopup(textOf('story.trigger.title'), textOf('story.notice.avail'), '❓');
    if (r.docs) {
      const list = STORY.docs().filter(function (d) { return r.docs.indexOf(d.key) >= 0; }), one = list.length === 1;
      showInfoPopup(one ? docFrom(list[0]) : 'מסמכים', textOf(one ? 'story.notice.doc' : 'story.notice.backlog') + (one ? '<br><b>' + list[0].title.show + '</b>' : ''), popImg(ART.letterIcon(list[0].icon)));
      if (one) sayFrom('benny.doc', 4000, 1);
      renderDocs();
    }
    if (r.benny) sayFrom('benny.stage.' + r.benny, 4500, 2);
    if (r.news) { const n = pickLine('news.story.' + r.news); if (n) setTicker(n.show); }
    if (r.level) { onEventStage(r.level); updateStore(); renderUpgrades(); renderShop(); radioIn = Math.min(radioIn, RADIO_SOON); }       // האפוקליפסה מחמירה לבד, והרדיו מדווח על כל שלב
    if (r.maor) showInfoPopup(TXT.first('story.maor.title'), textOf('story.notice.maor'), popImg(MAOR_ICON));
    renderDisc();
    save(true);
  }

  /* ----- התגליות בחנות: נראות כמו שורת השדרוגים. כל מה שמופיע שם עוד מחכה לך (זוהר), ואחרי שפתחת אותו הוא נעלם ונשמר בלשונית המסמכים.
     פתיחה ראשונה של מסמך מפתח היא מה שמקדם את העלילה. הפריט הראשון פותח את העלילה, ואחרי שנגמרו כל המכתבים מופיע מאור ----- */
  const START_ICON = 'assets/falafel.png', MAOR_ICON = 'assets/buildings/kid.png';
  function maorLevel() { return (S.gl && S.gl.kid) || 0; }
  function doomOpen() { return !!S.story.maorSeen && maorLevel() >= 1; }          // כפתור הדום בשורה של מאור
  function gotDocs() { return STORY.docs().filter(function (d) { return S.story.docs[d.key] !== undefined; }).reverse().sort(function (a, b) { return S.story.docs[b.key] - S.story.docs[a.key]; }); }       // החדש קודם
  function discItems() {
    const st = S.story;
    if (!st.avail) return [];
    if (st.stage === 0) return ['start'];
    const open = gotDocs().filter(function (d) { return !st.read[d.key]; }).reverse().map(function (d) { return d.key; });          // לפי סדר ההגעה
    if (STORY.maorOpen(st) && !st.maorSeen) open.unshift('maor');
    return open;
  }
  function discName(key) {
    if (key === 'start') return TXT.first('story.trigger.button');
    if (key === 'maor') return TXT.first('story.maor.tile');
    const d = STORY.byKey(key); return d ? d.title.show : '';
  }
  function discIcon(key) { if (key === 'start') return START_ICON; if (key === 'maor') return MAOR_ICON; const d = STORY.byKey(key); return ART.letterIcon(d && d.icon); }
  let discKey = '';
  function renderDisc() {
    const list = discItems(), key = list.join(',');
    if (key === discKey) return;
    discKey = key;
    $('#discSec').hidden = !list.length;
    $('#discCount').textContent = list.length ? '(' + list.length + ')' : '';
    const box = $('#discoveries');
    box.innerHTML = '';
    list.forEach(function (k) {
      const b = mk('button', 'disc new');
      b.type = 'button';
      b.dataset.key = k;
      b.dataset.badge = 'חדש';
      b.setAttribute('aria-label', discName(k));
      b.innerHTML = '<img src="' + discIcon(k) + '" alt="" draggable="false">';
      box.appendChild(b);
    });
  }
  function tipDisc(key) {
    const sub = key === 'maor' ? BY_ID.kid.name : key === 'start' ? 'לחץ' : docFrom(STORY.byKey(key)) + ' · חדש, לחץ לפתוח';
    return '<div class="tip-head"><div class="tip-icon"><img class="pop-pix" src="' + discIcon(key) + '" alt=""></div><div class="tip-title"><div class="tip-name">' + discName(key) + '</div><div class="tip-owned">' + sub + '</div></div></div>';
  }
  $('#discoveries').addEventListener('click', function (e) {
    const b = e.target.closest('.disc');
    if (!b) return;
    hideTip();
    const key = b.dataset.key;
    if (key === 'start') openStart(); else if (key === 'maor') openMaor(); else openDoc(key);
  });
  function openStart() {
    const waiting = S.story.stage === 0;
    modal({
      title: textOf('story.trigger.title'), text: textOf('story.trigger.text'),
      buttons: waiting ? [
        { label: textOf('story.trigger.yes'), onClick: function () { if (STORY.start(S.story, S.playMs)) { renderDisc(); save(true); } } },
        { label: textOf('story.trigger.no') },
      ] : [{ label: 'סגור' }],
    });
  }
  // השיחה שבה בנימין שולח את מאור. רק כשמאור ברמה 1 לפחות (פלאפל זהוב), ואחריה כפתור הדום בשורה שלו
  function openMaor() {
    if (maorLevel() < 1 && !S.story.maorSeen) { modal({ title: TXT.first('story.maor.tile'), text: textOf('story.maor.level'), buttons: [{ label: 'סגור' }] }); return; }
    if (!S.story.maorSeen) { S.story.maorSeen = true; delete S.min.kid; save(true); renderDisc(); renderDocs(); renderStand(true); }        // אם השורה שלו ממוזערת, פותחים אותה כדי שיראו את הכפתור. השיחה נשמרת במסמכים
    const body = mk('div', 'talk');
    body.innerHTML = TXT.conversation('story.maor').map(function (e) { return '<p><b>' + e.speaker + '</b>' + e.show + '</p>'; }).join('');
    modal({ title: TXT.first('story.maor.title'), body: body, cls: 'doc', buttons: [{ label: 'סגור' }] });
  }
  $('#view-stand').addEventListener('click', function (e) {
    if (e.target.closest('.row-doom')) { save(true); location.href = 'doom.html'; }          // הדום חוזר לכאן מכפתור היציאה שלו
  });

  /* ----- לשונית המסמכים: רק לאחסון, כדי לחזור למה שכבר פתחת (מסמכים, והשיחה עם מאור). מופיעה אחרי הדבר הראשון שנפתח. החדש למעלה ----- */
  const docsTab = $('.tab[data-tab="docs"]');
  function renderDocs() {
    const list = gotDocs().filter(function (d) { return S.story.read[d.key]; }).map(function (d) { return { key: d.key, title: d.title.show, icon: ART.letterIcon(d.icon) }; });
    if (S.story.maorSeen) list.unshift({ key: 'maor', title: TXT.first('story.maor.title'), icon: MAOR_ICON });
    docsTab.hidden = !list.length;
    $('#view-docs').innerHTML = '<div class="section-title">מסמכים</div><div class="shop-list">' + list.map(function (d) {
      return '<div class="shop-item doc-item"><div class="shop-ico"><img src="' + d.icon + '" alt="" draggable="false"></div><div class="shop-txt"><b>' + d.title + '</b></div><button type="button" class="shop-buy can" data-doc="' + d.key + '">פתח</button></div>';
    }).join('') + '</div>';
  }
  function openDoc(key) {
    if (key === 'maor') { openMaor(); return; }
    const d = gotDocs().filter(function (x) { return x.key === key; })[0];
    if (!d) return;
    STORY.read(S.story, key, storyCtx()); save(true); renderDocs(); renderDisc(); syncApoc();      // פתיחת מסמך המפתח של השלב הבא היא מה שמקדם את העלילה. ההשלכות באות אחר כך (step)
    PAPER.view(d, S.name, { label: d.title.show, close: 'סגור', parent: $('#modal-root') });          // הדף עצמו במסך מלא (js/paper.js)
  }
  $('#view-docs').addEventListener('click', function (e) { const b = e.target.closest('[data-doc]'); if (b) openDoc(b.dataset.doc); });

  /* ----- אחרי המסמך האחרון: גוון אדום שמעמיק, בנימין מזיע, תגית חירום בפס החדשות, ושידורי חירום ברדיו (כתוב בלבד) -----
     כשהאירוע מורגע (בתשלום או בחוזה) הכול נרגע. הרדיו מופיע בזמן הזה גם למי שלא קנה אותו (בלי הבונוס שלו) */
  const APOC_RAMP = 3;                                    // דקות משחק עד שהגוון מגיע לשיא
  const RADIO_FIRST = 20, RADIO_EVERY = 55, RADIO_SOON = 6, RADIO_SHOW = 9000;          // שניות עד השידור הראשון, בין שידורים, אחרי שלב חדש, ומילי-שניות על המסך
  const radioNews = $('#radioNews'), tickerTag = $('.ticker-tag'), tickerTagText = tickerTag.textContent;
  let radioIn = RADIO_FIRST, radioTimer = 0;
  function apocOn() { return S.story.stage >= STORY.APOC && !calmed(); }
  function syncApoc() {
    const on = apocOn(), alarm = on && S.story.news >= STORY.APOC;                    // התגית מתחלפת רק עם הכותרת הראשונה, קצת אחרי המסמך
    document.body.classList.toggle('apoc', on);
    if (on) $('#main').style.setProperty('--apoc', Math.min(1, 0.35 + 0.65 * (S.playMs - S.ev.since) / 60000 / APOC_RAMP).toFixed(2));
    els.vendorWrap.classList.toggle('panic', on);
    tickerTag.classList.toggle('alarm', alarm);
    const tag = alarm ? TXT.first('story.apoc.tag') : tickerTagText;
    if (tickerTag.textContent !== tag) tickerTag.textContent = tag;
    if (!on) hideBroadcast();
    syncRadioSpot();
  }
  function hideBroadcast() { clearTimeout(radioTimer); radioNews.hidden = true; radioSpot.classList.remove('on'); }
  function broadcast() {
    const level = evStage(), e = pickLine('radio.emergency.' + level);
    if (!e) return;
    radioNews.innerHTML = '<b></b><span></span>';
    radioNews.firstChild.textContent = '● ' + TXT.first('radio.title');
    radioNews.lastChild.textContent = e.show;
    radioNews.hidden = false;
    const m = $('#main').getBoundingClientRect(), r = radioSpot.getBoundingClientRect();         // מעל הרדיו, בצד שמאל (הבועה של בנימין בצד ימין)
    radioNews.style.bottom = Math.round(m.bottom - r.top + 6) + 'px';
    radioNews.style.setProperty('--tail', Math.max(8, Math.round(r.left + r.width / 2 - radioNews.getBoundingClientRect().left - 7)) + 'px');
    if (!radioBox.hidden) radioNews.style.bottom = Math.round(parseFloat(radioBox.style.bottom) + radioBox.offsetHeight + 12) + 'px';
    radioSpot.classList.add('on');
    DLG.voice(e);
    clearTimeout(radioTimer);
    radioTimer = setTimeout(function () { hideBroadcast(); if (apocOn()) sayFrom('benny.urgent.' + level, 4500, 1); }, RADIO_SHOW);          // ובנימין מגיב לשידור
  }
  function radioTick(dt) {
    if (!apocOn()) { radioIn = RADIO_FIRST; return; }
    if (insp || document.hidden) return;
    radioIn -= dt;
    if (radioIn > 0) return;
    radioIn = RADIO_EVERY * (0.8 + Math.random() * 0.4);
    broadcast();
  }

  /* ================= שעון קיר =================
     במקום השעון הדיגיטלי שהיה בסרגל העליון: שעון מחוגים מפוקסל על הקיר של העמודה האמצעית, בגובה של המסגרת התלויה ובצד הימני (placeFrame).
     מצויר על קנבס קטן (CLOCK_PX על CLOCK_PX) שמוגדל ב-CSS בלי טשטוש, ומתעדכן כל שנייה לפי השעה האמיתית במחשב: שעות, דקות ומחוג שניות אדום.
     בזכוכית יש סדק (ובמרכז נשארת הברגה). */
  const CLOCK_PX = 32;
  function drawClock() {
    const g = wallClock.getContext('2d'), N = CLOCK_PX, C = N / 2;
    const px = function (x, y, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const line = function (x0, y0, x1, y1, col, thick) {                               // קו של פיקסלים; thick 2 = רוחב שני פיקסלים
      const len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), steps = Math.max(1, Math.round(len * 2));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        px(x, y, col);
        if (thick > 2) { px(x - 1, y, col); px(x + 1, y, col); px(x, y - 1, col); px(x, y + 1, col); }                                          // מברשת בצורת פלוס: שלושה פיקסלים רוחב
        else if (thick > 1) { if (Math.abs(x1 - x0) > Math.abs(y1 - y0)) px(x, y + 1, col); else px(x + 1, y, col); }
      }
    };
    g.clearRect(0, 0, N, N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy);
        if (d > 15.6) continue;
        let col;
        if (d > 14.4) col = '#2a1a0c';                                                  // קו מתאר
        else if (d > 12.4) col = (dx + dy) < -3 ? '#b98a46' : (dx + dy) > 6 ? '#5e3b1c' : '#8a5c2c';     // מסגרת עץ ופליז: בהיר מלמעלה ומשמאל, כהה מלמטה ומימין
        else if (d > 11.6) col = '#3a2412';                                             // קו פנימי של המסגרת
        else col = (dx + dy) > 8 ? '#dccfa8' : '#f1e8cc';                               // לוח השעון, קצת צל בפינה הימנית-תחתונה
        px(x, y, col);
      }
    }
    for (let h = 0; h < 12; h++) {                                                      // שעות: ארבע עבות (12, 3, 6, 9) ושמונה דקות
      const a = h * Math.PI / 6, major = h % 3 === 0, r0 = major ? 8.6 : 9.8, r1 = 10.9;
      line(C + Math.sin(a) * r0, C - Math.cos(a) * r0, C + Math.sin(a) * r1, C - Math.cos(a) * r1, '#3a2412', major ? 2 : 1);
    }
    const now = new Date(), s = now.getSeconds(), m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
    const hand = function (turn, len, col, thick, tail) {
      const a = turn * Math.PI * 2;
      line(C - Math.sin(a) * (tail || 0), C + Math.cos(a) * (tail || 0), C + Math.sin(a) * len, C - Math.cos(a) * len, col, thick);
    };
    hand(h / 12, 4.8, '#1c1209', 2, 0);                                                 // שעות: עבה (שני פיקסלים) וקצר יותר מהדקות
    hand(m / 60, 9.6, '#1c1209', 1, 0);                                                 // דקות: ארוך
    hand(s / 60, 10.6, '#c4261c', 1, 2.5);                                              // שניות: אדום, עם זנב קצר
    px(C - 1, C - 1, '#d9a441'); px(C, C - 1, '#d9a441'); px(C - 1, C, '#b9822c'); px(C, C, '#b9822c');   // ההברגה במרכז
    // זכוכית: ברק קטן למעלה משמאל, וסדק שיורד מהקצה השמאלי אל התחתית (בצד שבו המחוגים עוברים פחות), עם שני ענפים קצרים
    [[9, 7], [8, 8], [8, 9], [11, 6], [12, 5]].forEach(function (p) { px(p[0], p[1], 'rgba(255,255,255,.75)'); });
    const crack = [[5, 13], [8, 14], [10, 17], [13, 17], [15, 20], [14, 23], [16, 26]], branch = [[10, 17], [9, 21]], branch2 = [[13, 17], [15, 14]];
    [crack, branch, branch2].forEach(function (pts) {
      for (let i = 0; i < pts.length - 1; i++) { line(pts[i][0] + 1, pts[i][1], pts[i + 1][0] + 1, pts[i + 1][1], '#e4f3ff', 1); }       // קו בהיר לצד הסדק (ברק על השבר)
      for (let i = 0; i < pts.length - 1; i++) { line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], '#4f7fa6', 1); }
    });
  }
  function tickClock() { drawClock(); }


  /* ================= לולאה ראשית ================= */
  let last = performance.now(), uiAcc = 0, slowAcc = 1, saveAcc = 0, lastLabel = '';
  const FRAME_MS = 1000 / 30;         // תקרת קצב ציור: 30 פריימים בשנייה. מפחית עומס על כרטיס המסך (חשוב במסך מלא ובמסכים מהירים)
  function frame(now) {
    if (now - last < FRAME_MS - 2) { requestAnimationFrame(frame); return; }     // עוד מוקדם מדי: מדלגים (המשחק מתקדם לפי הזמן שחלף, לא לפי מספר הפריימים)
    let dt = (now - last) / 1000;
    last = now;
    if (dt < 0) dt = 0;
    if (dt > 60) dt = 60;

    tipTick(dt);

    // ביקורת משרד הבריאות (בזמן ביקורת הפלאפל הזהוב מחכה)
    if (insp) {
      if (insp.phase === 'play') {
        insp.left -= dt;
        updateInspTimer();
        if (insp.left <= 0) finishInspection(false, 'נגמר הזמן');
      }
    } else if (inspectParam) {                    // קופצת לבד רק בתצוגה מקדימה (?inspect). במשחק רגיל היא מגיעה מגורל מר
      inspectIn -= dt;
      if (inspectIn <= 0 && !document.hidden) startInspection(inspectParam[1]);
    }

    // סערת פלאפלים זהובים: 7 שניות שבהן מופיעים הרבה פלאפלים קטנים, כל אחד שווה כמה דקות ייצור
    if (storm && !insp) {
      storm.left -= dt; storm.acc += dt;
      while (storm.acc >= 0.18) { storm.acc -= 0.18; spawnGolden('good', true, { storm: true, life: 4 }); }
      if (storm.left <= 0) { storm = null; if (!goldens.length) goldenIn = goldenGap(); }
    }
    // פלאפל זהוב ובונוסים פעילים
    if (insp) { /* מחכים */ }
    else if (goldens.length) {
      goldens.slice().forEach(function (it) {
        it.left -= dt;
        if (it.left <= 2) it.el.classList.add('fading');
        if (it.left <= 0) removeGolden(it);
      });
    } else {
      goldenIn -= dt;
      if (goldenIn <= 0 && !document.hidden) spawnGolden();
    }
    if (buffs.length) {
      buffs.forEach(function (b) { b.left -= dt; });
      if (buffs.some(function (b) { return b.left <= 0; })) {
        buffs = buffs.filter(function (b) { return b.left > 0; });
        recalcBuffs(); renderBuffs();
      }
    }

    // מס הכנסה קופץ לבד רק בתצוגה מקדימה (?tax). במשחק רגיל הוא מגיע מגורל מר
    if (taxParam && !insp) {
      taxIn -= dt;
      if (taxIn <= 0 && !document.hidden && S.falafel >= 100) fireTax();
    }

    heatStep(dt);
    radioTick(dt);

    const prod = effCps();
    const gain = prod * dt;
    S.falafel += gain; S.total += gain; S.playMs += dt * 1000;
    if (gain > 0) G.BUILDINGS.forEach(function (b) { if (bShare[b.id]) S.made[b.id] = (S.made[b.id] || 0) + bShare[b.id] * buffProd * dt; });       // כמה ייצר כל בניין (הישגי "ייצור")

    const whole = Math.floor(S.falafel);
    setCountText(fmt(S.falafel));
    const label = whole === 1 ? 'כדור פלאפל' : 'כדורי פלאפל';
    if (label !== lastLabel) { els.countLabel.textContent = label; lastLabel = label; }
    const cpsText = steadyNum(fmt(prod, 1));
    if (cpsText !== lastCps) { els.cps.textContent = cpsText; lastCps = cpsText; }       // כותבים ל-DOM רק כשהטקסט באמת השתנה

    uiAcc += dt;
    if (uiAcc >= 0.25) {
      uiAcc = 0;
      if (buffs.length) renderBuffs();
      updateStore(); renderUpgrades(); refreshTip(); checkAch(false); updateRowGold(); marketTick(); grimoireTick(); syncRebirthBtn(); storyTick();
    }
    slowAcc += dt;
    if (slowAcc >= 1) {                                                      // כותרת הלשונית והסטטיסטיקות: פעם בשנייה, כדי שלא יקפצו כל הזמן
      slowAcc = 0;
      document.title = fmt(S.falafel) + ' כדורים · ' + G.TITLE;
      if (tab === 'stats') updateStats();
    }
    saveAcc += dt;
    if (saveAcc >= 20) { saveAcc = 0; save(true); }

    bgStep(dt);
    popStep(dt);
    requestAnimationFrame(frame);
  }

  /* ================= אתחול ================= */
  $('#logo').textContent = G.TITLE;
  els.standName.textContent = S.name;
  recalc();
  buildAch();
  checkAch(true);          // הישגים שכבר מתקיימים בטעינה נפתחים בשקט, בלי חלון קופץ
  buildStore();
  renderUpgrades(true);
  renderStand(true);
  updateStore();
  resizeBg(); sizeVendor(); sizeFalafel();
  drawWall();
  if (window.ResizeObserver) { new ResizeObserver(sizeFalafel).observe($('#stage')); new ResizeObserver(resizeBg).observe($('#main')); new ResizeObserver(drawWall).observe($('#center')); new ResizeObserver(placeFrame).observe($('#view-stand')); new ResizeObserver(placeFrame).observe($('#center')); }
  placeFrame();
  window.addEventListener('resize', function () { resizeBg(); sizeVendor(); sizeFalafel(); hideTip(); });
  window.addEventListener('beforeunload', function () { save(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); else claimAway(); });
  claimAway();                                     // אחרי לידה מחדש או עם מפתח: מה שהבסטה הרוויחה בזמן שהמשחק היה סגור
  syncRebirthBtn();
  if (S.reborn) { showInfoPopup('נולדת מחדש', 'קיבלת ' + S.reborn + ' דרגות חדשות. את המתנות קונים בכפתור "לידה מחדש" למעלה.', '✨'); S.reborn = 0; save(true); }
  probeArt();
  setTimeout(revealApp, 2500);                     // רשת איטית: מציגים בכל מקרה
  tickClock();
  setInterval(tickClock, 1000);
  nextTicker();
  setInterval(nextTicker, 9000);
  renderDocs();
  storyTick();
  if (TXT.problems.length) console.warn('בעיות בקבצי הטקסט:\n' + TXT.problems.join('\n'));
  requestAnimationFrame(frame);
})();
