/* מאור מגוף שלישי מהגיליון של ChatGPT (assets/doom/maor/sheet-01.png, המקור: assets/reference/maor-chatgpt). זו הדמות הרגילה בקרב; לדגם הקודם: doom.html?level=boss&maor=old
   הפיקסלים כמו שהגיעו; בטעינה רק מרחיבים פי 1.2, כי הפיקסלים של המסך גבוהים. [שורה, עמודה] בגיליון; mirror הופך ימין ושמאל.
   window.DOOM_MAOR.pick({ state, maor, view, t, song, cue, shot }) מחזיר { canvas, key, h, lift }, או null כשהמצב כבוי או שהגיליון עוד לא נטען.
   כשהמצב דולק לא מציירים את הדגם הישן (js/maor-model.js) בשום שוט */
(function () {
  'use strict';
  const RECT = [[[69,24,92,246],[235,24,84,241],[392,19,101,248],[550,21,115,247],[706,17,113,255],[876,19,112,254],[1059,17,113,256]],[[44,313,120,161],[225,311,109,163],[384,313,123,160],[559,314,108,159],[727,315,113,157],[900,315,109,158],[1081,313,109,160]],[[67,516,98,139],[246,531,94,125],[423,553,78,129],[584,548,91,134],[754,521,101,126],[926,555,100,113],[1090,534,92,131]],[[29,712,156,136],[219,712,164,137],[392,723,152,126],[601,705,145,141],[786,705,115,131],[951,731,112,111],[1106,717,113,123]],[[31,919,118,101],[204,925,106,98],[383,923,102,101],[570,914,101,109],[751,876,101,147],[923,875,93,148],[1093,875,89,149]],[[53,1068,96,165],[231,1067,83,165],[412,1067,84,163],[594,1067,75,163],[772,1067,75,163],[937,1067,77,163],[1110,1067,78,163]]];
  const UNIT = 0.862 / 164;                                   // יחידות עולם לפיקסל בגיליון: עומד רגוע (164 פיקסלים) בגובה של הדגם הקודם
  const on = !/[?&]maor=old/.test(location.search);
  const sheet = new Image(); if (on) sheet.src = 'assets/doom/maor/sheet-01.png';
  /* הנחיתה והקימה שבני הביא (בלי סכין, מהגב): assets/doom/maor/rise-01.png, נבנה ב-tools/make-maor-rise.js. אלה הקבועים; להשוואה לקודמים: doom.html?level=boss&land=old */
  const landNew = !/[?&]land=old/.test(location.search);
  const rise = new Image(); if (on && landNew) rise.src = 'assets/doom/maor/rise-01.png';
  const RISE = [[0, 28, 94, 61], [94, 23, 94, 66], [188, 11, 94, 78], [282, 0, 94, 89]];       // כרוע על היד, כרוע ונושם, קם, עומד ומביט שמאלה
  const RISEUNIT = 0.85 / 89;                                 // עומד: בגובה של העמידה שבגיליון הראשון
  const cache = {};
  function up(i) {
    const key = 'R' + i; if (cache[key]) return cache[key];
    const q = RISE[i], w = Math.round(q[2] * 1.2), k = document.createElement('canvas'); k.width = w; k.height = q[3];
    const g = k.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(rise, q[0], q[1], q[2], q[3], 0, 0, w, q[3]);
    return (cache[key] = { canvas: k, key: key });
  }
  function cut(r, c, mirror) {
    const key = 'M' + r + c + (mirror ? 'm' : ''); if (cache[key]) return cache[key];
    const q = RECT[r][c], w = Math.round(q[2] * 1.2), k = document.createElement('canvas'); k.width = w; k.height = q[3];
    const g = k.getContext('2d'); g.imageSmoothingEnabled = false; if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(sheet, q[0], q[1], q[2], q[3], 0, 0, w, q[3]);
    return (cache[key] = { canvas: k, key: key });
  }
  /* זוויות: 0 פניו אלינו, 90 פונה שמאלה, 180 גבו אלינו, מינוס: פונה ימינה. כל סט: [מעלות, שורה, עמודה] לצד השמאלי; לימין אותו דבר בהיפוך */
  const ORBIT = [[0, 0, 0], [22, 0, 1], [45, 0, 2], [75, 0, 3], [100, 0, 4], [130, 0, 5], [165, 0, 6]];
  const near = function (set, deg) { let best = set[0]; set.forEach(function (o) { if (Math.abs(o[0] - Math.abs(deg)) < Math.abs(best[0] - Math.abs(deg))) best = o; }); return best; };
  function stood(deg, ready) {                                // עומד (לפני הקרב): לפי הזווית
    const a = Math.abs(deg), right = deg < 0;
    if (ready) return a < 40 ? cut(1, 0, right) : a < 100 ? cut(1, 2, right) : a < 157 ? cut(1, 6, !right) : cut(1, 4);       // מלפנים: המבט מוטה אל הצד של הפלאפל
    return a < 40 ? cut(5, 0, right) : a < 100 ? cut(5, 5, !right) : a < 157 ? cut(5, 3, !right) : cut(5, 4);
  }
  function pick(o) {
    if (!on || !sheet.complete || !sheet.naturalWidth) return null;
    const m = o.maor, ang = Math.atan2(m.y - o.view.y, m.x - o.view.x), deg = Math.atan2(Math.sin(m.face - ang + Math.PI), Math.cos(m.face - ang + Math.PI)) * 180 / Math.PI;
    const K = m.k || 1, s = o.song, Q = o.cue;
    const floor = function (f, k) { const h = f.canvas.height * UNIT * K * (k || 1); return { canvas: f.canvas, key: f.key, h: h, lift: m.z }; };
    const air = function (f) { const h = f.canvas.height * UNIT * K * (f.key.charAt(1) === '0' ? 0.82 : 0.92); return { canvas: f.canvas, key: f.key, h: h, lift: m.z + 0.56 - h / 2 }; };       // הגודל כמו של הדגם הקודם באותם שוטים
    if (o.state === 'INTRO' && m.spec && m.spec.back !== undefined) return floor(cut(1, m.spec.back ? 4 : 3), 1 + (m.spec.breath || 0) * 0.018);       // העימות: גבו אלינו, והסכין זזה מעט
    if (o.state === 'INTRO' || o.state === 'READY') { const sp = m.spec || { from: 'ready' }, ready = sp.from === 'ready' || (sp.to === 'ready' && sp.k > 0.5); return floor(stood(deg, ready), 1 + (sp.breath || 0) * 0.012); }
    if (o.state === 'CINEMATIC_ORBIT') { const p = near(ORBIT, deg); return air(cut(p[1], p[2], deg < 0 && p[0] > 0)); }
    if (o.state === 'CINEMATIC_FALL') {                       // שישה קאטים: מהצד, הפנים, תקריב, רחוק, מעליו, ישר אלינו
      if (o.shot === 0) return air(cut(0, 3));
      if (o.shot === 1) return air(cut(0, 2));
      if (o.shot === 2) return air(cut(0, s < (Q.hush + Q.back) / 2 ? 3 : 4));
      if (o.shot === 3) return air(cut(0, 5));
      if (o.shot === 4) return air(cut(2, 5));
      const u = (s - Q.fall6) / Math.max(0.1, Q.pov - Q.fall6); return air(cut(2, u < 0.33 ? 0 : u < 0.66 ? 1 : 2));
    }
    if (o.state === 'STAB_FREEZE') { const u = o.t / Math.max(0.1, Q.boom - Q.freeze); return air(cut(2, u < 0.3 ? 1 : u < 0.65 ? 2 : 3)); }
    if (o.state === 'EXPLOSION') {
      const t = s - Q.boom, land = Q.land - Q.boom;
      if (t < land) { if (t > land - 0.34) { if (landNew && rise.complete && rise.naturalWidth) { if (t > land - 0.2) { const f = up(0), h = f.canvas.height * RISEUNIT * K; return { canvas: f.canvas, key: f.key, h: h, lift: m.z }; } return air(cut(3, 3)); } return air(cut(0, 5)); } return air(cut(3, 3 + (Math.floor(t * 6) % 4))); }
      const w = t - land, b = Math.floor(w * 1.1) % 2;
      if (landNew && rise.complete && rise.naturalWidth) {
        const i = w < 1.8 ? (w < 0.3 ? 0 : b) : w < 2.65 ? 2 : 3, f = up(i);
        return { canvas: f.canvas, key: f.key, h: f.canvas.height * RISEUNIT * K * (i === 3 ? (w < 3 ? 0.97 : 1 + b * 0.008) : 1), lift: m.z };
      }
      if (w < 1.8) return floor(cut(4, 0), w < 0.3 ? 0.96 : 1 + b * 0.012);       // נוחת על ברך, רכון קדימה, ונושם שם
      if (w < 2.65) return floor(cut(4, 3));                                      // מתחיל להתרומם
      return floor(cut(5, 3, true), w < 3 ? 0.95 : 1 + b * 0.008);               // עומד, גבו אלינו, מביט שמאלה, ולא מסובב את הראש
    }
    return m.spec ? floor(stood(deg, false)) : air(cut(0, 2));            // מצב שלא נכתב כאן: עדיין ציור חדש, אף פעם לא הדגם הישן
  }
  window.DOOM_MAOR = { on: on, pick: pick };
})();
