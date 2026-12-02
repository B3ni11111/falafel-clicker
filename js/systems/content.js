/* ============================================================
   קורא את קבצי הטקסט (js/content/...). אין כאן שום טקסט של המשחק.
   הסבר העריכה ביד: js/content/README.md

   == שם.המקבץ {דגלים}                          פותח מקבץ. המשחק מבקש שורה לפי שם המקבץ.
   [סוג | דמות | הקשר] מזהה {דגלים} = הטקסט      שורה אחת = פריט אחד.
   # הערה

   מה שבסוגריים הוא הערה לעורך בלבד ואף פעם לא מוצג לשחקן. אם אין טקסט אחרי סימן ה-=, מוצג "(חסר טקסט: מזהה)".
   המזהה באנגלית יושב בין שני החלקים בעברית בכוונה: כך השורה נשארת קריאה גם בעורך שמציג משמאל לימין.
   ============================================================ */
(function (root) {
  'use strict';
  const secs = {}, order = [], byId = {}, files = {}, problems = [];
  const HEAD = /^==\s*([A-Za-z0-9_.\-]+)\s*(?:\{([^}]*)\})?$/;
  const ITEM = /^\[([^\]]*)\]\s*([A-Za-z0-9_.\-]+)\s*(?:\{([^}]*)\})?\s*=(.*)$/;

  function flags(s) {
    const f = {};
    (s || '').split(/\s+/).forEach(function (p) { if (!p) return; const i = p.indexOf('='); if (i < 0) f[p] = true; else f[p.slice(0, i)] = p.slice(i + 1); });
    return f;
  }
  // [סוג | הקשר]  או  [סוג | דמות | הקשר]. בשיחה: "בנימין אל מאור" = מי מדבר ולמי
  function descriptor(s) {
    const p = s.split('|').map(function (x) { return x.trim(); });
    const who = p.length > 2 ? p[1] : '', pair = who.split(/\s+אל\s+/);
    return { type: p[0] || '', who: who, speaker: pair[0] || '', to: pair[1] || '', context: p.slice(p.length > 2 ? 2 : 1).join(' | ') };
  }

  function file(name, text) {
    files[name] = true;
    let sec = null;
    String(text).split(/\r?\n/).forEach(function (raw, i) {
      const line = raw.trim(), at = 'js/content/' + name + '.js, שורה ' + (i + 1);
      if (!line || line.charAt(0) === '#') return;
      const h = HEAD.exec(line);
      if (h) {
        sec = secs[h[1]];
        if (!sec) { sec = secs[h[1]] = { name: h[1], file: name, flags: {}, items: [] }; order.push(h[1]); }
        Object.assign(sec.flags, flags(h[2]));
        return;
      }
      const m = ITEM.exec(line);
      if (!m) { problems.push(at + ': השורה לא בנויה כמו שצריך: ' + line); return; }
      if (!sec) { problems.push(at + ': אין כותרת == לפני השורה'); return; }
      if (byId[m[2]]) { problems.push(at + ': המזהה ' + m[2] + ' כבר קיים'); return; }
      const desc = '[' + m[1].trim() + ']', txt = m[4].trim();
      const e = Object.assign({ id: m[2], section: sec.name, flags: flags(m[3]), desc: desc, text: txt, show: txt || '(חסר טקסט: ' + m[2] + ')', temp: !txt }, descriptor(m[1]));
      byId[e.id] = e; sec.items.push(e);
    });
  }

  root.CONTENT = {
    file: file,
    files: files,
    problems: problems,
    get: function (id) { return byId[id] || null; },
    all: function () { return Object.keys(byId).map(function (k) { return byId[k]; }); },
    pool: function (name) { return secs[name] ? secs[name].items : []; },
    texts: function (name) { return this.pool(name).map(function (e) { return e.show; }); },
    first: function (name) { const p = this.pool(name); return p.length ? p[0].show : ''; },
    sections: function (prefix) { return order.filter(function (n) { return n.indexOf(prefix) === 0; }).map(function (n) { return secs[n]; }); },
    // שיחה = מקבץ אחד, והמספר שאחרי הנקודה במזהה קובע את הסדר
    conversation: function (name) {
      const n = function (e) { return +e.id.slice(e.id.lastIndexOf('.') + 1) || 0; };
      return this.pool(name).slice().sort(function (a, b) { return n(a) - n(b); });
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
