/* ============================================================
   בחירה והצגה של שורות מתוך js/content: תנאים, בלי אותה שורה פעמיים ברצף, "פעם אחת", זמן המתנה,
   תור (כדי ששורת עלילה לא תידרס), וקול (לא חובה: בלי קובץ, או עם קובץ חסר, נשאר רק הטקסט).
   ============================================================ */
(function (root) {
  'use strict';
  const C = root.CONTENT, recent = {}, lastSaid = {};

  // תנאי של שורה: {if=...}. ctx = { s: מצב השמירה, cps: ייצור בשנייה }
  function meets(e, ctx) {
    const c = e.flags.if;
    if (!c) return true;
    const s = ctx && ctx.s;
    if (!s) return false;
    const i = c.indexOf(':'), k = i < 0 ? c : c.slice(0, i), v = i < 0 ? '' : c.slice(i + 1);
    if (k === 'noclicks') return !s.clicks;
    if (k === 'own') return (s.owned[v] || 0) > 0;
    if (k === 'bought') return !!s.bought[v];
    if (k === 'cps') return (ctx.cps || 0) >= +v;
    if (k === 'total') return s.total >= +v;
    if (k === 'types') return Object.keys(s.bought).filter(function (id) { return id.indexOf('fal_') === 0; }).length >= +v;
    return false;                                                        // תנאי לא מוכר: השורה לא מוצגת
  }

  // שורה אקראית ממקבץ אחד או מכמה. said = מפה שנשמרת, בשביל שורות {once}
  function pick(names, ctx, said) {
    const keys = [].concat(names);
    const list = keys.reduce(function (a, n) { return a.concat(C.pool(n)); }, []).filter(function (e) {
      if (!meets(e, ctx)) return false;
      if (e.flags.once && said && said[e.id]) return false;
      if (e.flags.cd && lastSaid[e.id] && Date.now() - lastSaid[e.id] < +e.flags.cd * 1000) return false;
      return true;
    });
    if (!list.length) return null;
    const key = keys.join('+'), seen = recent[key] || (recent[key] = []);
    let open = list.filter(function (e) { return seen.indexOf(e.id) < 0; });
    if (!open.length) open = list;
    const e = open[Math.floor(Math.random() * open.length)];
    seen.push(e.id);
    while (seen.length > Math.min(5, Math.floor(list.length / 2))) seen.shift();
    lastSaid[e.id] = Date.now();
    if (e.flags.once && said) said[e.id] = true;
    return e;
  }

  // {audio=assets/voice/x.mp3}
  function voice(e) {
    if (!e || !e.flags.audio || !root.Audio) return;
    try { const p = new root.Audio(e.flags.audio).play(); if (p && p.catch) p.catch(function () { /* אין קובץ או שהדפדפן חוסם: רק טקסט */ }); } catch (x) { /* רק טקסט */ }
  }

  /* ערוץ של בועת דיבור אחת. pri 0 = שורה רגילה (מחליפה שורה רגילה). pri גבוה = שורת עלילה: לא נדרסת, והבאה מחכה בתור */
  function channel(show, hide) {
    let cur = null, timer = 0;
    const queue = [];
    function run(item) { cur = item; show(item.text, item.entry); clearTimeout(timer); timer = setTimeout(end, item.ms); }
    function end() { cur = null; const next = queue.shift(); if (next) run(next); else hide(); }
    return function (text, ms, pri, entry) {
      const item = { text: text, ms: ms || 2600, pri: pri || 0, entry: entry };
      if (!cur || item.pri > cur.pri || (!item.pri && !cur.pri)) { run(item); return true; }
      if (item.pri && queue.length < 3) { queue.push(item); return true; }
      return false;
    };
  }

  root.DIALOGUE = { meets: meets, pick: pick, voice: voice, channel: channel };
})(typeof window !== 'undefined' ? window : globalThis);
