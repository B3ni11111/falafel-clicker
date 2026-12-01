/* ============================================================
   דום: המסעדה. משחק עצמאי בסגנון דום, בלי ספריות (כמו Doom: קסטינג קירות, רצפה ותקרה עם טקסטורה, ציורי פיקסלים).
   רזולוציה 320×200 כמו המקור: 168 שורות לתצוגה ו-32 לסרגל הסטטוס בתחתית.
   מפה גדולה של עיר בלילה: המסעדה קטנה במרכז-דרום, ומסביב רחובות, חניון, פארק ובניינים. גלים של זומבים שמגיעים מרחוק ומתחזקים.
   הנשקים, חפצים וצלילים של דום הם של Freedoom (חינמי, רישיון BSD) ונמצאים ב-assets/doom (כלי: tools/wad-extract.js).
   מה לערוך: WEAPONS (נשקים), LINES (המשפטים של הדמות), ENEMY_TYPES (הזומבים), ובניית המפה (buildWorld).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- קבועים ---------- */
  const W = 320, H = 200, STATUS_H = 32, VH = H - STATUS_H, HORIZON = VH / 2;
  const PLANE = 0.66;                       // חצי רוחב מישור המצלמה (שדה ראייה של 66 מעלות)
  const SCALE = W / (2 * PLANE);            // פיקסלים ליחידה במרחק 1
  const WALL_H = 1.0, EYE = 0.5, TIC = 1 / 35;   // TIC: יחידת הזמן של דום (35 בשנייה)

  /* ---------- שוטגן: נפתח רק אם נקנה בפיצוצייה במשחק הראשי (S.shop.shotgun). לבדיקה: ?shotgun בסוף הכתובת פותח אותו תמיד, ?shotgun=0 נועל ---------- */
  let SAVE = null; try { SAVE = JSON.parse(localStorage.getItem('falafelClicker.save.v1') || 'null'); } catch (e) { /* ignore */ }
  const HAS_SHOTGUN = /[?&]shotgun=0/.test(location.search) ? false : /[?&]shotgun/.test(location.search) ? true : !!(SAVE && SAVE.shop && SAVE.shop.shotgun);

  /* ---------- משפטים של הדמות (זמני: בני כותב את הבדיחות) ---------- */
  const LINES = {
    start: ['בואו נסגור את המקום.'],
    wave: ['הם באים!', 'עוד גל.'],
    kill: ['אחד פחות.', 'קח את זה.'],
    hurt: ['זה כואב...', 'אוי.'],
    low: ['אני חייב לאסוף עוד בריאות!'],
    health: ['כמו חדש.'],
    ammo: ['תחמושת.'],
    shells: ['פגזים.'],
    armor: ['שריון.'],
    gun: ['נשק חדש!'],
    locked: ['השוטגן עוד לא נקנה בפיצוצייה.'],
    keys: ['מצאתי את המפתחות של האוטו.'],
    carlocked: ['האוטו נעול. המפתחות באחת המגירות במטבח.'],
    m16: ['ה-M16 שלי מהצבא. חיכה לי בתא המטען.'],
    empty: ['ריק.'],
    dead: ['מאור נפל...'],
    clear: ['נקי. בינתיים.'],
  };

  /* ---------- נשקים: ציורים ואנימציות של Freedoom (assets/doom/weapons). seq = שלבי הירי [שם ציור, כמה TIC]; flash = הבזק; alt = ציורים מתחלפים (צ'יינגאן).
     בני יוסיף כאן נשק משלו (M16, נגב): slot הוא המקש, ו-ready הוא שם הציור במנוחה. הזמנים והנזק הם של דום. ---------- */
  const WEAPONS = {
    2: { name: 'אקדח', ammo: 'bull', per: 1, dmg: 15, pellets: 1, spread: 0.008, auto: false, snd: 'shot', ready: 'PISGA0', seq: [['PISGA0', 4], ['PISGB0', 6], ['PISGC0', 4], ['PISGB0', 5]], flash: [['PISFA0', 7]] },
    3: { name: 'שוטגן', ammo: 'shel', per: 1, dmg: 9, pellets: 7, spread: 0.1, auto: false, snd: 'shotgun', ready: 'SHTGA0', seq: [['SHTGA0', 3], ['SHTGA0', 7], ['SHTGB0', 5], ['SHTGC0', 5], ['SHTGD0', 4], ['SHTGC0', 5], ['SHTGB0', 5], ['SHTGA0', 3], ['SHTGA0', 7]], flash: [['SHTFA0', 4], ['SHTFB0', 3]] },
    4: { name: 'M16 (הציור זמני, של Freedoom)', ammo: 'bull', per: 1, dmg: 13, pellets: 1, spread: 0.03, auto: true, snd: 'shot', ready: 'CHGGA0', alt: ['CHGGA0', 'CHGGB0'], seq: [['CHGGA0', 4]], flash: [['CHGFA0', 5]], altFlash: ['CHGFA0', 'CHGFB0'] },
    5: { name: 'שוטגן כפול', ammo: 'shel', per: 2, dmg: 10, pellets: 20, spread: 0.17, auto: false, snd: 'ssg', ready: 'SHT2A0', seq: [['SHT2A0', 7], ['SHT2B0', 7], ['SHT2C0', 7], ['SHT2D0', 7], ['SHT2E0', 7], ['SHT2F0', 7], ['SHT2G0', 6], ['SHT2H0', 6], ['SHT2A0', 5]], flash: [['SHT2I0', 5], ['SHT2J0', 4]] },
  };

  /* ---------- זומבים (ציורים זמניים בקוד: מלצר, שליח, שף) ---------- */
  const ENEMY_TYPES = {
    walker: { kind: 'waiter', hp: 30, speed: 1.55, dmg: 9, h: 0.68, skin: [118, 158, 92], shirt: [232, 232, 222], pants: [34, 34, 44], blood: [150, 20, 20], hair: [30, 24, 20], score: 10 },       // מלצר
    runner: { kind: 'runner', hp: 18, speed: 3.0, dmg: 6, h: 0.64, skin: [150, 172, 98], shirt: [190, 44, 40], pants: [40, 38, 44], blood: [120, 10, 10], score: 15 },                              // שליח
    tank: { kind: 'chef', hp: 130, speed: 1.05, dmg: 20, h: 0.92, skin: [88, 126, 80], shirt: [238, 238, 232], pants: [36, 36, 42], blood: [110, 18, 18], score: 40 },                              // שף
  };

  /* ---------- המפה: עיר בלילה 64×48. GRID: 0 פנוי, 1 לבנים, 2 חלון, 3 אריחים, 4 נירוסטה, 5 לוח מחשב, 9 עצם נמוך (שולחן, עץ, מכונית...) שחוסם תנועה אבל לא ראייה.
     FT = סוג הרצפה: 0 כביש, 1 מדרכה, 2 דשא, 3 חניון, 4 חדר אוכל, 5 מטבח ---------- */
  const MW = 64, MH = 48, GRID = new Uint8Array(MW * MH), FT = new Uint8Array(MW * MH).fill(1), PROPS = [], LAMPS = [];
  const gi = function (x, y) { return y * MW + x; };
  const REST = { x0: 38, y0: 30, x1: 50, y1: 39 };                                       // המסעדה: קטנה, פנים של 11×8 תאים
  function buildWorld() {
    const fillF = function (x0, y0, x1, y1, t) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) FT[gi(x, y)] = t; };
    const fillW = function (x0, y0, x1, y1, v) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) GRID[gi(x, y)] = v; };
    const free = function (x, y) { return x > 0 && y > 0 && x < MW - 1 && y < MH - 1 && GRID[gi(x, y)] === 0; };
    const prop = function (kind, x, y, extra) { if (!free(x, y)) return; PROPS.push(Object.assign({ kind: kind, x: x + 0.5, y: y + 0.5 }, extra || {})); GRID[gi(x, y)] = 9; };
    const rnd = function (x, y) { let n = (x | 0) * 374761393 + (y | 0) * 668265263 + 77 * 1442695041; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 100000) / 100000; };      // אקראי קבוע (לפי המיקום), כדי שהמפה זהה בכל פעם
    fillW(0, 0, MW - 1, 0, 1); fillW(0, MH - 1, MW - 1, MH - 1, 1); fillW(0, 0, 0, MH - 1, 1); fillW(MW - 1, 0, MW - 1, MH - 1, 1);       // גבול העיר
    fillF(1, 20, MW - 2, 25, 0); fillF(28, 1, 33, MH - 2, 0);                              // כבישים
    fillF(36, 2, 61, 17, 2); fillF(48, 2, 49, 17, 1); fillF(36, 9, 61, 10, 1);             // פארק עם שבילים
    fillF(2, 29, 25, 45, 3);                                                               // חניון
    fillW(3, 3, 13, 11, 1); fillW(16, 3, 24, 9, 1); fillW(54, 29, 61, 44, 1);              // בניינים (גושים מלאים)
    [[5, 11], [6, 11], [9, 11], [10, 11], [18, 9], [19, 9], [22, 9], [23, 9], [54, 32], [54, 33], [54, 36], [54, 37], [54, 40], [54, 41]].forEach(function (c) { GRID[gi(c[0], c[1])] = 2; });
    // המסעדה
    fillW(REST.x0, REST.y0, REST.x1, REST.y0, 1); fillW(REST.x0, REST.y1, REST.x1, REST.y1, 1); fillW(REST.x0, REST.y0, REST.x0, REST.y1, 1); fillW(REST.x1, REST.y0, REST.x1, REST.y1, 1);
    fillF(REST.x0 + 1, REST.y0 + 1, 46, REST.y1 - 1, 4); fillF(47, REST.y0 + 1, REST.x1 - 1, REST.y1 - 1, 5);
    // פנים (11×8, עמודות x=39 עד 49, שורות y=31 עד 38): S בר סלטים, o שולחן, h כיסא, N הדלפק של בנימין, K קיר נירוסטה (המטבח ליין צר מימין), C לוח מחשב
    ['........K..', 'S.......C..', 'S....hohK..', 'S.hoh......', '...........', '........K..', '...NNN..K..', '........K..'].forEach(function (row, j) {
      for (let i = 0; i < 11; i++) {
        const x = 39 + i, y = 31 + j, c = row[i];
        if (c === 'K') GRID[gi(x, y)] = 4; else if (c === 'C') GRID[gi(x, y)] = 5; else if (c === 'S') prop('salad', x, y); else if (c === 'o') prop('table', x, y);
        else if (c === 'h') prop('chair', x, y); else if (c === 'N') prop('counter', x, y, { v: x === 43 ? 1 : 0 });
      }
    });
    // המטבח (ליין צר, עמודה x=49 לאורך הקיר, ועמודה x=48 נשארת פנויה להליכה): מקרר, צ'יפסר, מגירות, גלגל שווארמה, כיריים. על הקירות מדפים ומחבתות (לא חוסמים)
    prop('fridge', 49, 31); prop('fryer', 49, 32); prop('drawer', 49, 33, { id: 0 }); prop('shawarma', 49, 34); prop('drawer', 49, 36, { id: 1 }); prop('stove', 49, 37); prop('drawer', 48, 31, { id: 2 });
    [[48.12, 33.0, 'jars', 0.5], [48.12, 36.0, 'jars', 0.5], [48.12, 38.0, 'jars', 0.5], [48.6, 31.12, 'pans', 0.62], [49.4, 31.12, 'pans', 0.62]].forEach(function (c) { PROPS.push({ kind: c[2], x: c[0], y: c[1], lift: c[3] }); });
    GRID[gi(43, 30)] = 0; GRID[gi(44, 30)] = 0; GRID[gi(38, 35)] = 0; GRID[gi(49, 39)] = 0;                      // דלת ראשית (צפון), דלת צדדית (מערב), דלת אחורית במטבח (דרום)
    [[40, 30], [41, 30], [46, 30], [47, 30], [40, 39], [41, 39], [38, 32], [38, 38]].forEach(function (c) { GRID[gi(c[0], c[1])] = 2; });
    // פנסי רחוב (גם נותנים אור לאזור שמסביב)
    [[6, 19], [14, 19], [22, 19], [38, 19], [46, 19], [54, 19], [61, 19], [6, 26], [14, 26], [22, 26], [38, 26], [54, 26], [61, 26], [27, 6], [27, 14], [27, 34], [27, 42], [34, 6], [34, 14], [34, 34], [34, 42], [36, 29], [52, 29], [52, 41]].forEach(function (c) { if (free(c[0], c[1])) { prop('lamp', c[0], c[1]); LAMPS.push([c[0] + 0.5, c[1] + 0.5]); } });
    // עצים בפארק, במדרכות ובכיכר
    for (let y = 3; y <= 16; y += 3) for (let x = 37; x <= 60; x += 3) {
      const tx = x + Math.floor(rnd(x, y) * 3) - 1, ty = y + Math.floor(rnd(y, x) * 2);
      if (rnd(x * 3, y * 5) > 0.22 && !(tx >= 47 && tx <= 50) && !(ty >= 8 && ty <= 11)) prop('tree', tx, ty);
    }
    [[4, 27], [9, 27], [14, 27], [19, 27], [23, 27], [37, 27], [52, 27], [57, 27], [61, 27], [4, 18], [10, 18], [16, 18], [21, 18], [40, 18], [58, 18], [52, 33], [52, 37], [53, 41], [36, 38], [36, 41]].forEach(function (c) { prop('tree', c[0], c[1]); });
    // ספסלים ופחים
    [[44, 8], [53, 8], [44, 11], [53, 11], [39, 8], [58, 11], [40, 15], [57, 15], [40, 29], [47, 29], [20, 27]].forEach(function (c) { prop('bench', c[0], c[1]); });
    [[45, 8], [52, 11], [39, 29], [48, 29], [10, 12], [24, 27], [56, 27]].forEach(function (c) { prop('trash', c[0], c[1]); });
    [[14, 12], [15, 12], [15, 13], [36, 32], [36, 33], [24, 12], [25, 12]].forEach(function (c) { prop('crate', c[0], c[1]); });
    [[22, 12], [23, 12], [12, 13], [30, 5], [26, 36]].forEach(function (c) { prop('barrel', c[0], c[1]); });
    [[24, 21], [25, 21], [35, 24], [36, 24], [31, 28], [32, 28], [30, 17], [29, 17]].forEach(function (c) { prop('barrier', c[0], c[1]); });
    // מכוניות (שני תאים לרוחב): בחניון ועל הכבישים
    const car = function (x, y, v, extra) { if (free(x, y) && free(x + 1, y)) { PROPS.push(Object.assign({ kind: 'car', x: x + 1, y: y + 0.5, v: v }, extra || {})); GRID[gi(x, y)] = 9; GRID[gi(x + 1, y)] = 9; } };
    car(19, 35, 0, { maor: true });                                                        // האוטו של מאור (מדבקת בית"ר): שם הוא החביא את ה-M16 מהצבא. נפתח רק עם המפתחות שבמגירה במטבח
    [31, 35, 39, 43].forEach(function (yy) { [3, 7, 11, 15, 19].forEach(function (xx) { if (rnd(xx * 7 + yy, 1) > 0.3) car(xx, yy, Math.floor(rnd(xx, yy) * 4)); }); });
    [[10, 21, 0], [18, 24, 2], [40, 22, 1], [54, 23, 3], [29, 8, 1], [31, 36, 0], [30, 14, 2], [44, 24, 3]].forEach(function (c) { car(c[0], c[1], c[2]); });
  }
  buildWorld();
  const cellAt = function (x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? 1 : GRID[y * MW + x]; };
  const isSolid = function (x, y) { return cellAt(x, y) > 0; };                         // קירות ועצמים
  const isOpaque = function (x, y) { const v = cellAt(x, y); return v >= 1 && v <= 5; };// רק קירות חוסמים ראייה וירי
  const insideBuilding = function (x, y) { return x >= REST.x0 && x <= REST.x1 && y >= REST.y0 && y <= REST.y1; };

  /* אזורים (כמו סקטורים בדום): 0 בחוץ (חשוך, שמיים), 1 חדר אוכל (מעומעם וחם), 2 מטבח (פלורסנט שמהבהב). תאורה לכל תא, ופנסי הרחוב מוסיפים בריכות אור */
  const REGION = new Uint8Array(MW * MH), LMAP = new Float32Array(MW * MH), BASE_LIGHT = [0.5, 0.82, 1.12];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) REGION[y * MW + x] = !insideBuilding(x, y) ? 0 : x >= 47 ? 2 : 1;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let l = BASE_LIGHT[REGION[y * MW + x]];
    if (REGION[y * MW + x] === 0) LAMPS.forEach(function (p) { const d = Math.hypot(p[0] - x - 0.5, p[1] - y - 0.5); if (d < 6) l += 0.55 * Math.pow(1 - d / 6, 1.3); });
    [[43.5, 37.0, 3.4, 0.3], [39.7, 33.0, 3.2, 0.3]].forEach(function (a) { const d = Math.hypot(a[0] - x - 0.5, a[1] - y - 0.5); if (d < a[2] && REGION[y * MW + x] === 1) l += a[3] * (1 - d / a[2]); });     // אורות בר הסלטים והדלפק
    LMAP[y * MW + x] = Math.min(1.1, l);
  }
  let kf = 1;
  const regionAt = function (cx, cy) { return cx < 0 || cy < 0 || cx >= MW || cy >= MH ? 0 : REGION[cy * MW + cx]; };
  const cellLight = function (cx, cy) { if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return 0.4; const r = REGION[cy * MW + cx]; return LMAP[cy * MW + cx] * (r === 2 ? kf : 1); };

  /* נקודות הופעה של זומבים: בקצוות העיר, רחוקות מהמסעדה. הן נבחרות רק מחוץ לשדה הראייה של השחקן (ראו pickSpawn) */
  const SPAWNLIST = [];
  [[1, 21], [1, 22], [1, 23], [1, 24], [62, 21], [62, 22], [62, 23], [62, 24], [29, 1], [30, 1], [31, 1], [32, 1], [29, 46], [30, 46], [31, 46], [32, 46], [37, 1], [44, 1], [56, 1], [61, 5], [61, 12], [61, 16], [1, 29], [1, 36], [1, 44], [10, 46], [20, 46], [26, 46], [14, 18], [8, 14], [26, 12]].forEach(function (c) { if (GRID[gi(c[0], c[1])] === 0) SPAWNLIST.push({ x: c[0] + 0.5, y: c[1] + 0.5 }); });

  /* ---------- כלי עזר ---------- */
  const rgba = function (r, g, b, a) { return (((a === undefined ? 255 : a) << 24) | (b << 16) | (g << 8) | r) >>> 0; };
  const hash = function (x, y, s) { let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1442695041; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 100000) / 100000; };
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function dataOf(c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, data: new Uint32Array(d.data.buffer), canvas: c }; }
  function texture(draw) {                                                                 // טקסטורה 64×64 מפונקציה (x, y) שמחזירה [r, g, b]
    const c = canvasOf(64, 64), g = c.getContext('2d'), im = g.createImageData(64, 64), u = new Uint32Array(im.data.buffer);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = draw(x, y); u[y * 64 + x] = rgba(clamp(k[0] | 0, 0, 255), clamp(k[1] | 0, 0, 255), clamp(k[2] | 0, 0, 255)); }
    return u;
  }
  function outline(c, col) {                                                               // קו מתאר כהה של פיקסל אחד סביב ציור
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, src = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) src[i] = d[i * 4 + 3] > 8 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x]) continue;
      if ((x > 0 && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y > 0 && src[(y - 1) * w + x]) || (y < h - 1 && src[(y + 1) * w + x])) { const i = (y * w + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; }
    }
    g.putImageData(im, 0, 0); return c;
  }
  const rc = function (g, col, x, y, w, h) { g.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')'; g.fillRect(x, y, w, h); };

  /* ---------- טקסטורות (זמניות, בקוד) ---------- */
  const TEX = {
    1: texture(function (x, y) {                                                          // לבנים (החוץ)
      const by = y >> 3, off = (by & 1) * 8, bx = (x + off) & 15, iy = y & 7;
      if (iy === 0 || bx === 0) return [96, 88, 80];
      const v = (hash((x + off) >> 4, by, 3) - 0.5) * 34 + (hash(x, y, 7) - 0.5) * 12 + (iy === 1 ? 14 : iy === 7 ? -18 : 0) + (bx === 1 ? 8 : bx === 15 ? -10 : 0);
      return [150 + v, 66 + v * 0.5, 48 + v * 0.4];
    }),
    2: texture(function (x, y) {                                                          // חלון עם סורגים
      if (x < 3 || x > 60 || y < 3 || y > 60 || Math.abs(x - 32) < 2 || Math.abs(y - 32) < 2) return [48, 46, 54];
      if (x % 8 === 0) return [30, 30, 36];
      return (x + y) % 26 < 4 ? [150, 180, 206] : [64, 92, 128];
    }),
    3: texture(function (x, y) {                                                          // אריחי שירותים
      if (x % 16 === 0 || y % 16 === 0) return [150, 150, 140];
      const n = (hash(x, y, 2) - 0.5) * 10;
      return y > 44 ? [54 + n, 104 + n, 82 + n] : [212 + n, 208 + n, 190 + n];
    }),
    4: texture(function (x, y) {                                                          // נירוסטה / טכנולוגיה של המטבח: לוחות עם מסגרת מודגשת וברגים
      const px = x % 32, py = y % 32;
      if (px === 0 || py === 0) return [44, 48, 54];
      if (px === 1 || py === 1) return [176, 182, 190];
      if (px >= 30 || py >= 30) return [78, 82, 88];
      if (px >= 6 && px <= 25 && py >= 6 && py <= 25) { const edge = px === 6 || py === 6 ? [70, 74, 80] : px === 25 || py === 25 ? [150, 156, 164] : null; if (edge) return edge; const n = (hash(x, y, 5) - 0.5) * 10; return [104 + n, 110 + n, 116 + n]; }
      if ((px === 3 || px === 28) && (py === 3 || py === 28)) return [200, 206, 214];
      const n = (hash(x >> 1, y, 5) - 0.5) * 14; return [128 + n, 134 + n, 140 + n];
    }),
    5: texture(function (x, y) {                                                          // לוח מחשב עם נורות, כמו קירות הטכנולוגיה בדום
      const px = x % 32, py = y % 32;
      if (px === 0 || py === 0 || px === 31 || py === 31) return [20, 22, 28];
      if (px >= 4 && px <= 27 && py >= 4 && py <= 14) return (py === 4 || px === 4) ? [10, 40, 24] : [18, 70 + ((py * 7 + px) % 3) * 14, 38];
      if (py >= 18 && py <= 27 && px % 4 > 0 && px % 4 < 3 && py % 3 > 0) { const r = hash(px >> 2, (py / 3) | 0, 8 + (x >> 5)); return r < 0.4 ? [70, 230, 100] : r < 0.6 ? [230, 60, 50] : r < 0.75 ? [236, 206, 70] : [30, 34, 44]; }
      return [34 + (hash(x, y, 4) - 0.5) * 8, 42, 58];
    }),
    wood: texture(function (x, y) {                                                       // חיפוי עץ בפנים המסעדה (קיר חיצוני ללבנים)
      if (x % 16 === 0) return [40, 22, 12];
      const grain = hash(x >> 0, (y / 9) | 0, 6) * 24 - 12, hi = y >= 22 && y <= 26;
      if (y === 28) return [50, 28, 14];
      if (hi) return [150 + grain, 98 + grain, 52 + grain];
      return y < 22 ? [112 + grain, 70 + grain, 36 + grain] : [86 + grain, 52 + grain, 28 + grain];
    }),
  };
  const FLOOR_IN = texture(function (x, y) { const n = (hash(x, y, 1) - 0.5) * 14; return (((x >> 4) + (y >> 4)) & 1) ? [198 + n, 180 + n, 150 + n] : [96 + n, 40 + n, 34 + n]; });      // רצפת חדר האוכל: אריחים בז' ואדום-חום
  const FLOOR_KIT = texture(function (x, y) { const n = (hash(x, y, 6) - 0.5) * 12, d = ((x + y) % 16 < 2 || (x - y + 64) % 16 < 2) ? 14 : 0; return [92 + n + d, 96 + n + d, 100 + n + d]; });
  const FLOOR_RR = texture(function (x, y) { const n = (hash(x, y, 3) - 0.5) * 8; return (x % 8 === 0 || y % 8 === 0) ? [120, 134, 142] : [196 + n, 208 + n, 214 + n]; });
  const FLOOR_OUT = texture(function (x, y) { const n = hash(x, y, 4) * 22; return [48 + n, 48 + n, 52 + n]; });
  const CEIL_IN = texture(function (x, y) {
    if (x % 32 < 2 || y % 32 < 2) return [110, 108, 104];
    if (x % 32 >= 8 && x % 32 < 24 && y % 32 >= 8 && y % 32 < 24) return [250, 250, 214];
    return [150, 148, 142];
  });
  const SIDEWALK = texture(function (x, y) { const n = (hash(x, y, 12) - 0.5) * 14; return (x % 32 === 0 || y % 32 === 0) ? [96 + n, 96 + n, 100 + n] : [150 + n, 148 + n, 142 + n]; });                         // מדרכה
  const GRASS = texture(function (x, y) { const n = hash(x, y, 13), m = hash(x >> 2, y >> 2, 14); return [30 + n * 26 + m * 14, 68 + n * 34 + m * 18, 26 + n * 14]; });                                      // דשא
  const PARKING = texture(function (x, y) { const n = hash(x, y, 15) * 20; return x < 2 ? [200, 200, 190] : [56 + n, 56 + n, 60 + n]; });                                                                  // חניון עם קו לבן
  const FLOORS = [FLOOR_OUT, SIDEWALK, GRASS, PARKING, FLOOR_IN, FLOOR_KIT], CEILS = [null, CEIL_IN, CEIL_IN];    // לפי FT: כביש, מדרכה, דשא, חניון, חדר אוכל, מטבח
  const SKYP = (function () {                                                             // שמיים של עיר בלילה (פנורמה קבועה כמו בדום 2): אופק אדום-כתום, צללית בניינים וחלונות דולקים
    const w = 512, h = 64, u = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = y / h, n = (hash(x >> 2, y >> 1, 11) - 0.5) * 12;
      let r = 14 + t * t * 120 + n, g = 10 + t * t * 44 + n * 0.5, b = 24 + t * 6 - t * t * 8 + n * 0.4;
      const bi = (x / 14) | 0, bh = 8 + hash(bi, 1, 5) * 24;
      if (y > h - bh) { r = 12; g = 8; b = 14; if ((x % 4) === 1 && ((y - 2) % 5) === 0 && hash(x, y, 3) < 0.4) { r = 236; g = 196; b = 84; } }
      u[y * w + x] = rgba(clamp(r | 0, 0, 255), clamp(g | 0, 0, 255), clamp(b | 0, 0, 255));
    }
    return u;
  })();

  /* ---------- ציורים של זומבים, חפצים ונשקים (זמניים) ---------- */
  /* זומבים: מלצר, שליח ושף. ציור זמני בקוד (40×60), עם הצללה ושלבי תנועה כמו בדום: הליכה 4 שלבים, תקיפה 2, כאב 1, נפילה 4.
     כל סוג מוגדר ב-ENEMY_TYPES (kind קובע את הבגדים והאביזרים). בני יחליף בציורים משלו. */
  const mulC = function (c, k) { return [clamp(c[0] * k | 0, 0, 255), clamp(c[1] * k | 0, 0, 255), clamp(c[2] * k | 0, 0, 255)]; };
  function limb(g, x0, y0, x1, y1, w, col) {                                              // גפה עבה: ריבועים לאורך קו
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const t = i / n; rc(g, col, Math.round(x0 + (x1 - x0) * t - w / 2), Math.round(y0 + (y1 - y0) * t), w, w); }
  }
  function drawZ(spec, pose) {
    const c = canvasOf(40, 60), g = c.getContext('2d'), hurt = !!pose.hurt, F = function (col) { return hurt ? [255, 255, 255] : col; };
    const skin = F(spec.skin), skinD = hurt ? [215, 215, 215] : mulC(spec.skin, 0.7), skinL = F(mulC(spec.skin, 1.2)), shirt = F(spec.shirt), shirtD = hurt ? [215, 215, 215] : mulC(spec.shirt, 0.72);
    const pants = hurt ? [225, 225, 225] : spec.pants, pantsD = hurt ? [190, 190, 190] : mulC(spec.pants, 0.65), blood = spec.blood, dark = [24, 16, 16];
    const out = function () { return dataOf(outline(c, [18, 12, 12])); };
    if (pose.die === 3) {                                                                  // גופה שטוחה
      rc(g, pants, 1, 53, 11, 6); rc(g, pantsD, 1, 57, 11, 2); rc(g, shirt, 12, 51, 17, 8); rc(g, shirtD, 12, 57, 17, 2); rc(g, skin, 29, 52, 9, 7); rc(g, skinD, 29, 57, 9, 2);
      rc(g, blood, 8, 57, 24, 3); rc(g, blood, 14, 54, 5, 3); rc(g, spec.hair || dark, 33, 52, 5, 3);
      return out();
    }
    if (pose.die === 2) {                                                                  // נופל לאחור
      rc(g, pants, 2, 46, 11, 6); rc(g, pantsD, 2, 50, 11, 2); rc(g, shirt, 12, 42, 16, 12); rc(g, shirtD, 12, 52, 16, 2); rc(g, skin, 27, 40, 10, 11); rc(g, skinD, 27, 48, 10, 3);
      rc(g, skin, 20, 34, 4, 9); rc(g, blood, 16, 46, 6, 5); rc(g, blood, 8, 54, 22, 3); rc(g, dark, 31, 43, 2, 2);
      return out();
    }
    const bob = pose.by || 0, lean = pose.lean || 0, lift = pose.lift || [0, 0], hx = pose.hx || 0, hy = pose.hy || 0, legsShort = pose.die === 1 ? 7 : 0;
    // תיק של השליח מאחורי הגוף
    if (spec.kind === 'runner') { rc(g, hurt ? [255, 255, 255] : [226, 120, 30], 24 + lean, 21 + bob, 12, 13); rc(g, hurt ? [215, 215, 215] : [160, 80, 20], 24 + lean, 31 + bob, 12, 3); }
    // רגליים
    [[14, lift[0]], [21, lift[1]]].forEach(function (L) {
      const top = 41 + bob + legsShort, bot = 59 - L[1], h = Math.max(3, bot - top);
      rc(g, pants, L[0], top, 6, h); rc(g, pantsD, L[0] + 4, top, 2, h); rc(g, hurt ? [210, 210, 210] : [28, 22, 22], L[0] - 1, bot - 3, 8, 3);
    });
    // גוף
    const ty = 22 + bob + (pose.die === 1 ? 7 : 0);
    rc(g, shirt, 12 + lean, ty, 16, 20); rc(g, shirtD, 25 + lean, ty, 3, 20); rc(g, shirtD, 12 + lean, ty + 17, 16, 3);
    if (spec.kind === 'waiter') {                                                          // אפודה שחורה ועניבת פפיון
      rc(g, hurt ? [200, 200, 200] : [30, 30, 36], 12 + lean, ty + 2, 5, 16); rc(g, hurt ? [200, 200, 200] : [30, 30, 36], 23 + lean, ty + 2, 5, 16);
      rc(g, hurt ? [220, 220, 220] : [190, 30, 30], 17 + lean, ty + 1, 6, 3); rc(g, dark, 19 + lean, ty + 1, 2, 3);
    } else if (spec.kind === 'chef') {                                                     // מעיל שף כפול כפתורים וסינר
      rc(g, hurt ? [220, 220, 220] : [196, 170, 126], 14 + lean, ty + 10, 12, 10); rc(g, blood, 16 + lean, ty + 13, 6, 4); rc(g, dark, 19 + lean, ty + 2, 2, 2); rc(g, dark, 19 + lean, ty + 6, 2, 2);
    } else { rc(g, hurt ? [220, 220, 220] : [235, 200, 40], 12 + lean, ty + 12, 16, 2); rc(g, shirtD, 19 + lean, ty, 2, 12); }   // שליח: פס זוהר וריצ'רץ'
    rc(g, blood, 14 + lean, ty + 6, 4, 6); rc(g, blood, 22 + lean, ty + 12, 3, 4);
    // ידיים
    const aL = pose.armL || [8, 44], aR = pose.armR || [32, 44];
    limb(g, 10 + lean, ty + 3, aL[0] + lean, aL[1] + bob, 4, spec.kind === 'chef' || spec.kind === 'runner' ? shirt : skin); rc(g, skin, aL[0] - 2 + lean, aL[1] + bob - 1, 5, 5);
    limb(g, 30 + lean, ty + 3, aR[0] + lean, aR[1] + bob, 4, spec.kind === 'chef' || spec.kind === 'runner' ? shirt : skin); rc(g, skin, aR[0] - 2 + lean, aR[1] + bob - 1, 5, 5);
    if (spec.kind === 'chef' && pose.cleaver) { rc(g, hurt ? [230, 230, 230] : [190, 196, 204], aR[0] - 1 + lean, aR[1] + bob - 12, 4, 11); rc(g, [80, 52, 30], aR[0] + lean, aR[1] + bob + 3, 3, 5); }
    // ראש
    const hxx = 14 + lean + hx, hyy = 8 + bob + hy + (pose.die === 1 ? 8 : 0);
    rc(g, skin, hxx, hyy, 12, 13); rc(g, skinD, hxx + 9, hyy, 3, 13); rc(g, skinL, hxx + 1, hyy + 1, 5, 2); rc(g, skinD, hxx + 2, hyy + 10, 8, 3);
    rc(g, dark, hxx + 2, hyy + 4, 3, 3); rc(g, dark, hxx + 7, hyy + 4, 3, 3);              // ארובות עיניים
    rc(g, hurt ? [200, 0, 0] : [255, 60, 40], hxx + 3, hyy + 5, 2, 2); rc(g, hurt ? [200, 0, 0] : [255, 60, 40], hxx + 8, hyy + 5, 2, 2);   // עיניים זוהרות
    if (pose.mouth) { rc(g, dark, hxx + 3, hyy + 9, 6, 4); rc(g, [230, 226, 200], hxx + 3, hyy + 9, 6, 1); rc(g, [230, 226, 200], hxx + 4, hyy + 12, 4, 1); } else rc(g, dark, hxx + 3, hyy + 10, 6, 1);
    if (spec.kind === 'chef') { rc(g, hurt ? [255, 255, 255] : [244, 244, 240], hxx - 1, hyy - 9, 14, 10); rc(g, hurt ? [255, 255, 255] : [244, 244, 240], hxx + 1, hyy - 12, 10, 4); rc(g, hurt ? [215, 215, 215] : [200, 200, 196], hxx + 9, hyy - 9, 4, 10); rc(g, hurt ? [215, 215, 215] : [180, 180, 176], hxx - 1, hyy - 1, 14, 2); }
    else if (spec.kind === 'runner') { rc(g, hurt ? [255, 255, 255] : [240, 200, 40], hxx - 1, hyy - 4, 14, 7); rc(g, hurt ? [215, 215, 215] : [190, 150, 20], hxx + 9, hyy - 4, 4, 7); rc(g, hurt ? [215, 215, 215] : [60, 60, 70], hxx - 1, hyy + 3, 14, 2); }
    else { rc(g, hurt ? [200, 200, 200] : (spec.hair || [30, 24, 20]), hxx, hyy - 1, 12, 4); rc(g, hurt ? [200, 200, 200] : (spec.hair || [30, 24, 20]), hxx, hyy + 2, 2, 4); }
    rc(g, blood, hxx + 2, hyy + 8, 2, 3); rc(g, blood, hxx + 9, hyy + 2, 2, 2);
    return out();
  }
  function zombieSet(spec) {
    const walkLift = [[0, 3], [2, 2], [3, 0], [2, 2]], armsW = [[[8, 46], [32, 40]], [[8, 44], [32, 44]], [[8, 40], [32, 46]], [[8, 44], [32, 44]]];
    return {
      walk: [0, 1, 2, 3].map(function (i) { return drawZ(spec, { lift: walkLift[i], by: i & 1, armL: armsW[i][0], armR: armsW[i][1], lean: 0, mouth: i === 1 }); }),
      attack: [drawZ(spec, { lift: [0, 0], armL: [5, 16], armR: [35, 16], lean: 1, mouth: true, cleaver: true, hy: -1 }), drawZ(spec, { lift: [0, 0], by: 1, armL: [9, 30], armR: [31, 30], lean: -1, mouth: true, cleaver: false, hy: 2 })],
      pain: drawZ(spec, { hurt: true, lift: [0, 0], armL: [4, 30], armR: [36, 30], lean: -2, hx: 1, hy: -1, mouth: true }),
      die: [drawZ(spec, { die: 0, lift: [0, 2], armL: [3, 12], armR: [37, 12], lean: 3, hx: 3, hy: -1, by: 2, mouth: true }), drawZ(spec, { die: 1, lift: [0, 0], armL: [8, 48], armR: [32, 48], lean: 1, mouth: true }), drawZ(spec, { die: 2 }), drawZ(spec, { die: 3 })],
    };
  }
  Object.keys(ENEMY_TYPES).forEach(function (k) { ENEMY_TYPES[k].spr = zombieSet(ENEMY_TYPES[k]); });

  function boxSprite(w, h, draw) { const c = canvasOf(w, h); draw(c.getContext('2d')); return dataOf(outline(c, [20, 16, 12])); }
  const SPR = {
    health: boxSprite(16, 14, function (g) { rc(g, [236, 236, 232], 1, 2, 14, 11); rc(g, [200, 20, 20], 6, 3, 4, 9); rc(g, [200, 20, 20], 3, 6, 10, 3); }),
    bull: boxSprite(16, 12, function (g) { rc(g, [90, 96, 52], 1, 3, 14, 8); rc(g, [230, 190, 60], 3, 1, 2, 4); rc(g, [230, 190, 60], 7, 1, 2, 4); rc(g, [230, 190, 60], 11, 1, 2, 4); }),
    shel: boxSprite(16, 12, function (g) { rc(g, [150, 40, 30], 1, 3, 14, 8); rc(g, [210, 170, 70], 3, 1, 3, 4); rc(g, [210, 170, 70], 9, 1, 3, 4); }),
    armor: boxSprite(16, 16, function (g) { rc(g, [50, 90, 190], 2, 2, 12, 13); rc(g, [110, 150, 235], 4, 4, 8, 4); rc(g, [30, 50, 120], 2, 11, 12, 4); }),
    gun: boxSprite(28, 10, function (g) { rc(g, [34, 34, 40], 1, 3, 26, 4); rc(g, [34, 34, 40], 7, 6, 4, 4); rc(g, [90, 66, 40], 20, 3, 6, 6); rc(g, [70, 70, 80], 12, 1, 6, 2); }),
    table: boxSprite(32, 28, function (g) {
      rc(g, [120, 80, 44], 14, 14, 4, 13); rc(g, [96, 62, 34], 9, 25, 14, 3);
      for (let x = 2; x < 30; x++) for (let y = 7; y < 15; y++) { const e = (x - 16) * (x - 16) / 196 + (y - 11) * (y - 11) / 16; if (e <= 1) rc(g, ((x >> 2) + (y >> 1)) & 1 ? [214, 40, 36] : [240, 236, 226], x, y, 1, 1); }
    }),
  };

  /* ---------- גופן קטן (3×5) וספרות גדולות (5×7) לסרגל הסטטוס ---------- */
  const F3 = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
    E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'], G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
    I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
    M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'],
    Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
    U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
    4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'],
    8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '##.'], '%': ['#.#', '..#', '.#.', '#..', '#.#'], '/': ['..#', '..#', '.#.', '#..', '#..'], ' ': ['...', '...', '...', '...', '...'],
  };
  const F5 = {
    0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'], 1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'], 2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    3: ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'], 4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'], 5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'], 7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'], 8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'], '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  };
  function text3(g, s, x, y, col) { s = String(s).toUpperCase(); g.fillStyle = col; for (let i = 0; i < s.length; i++) { const gl = F3[s[i]]; if (!gl) continue; for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) if (gl[r][q] === '#') g.fillRect(x + i * 4 + q, y + r, 1, 1); } }
  function big(g, s, xr, y, col) {                                                         // ספרות אדומות גדולות כמו בדום, מיושרות לימין ב-xr
    s = String(s); let x = xr - s.length * 12;
    for (let i = 0; i < s.length; i++) {
      const gl = F5[s[i]]; if (!gl) { x += 12; continue; }
      for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) if (gl[r][q] === '#') { g.fillStyle = '#1a0000'; g.fillRect(x + q * 2 + 1, y + r * 2 + 1, 2, 2); g.fillStyle = col; g.fillRect(x + q * 2, y + r * 2, 2, 2); }
      x += 12;
    }
  }

  /* ---------- סרגל הסטטוס (רקע מצויר פעם אחת) ---------- */
  const BAR = (function () {
    const c = canvasOf(W, STATUS_H), g = c.getContext('2d');
    rc(g, [92, 84, 72], 0, 0, W, STATUS_H);
    for (let i = 0; i < 500; i++) { const x = (hash(i, 1, 2) * W) | 0, y = (hash(i, 2, 3) * STATUS_H) | 0, v = (hash(i, 3, 4) - 0.5) * 30; rc(g, [92 + v, 84 + v, 72 + v], x, y, 1, 1); }
    rc(g, [150, 140, 120], 0, 0, W, 1); rc(g, [48, 42, 36], 0, STATUS_H - 1, W, 1);
    [47, 103, 142, 177, 232].forEach(function (x) { rc(g, [44, 38, 32], x, 1, 1, STATUS_H - 2); rc(g, [140, 130, 112], x + 1, 1, 1, STATUS_H - 2); });
    [[3, 42], [50, 51], [181, 50]].forEach(function (s) { rc(g, [60, 54, 46], s[0], 8, s[1], 21); rc(g, [30, 26, 22], s[0], 8, s[1], 1); rc(g, [30, 26, 22], s[0], 8, 1, 21); rc(g, [138, 128, 108], s[0], 28, s[1], 1); rc(g, [138, 128, 108], s[0] + s[1] - 1, 8, 1, 21); });
    rc(g, [30, 26, 22], 143, 0, 34, STATUS_H); rc(g, [64, 58, 50], 144, 1, 32, STATUS_H - 2);
    text3(g, 'AMMO', 14, 2, '#d8c89a'); text3(g, 'HEALTH', 60, 2, '#d8c89a'); text3(g, 'ARMS', 114, 2, '#d8c89a'); text3(g, 'ARMOR', 186, 2, '#d8c89a');
    return c;
  })();

  /* ---------- ציורים של עצמים בעיר (זמניים בקוד): מכוניות, ספסל, פח, מחסום, ארגז, כיסא, בר סלטים, דלפק, פנס. עץ, חבית וחפצי איסוף של דום מ-Freedoom ---------- */
  const CAR_COLORS = [[176, 36, 32], [44, 84, 160], [196, 180, 140], [90, 96, 100]];
  const CARS = CAR_COLORS.map(function (body) {
    return boxSprite(100, 34, function (g) {
      rc(g, mulC(body, 0.8), 4, 14, 92, 14); rc(g, body, 4, 12, 92, 8); rc(g, mulC(body, 1.25), 6, 12, 88, 2);
      rc(g, mulC(body, 0.7), 22, 3, 56, 11); rc(g, body, 22, 3, 56, 3);
      rc(g, [150, 190, 220], 26, 5, 22, 8); rc(g, [150, 190, 220], 52, 5, 22, 8); rc(g, [90, 120, 150], 26, 10, 22, 3); rc(g, [90, 120, 150], 52, 10, 22, 3);
      rc(g, [250, 230, 140], 90, 15, 6, 4); rc(g, [200, 40, 40], 4, 15, 5, 4); rc(g, [20, 20, 24], 14, 24, 16, 10); rc(g, [20, 20, 24], 70, 24, 16, 10); rc(g, [110, 110, 116], 19, 28, 6, 4); rc(g, [110, 110, 116], 75, 28, 6, 4);
    });
  });
  Object.assign(SPR, {
    bench: boxSprite(40, 18, function (g) { rc(g, [100, 64, 34], 2, 1, 36, 3); rc(g, [120, 78, 40], 2, 4, 36, 4); rc(g, [140, 92, 48], 2, 10, 36, 4); rc(g, [50, 50, 56], 4, 14, 3, 4); rc(g, [50, 50, 56], 33, 14, 3, 4); }),
    trash: boxSprite(14, 20, function (g) { rc(g, [84, 92, 96], 1, 3, 12, 16); rc(g, [120, 128, 132], 1, 3, 3, 16); rc(g, [60, 66, 70], 0, 1, 14, 3); }),
    barrier: boxSprite(40, 18, function (g) { rc(g, [220, 220, 214], 1, 2, 38, 12); for (let i = 0; i < 5; i++) rc(g, [210, 60, 40], 4 + i * 8, 2, 4, 12); rc(g, [80, 80, 84], 4, 14, 4, 4); rc(g, [80, 80, 84], 32, 14, 4, 4); }),
    crate: boxSprite(28, 28, function (g) { rc(g, [150, 104, 56], 1, 1, 26, 26); [[1, 1, 26, 3], [1, 24, 26, 3], [1, 1, 3, 26], [24, 1, 3, 26]].forEach(function (r) { rc(g, [110, 76, 40], r[0], r[1], r[2], r[3]); }); rc(g, [120, 84, 44], 4, 12, 20, 3); }),
    chair: boxSprite(14, 22, function (g) { rc(g, [110, 70, 38], 2, 1, 10, 10); rc(g, [130, 86, 46], 2, 11, 10, 3); rc(g, [80, 50, 28], 2, 14, 2, 7); rc(g, [80, 50, 28], 10, 14, 2, 7); }),
    salad: boxSprite(40, 28, function (g) { rc(g, [190, 196, 204], 1, 13, 38, 13); rc(g, [130, 136, 144], 1, 24, 38, 2); rc(g, [150, 200, 225], 3, 3, 34, 10); rc(g, [120, 170, 200], 3, 3, 34, 2); [[5, [106, 168, 79]], [13, [224, 102, 102]], [21, [246, 178, 107]], [29, [147, 196, 125]]].forEach(function (b) { rc(g, b[1], b[0], 10, 7, 5); }); }),
    counter: boxSprite(48, 20, function (g) { rc(g, [104, 64, 34], 0, 4, 48, 16); rc(g, [150, 100, 54], 0, 2, 48, 4); rc(g, [80, 48, 24], 0, 17, 48, 3); rc(g, [120, 78, 40], 4, 8, 18, 8); rc(g, [120, 78, 40], 26, 8, 18, 8); }),
    lamp: boxSprite(10, 56, function (g) { rc(g, [60, 62, 70], 4, 10, 3, 46); rc(g, [50, 52, 58], 1, 54, 8, 2); rc(g, [255, 236, 160], 1, 2, 8, 8); rc(g, [80, 84, 92], 0, 0, 10, 3); }),
    tree: boxSprite(40, 64, function (g) { rc(g, [84, 56, 30], 17, 38, 6, 24); rc(g, [26, 70, 30], 6, 24, 28, 14); rc(g, [34, 86, 38], 4, 4, 32, 24); rc(g, [44, 110, 48], 8, 2, 24, 16); }),
    barrel: boxSprite(14, 20, function (g) { rc(g, [70, 110, 60], 1, 2, 12, 17); rc(g, [100, 150, 84], 1, 2, 3, 17); rc(g, [50, 80, 44], 1, 7, 12, 2); }),
  });
  const EM = [255, 240, 170];                                                              // צבע "פולט אור": נשאר בהיר גם בחושך (אורות הדלפק, בר הסלטים והמסכים)
  function pixelText(g, text, cx, cy, font, col) {                                          // כיתוב בעברית בפיקסלים חדים (בלי החלקה)
    const t = canvasOf(120, 20), tg = t.getContext('2d'); tg.font = font; tg.direction = 'rtl'; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillStyle = '#000'; tg.fillText(text, 60, 10);
    const d = tg.getImageData(0, 0, 120, 20).data;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 120; x++) if (d[(y * 120 + x) * 4 + 3] > 120) rc(g, col, cx - 60 + x, cy - 10 + y, 1, 1);
  }
  function menorah(g, cx, cy, col) {                                                       // מנורה בת שבעה קנים (סמל בית"ר)
    for (let k = -6; k <= 6; k += 2) rc(g, col, cx + k, cy - 6, 1, 8);
    rc(g, col, cx - 6, cy + 2, 13, 1); rc(g, col, cx - 1, cy + 2, 3, 4); rc(g, col, cx - 4, cy + 6, 9, 2);
  }
  const CAR_MAOR = (function () {                                                          // האוטו של מאור: שחור, עם מדבקה צהובה: סמל בית"ר וכתוב "יאללה בית"ר". גודל כפול כדי שהכיתוב יהיה קריא מקרוב
    const c = canvasOf(200, 68), g = c.getContext('2d'), body = [30, 30, 36];
    g.save(); g.scale(2, 2);
    rc(g, mulC(body, 0.8), 4, 14, 92, 14); rc(g, body, 4, 12, 92, 8); rc(g, mulC(body, 1.6), 6, 12, 88, 2);
    rc(g, mulC(body, 0.7), 22, 3, 56, 11); rc(g, body, 22, 3, 56, 3);
    rc(g, [150, 190, 220], 26, 5, 22, 8); rc(g, [150, 190, 220], 52, 5, 22, 8); rc(g, [90, 120, 150], 26, 10, 22, 3); rc(g, [90, 120, 150], 52, 10, 22, 3);
    rc(g, [250, 230, 140], 90, 15, 6, 4); rc(g, [200, 40, 40], 4, 15, 5, 4); rc(g, [20, 20, 24], 14, 24, 16, 10); rc(g, [20, 20, 24], 70, 24, 16, 10); rc(g, [110, 110, 116], 19, 28, 6, 4); rc(g, [110, 110, 116], 75, 28, 6, 4);
    g.restore();
    rc(g, [250, 206, 20], 6, 36, 188, 3);                                                  // פס צהוב לאורך הדלת
    rc(g, [20, 20, 20], 78, 28, 100, 26); rc(g, [250, 206, 20], 79, 29, 98, 24);           // המדבקה: מסגרת שחורה ורקע צהוב
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) { const d = Math.hypot(x, y); if (d <= 10) rc(g, d > 8.5 ? [20, 20, 20] : [250, 206, 20], 100 + x, 41 + y, 1, 1); }   // עיגול הסמל
    menorah(g, 100, 41, [20, 20, 20]);
    pixelText(g, 'יאללה בית"ר', 144, 41, 'bold 14px Arial', [20, 20, 20]);
    return dataOf(outline(c, [20, 16, 12]));
  })();
  Object.assign(SPR, {
    salad: boxSprite(56, 30, function (g) {                                                // בר סלטים עם אורות, מכסה זכוכית וסרוכית
      rc(g, [170, 176, 184], 1, 15, 54, 14); rc(g, [110, 116, 124], 1, 27, 54, 2); rc(g, [210, 216, 222], 1, 15, 54, 1);
      rc(g, [60, 64, 72], 2, 1, 52, 3); rc(g, EM, 3, 4, 50, 2);                            // פס אור
      rc(g, [150, 200, 225], 3, 6, 50, 8); rc(g, [210, 236, 248], 3, 6, 50, 1); rc(g, [110, 160, 190], 3, 13, 50, 1);
      [[106, 168, 79], [224, 102, 102], [246, 178, 107], [147, 196, 125], [250, 235, 140], [160, 90, 160], [232, 232, 220], [210, 120, 60]].forEach(function (c, i) { rc(g, mulC(c, 0.7), 4 + i * 5, 11, 5, 5); rc(g, c, 4 + i * 5, 10, 5, 4); });
      rc(g, [200, 200, 206], 46, 4, 7, 9); rc(g, [252, 252, 252], 47, 2, 5, 3); rc(g, [150, 150, 158], 46, 12, 7, 1);   // סרוכית
    }),
    counter: boxSprite(48, 22, function (g) {                                              // דלפק עם ויטרינה מוארת: פלאפל, פיתות וסלטים
      rc(g, [104, 64, 34], 0, 12, 48, 10); rc(g, [150, 100, 54], 0, 10, 48, 3); rc(g, [80, 48, 24], 0, 19, 48, 3); rc(g, [124, 80, 42], 3, 14, 18, 5); rc(g, [124, 80, 42], 26, 14, 18, 5);
      rc(g, [190, 196, 204], 3, 0, 42, 2); rc(g, EM, 4, 2, 40, 1);                          // מסגרת ואור
      rc(g, [150, 200, 225], 3, 3, 42, 8); rc(g, [210, 236, 248], 3, 3, 42, 1);
      [[5, [150, 96, 44]], [12, [150, 96, 44]], [19, [226, 196, 140]], [26, [226, 196, 140]], [33, [106, 168, 79]], [39, [224, 102, 102]]].forEach(function (c) { rc(g, c[1], c[0], 7, 5, 4); rc(g, mulC(c[1], 1.25), c[0], 7, 5, 1); });
    }),
    counterReg: boxSprite(48, 22, function (g) {                                           // החלק עם הקופה והסרוכית
      rc(g, [104, 64, 34], 0, 12, 48, 10); rc(g, [150, 100, 54], 0, 10, 48, 3); rc(g, [80, 48, 24], 0, 19, 48, 3); rc(g, [124, 80, 42], 3, 14, 42, 5);
      rc(g, [40, 42, 48], 6, 3, 18, 8); rc(g, [20, 60, 30], 8, 4, 12, 4); rc(g, EM, 9, 5, 10, 2); rc(g, [70, 72, 80], 5, 10, 20, 2);       // קופה עם מסך מואר
      rc(g, [200, 200, 206], 30, 3, 8, 8); rc(g, [252, 252, 252], 31, 1, 6, 3); rc(g, [150, 150, 158], 30, 10, 8, 1);                        // סרוכית
      rc(g, [190, 40, 40], 40, 5, 5, 6); rc(g, EM, 41, 6, 3, 1);                          // פעמון / שלט
    }),
    fridge: boxSprite(30, 56, function (g) { rc(g, [168, 174, 182], 1, 1, 28, 54); rc(g, [205, 210, 218], 1, 1, 3, 54); rc(g, [110, 116, 124], 1, 28, 28, 2); rc(g, [60, 64, 72], 22, 8, 2, 14); rc(g, [60, 64, 72], 22, 33, 2, 14); rc(g, [120, 126, 134], 26, 1, 3, 54); }),
    stove: boxSprite(34, 30, function (g) { rc(g, [64, 66, 72], 1, 12, 32, 17); rc(g, [96, 98, 106], 1, 12, 32, 2); rc(g, [30, 30, 34], 4, 9, 9, 3); rc(g, [30, 30, 34], 21, 9, 9, 3); rc(g, [140, 144, 152], 6, 2, 22, 9); rc(g, [96, 100, 108], 6, 2, 22, 2); rc(g, [220, 120, 40], 9, 13, 3, 2); rc(g, [220, 120, 40], 22, 13, 3, 2); }),
    drawer: boxSprite(32, 28, function (g) { rc(g, [150, 156, 164], 1, 1, 30, 26); rc(g, [190, 196, 204], 1, 1, 30, 2); rc(g, [110, 116, 124], 1, 13, 30, 1); rc(g, [64, 68, 76], 11, 6, 10, 2); rc(g, [64, 68, 76], 11, 19, 10, 2); rc(g, [120, 126, 134], 1, 24, 30, 3); }),
    drawerOpen: boxSprite(32, 28, function (g) { rc(g, [150, 156, 164], 1, 1, 30, 26); rc(g, [190, 196, 204], 1, 1, 30, 2); rc(g, [60, 56, 52], 3, 3, 26, 9); rc(g, [96, 92, 86], 3, 11, 26, 3); rc(g, [190, 196, 204], 2, 13, 28, 3); rc(g, [110, 116, 124], 1, 18, 30, 1); rc(g, [64, 68, 76], 11, 21, 10, 2); }),
    jars: boxSprite(34, 20, function (g) { rc(g, [110, 76, 42], 0, 16, 34, 4); [[2, [106, 168, 79]], [10, [224, 120, 90]], [18, [222, 196, 140]], [26, [90, 150, 70]]].forEach(function (c) { rc(g, [220, 230, 236], c[0], 4, 6, 12); rc(g, c[1], c[0] + 1, 7, 4, 8); rc(g, [180, 180, 186], c[0], 2, 6, 2); }); }),
    pans: boxSprite(26, 20, function (g) { rc(g, [64, 66, 72], 2, 6, 10, 10); rc(g, [64, 66, 72], 12, 8, 12, 2); rc(g, [96, 100, 108], 3, 7, 8, 2); rc(g, [64, 66, 72], 14, 12, 8, 7); rc(g, [96, 100, 108], 15, 13, 6, 2); rc(g, [40, 40, 44], 0, 0, 26, 2); }),
    fryerFb: boxSprite(30, 30, function (g) { rc(g, [150, 156, 164], 2, 12, 26, 16); rc(g, [210, 150, 40], 6, 6, 18, 8); rc(g, [30, 30, 34], 24, 14, 4, 8); }),
    shawarmaFb: boxSprite(26, 40, function (g) { rc(g, [150, 100, 60], 7, 4, 12, 28); rc(g, [210, 150, 90], 7, 4, 4, 28); rc(g, [50, 50, 56], 3, 32, 20, 6); rc(g, [200, 70, 40], 21, 8, 4, 22); }),
  });
  const PROPDEF = {
    fridge: { fb: 'fridge', h: 0.9 }, fryer: { thing: 'chipser', fb: 'fryerFb', h: 0.5, ds: 112 }, drawer: { fb: 'drawer', h: 0.42 }, shawarma: { thing: 'shawarma', fb: 'shawarmaFb', h: 0.8, ds: 60 }, stove: { fb: 'stove', h: 0.42 }, jars: { fb: 'jars', h: 0.3 }, pans: { fb: 'pans', h: 0.3 },
    tree: { thing: 'TRE1A0', fb: 'tree', h: 1.0, ds: 110 }, barrel: { thing: 'BAR1A0', fb: 'barrel', h: 0.28, ds: 128 }, lamp: { fb: 'lamp', h: 1.1 }, bench: { fb: 'bench', h: 0.32 }, trash: { fb: 'trash', h: 0.3 },
    barrier: { fb: 'barrier', h: 0.3 }, crate: { fb: 'crate', h: 0.4 }, chair: { fb: 'chair', h: 0.32 }, salad: { fb: 'salad', h: 0.5 }, counter: { fb: 'counter', h: 0.45 }, table: { fb: 'table', h: 0.42 },
  };
  const PICK = { health: ['MEDIA0', 'health'], bull: ['CLIPA0', 'bull'], bullbox: ['AMMOA0', 'bull'], shel: ['SHELA0', 'shel'], armor: ['ARM1A0', 'armor'], shotgun: ['SHOTA0', 'gun'], chaingun: ['MGUNA0', 'gun'], ssg: ['SGN2A0', 'gun'] };

  /* ---------- מצב המשחק ---------- */
  const canvas = document.getElementById('screen'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const frame = ctx.createImageData(W, H), buf = new Uint32Array(frame.data.buffer);
  const zbuf = new Float32Array(W), camXs = new Float32Array(W), colAng = new Float32Array(W);
  for (let x = 0; x < W; x++) camXs[x] = 2 * x / W - 1;

  /* ציורי Freedoom: sprites.json (גודל והיסטים של דום), נשקים ב-assets/doom/weapons, חפצים ב-assets/doom/things */
  const SPRM = {}, IMG = {}, THING = {};
  fetch('assets/doom/sprites.json').then(function (r) { return r.json(); }).then(function (m) {
    Object.keys(m).forEach(function (name) {
      SPRM[name] = m[name]; const im = new Image();
      im.onload = function () { IMG[name] = im; if (m[name].dir === 'things') { const c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); THING[name] = dataOf(c); } };
      im.src = 'assets/doom/' + m[name].dir + '/' + name + '.png';
    });
  }).catch(function () { /* בלי ציורי דום: נשארים הציורים הזמניים */ });
  [['chipser', 'assets/buildings/chipser_row_1.png'], ['shawarma', 'assets/buildings/shawarma.png']].forEach(function (a) { const im = new Image(); im.onload = function () { const c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); THING[a[0]] = dataOf(c); }; im.src = a[1]; });
  const faceImg = new Image(); faceImg.src = 'assets/buildings/kid.png';                    // הפנים בסרגל: מאור

  let P, enemies, pickups, particles, S, flow = new Int16Array(MW * MH), flowT = 0, spawnList = [], keys = {}, mouseDown = false, locked = false, msgT = 0, flashRed = 0, flashYel = 0, lightFlash = 0, lastLine = {}, mouseNX = 0, mouseIn = false;

  function newGame() {
    P = { x: 44.5, y: 35.5, a: -Math.PI / 2, hp: 100, armor: 0, ammo: { bull: 40, shel: 8 }, max: { bull: 200, shel: 50 }, owned: { 2: true, 3: false, 4: false, 5: false }, cur: 2, seq: -1, seqT: 0, flashT: 0, alt: 0, bob: 0, moving: 0, swap: 0, dryT: 0, lowSaid: false, hasKeys: false };
    enemies = []; particles = [];
    pickups = [                                                                            // משאבים מעטים: בלי הופעה מחדש. הכי טוב במטבח, והנשקים הכבדים רחוקים
      { x: 48.5, y: 32.5, k: 'health' }, { x: 49.5, y: 35.5, k: 'bull' }, { x: 48.5, y: 37.5, k: 'armor' },
      { x: 46.5, y: 38.75, k: 'shotgun', wall: true },                                    // השוטגן על הקיר ליד הדלפק של בנימין: נפתח רק אם נקנה בפיצוצייה
      { x: 55.5, y: 5.5, k: 'ssg' },
      { x: 36.5, y: 28.5, k: 'shel' }, { x: 23.5, y: 33.5, k: 'bull' }, { x: 40.5, y: 12.5, k: 'health' }, { x: 14.5, y: 15.5, k: 'shel' }, { x: 56.5, y: 27.5, k: 'bull' }, { x: 8.5, y: 40.5, k: 'shel' },
    ];
    pickups.forEach(function (p) { p.taken = false; });
    const ki = Math.floor(Math.random() * 3);                                              // המפתחות של האוטו נמצאים באחת משלוש המגירות במטבח (אקראי בכל משחק), בשתיים האחרות מעט תחמושת או כלום
    S = { wave: 0, toSpawn: 0, spawnT: 0, brk: 4, cleared: false, kills: 0, score: 0, dead: false, time: 0, paused: true, map: false, carOpened: false, target: null, drawers: [0, 1, 2].map(function (i) { return { opened: false, content: i === ki ? 'keys' : pick(['bull', 'shel', 'empty']) }; }) };
    computeFlow(); spawnList = SPAWNLIST.filter(function (s) { return flow[Math.floor(s.y) * MW + Math.floor(s.x)] >= 0; });
    say('start');
  }

  /* ---------- הודעות וכרזות גל ---------- */
  const msgEl = document.getElementById('msg'), waveEl = document.getElementById('wave'), waveSub = document.getElementById('waveSub');
  function say(key, force) {
    const arr = LINES[key]; if (!arr) return;
    const now = performance.now(); if (!force && lastLine[key] && now - lastLine[key] < 2500) return;
    lastLine[key] = now; msgEl.textContent = pick(arr); msgEl.classList.add('on'); msgT = 2.6;
  }
  let bannerT = 0;
  function banner(title, sub, secs) { waveEl.firstChild.textContent = title; waveSub.textContent = sub || ''; waveEl.classList.add('on'); bannerT = secs; }

  /* ---------- צלילים ומוזיקה ----------
     צלילי Freedoom (assets/doom/sfx/<שם>.wav, או ogg/mp3) מנוגנים בקבצים. אם קובץ חסר, יש סינתזה קטנה בקוד. מוזיקה: ריף מסונתז בקוד (M מדליק ומכבה), או assets/doom/music.ogg אם קיים. */
  const SFX_NAMES = ['shot', 'shotgun', 'ssg', 'hurt', 'death', 'pick', 'weapon', 'zpain', 'sight1', 'sight2', 'sight3', 'groan', 'kill', 'kill2', 'kill3', 'wave', 'noway', 'door'], sfxBuf = {};
  let actx = null, musicOn = true, musicGain = null, musicStep = 0, musicNext = 0, musicBuf = null, musicSrc = null;
  function initAudio() {
    if (actx) return;
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      SFX_NAMES.forEach(function (n) {
        (function tryExt(i) {
          const ext = ['wav', 'ogg', 'mp3'][i]; if (!ext) return;
          fetch('assets/doom/sfx/' + n + '.' + ext).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return actx.decodeAudioData(b); }).then(function (buf) { sfxBuf[n] = buf; }).catch(function () { tryExt(i + 1); });
        })(0);
      });
      musicGain = actx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(actx.destination); musicNext = actx.currentTime + 0.2;
      fetch('assets/doom/music.ogg').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return actx.decodeAudioData(b); }).then(function (buf) { musicBuf = buf; }).catch(function () { /* סינתזה */ });
      setInterval(musicTick, 40);
    } catch (e) { actx = null; }
  }
  function noiseBuf(dur) { const n = (actx.sampleRate * dur) | 0, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  function sfx(kind, vol) {
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      const name = kind === 'rifle' ? 'shot' : kind === 'sight' ? 'sight' + (1 + Math.floor(Math.random() * 3)) : kind === 'kill' && Math.random() < 0.6 ? 'kill' + (2 + Math.floor(Math.random() * 2)) : kind;
      const t = actx.currentTime, out = actx.createGain(); out.gain.value = vol || 0.6; out.connect(actx.destination);
      if (sfxBuf[name]) { const s = actx.createBufferSource(); s.buffer = sfxBuf[name]; s.playbackRate.value = rand(0.96, 1.04); s.connect(out); s.start(t); return; }
      const tone = function (type, f0, f1, dur, v) { const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02); };
      if (name === 'shot' || name === 'shotgun' || name === 'ssg') tone('sawtooth', 160, 45, name === 'shot' ? 0.14 : 0.28, 0.8); else tone('square', 300, 100, 0.12, 0.3);
    } catch (e) { /* בלי אודיו */ }
  }
  const RIFF = [82.4, 82.4, 164.8, 82.4, 82.4, 196, 82.4, 185, 82.4, 82.4, 164.8, 82.4, 82.4, 220, 196, 185];
  function musicTick() {
    if (!actx || !musicOn || S.paused) { if (musicSrc && (!musicOn || S.paused)) { try { musicSrc.stop(); } catch (e) { /* ignore */ } musicSrc = null; } if (actx) musicNext = Math.max(musicNext, actx.currentTime + 0.1); return; }
    if (musicBuf) { if (!musicSrc) { musicSrc = actx.createBufferSource(); musicSrc.buffer = musicBuf; musicSrc.loop = true; musicSrc.connect(musicGain); musicSrc.start(); } return; }
    const dur = 60 / 150 / 2;
    while (musicNext < actx.currentTime + 0.25) {
      const t = musicNext, i = musicStep, o = actx.createOscillator(), g = actx.createGain(), ws = actx.createWaveShaper(), lp = actx.createBiquadFilter(), curve = new Float32Array(256);
      for (let k = 0; k < 256; k++) { const x = k / 128 - 1; curve[k] = Math.tanh(x * 6); }
      ws.curve = curve; lp.type = 'lowpass'; lp.frequency.value = 1500; o.type = 'sawtooth'; o.frequency.value = RIFF[i];
      g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.95); o.connect(g); g.connect(ws); ws.connect(lp); lp.connect(musicGain); o.start(t); o.stop(t + dur);
      if (i % 4 === 0) { const k = actx.createOscillator(), kg = actx.createGain(); k.frequency.setValueAtTime(130, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.13); kg.gain.setValueAtTime(0.9, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.14); k.connect(kg); kg.connect(musicGain); k.start(t); k.stop(t + 0.15); }
      if (i === 4 || i === 12 || i % 2 === 1) { const s = actx.createBufferSource(), sg = actx.createGain(), bp = actx.createBiquadFilter(); s.buffer = noiseBuf(0.12); bp.type = i % 2 ? 'highpass' : 'bandpass'; bp.frequency.value = i % 2 ? 6500 : 1900; sg.gain.setValueAtTime(i % 2 ? 0.1 : 0.4, t); sg.gain.exponentialRampToValueAtTime(0.001, t + (i % 2 ? 0.04 : 0.12)); s.connect(bp); bp.connect(sg); sg.connect(musicGain); s.start(t); }
      musicStep = (musicStep + 1) % 16; musicNext += dur;
    }
  }

  /* ---------- קרניים, תנועה וירי ---------- */
  function castDist(x, y, dx, dy, maxD) {                                                  // מרחק לקיר הראשון לאורך קרן (DDA)
    let mx = Math.floor(x), my = Math.floor(y); const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
    let sx, sy, sdx, sdy;
    if (dx < 0) { sx = -1; sdx = (x - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - x) * ddx; }
    if (dy < 0) { sy = -1; sdy = (y - my) * ddy; } else { sy = 1; sdy = (my + 1 - y) * ddy; }
    let d = 0;
    for (let i = 0; i < 160; i++) {
      if (sdx < sdy) { d = sdx; sdx += ddx; mx += sx; } else { d = sdy; sdy += ddy; my += sy; }
      if (d > maxD) return maxD;
      if (isOpaque(mx, my)) return d;
    }
    return maxD;
  }
  const lineClear = function (x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); return d < 0.001 || castDist(x0, y0, dx / d, dy / d, d) >= d - 0.01; };
  function blockedAt(x, y, r) {                                                            // האם עיגול ברדיוס r בנקודה חוסם בקיר או בעצם
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (!isSolid(cx, cy)) continue;
      const nx = clamp(x, cx, cx + 1), ny = clamp(y, cy, cy + 1);
      if ((x - nx) * (x - nx) + (y - ny) * (y - ny) < r * r) return true;
    }
    return false;
  }
  function moveBody(b, dx, dy, r) { if (!blockedAt(b.x + dx, b.y, r)) b.x += dx; if (!blockedAt(b.x, b.y + dy, r)) b.y += dy; }

  function fire() {
    const w = WEAPONS[P.cur]; if (!w || P.seq >= 0 || S.dead || P.swap > 0) return;
    if (P.ammo[w.ammo] < w.per) { if (P.dryT <= 0) { sfx('noway'); P.dryT = 0.5; } return; }
    P.ammo[w.ammo] -= w.per; P.seq = 0; P.seqT = w.seq[0][1] * TIC; P.flashT = 0; P.alt ^= 1; lightFlash = 0.2; sfx(w.snd, 0.75);
    for (let i = 0; i < w.pellets; i++) {
      const a = P.a + (Math.random() - 0.5) * 2 * w.spread, dx = Math.cos(a), dy = Math.sin(a), wallD = castDist(P.x, P.y, dx, dy, 60);
      let best = null, bestT = wallD;
      enemies.forEach(function (e) {
        if (e.state === 'die' || e.state === 'dead') return;
        const ex = e.x - P.x, ey = e.y - P.y, t = ex * dx + ey * dy;
        if (t <= 0 || t >= bestT) return;
        if (Math.abs(ex * dy - ey * dx) < 0.27 * (e.hm || 1)) { best = e; bestT = t; }
      });
      if (best) hit(best, w.dmg * rand(0.85, 1.2), dx, dy);
      else if (bestT < 60) particles.push({ x: P.x + dx * (wallD - 0.05), y: P.y + dy * (wallD - 0.05), z: 0.5, t: 0.25, c: [190, 180, 150] });
    }
  }
  function drop(e) {                                                                       // זומבים משאירים משאבים לעיתים רחוקות
    const r = Math.random(), k = r < 0.06 ? 'bull' : r < 0.09 ? 'shel' : r < 0.105 ? 'health' : null;
    if (k) pickups.push({ x: e.x, y: e.y, k: k, taken: false, life: 40 });
  }
  function hit(e, dmg, dx, dy) {
    e.hp -= dmg; e.pain = 0.18; e.state = 'pain'; if (Math.random() < 0.5) sfx('zpain', 0.35);
    moveBody(e, dx * Math.min(0.22, dmg * 0.012), dy * Math.min(0.22, dmg * 0.012), 0.24);        // דחיפה אחורה מהירי
    for (let i = 0; i < 4; i++) particles.push({ x: e.x - dx * 0.2, y: e.y - dy * 0.2, z: rand(0.25, 0.5), t: 0.35, c: e.type.blood, vx: rand(-1, 1), vy: rand(-1, 1) });
    if (e.hp <= 0) {
      e.state = 'die'; e.t = 0; S.kills++; S.score += e.type.score; say('kill'); sfx('kill', 0.6); drop(e);
      for (let i = 0; i < 10; i++) particles.push({ x: e.x, y: e.y, z: rand(0.2, 0.6), t: 0.55, c: e.type.blood, vx: rand(-1.6, 1.6) + dx, vy: rand(-1.6, 1.6) + dy });
    }
  }
  function hurtPlayer(dmg) {
    if (S.dead) return;
    const ab = Math.min(P.armor, Math.ceil(dmg / 3)); P.armor -= ab; P.hp -= dmg - ab; flashRed = 0.35; sfx('hurt', 0.7);
    if (P.hp <= 35 && !P.lowSaid) { P.lowSaid = true; say('low', true); } else say('hurt');
    if (P.hp <= 0) { P.hp = 0; S.dead = true; say('dead', true); sfx('death', 0.8); showOverlay('מאור נפל', 'סיימת ' + S.wave + ' גלים וחיסלת ' + S.kills + ' זומבים. לחץ R כדי לנסות שוב.'); }
  }

  /* ---------- זומבים והגלים ---------- */
  function pickSpawn() {                                                                   // רחוק מהשחקן, ולא בשדה הראייה שלו: אף אחד לא קופץ פתאום מול הפנים
    const ok = spawnList.filter(function (s) {
      const d = Math.hypot(s.x - P.x, s.y - P.y); if (d < 18) return false;
      const a = Math.atan2(s.y - P.y, s.x - P.x) - P.a, na = Math.atan2(Math.sin(a), Math.cos(a));
      return !(Math.abs(na) < 0.9 && lineClear(P.x, P.y, s.x, s.y));
    });
    if (ok.length) return pick(ok);
    let far = spawnList[0]; spawnList.forEach(function (s) { if (Math.hypot(s.x - P.x, s.y - P.y) > Math.hypot(far.x - P.x, far.y - P.y)) far = s; }); return far;
  }
  function spawnEnemy(typeKey, boss) {
    const sp = pickSpawn(), w = S.wave, r = Math.random();
    const key = typeKey || (w >= 3 && r < Math.min(0.3, 0.05 * w) ? 'tank' : w >= 2 && r < 0.3 + Math.min(0.2, 0.05 * w) ? 'runner' : 'walker'), tp = ENEMY_TYPES[key];
    enemies.push({ x: sp.x + rand(-0.3, 0.3), y: sp.y + rand(-0.3, 0.3), type: tp, key: key, hp: tp.hp * (1 + 0.09 * w) * (boss ? 4 : 1), hm: boss ? 1.2 : 1, state: 'walk', t: 0, atkT: 0.4, pain: 0, anim: Math.random() * 4, spd: rand(0.9, 1.1) * Math.min(1.45, 1 + 0.04 * w), groan: rand(1, 5), boss: !!boss });
  }
  function startWave(n) {
    S.wave = n; S.toSpawn = 10 + 6 * n; S.spawnT = 1.2; S.cleared = false;
    banner('גל ' + n, 'זומבים: ' + S.toSpawn + (n % 5 === 0 ? ' ובוס!' : ''), 3.4); sfx('wave', 0.6); say('wave', true);
    if (n % 5 === 0) spawnEnemy('tank', true);
  }
  function waveLoot() {                                                                    // בסוף כל גל: פריט אחד בלבד, קרוב למסעדה
    for (let tries = 0; tries < 40; tries++) {
      const x = 44.5 + rand(-11, 11), y = 34.5 + rand(-9, 9);
      if (!isSolid(Math.floor(x), Math.floor(y))) { const r = Math.random(); pickups.push({ x: x, y: y, k: r < 0.5 ? 'bull' : r < 0.8 ? 'shel' : 'health', taken: false, life: 120 }); return; }
    }
  }
  function computeFlow() {                                                                 // מרחק (בתאים) מהשחקן לכל תא פנוי: כך הזומבים מוצאים דרך סביב קירות ועצמים
    flow.fill(-1); const q = [], px = Math.floor(P.x), py = Math.floor(P.y); flow[py * MW + px] = 0; q.push(px, py);
    for (let i = 0; i < q.length; i += 2) {
      const x = q[i], y = q[i + 1], d = flow[y * MW + x];
      for (let k = 0; k < 4; k++) { const nx = x + (k === 0) - (k === 1), ny = y + (k === 2) - (k === 3); if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || isSolid(nx, ny) || flow[ny * MW + nx] >= 0) continue; flow[ny * MW + nx] = d + 1; q.push(nx, ny); }
    }
  }
  function updateEnemy(e, dt) {
    e.anim += dt * (e.key === 'runner' ? 8 : 5);
    if (e.state === 'die') { e.t += dt; if (e.t > 0.8) e.state = 'dead'; return; }
    if (e.state === 'dead') return;
    if (e.pain > 0) { e.pain -= dt; if (e.pain <= 0) e.state = 'walk'; return; }
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy);
    if (d < 0.75 * (e.hm || 1)) {                                                          // תקיפה בטווח קרוב
      e.state = 'attack'; e.atkT -= dt;
      if (e.atkT <= 0) { e.atkT = 0.9; hurtPlayer(e.type.dmg * rand(0.8, 1.2) * (e.boss ? 1.5 : 1)); }
      return;
    }
    e.state = 'walk';
    e.groan -= dt; if (e.groan <= 0 && d < 12) { sfx(Math.random() < 0.5 ? 'groan' : 'sight', 0.35); e.groan = rand(4, 9); }
    let tx = P.x, ty = P.y;
    if (!lineClear(e.x, e.y, P.x, P.y)) {
      const cx = Math.floor(e.x), cy = Math.floor(e.y); let bd = flow[cy * MW + cx] < 0 ? 9999 : flow[cy * MW + cx], bx = cx, by = cy;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue; const nx = cx + ox, ny = cy + oy; if (isSolid(nx, ny)) continue;
        if (ox && oy && (isSolid(cx + ox, cy) || isSolid(cx, cy + oy))) continue;
        const v = flow[ny * MW + nx]; if (v >= 0 && v < bd) { bd = v; bx = nx; by = ny; }
      }
      tx = bx + 0.5; ty = by + 0.5;
    }
    const mx = tx - e.x, my = ty - e.y, md = Math.hypot(mx, my) || 1, sp = e.type.speed * e.spd * dt;
    moveBody(e, mx / md * sp, my / md * sp, 0.24);
    enemies.forEach(function (o) { if (o === e || o.state === 'die' || o.state === 'dead') return; const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od < 0.4 && od > 0.001) moveBody(e, ox / od * dt * 0.8, oy / od * dt * 0.8, 0.24); });
  }

  /* ---------- עדכון ---------- */
  function setWeapon(n) { if (!WEAPONS[n] || !P.owned[n] || P.cur === n) return; P.cur = n; P.seq = -1; P.swap = 0.25; sfx('weapon', 0.3); }
  function cycleWeapon(dir) { const order = [2, 3, 4, 5].filter(function (n) { return P.owned[n]; }); let i = order.indexOf(P.cur); i = (i + dir + order.length) % order.length; setWeapon(order[i]); }
  function give(p) {                                                                       // איסוף. מחזיר false אם אין צורך או שהחפץ נעול
    const k = p.k;
    if (k === 'health') { if (P.hp >= 100) return false; P.hp = Math.min(100, P.hp + 20); say('health'); P.lowSaid = false; }
    else if (k === 'bull') { if (P.ammo.bull >= P.max.bull) return false; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 10); say('ammo'); }
    else if (k === 'shel') { if (P.ammo.shel >= P.max.shel) return false; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 4); say('shells'); }
    else if (k === 'armor') { if (P.armor >= 100) return false; P.armor = Math.min(100, P.armor + 25); say('armor'); }
    else if (k === 'shotgun') { if (!HAS_SHOTGUN) { say('locked'); return false; } P.owned[3] = true; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 4); setWeapon(3); say('gun', true); }
    else if (k === 'chaingun') { P.owned[4] = true; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 20); setWeapon(4); say('gun', true); }
    else if (k === 'ssg') { P.owned[5] = true; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 4); setWeapon(5); say('gun', true); }
    return true;
  }
  /* ---------- אינטראקציה (E): מגירות במטבח והרכב של מאור. בלי מפתחות הרכב נעול ---------- */
  const hintEl = document.getElementById('hint');
  function findTarget() {
    let best = null, bd = 99;
    PROPS.forEach(function (p) {
      if (p.kind !== 'drawer' && !p.maor) return;
      const dx = p.x - P.x, dy = p.y - P.y, d = Math.hypot(dx, dy); if (d > (p.maor ? 2.3 : 1.35)) return;
      const a = Math.atan2(dy, dx) - P.a, na = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(na) > 0.8 && d > 0.7) return;
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  function updateHint() {
    S.target = findTarget(); const p = S.target; let t = '';
    if (p) { if (p.maor) t = S.carOpened ? '' : (P.hasKeys ? 'E: לפתוח את הרכב של מאור' : 'E: הרכב נעול'); else t = S.drawers[p.id].opened ? '' : 'E: לחפש במגירה'; }
    hintEl.textContent = t; hintEl.classList.toggle('on', !!t);
  }
  function useTarget() {
    const p = S.target; if (!p || S.dead || S.paused) return;
    if (p.maor) {
      if (S.carOpened) return;
      if (!P.hasKeys) { say('carlocked', true); sfx('noway', 0.5); return; }
      S.carOpened = true; P.owned[4] = true; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 40); setWeapon(4); say('m16', true); sfx('weapon', 0.6); return;
    }
    const d = S.drawers[p.id]; if (d.opened) return;
    d.opened = true; sfx('door', 0.5);
    if (d.content === 'keys') { P.hasKeys = true; say('keys', true); }
    else if (d.content === 'bull') { P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 8); say('ammo'); }
    else if (d.content === 'shel') { P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 3); say('shells'); }
    else say('empty', true);
  }
  function update(dt) {
    S.time += dt;
    if (Math.random() < 0.02) kf = 0.4 + Math.random() * 0.3; else kf = Math.min(1, kf + dt * 3);                           // מהבהוב הפלורסנט במטבח
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.classList.remove('on'); }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) waveEl.classList.remove('on'); }
    flashRed = Math.max(0, flashRed - dt); flashYel = Math.max(0, flashYel - dt); lightFlash = Math.max(0, lightFlash - dt); P.dryT = Math.max(0, P.dryT - dt); P.swap = Math.max(0, P.swap - dt);
    const w = WEAPONS[P.cur]; updateHint();
    if (P.seq >= 0) { P.seqT -= dt; P.flashT += dt; while (P.seq >= 0 && P.seqT <= 0) { P.seq++; if (P.seq >= w.seq.length) P.seq = -1; else P.seqT += w.seq[P.seq][1] * TIC; } }
    if (!S.dead) {
      const run = keys.ShiftLeft || keys.ShiftRight ? 1.6 : 1, sp = 3.2 * run * dt;
      let fx = 0, fy = 0;
      if (keys.KeyW || keys.ArrowUp) { fx += Math.cos(P.a); fy += Math.sin(P.a); }
      if (keys.KeyS || keys.ArrowDown) { fx -= Math.cos(P.a); fy -= Math.sin(P.a); }
      if (keys.KeyD) { fx -= Math.sin(P.a); fy += Math.cos(P.a); }
      if (keys.KeyA) { fx += Math.sin(P.a); fy -= Math.cos(P.a); }
      const fl = Math.hypot(fx, fy);
      if (fl > 0) { moveBody(P, fx / fl * sp, fy / fl * sp, 0.25); P.moving = Math.min(1, P.moving + dt * 6); P.bob += dt * 9 * run; } else P.moving = Math.max(0, P.moving - dt * 6);
      if (keys.ArrowLeft) P.a -= 2.4 * dt; if (keys.ArrowRight) P.a += 2.4 * dt;
      if (!locked && mouseIn) { const m = Math.abs(mouseNX); if (m > 0.15) P.a += Math.sign(mouseNX) * Math.pow((m - 0.15) / 0.85, 1.4) * 2.8 * dt; }      // בלי נעילת עכבר: מזיזים את העכבר ימינה ושמאלה על המסך
      if (mouseDown && w.auto) fire();
      pickups.forEach(function (p) {
        if (p.taken || Math.hypot(p.x - P.x, p.y - P.y) > (p.wall ? 0.75 : 0.55)) return;
        if (p.wall && !HAS_SHOTGUN) { if (!p.said) { say('locked', true); sfx('noway', 0.4); p.said = true; } return; }
        if (!give(p)) return;
        p.taken = true; flashYel = 0.2; sfx(PICK[p.k][1] === 'gun' ? 'weapon' : 'pick', 0.5);
      });
      pickups.forEach(function (p) { if (p.life !== undefined && !p.taken && (p.life -= dt) <= 0) p.taken = true; });
    }
    // גלים: בתחילת המשחק ובין גלים יש הפסקה, ואז גל חדש. כל גל גדול וחזק יותר
    const alive = enemies.filter(function (e) { return e.state !== 'die' && e.state !== 'dead'; }).length;
    if (!S.dead) {
      if (S.toSpawn > 0) { if (alive < Math.min(30, 8 + S.wave * 3)) { S.spawnT -= dt; if (S.spawnT <= 0) { spawnEnemy(); S.toSpawn--; S.spawnT = Math.max(0.28, 1.25 - S.wave * 0.07); } } }
      else if (S.wave > 0 && alive === 0 && !S.cleared) { S.cleared = true; S.brk = 7; banner('גל ' + S.wave + ' נוקה', 'מתכוננים לגל הבא', 3.5); waveLoot(); say('clear'); }
      if (S.cleared || S.wave === 0) { S.brk -= dt; if (S.brk <= 0) startWave(S.wave + 1); }
    }
    flowT -= dt; if (flowT <= 0) { computeFlow(); flowT = 0.25; }
    enemies.forEach(function (e) { updateEnemy(e, dt); });
    if (enemies.length > 80) enemies = enemies.filter(function (e) { return e.state !== 'dead'; }).concat(enemies.filter(function (e) { return e.state === 'dead'; }).slice(-20));
    particles.forEach(function (p) { p.t -= dt; if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; p.z -= dt * 0.3; } });
    particles = particles.filter(function (p) { return p.t > 0; });
  }

  /* ---------- ציור ---------- */
  function shade(c, f) { const r = (c & 255) * f, g = ((c >> 8) & 255) * f, b = ((c >> 16) & 255) * f; return (0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)) >>> 0; }
  const lightAt = function (d, boost, base) { return clamp(Math.round(clamp(base * (1.05 - d * 0.06), 0.08, 1.15) * 16) / 16 + boost, 0.08, 1); };      // תאורה יורדת עם המרחק, בשלבים כמו בדום

  function render3D() {
    const dirX = Math.cos(P.a), dirY = Math.sin(P.a), plX = -Math.sin(P.a) * PLANE, plY = Math.cos(P.a) * PLANE, boost = lightFlash * 1.3;
    for (let x = 0; x < W; x++) colAng[x] = Math.atan2(dirY + plY * camXs[x], dirX + plX * camXs[x]);
    // רצפה ותקרה (ובחוץ: שמיים קבועים)
    for (let y = HORIZON; y < VH; y++) {
      const rowD = SCALE * EYE / (y - HORIZON + 0.5), yc = VH - 1 - y, skyY = Math.min(63, (yc * 64 / HORIZON) | 0);
      for (let x = 0; x < W; x++) {
        const rx = dirX + plX * camXs[x], ry = dirY + plY * camXs[x], fx = P.x + rowD * rx, fy = P.y + rowD * ry, cx = Math.floor(fx), cy = Math.floor(fy);
        const tx = ((fx - cx) * 64) & 63, ty = ((fy - cy) * 64) & 63, inb = cx >= 0 && cy >= 0 && cx < MW && cy < MH, reg = inb ? REGION[cy * MW + cx] : 0, lf = lightAt(rowD, boost, cellLight(cx, cy));
        buf[y * W + x] = shade(FLOORS[inb ? FT[cy * MW + cx] : 0][ty * 64 + tx], lf);
        buf[yc * W + x] = reg === 0 ? SKYP[skyY * 512 + ((((colAng[x] / 6.2832) + 1) * 512) | 0) % 512] : shade(CEILS[reg][ty * 64 + tx], lf * 0.9);
      }
    }
    // קירות
    for (let x = 0; x < W; x++) {
      const rdx = dirX + plX * camXs[x], rdy = dirY + plY * camXs[x];
      let mx = Math.floor(P.x), my = Math.floor(P.y); const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9));
      let sx, sy, sdx, sdy, side = 0, v = 0;
      if (rdx < 0) { sx = -1; sdx = (P.x - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - P.x) * ddx; }
      if (rdy < 0) { sy = -1; sdy = (P.y - my) * ddy; } else { sy = 1; sdy = (my + 1 - P.y) * ddy; }
      for (let i = 0; i < 160 && !v; i++) { if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; } const c = cellAt(mx, my); if (c >= 1 && c <= 5) v = c; }
      const dist = Math.max(0.05, side === 0 ? sdx - ddx : sdy - ddy); zbuf[x] = dist;
      const pcx = side === 0 ? mx - sx : mx, pcy = side === 1 ? my - sy : my;                  // התא שממנו הקרן הגיעה: קובע תאורה, ואם זה בפנים המסעדה: חיפוי עץ במקום לבנים
      let wx = side === 0 ? P.y + dist * rdy : P.x + dist * rdx; wx -= Math.floor(wx);
      let tx = (wx * 64) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 63 - tx;
      const lh = SCALE * WALL_H / dist, top = HORIZON - lh * (WALL_H - EYE) / WALL_H, tex = v === 1 && insideBuilding(pcx, pcy) ? TEX.wood : (TEX[v] || TEX[1]), lf = lightAt(dist, boost, cellLight(pcx, pcy)) * (side ? 0.78 : 1);
      const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(VH - 1, Math.floor(top + lh)), stepT = 64 / lh; let tp = (y0 - top) * stepT;
      for (let y = y0; y <= y1; y++, tp += stepT) buf[y * W + x] = shade(tex[(tp & 63) * 64 + tx], lf);
    }
    // ציורים (עצמים, חפצי איסוף, זומבים, חלקיקים): מהרחוק לקרוב
    const items = [];
    PROPS.forEach(function (p) {
      const dx = p.x - P.x, dy = p.y - P.y; if (dx * dx + dy * dy > 1600) return;
      const d = PROPDEF[p.kind]; let spr, h;
      if (p.kind === 'car') { spr = p.maor ? CAR_MAOR : CARS[p.v]; h = 0.5; }
      else if (p.kind === 'drawer') { spr = S.drawers[p.id].opened ? SPR.drawerOpen : SPR.drawer; h = d.h; }
      else if (p.kind === 'counter' && p.v === 1) { spr = SPR.counterReg; h = d.h; }
      else { const t = d.thing && THING[d.thing]; if (t) { spr = t; h = t.h / d.ds * (p.kind === 'tree' ? 1.15 : 1); } else { spr = SPR[d.fb]; h = d.h; } if (d.ds && d.h && d.thing === 'chipser') h = d.h; }
      items.push({ x: p.x, y: p.y, spr: spr, h: h, lift: p.lift || 0 });
    });
    pickups.forEach(function (p) {
      if (p.taken) return; const d = PICK[p.k], t = THING[d[0]], locked = p.wall && !HAS_SHOTGUN;
      items.push({ x: p.x, y: p.y, spr: t || SPR[d[1]], h: t ? t.h / 128 * 1.7 : 0.2, bob: p.wall ? 0 : Math.sin(S.time * 3 + p.x) * 0.02, lift: p.wall ? 0.38 : 0, dim: locked ? 0.4 : 1 });
    });
    enemies.forEach(function (e) {
      const sp = e.type.spr; let s;
      if (e.state === 'die') s = sp.die[Math.min(3, Math.floor(e.t / 0.2))]; else if (e.state === 'dead') s = sp.die[3];
      else if (e.state === 'pain') s = sp.pain; else if (e.state === 'attack') s = sp.attack[Math.floor(e.anim) & 1]; else s = sp.walk[Math.floor(e.anim) & 3];
      items.push({ x: e.x, y: e.y, spr: s, h: e.type.h * (e.hm || 1), dim: e.state === 'dead' || (e.state === 'die' && e.t > 0.6) ? 0.8 : 1 });
    });
    particles.forEach(function (p) { items.push({ x: p.x, y: p.y, dot: p.c, h: 0.03, lift: p.z }); });
    items.forEach(function (it) { it.d = (it.x - P.x) * (it.x - P.x) + (it.y - P.y) * (it.y - P.y); });
    items.sort(function (a, b) { return b.d - a.d; });
    const invDet = 1 / (plX * dirY - dirX * plY);
    items.forEach(function (it) {
      const sx = it.x - P.x, sy = it.y - P.y, tX = invDet * (dirY * sx - dirX * sy), tY = invDet * (-plY * sx + plX * sy);
      if (tY < 0.15) return;
      const scrX = Math.floor(W / 2 * (1 + tX / tY)), sh = SCALE * it.h / tY, floorY = HORIZON + SCALE * EYE / tY - (it.bob || 0) * SCALE / tY, top = floorY - sh - (it.lift || 0) * SCALE / tY;
      const lf = lightAt(tY, boost, cellLight(Math.floor(it.x), Math.floor(it.y))) * (it.dim || 1);
      if (it.dot) {                                                                        // חלקיק: ריבוע קטן
        const r = Math.max(1, sh * 0.5 | 0), cx = scrX, cy = Math.floor(top + sh / 2), col = rgba(it.dot[0] * lf | 0, it.dot[1] * lf | 0, it.dot[2] * lf | 0);
        for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) if (xx >= 0 && xx < W && yy >= 0 && yy < VH && tY < zbuf[xx]) buf[yy * W + xx] = col;
        return;
      }
      const spr = it.spr, sw = sh * spr.w / spr.h, xl = Math.floor(scrX - sw / 2), xr = Math.floor(scrX + sw / 2);
      for (let x = Math.max(0, xl); x <= Math.min(W - 1, xr); x++) {
        if (tY >= zbuf[x]) continue;
        const tx = Math.min(spr.w - 1, Math.floor((x - xl) / sw * spr.w)), y0 = Math.max(0, Math.floor(top)), y1 = Math.min(VH - 1, Math.floor(top + sh));
        for (let y = y0; y <= y1; y++) { const ty = Math.min(spr.h - 1, Math.floor((y - top) / sh * spr.h)), c = spr.data[ty * spr.w + tx]; if ((c >>> 24) < 128) continue; buf[y * W + x] = (c & 0xffffff) === 0xaaf0ff ? c : shade(c, lf); }
      }
    });
    // צבעי פלטה כמו בדום: קצת פחות רווי ומעט שלבי צבע, כך שהכול נראה "מחומם" ומחוספס כמו המקור
    for (let i = 0; i < W * VH; i++) {
      const c = buf[i], r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, l = (r * 3 + g * 6 + b) / 10;
      buf[i] = (0xff000000 | (((((b * 0.9 + l * 0.1) | 0)) & 0xf8) << 16) | (((((g * 0.9 + l * 0.1) | 0)) & 0xf8) << 8) | ((((r * 0.92 + l * 0.08) | 0)) & 0xf8)) >>> 0;
    }
  }

  function drawHud() {
    ctx.drawImage(BAR, 0, VH);
    const g = ctx, w = WEAPONS[P.cur], left = enemies.filter(function (e) { return e.state !== 'die' && e.state !== 'dead'; }).length + S.toSpawn;
    g.save(); g.translate(0, VH);
    big(g, P.ammo[w.ammo], 44, 9, '#d02010'); big(g, Math.ceil(P.hp) + '%', 102, 9, P.hp > 35 ? '#d02010' : '#ff5020'); big(g, Math.ceil(P.armor) + '%', 230, 9, '#d02010');
    [2, 3, 4, 5].forEach(function (n, i) { text3(g, String(n), 110 + i * 8, 12, P.owned[n] ? (P.cur === n ? '#fff0a0' : '#e8c040') : '#6a6050'); });
    text3(g, 'WAVE ' + Math.max(1, S.wave), 238, 3, '#d8c89a'); text3(g, 'LEFT ' + left, 238, 10, '#d8c89a');
    if (P.hasKeys) { rc(g, [240, 200, 40], 292, 4, 6, 6); rc(g, [20, 16, 8], 294, 6, 2, 2); rc(g, [240, 200, 40], 298, 6, 12, 2); rc(g, [240, 200, 40], 305, 8, 2, 3); rc(g, [240, 200, 40], 309, 8, 2, 2); }       // מפתחות האוטו (כמו מפתח צבעוני בדום)
    text3(g, 'BULL ' + P.ammo.bull + '/' + P.max.bull, 238, 17, '#c8b888'); text3(g, 'SHEL ' + P.ammo.shel + '/' + P.max.shel, 238, 24, '#c8b888');
    // פנים: מאור, מאדים ככל שהבריאות יורדת
    const fx = 144, fy = 1, fs = 32;
    g.save(); g.beginPath(); g.rect(fx, fy, fs, STATUS_H - 2); g.clip();
    if (faceImg.complete && faceImg.naturalWidth) {
      const tmp = canvasOf(fs, fs), tg = tmp.getContext('2d'); tg.imageSmoothingEnabled = false; tg.drawImage(faceImg, 0, 0, 48, 48, 0, 0, fs, fs);
      tg.globalCompositeOperation = 'source-atop'; const red = (1 - P.hp / 100) * 0.55 + (flashRed > 0 ? 0.3 : 0); tg.fillStyle = 'rgba(190,0,0,' + red + ')'; tg.fillRect(0, 0, fs, fs);
      if (S.dead) { tg.fillStyle = 'rgba(0,0,0,0.6)'; tg.fillRect(0, 0, fs, fs); }
      g.drawImage(tmp, fx, fy);
    } else { rc(g, [214, 168, 128], fx + 6, fy + 4, 20, 22); }
    g.restore(); g.restore();
  }

  /* מפה מלמעלה (Tab), כמו האוטומאפ של דום: קירות באדום, עצמים בחום, חפצים בתכלת, זומבים באדום בוהק, השחקן בצהוב */
  function drawAutomap() {
    const sc = 3, ox = Math.round((W - MW * sc) / 2), oy = Math.round((VH - MH * sc) / 2), g = ctx;
    g.fillStyle = 'rgba(0,0,0,0.88)'; g.fillRect(0, 0, W, VH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = GRID[y * MW + x], f = FT[y * MW + x];
      if (v >= 1 && v <= 5) { g.fillStyle = v === 2 ? '#4a9ad0' : v >= 4 ? '#a0a0a8' : '#b02020'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (v === 9) { g.fillStyle = '#8a5a28'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (f === 2) { g.fillStyle = '#10200c'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (f === 0) { g.fillStyle = '#16161a'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
    }
    pickups.forEach(function (p) { if (p.taken) return; g.fillStyle = '#40e0e0'; g.fillRect(ox + p.x * sc - 1, oy + p.y * sc - 1, 3, 3); });
    enemies.forEach(function (e) { if (e.state === 'die' || e.state === 'dead') return; g.fillStyle = '#ff3020'; g.fillRect(ox + e.x * sc - 1, oy + e.y * sc - 1, 3, 3); });
    const px = ox + P.x * sc, py = oy + P.y * sc, c = Math.cos(P.a), s = Math.sin(P.a);
    g.fillStyle = '#ffe040'; g.beginPath(); g.moveTo(px + c * 5, py + s * 5); g.lineTo(px - c * 3 - s * 3, py - s * 3 + c * 3); g.lineTo(px - c * 3 + s * 3, py - s * 3 - c * 3); g.closePath(); g.fill();
    text3(g, 'MAP', 4, 4, '#ffe040');
  }

  /* הנשק בגוף ראשון בדיוק כמו בדום: המיקום לפי ההיסטים של הציור (x = 1 − left, y = 15.5 − top), נדנוד הליכה, הבזק מעל, והעלאה בהחלפת נשק */
  function drawWeapon() {
    const w = WEAPONS[P.cur]; let name = P.seq >= 0 ? w.seq[P.seq][0] : w.ready; if (w.alt) name = w.alt[P.alt];
    const m = SPRM[name], im = IMG[name]; if (!m || !im) return;
    const bx = Math.cos(P.bob * 0.5) * 7 * P.moving, by = Math.abs(Math.sin(P.bob * 0.5)) * 7 * P.moving, raise = P.swap > 0 ? (P.swap / 0.25) * 110 : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VH); ctx.clip();
    ctx.filter = 'brightness(' + (0.55 + 0.45 * Math.min(1, cellLight(Math.floor(P.x), Math.floor(P.y)) + lightFlash * 2)).toFixed(2) + ')';     // הנשק מוחשך באזורים חשוכים
    ctx.drawImage(im, Math.round(1 - m.left + bx), Math.round(15.5 - m.top + by + raise)); ctx.filter = 'none';
    if (P.seq >= 0 && w.flash) {                                                           // הבזק: ציור נפרד, תמיד בהיר
      let t = P.flashT / TIC, fn = null;
      if (w.altFlash) { if (t < 5) fn = w.altFlash[P.alt]; } else for (let i = 0; i < w.flash.length; i++) { if (t < w.flash[i][1]) { fn = w.flash[i][0]; break; } t -= w.flash[i][1]; }
      const fm = fn && SPRM[fn], fi = fn && IMG[fn]; if (fm && fi) ctx.drawImage(fi, Math.round(1 - fm.left + bx), Math.round(15.5 - fm.top + by));
    }
    ctx.restore();
  }
  function draw() {
    render3D(); ctx.putImageData(frame, 0, 0);
    drawWeapon();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VH); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(W / 2 - 1, HORIZON - 1, 2, 2);          // כוונת קטנה
    if (flashRed > 0) { ctx.fillStyle = 'rgba(200,0,0,' + Math.min(0.5, flashRed * 1.4) + ')'; ctx.fillRect(0, 0, W, VH); }
    if (flashYel > 0) { ctx.fillStyle = 'rgba(230,200,60,' + flashYel * 0.7 + ')'; ctx.fillRect(0, 0, W, VH); }
    ctx.restore(); if (S.map) drawAutomap(); drawHud();
  }

  /* ---------- קלט ובקרה ---------- */
  const overlay = document.getElementById('overlay'), ovTitle = document.getElementById('ovTitle'), ovText = document.getElementById('ovText');
  function showOverlay(t, tx) { ovTitle.textContent = t; ovText.textContent = tx; overlay.classList.remove('hide'); S.paused = true; if (document.exitPointerLock) document.exitPointerLock(); }
  function hideOverlay() { overlay.classList.add('hide'); S.paused = false; lastT = performance.now(); initAudio(); }
  overlay.addEventListener('click', function () { if (S.dead) { newGame(); } hideOverlay(); canvas.requestPointerLock && canvas.requestPointerLock(); });
  canvas.addEventListener('click', function () { if (!S.paused && !locked && canvas.requestPointerLock) canvas.requestPointerLock(); });
  document.addEventListener('pointerlockchange', function () { locked = document.pointerLockElement === canvas; if (!locked && !S.dead && !S.paused) showOverlay('הפסקה', 'לחץ כדי להמשיך.'); });
  document.addEventListener('mousemove', function (e) { if (locked && !S.paused) P.a += e.movementX * 0.0026; });
  canvas.addEventListener('mousemove', function (e) { const r = canvas.getBoundingClientRect(); mouseNX = ((e.clientX - r.left) / r.width) * 2 - 1; mouseIn = true; });
  canvas.addEventListener('mouseleave', function () { mouseIn = false; });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); if (!S.paused) cycleWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  canvas.addEventListener('mousedown', function (e) { if (e.button === 0) { mouseDown = true; if (!S.paused) fire(); } });
  document.addEventListener('mouseup', function (e) { if (e.button === 0) mouseDown = false; });
  document.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.code === 'Space' || e.code === 'ControlLeft') { if (!S.paused) fire(); }
    const m = /^Digit([1-9])$/.exec(e.code); if (m) setWeapon(+m[1]);
    if (e.code === 'Tab') { e.preventDefault(); S.map = !S.map; }
    if (e.code === 'KeyM') musicOn = !musicOn;
    if (e.code === 'KeyE') useTarget();
    if (e.code === 'KeyR') { newGame(); hideOverlay(); }
  });
  document.addEventListener('keyup', function (e) { keys[e.code] = false; });

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!S.paused) update(dt);
    draw(); requestAnimationFrame(loop);
  }
  /* גלריית הזומבים לבדיקה: doom.html?gallery מציגה את כל השלבים של כל סוג, עם הליכה מונפשת */
  function startGallery() {
    document.getElementById('stage').style.display = 'none';
    const gc = canvasOf(560, 250); gc.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(100vw,224vh);image-rendering:pixelated;background:#2a241c'; document.body.appendChild(gc);
    const g = gc.getContext('2d'); g.imageSmoothingEnabled = false; const keys2 = Object.keys(ENEMY_TYPES);
    (function gl(now) {
      rc(g, [42, 36, 28], 0, 0, 560, 250);
      keys2.forEach(function (k, r) {
        const sp = ENEMY_TYPES[k].spr, y = 6 + r * 80; let x = 4;
        text3(g, k + ' ' + ENEMY_TYPES[k].kind, 4, y, '#d8c89a');
        g.drawImage(sp.walk[Math.floor(now / 160) & 3].canvas, x, y + 12); x += 50;
        sp.walk.concat(sp.attack, [sp.pain], sp.die).forEach(function (s) { g.drawImage(s.canvas, x, y + 12); x += 42; });
      });
      requestAnimationFrame(gl);
    })(0);
  }
  if (/[?&]gallery/.test(location.search)) { startGallery(); return; }
  newGame();
  window.DOOM = { get P() { return P; }, get S() { return S; }, get enemies() { return enemies; }, get pickups() { return pickups; }, spawnEnemy: spawnEnemy, startWave: startWave, fire: fire, update: update, draw: draw, hideOverlay: hideOverlay, HAS_SHOTGUN: HAS_SHOTGUN, PROPS: PROPS, GRID: GRID };
  requestAnimationFrame(loop);
})();
