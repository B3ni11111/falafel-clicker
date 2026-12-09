/* ============================================================
   דום: המסעדה. משחק עצמאי בסגנון דום, בלי ספריות (כמו Doom: קסטינג קירות, רצפה ותקרה עם טקסטורה, ציורי פיקסלים).
   רזולוציה 320×200 כמו המקור: 168 שורות לתצוגה ו-32 לסרגל הסטטוס בתחתית.
   מפה גדולה של עיר בלילה: המסעדה קטנה במרכז-דרום, ומסביב רחובות, חניון, פארק ובניינים. גלים של זומבים שמגיעים מרחוק ומתחזקים.
   הנשקים, חפצים וצלילים של דום הם של Freedoom (חינמי, רישיון BSD) ונמצאים ב-assets/doom (כלי: tools/wad-extract.js).
   מה לערוך: WEAPONS (נשקים), ENEMY_TYPES (הזומבים), ובניית המפה (buildWorld). המשפטים והשלטים: js/content/doom.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- קבועים ---------- */
  const W = 320, H = 200, STATUS_H = 32, VH = H - STATUS_H, HORIZON = VH / 2;
  const PLANE = 0.66;                       // חצי רוחב מישור המצלמה (שדה ראייה של 66 מעלות)
  const SCALE = W / (2 * PLANE);            // פיקסלים ליחידה במרחק 1
  const WALL_H = 1.0, EYE = 0.5, TIC = 1 / 35;   // TIC: יחידת הזמן של דום (35 בשנייה)
  const LV = window.DOOM_LAB || null;       // שלב סיפור (doom.html?level=lab, js/doom-lab.js). בלי זה: המסעדה והגלים
  const STORY = !LV && /[?&]level=shop\b/.test(location.search);                          // מצב סיפור, שלב 1: החנות. מנוע המסעדה, גל אחד, ויציאה מזרחה אל העיר
  const CHOOSE = !LV && !STORY && !/[?&](level=|mode=endless|gallery)/.test(location.search);           // בלי כלום בכתובת: מסך הבחירה (אינסופי או סיפור)

  /* ---------- שוטגן: נפתח רק אם נקנה בפיצוצייה במשחק הראשי (S.shop.shotgun). לבדיקה: ?shotgun בסוף הכתובת פותח אותו תמיד, ?shotgun=0 נועל ---------- */
  let SAVE = null; try { SAVE = JSON.parse(localStorage.getItem('falafelClicker.save.v1') || 'null'); } catch (e) { /* ignore */ }
  const HAS_SHOTGUN = /[?&]shotgun=0/.test(location.search) ? false : /[?&]shotgun/.test(location.search) ? true : !!(SAVE && SAVE.shop && SAVE.shop.shotgun);

  /* ---------- הגדרות (נשמרות בדפדפן): מוזיקה, עוצמת אפקטים, רגישות עכבר, מיני-מפה ---------- */
  const SET = { music: true, musicVol: 1, song: true, autorun: true, sfx: 0.8, sens: 1, minimap: true, lock: false, station: 0, softFlash: false, human: false };
  try { Object.assign(SET, JSON.parse(localStorage.getItem('doom.settings.v1') || '{}')); } catch (e) { /* ignore */ }
  const saveSet = function () { try { localStorage.setItem('doom.settings.v1', JSON.stringify(SET)); } catch (e) { /* ignore */ } };

  /* ---------- נשקים: ציורים ואנימציות של Freedoom (assets/doom/weapons). seq = שלבי הירי [שם ציור, כמה TIC]; flash = הבזק; alt = ציורים מתחלפים (צ'יינגאן).
     בני יוסיף כאן נשק משלו (M16, נגב): slot הוא המקש, ו-ready הוא שם הציור במנוחה. הזמנים והנזק הם של דום. ---------- */
  const WEAPONS = {
    1: { name: 'סכין', ammo: null, per: 0, melee: true, range: 1.1, dmg: 22, delay: 3, snd: 'knife', ready: 'KNF0', seq: [['KNF1', 3], ['KNF2', 3], ['KNF3', 7], ['KNF0', 6]] },
    6: { name: 'כדורי פלאפל קפואים', ammo: 'ball', per: 1, thrown: true, dmg: 11, delay: 6, snd: 'throw', ready: 'FBL0', seq: [['FBL1', 2], ['FBL2', 3], ['FBL3', 1], ['FBL4', 4], ['FBL5', 5], ['FBL0', 8]] },          // אותה יד ואותה תנועה כמו הרימון, עם פלאפל קפוא
    2: { scale: 0.85, drop: 2, name: 'אקדח', ammo: 'bull', per: 1, dmg: 15, pellets: 1, spread: 0.008, auto: false, snd: 'shot', ready: 'PISGA0', seq: [['PISGA0', 4], ['PISGB0', 6], ['PISGC0', 4], ['PISGB0', 5]], flash: [['PISFA0', 7]] },
    3: { scale: 0.9, drop: 0, name: 'שוטגן', ammo: 'shel', per: 1, dmg: 9, pellets: 7, spread: 0.1, auto: false, snd: 'shotgun', ready: 'SHTGA0', seq: [['SHTGA0', 3], ['SHTGA0', 7], ['SHTGB0', 5], ['SHTGC0', 5], ['SHTGD0', 4], ['SHTGC0', 5], ['SHTGB0', 5], ['SHTGA0', 3], ['SHTGA0', 7]], flash: [['SHTFA0', 4], ['SHTFB0', 3]] },
    4: { name: 'M16', ammo: 'bull', per: 1, dmg: 14, pellets: 1, spread: 0.03, auto: true, snd: 'shot', ready: 'M16A', seq: [['M16B', 2], ['M16A', 3]], cwFlash: true },
    5: { name: 'רימון', ammo: 'gren', per: 1, thrown: true, grenade: true, dmg: 0, delay: 6, snd: 'throw', ready: 'GRN0', seq: [['GRN1', 2], ['GRN2', 3], ['GRN3', 1], ['GRN4', 4], ['GRN5', 5], ['GRN0', 8]] },
  };

  if (LV) { Object.keys(WEAPONS).forEach(function (k) { delete WEAPONS[k]; }); Object.assign(WEAPONS, LV.WEAPONS); }       // בשלב המעבדה סט נשקים אחר (בלי אקדח)
  if (STORY) { WEAPONS[2] = WEAPONS[4]; delete WEAPONS[3]; delete WEAPONS[4]; delete WEAPONS[6]; }                // בסיפור הנשקים באים בהדרגה: כאן סכין, M16 ורימונים. השוטגן מחכה בעיר
  const SLOTS = LV ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6];
  const isFoe = function (e) { return e.state !== 'die' && e.state !== 'dead' && !e.type.prop && !e.caged; };          // אויב חי: לא מיכל, חבית או עין של פורטל

  /* ---------- זומבים (ציורים זמניים בקוד: מלצר, שליח, שף) ---------- */
  const ENEMY_TYPES = {
    walker: { kind: 'waiter', hp: 30, speed: 1.55, dmg: 9, h: 0.68, skin: [118, 158, 92], shirt: [232, 232, 222], pants: [34, 34, 44], blood: [150, 20, 20], hair: [30, 24, 20], score: 10 },       // מלצר
    runner: { kind: 'runner', hp: 18, speed: 3.0, dmg: 6, h: 0.64, skin: [150, 172, 98], shirt: [190, 44, 40], pants: [40, 38, 44], blood: [120, 10, 10], score: 15 },                              // שליח
    tank: { kind: 'chef', hp: 130, speed: 1.05, dmg: 20, h: 0.92, skin: [88, 126, 80], shirt: [238, 238, 232], pants: [36, 36, 42], blood: [110, 18, 18], score: 40 },                              // שף
  };

  /* ---------- המפה: עיר בלילה 64×48. GRID: 0 פנוי, 1 לבנים, 2 חלון, 3 אריחים, 4 נירוסטה, 5 לוח מחשב, 9 עצם נמוך (שולחן, עץ, מכונית...) שחוסם תנועה אבל לא ראייה.
     FT = סוג הרצפה: 0 כביש, 1 מדרכה, 2 דשא, 3 חניון, 4 חדר אוכל, 5 מטבח ---------- */
  const MW = LV ? LV.MW : 64, MH = LV ? LV.MH : 48, GRID = new Uint8Array(MW * MH), FT = new Uint8Array(MW * MH).fill(1), PROPS = [], LAMPS = [], CIRCLES = [], ZBLOCK = new Uint8Array(MW * MH);
  const gi = function (x, y) { return y * MW + x; };
  const REST = { x0: 38, y0: 30, x1: 53, y1: 39 };                                       // המסעדה: קטנה, פנים של 11×8 תאים
  /* שלטי חוצות בעיר: כל שלט לוקח שורה לפי הסדר, ואם יש יותר שלטים משורות הן חוזרות. השורות: js/content/doom/messages.js (doom.billboard) */
  const BILLBOARD_JOKES = window.CONTENT.texts('doom.billboard');
  if (!BILLBOARD_JOKES.length) BILLBOARD_JOKES.push(' ');                                // קובץ טקסט שבור לא מפיל את המפה
  function buildWorld() {
    const fillF = function (x0, y0, x1, y1, t) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) FT[gi(x, y)] = t; };
    const fillW = function (x0, y0, x1, y1, v) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) GRID[gi(x, y)] = v; };
    const free = function (x, y) { return x > 0 && y > 0 && x < MW - 1 && y < MH - 1 && GRID[gi(x, y)] === 0; };
    const prop = function (kind, x, y, extra) { if (!free(x, y)) return; PROPS.push(Object.assign({ kind: kind, x: x + 0.5, y: y + 0.5 }, extra || {})); GRID[gi(x, y)] = 9; };
    const smallProp = function (kind, x, y, dx, dy, r, extra) { if (!free(x, y)) return; PROPS.push(Object.assign({ kind: kind, x: x + 0.5 + dx, y: y + 0.5 + dy }, extra || {})); CIRCLES.push({ x: x + 0.5 + dx, y: y + 0.5 + dy, r: r }); ZBLOCK[gi(x, y)] = 1; };       // עצם קטן (שולחן, כיסא): חוסם רק עיגול קטן ולא תא שלם, כך אפשר ללכת ביניהם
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
    ['........K..', 'S.......C..', 'S....hohK..', 'S.hoh......', '...........', '........K..', '.....NNNK..', '........K..'].forEach(function (row, j) {
      for (let i = 0; i < 11; i++) {
        const x = 39 + i, y = 31 + j, c = row[i];
        if (c === 'K') GRID[gi(x, y)] = 4; else if (c === 'C') GRID[gi(x, y)] = 5; else if (c === 'S') prop('salad', x, y); else if (c === 'o') smallProp('table', x, y, 0, 0, 0.3);
        else if (c === 'h') smallProp('chair', x, y, row[i + 1] === 'o' ? 0.54 : row[i - 1] === 'o' ? -0.54 : 0, 0, 0.14); else if (c === 'N') prop('counter', x, y, { v: x === 45 ? 1 : x === 46 ? 2 : 0 });       // הדלפק בפינה, צמוד לקיר המטבח: ויטרינה, קופה, וקטע חלק עם הרדיו
      }
    });
    // המטבח (ליין צר, עמודה x=49 לאורך הקיר, ועמודה x=48 נשארת פנויה להליכה): מקרר, צ'יפסר, מגירות, גלגל שווארמה, כיריים. על הקירות מדפים ומחבתות (לא חוסמים)
    prop('fridge', 49, 31); prop('fryer', 49, 32); prop('drawer', 49, 33, { id: 0 }); prop('shawarma', 49, 34); prop('drawer', 49, 36, { id: 1 }); prop('stove', 49, 37); prop('drawer', 48, 31, { id: 2 });
    [[48.12, 33.0, 'jars', 0.5], [48.12, 36.0, 'jars', 0.5], [48.12, 38.0, 'jars', 0.5], [48.6, 31.12, 'pans', 0.62], [49.4, 31.12, 'pans', 0.62], [49.62, 32.5, 'hood', 0.72], [49.62, 37.5, 'hood', 0.72], [48.12, 37.0, 'rail', 0.6], [49.5, 38.85, 'exitsign', 0.74], [52.9, 33.0, 'pitashelf', 0.5], [52.9, 36.0, 'pitashelf', 0.5], [52.9, 34.5, 'clock', 0.62], [50.5, 31.12, 'pans', 0.62], [51.5, 31.12, 'pans', 0.62], [51.0, 38.92, 'jars', 0.5]].forEach(function (c) { PROPS.push({ kind: c[2], x: c[0], y: c[1], lift: c[3] }); });
    // המטבח הוגדל (הקיר המזרחי זז): מאחורי שורת הבישול יש חלל אחורי עם שולחני הכנה, מקפיא, שקי קמח, פח ומדפי פיתות. כולם קישוט בלבד, בלי אינטראקציה. בנימין עומד בקופה
    smallProp('prep', 51, 31, 0, 0, 0.4); prop('freezer', 52, 31); prop('sink', 52, 34); prop('sacks', 52, 37); smallProp('bin', 52, 38, -0.1, 0, 0.2);
    PROPS.push({ kind: 'laptop', x: 45.5, y: 33.5, lift: 0.36 }); PROPS.push({ kind: 'radio', x: 46.1, y: 37.4, lift: 0.24 });          // לפטופ שמשחק פלאפל קליקר על אחד השולחנות, ורדיו על הדלפק (E)
    smallProp('bennynpc', 45, 38, 0, 0.1, 0.3);                                             // בנימין מאחורי הקופה
    GRID[gi(43, 30)] = 0; GRID[gi(44, 30)] = 0; GRID[gi(38, 35)] = 0; GRID[gi(49, 39)] = 0;                      // דלת ראשית (צפון), דלת צדדית (מערב), דלת אחורית במטבח (דרום)
    [[40, 30], [41, 30], [46, 30], [47, 30], [40, 39], [41, 39], [38, 32], [38, 38]].forEach(function (c) { GRID[gi(c[0], c[1])] = 2; });
    // פנסי רחוב (גם נותנים אור לאזור שמסביב)
    [[6, 19], [14, 19], [22, 19], [38, 19], [46, 19], [54, 19], [61, 19], [6, 26], [14, 26], [22, 26], [38, 26], [54, 26], [61, 26], [27, 6], [27, 14], [27, 34], [27, 42], [34, 6], [34, 14], [34, 34], [34, 42], [36, 29], [52, 29], [52, 41]].forEach(function (c) { if (free(c[0], c[1])) { prop('lamp', c[0], c[1]); LAMPS.push([c[0] + 0.5, c[1] + 0.5]); } });
    // עצים בפארק, במדרכות ובכיכר
    for (let y = 3; y <= 16; y += 3) for (let x = 37; x <= 60; x += 3) {
      const tx = x + Math.floor(rnd(x, y) * 3) - 1, ty = y + Math.floor(rnd(y, x) * 2);
      if (rnd(x * 3, y * 5) > 0.22 && !(tx >= 47 && tx <= 50) && !(ty >= 8 && ty <= 11)) prop('tree', tx, ty, { leaf: rnd(tx * 7, ty * 3) < 0.28 ? 0 : 1 + ((tx + ty) & 1) });
    }
    [[4, 27], [9, 27], [14, 27], [19, 27], [23, 27], [37, 27], [52, 27], [57, 27], [61, 27], [4, 18], [10, 18], [16, 18], [21, 18], [40, 18], [58, 18], [53, 41], [36, 38], [36, 41]].forEach(function (c) { prop('tree', c[0], c[1], { leaf: 1 + ((c[0] + c[1]) & 1) }); });
    [[10, 19], [18, 19], [42, 19], [50, 19], [10, 26], [42, 26], [27, 10], [34, 40]].forEach(function (c, i) { prop('billboard', c[0], c[1], { bi: i % BILLBOARD_JOKES.length }); });     // שלטי חוצות
    // ספסלים ופחים
    [[44, 8], [53, 8], [44, 11], [53, 11], [39, 8], [58, 11], [40, 15], [57, 15], [40, 29], [47, 29], [20, 27]].forEach(function (c) { prop('bench', c[0], c[1]); });
    [[45, 8], [52, 11], [39, 29], [48, 29], [10, 12], [24, 27], [56, 27]].forEach(function (c) { prop('trash', c[0], c[1]); });
    [[14, 12], [15, 12], [15, 13], [36, 32], [36, 33], [24, 12], [25, 12]].forEach(function (c) { prop('crate', c[0], c[1]); });
    [[22, 12], [23, 12], [12, 13], [30, 5], [26, 36]].forEach(function (c) { prop('barrel', c[0], c[1]); });
    [[24, 21], [25, 21], [35, 24], [36, 24], [31, 28], [32, 28], [30, 17], [29, 17]].forEach(function (c) { prop('barrier', c[0], c[1]); });
    // מכוניות (שני תאים לרוחב): בחניון ועל הכבישים
    const car = function (x, y, v, extra) { if (free(x, y) && free(x + 1, y)) { PROPS.push(Object.assign({ kind: 'car', x: x + 1, y: y + 0.5, v: v, cid: PROPS.length }, extra || {})); GRID[gi(x, y)] = 9; GRID[gi(x + 1, y)] = 9; } };
    car(3, 45, 0, { maor: true });                                                         // האוטו של מאור (מדבקת בית"ר) בפינה הרחוקה של החניון: שם הוא החביא את ה-M16 מהצבא. נפתח רק עם מפתחות הרכב שבמגירה במטבח
    [31, 35, 39, 43].forEach(function (yy) { [3, 7, 11, 15, 19].forEach(function (xx) { if (rnd(xx * 7 + yy, 1) > 0.3) car(xx, yy, Math.floor(rnd(xx, yy) * 4)); }); });
    [[10, 21, 0], [18, 24, 2], [40, 22, 1], [54, 23, 3], [29, 8, 1], [31, 36, 0], [30, 14, 2], [44, 24, 3]].forEach(function (c) { car(c[0], c[1], c[2]); });
  }
  if (!LV) buildWorld();
  const cellAt = function (x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? 1 : GRID[y * MW + x]; };
  const isSolid = function (x, y) { return cellAt(x, y) > 0; };                         // קירות ועצמים
  const isOpaque = function (x, y) { const v = cellAt(x, y); return (v >= 1 && v <= 5) || v === 8; };  // 8: דלת סגורה בשלב סיפור// רק קירות חוסמים ראייה וירי
  const insideBuilding = function (x, y) { return x >= REST.x0 && x <= REST.x1 && y >= REST.y0 && y <= REST.y1; };

  /* אזורים (כמו סקטורים בדום): 0 בחוץ (חשוך, שמיים), 1 חדר אוכל (מעומעם וחם), 2 מטבח (פלורסנט שמהבהב). תאורה לכל תא, ופנסי הרחוב מוסיפים בריכות אור */
  const REGION = new Uint8Array(MW * MH), LMAP = new Float32Array(MW * MH), BASE_LIGHT = [0.5, 0.82, 1.12];
  if (LV) LV.build({ GRID: GRID, CIRCLES: CIRCLES, ZBLOCK: ZBLOCK, LMAP: LMAP });
  else for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) REGION[y * MW + x] = !insideBuilding(x, y) ? 0 : x >= 47 ? 2 : 1;
  if (!LV) for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let l = BASE_LIGHT[REGION[y * MW + x]];
    if (REGION[y * MW + x] === 0) LAMPS.forEach(function (p) { const d = Math.hypot(p[0] - x - 0.5, p[1] - y - 0.5); if (d < 6) l += 0.55 * Math.pow(1 - d / 6, 1.3); });
    [[45.5, 37.0, 3.4, 0.3], [39.7, 33.0, 3.2, 0.3]].forEach(function (a) { const d = Math.hypot(a[0] - x - 0.5, a[1] - y - 0.5); if (d < a[2] && REGION[y * MW + x] === 1) l += a[3] * (1 - d / a[2]); });     // אורות בר הסלטים והדלפק
    LMAP[y * MW + x] = Math.min(1.1, l);
  }
  let kf = 1;
  const regionAt = function (cx, cy) { return cx < 0 || cy < 0 || cx >= MW || cy >= MH ? 0 : REGION[cy * MW + cx]; };
  const cellLight = function (cx, cy) { if (LV) return LV.cellLight(cx, cy); if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return 0.4; const r = REGION[cy * MW + cx]; return LMAP[cy * MW + cx] * (r === 2 ? kf : 1); };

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
  ENEMY_TYPES.benny = { kind: 'benny', hp: 700, speed: 8, dmg: 999, h: 0.95, skin: [200, 140, 100], shirt: [220, 220, 210], pants: [70, 58, 48], blood: [150, 20, 20], score: 500, noPain: true, instakill: true, noclip: true };       // בנימין: רץ במהירות מטורפת ומכה אחת מורידה את מאור
  Object.keys(ENEMY_TYPES).forEach(function (k) { ENEMY_TYPES[k].spr = zombieSet(ENEMY_TYPES[k]); });
  const BLOCKY = {}, WAVE_KINDS = ['walker', 'runner', 'tank']; let HUMAN = null;       // זומבים אנושיים (js/doom-zombies.js): ניסיון שמופעל מההגדרות
  WAVE_KINDS.forEach(function (k) { BLOCKY[k] = ENEMY_TYPES[k].spr; });
  function applyZombies() { WAVE_KINDS.forEach(function (k) { ENEMY_TYPES[k].spr = SET.human && HUMAN ? HUMAN[k] : BLOCKY[k]; }); }
  if (window.DOOM_ZOMBIES) window.DOOM_ZOMBIES.load({ canvasOf: canvasOf, dataOf: dataOf, outline: outline }, function (sets) { HUMAN = sets; applyZombies(); if (CHOOSE && SET.human && menuMode === 'choose') renderMenu(); });
  function bennySet(img) {                                                                 // בנימין כמפלצת: הציור שלו מהמשחק הראשי (assets/doom/benny.png, צילום מדויק של הקנבס של המנהל), עם בטן שמנמנה, רגליים רצות ואגרוף
    const bw = img.naturalWidth, bh = img.naturalHeight, W2 = bw + 6, H2 = bh + 36;
    const mk = function (draw) { const c = canvasOf(W2, H2), g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g); return dataOf(outline(c, [20, 16, 12])); };
    const belly = function (g, sq) {                                                       // בטן עגולה עם סינר, כתמים, חגורה ואבזם
      const cx = Math.round(W2 / 2), cy = bh + 3, rx = 27, ry = 16 + sq;
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) {
        const sh = 1.06 - (y + ry) / (ry * 3.2) - (x + rx) / (rx * 8), n = hash(x + 80, y + 80, 5), base = n < 0.07 ? [200, 150, 60] : n < 0.1 ? [150, 90, 60] : [226, 220, 196];
        rc(g, [Math.min(255, base[0] * sh) | 0, Math.min(255, base[1] * sh) | 0, Math.min(255, base[2] * sh) | 0], cx + x, cy + y, 1, 1);
      }
      rc(g, [70, 52, 40], cx - rx + 3, cy + 2, rx * 2 - 6, 2); rc(g, [200, 170, 70], cx - 2, cy + 1, 4, 4);
    };
    const legs = function (g, ph) { const a = Math.sin(ph), l1 = Math.max(0, a) * 5, l2 = Math.max(0, -a) * 5; [[10, l1, a * 4], [36, l2, -a * 4]].forEach(function (L) { const x = Math.round(3 + L[0] + L[2]), y = Math.round(bh + 15), hg = Math.round(17 - L[1]); rc(g, [84, 70, 56], x, y, 11, hg); rc(g, [110, 94, 76], x, y, 3, hg); rc(g, [54, 44, 36], x + 8, y, 3, hg); rc(g, [34, 26, 22], x - 1, y + hg - 4, 13, 5); }); };
    const fist = function (g, cx, cy, r) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) { const sh = 1.08 - (y + r) / (r * 3) - (x + r) / (r * 6), n = hash(x + 60, y + 60, 4) < 0.12 ? 0.8 : 1; rc(g, [Math.min(255, 214 * sh * n) | 0, Math.min(255, 152 * sh * n) | 0, Math.min(255, 108 * sh * n) | 0], cx + x, cy + y, 1, 1); } for (let i = 0; i < 3; i++) rc(g, [120, 76, 52], cx - r + 3 + i * Math.max(3, r / 3 | 0), cy - 2, 1, 5); };
    const run = [0, 1.57, 3.14, 4.71].map(function (ph) { return mk(function (g) { legs(g, ph); belly(g, Math.round(Math.abs(Math.sin(ph)) * 1)); g.drawImage(img, 3 + Math.round(Math.sin(ph)), 2 - Math.round(Math.abs(Math.sin(ph)) * 2)); }); });
    const attack = [mk(function (g) { legs(g, 0.6); belly(g, 0); g.drawImage(img, 0, 2); fist(g, 52, 30, 6); }), mk(function (g) { legs(g, 0.2); belly(g, 2); g.drawImage(img, 5, 4); fist(g, 26, 38, 15); })];
    const die = [0.72, 0.5, 0.34, 0.22].map(function (k) { return mk(function (g) { const wd = Math.round(W2 * (1 + (0.72 - k) * 0.5)); g.drawImage(run[0].canvas, 0, 0, W2, H2, Math.round((W2 - wd) / 2), Math.round(H2 * (1 - k)), wd, Math.round(H2 * k)); }); });
    return { walk: run, attack: attack, pain: run[0], die: die };
  }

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
    '-': ['...', '...', '###', '...', '...'], ':': ['...', '.#.', '...', '.#.', '...'], '.': ['...', '...', '...', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'], "'": ['.#.', '.#.', '...', '...', '...'],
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
  function pixelText(g, text, cx, cy, font, col, th) {                                          // כיתוב בעברית בפיקסלים חדים (בלי החלקה)
    const t = canvasOf(120, 20), tg = t.getContext('2d'); tg.font = font; tg.direction = 'rtl'; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillStyle = '#000'; tg.fillText(text, 60, 10);
    const d = tg.getImageData(0, 0, 120, 20).data;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 120; x++) if (d[(y * 120 + x) * 4 + 3] > (th || 120)) rc(g, col, cx - 60 + x, cy - 10 + y, 1, 1);
  }
  function menorah(g, cx, cy, col) {                                                       // מנורה בת שבעה קנים (סמל בית"ר)
    for (let k = -6; k <= 6; k += 2) rc(g, col, cx + k, cy - 6, 1, 8);
    rc(g, col, cx - 6, cy + 2, 13, 1); rc(g, col, cx - 1, cy + 2, 3, 4); rc(g, col, cx - 4, cy + 6, 9, 2);
  }
  function buildMaorCar(img) {                                                             // האוטו של מאור: שחור, עם המדבקה של בני (סמל בית"ר + "יאללה ביתר!"). גודל כפול כדי שהכיתוב יהיה קריא מקרוב
    const c = canvasOf(400, 136), g = c.getContext('2d'), body = [30, 30, 36];
    g.save(); g.scale(4, 4);
    rc(g, mulC(body, 0.8), 4, 14, 92, 14); rc(g, body, 4, 12, 92, 8); rc(g, mulC(body, 1.6), 6, 12, 88, 2);
    rc(g, mulC(body, 0.7), 22, 3, 56, 11); rc(g, body, 22, 3, 56, 3);
    rc(g, [150, 190, 220], 26, 5, 22, 8); rc(g, [150, 190, 220], 52, 5, 22, 8); rc(g, [90, 120, 150], 26, 10, 22, 3); rc(g, [90, 120, 150], 52, 10, 22, 3);
    rc(g, [250, 230, 140], 90, 15, 6, 4); rc(g, [200, 40, 40], 4, 15, 5, 4); rc(g, [20, 20, 24], 14, 24, 16, 10); rc(g, [20, 20, 24], 70, 24, 16, 10); rc(g, [110, 110, 116], 19, 28, 6, 4); rc(g, [110, 110, 116], 75, 28, 6, 4);
    g.restore();
    if (img) {                                                                             // המדבקה האמיתית: פס רחב לאורך הדלת, בין שני הגלגלים (מוקטנת בהחלקה, כי היא לא פיקסל ארט)
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, 112, 54, 252, 45); g.imageSmoothingEnabled = false;
      rc(g, [20, 20, 20], 110, 52, 256, 2); rc(g, [20, 20, 20], 110, 99, 256, 2); rc(g, [20, 20, 20], 110, 52, 2, 49); rc(g, [20, 20, 20], 364, 52, 2, 49);
    } else {                                                                               // עד שהתמונה נטענת: המדבקה הזמנית שציירתי בקוד
      g.save(); g.scale(2, 2);
      rc(g, [250, 206, 20], 6, 36, 188, 3); rc(g, [20, 20, 20], 78, 28, 100, 26); rc(g, [250, 206, 20], 79, 29, 98, 24);
      for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) { const d = Math.hypot(x, y); if (d <= 10) rc(g, d > 8.5 ? [20, 20, 20] : [250, 206, 20], 100 + x, 41 + y, 1, 1); }
      menorah(g, 100, 41, [20, 20, 20]); pixelText(g, 'יאללה בית"ר', 144, 41, 'bold 14px Arial', [20, 20, 20]);
      g.restore();
    }
    return dataOf(outline(c, [20, 16, 12]));
  }
  let CAR_MAOR = buildMaorCar(null);
  const STICKER_IMG = new Image(); STICKER_IMG.onload = function () { CAR_MAOR = buildMaorCar(STICKER_IMG); }; STICKER_IMG.src = 'assets/doom/things/maor-car-sticker.png';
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
    counterPlain: boxSprite(48, 22, function (g) {                                         // קטע דלפק בלי ויטרינה: משטח נקי, והרדיו עומד עליו
      rc(g, [104, 64, 34], 0, 12, 48, 10); rc(g, [150, 100, 54], 0, 10, 48, 3); rc(g, [176, 124, 70], 0, 10, 48, 1); rc(g, [80, 48, 24], 0, 19, 48, 3); rc(g, [124, 80, 42], 3, 14, 18, 5); rc(g, [124, 80, 42], 26, 14, 18, 5);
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
  /* ---------- ציורים חדשים (זמניים בקוד): מכונת טיגון עם שמן, כיור, קולט אדים, מתלה כלים, שלט יציאה, מחסום, עצים עם עלים, כדור פלאפל קפוץ, סכין ויד ---------- */
  const mixC = function (a, b, k) { return [a[0] + (b[0] - a[0]) * k | 0, a[1] + (b[1] - a[1]) * k | 0, a[2] + (b[2] - a[2]) * k | 0]; };
  function disc(g, cx, cy, r, col) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.4) rc(g, col, cx + x, cy + y, 1, 1); }
  function charr(c, k) {                                                                  // מכהה רק פיקסלים חמים (חום, כתום) לפחם: כך השווארמה נראית נשרפת והמתכת נשארת
    const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, w = clamp((r - b) / 50, 0, 1) * k * 0.92;
    return (0xff000000 | (((b * (1 - w) + 16 * w) | 0) << 16) | (((g * (1 - w) + 11 * w) | 0) << 8) | ((r * (1 - w) + 14 * w) | 0)) >>> 0;
  }
  function fryerSprite(k) {                                                               // מכונת טיגון עם שמן ושני סלים עם כדורי פלאפל. ככל ש-k גדל השמן והכדורים מתכהים
    return boxSprite(40, 36, function (g) {
      const oil = mixC([232, 168, 44], [52, 28, 10], k), ball = mixC([200, 132, 58], [22, 14, 8], k), hi = mixC([250, 214, 120], [70, 44, 20], k);
      rc(g, [118, 124, 132], 2, 33, 36, 2);
      rc(g, [150, 156, 164], 2, 17, 36, 16); rc(g, [196, 202, 210], 2, 17, 36, 1); rc(g, [110, 116, 124], 2, 31, 36, 2); rc(g, [196, 202, 210], 2, 17, 2, 16);
      rc(g, [190, 196, 204], 1, 13, 38, 4); rc(g, [120, 126, 134], 1, 16, 38, 1);
      rc(g, [84, 88, 96], 3, 9, 34, 5); rc(g, oil, 4, 10, 32, 4); rc(g, hi, 4, 10, 32, 1);
      [6, 22].forEach(function (x) {
        rc(g, [60, 64, 72], x + 1, 1, 2, 8); rc(g, [60, 64, 72], x + 9, 1, 2, 8); rc(g, [60, 64, 72], x + 1, 1, 10, 2);
        rc(g, [96, 100, 108], x, 7, 12, 6); rc(g, [64, 68, 76], x, 12, 12, 1);
        [[x + 2, 5], [x + 6, 4], [x + 9, 6]].forEach(function (c) { disc(g, c[0] + 1, c[1] + 2, 2, ball); rc(g, mixC(ball, [255, 255, 255], 0.25 * (1 - k)), c[0], c[1], 1, 1); });
      });
      rc(g, [46, 50, 56], 5, 20, 12, 8); rc(g, [20, 62, 32], 6, 21, 10, 3); rc(g, [220, 60, 40], 7, 25, 2, 2);
      rc(g, [30, 32, 38], 22, 21, 4, 4); rc(g, [30, 32, 38], 29, 21, 4, 4); rc(g, [170, 176, 184], 23, 22, 2, 2); rc(g, [170, 176, 184], 30, 22, 2, 2);
    });
  }
  const FRYERS = [0, 1, 2, 3, 4, 5].map(function (i) { return fryerSprite(i / 5); });
  Object.assign(SPR, {
    sink: boxSprite(36, 32, function (g) {
      rc(g, [150, 156, 164], 2, 14, 32, 17); rc(g, [196, 202, 210], 2, 14, 32, 1); rc(g, [110, 116, 124], 2, 29, 32, 2); rc(g, [110, 116, 124], 17, 16, 1, 12);
      rc(g, [64, 68, 76], 8, 20, 6, 2); rc(g, [64, 68, 76], 22, 20, 6, 2);
      rc(g, [190, 196, 204], 1, 11, 34, 4); rc(g, [92, 98, 108], 4, 9, 28, 3); rc(g, [150, 190, 214], 5, 10, 26, 1);
      rc(g, [190, 196, 204], 6, 1, 3, 10); rc(g, [190, 196, 204], 6, 1, 9, 3); rc(g, [160, 166, 176], 14, 3, 2, 3);
      rc(g, [210, 60, 50], 3, 7, 3, 3); rc(g, [60, 100, 200], 10, 7, 3, 3);
    }),
    hood: boxSprite(40, 24, function (g) {
      for (let y = 0; y < 18; y++) { const half = Math.min(19, 6 + y * 0.8) | 0; rc(g, y < 2 ? [196, 202, 210] : mulC([150, 156, 164], 0.84 + y * 0.012), 20 - half, y + 2, half * 2, 1); }
      rc(g, [96, 100, 108], 11, 9, 18, 2); rc(g, [96, 100, 108], 11, 13, 18, 2); rc(g, [60, 64, 72], 2, 19, 36, 3); rc(g, EM, 4, 21, 32, 1);
    }),
    rail: boxSprite(32, 22, function (g) {
      rc(g, [150, 156, 164], 1, 1, 30, 2); rc(g, [96, 100, 108], 1, 3, 30, 1);
      rc(g, [170, 176, 184], 4, 3, 1, 9); disc(g, 4, 14, 3, [190, 196, 204]);
      rc(g, [110, 76, 42], 12, 3, 2, 8); rc(g, [170, 176, 184], 10, 11, 6, 6);
      rc(g, [170, 176, 184], 20, 3, 1, 12); rc(g, [170, 176, 184], 24, 3, 1, 12); rc(g, [170, 176, 184], 20, 15, 5, 1);
      rc(g, [190, 50, 46], 28, 3, 2, 7);
    }),
    exitsign: boxSprite(28, 12, function (g) { rc(g, [8, 70, 34], 1, 1, 26, 10); rc(g, [30, 150, 70], 1, 1, 26, 1); text3(g, 'EXIT', 6, 4, 'rgb(255,240,170)'); }),
    barrier: boxSprite(44, 26, function (g) {
      [[2, 3], [2, 11]].forEach(function (b) { for (let x = 0; x < 40; x++) for (let y = 0; y < 6; y++) rc(g, ((x + y) >> 2) & 1 ? [214, 54, 40] : [236, 236, 230], b[0] + x, b[1] + y, 1, 1); rc(g, [120, 120, 126], b[0], b[1] + 5, 40, 1); });
      rc(g, [70, 72, 80], 5, 17, 3, 9); rc(g, [70, 72, 80], 36, 17, 3, 9); rc(g, [70, 72, 80], 3, 24, 7, 2); rc(g, [70, 72, 80], 34, 24, 7, 2);
      rc(g, [60, 62, 70], 19, 0, 6, 3); rc(g, [255, 150, 30], 20, 0, 4, 2); rc(g, EM, 21, 0, 2, 1);
    }),
    ball: dataOf(canvasOf(2, 2)),
    gem: boxSprite(10, 12, function (g) { rc(g, [60, 190, 240], 3, 2, 4, 2); rc(g, [90, 220, 255], 2, 4, 6, 3); rc(g, [40, 150, 210], 3, 7, 4, 2); rc(g, [30, 110, 170], 4, 9, 2, 1); rc(g, [255, 255, 255], 4, 3, 1, 2); rc(g, EM, 6, 4, 1, 1); }),
  });
  Object.assign(SPR, {
    prep: boxSprite(44, 28, function (g) {                                                 // שולחן הכנה מנירוסטה עם קרש חיתוך, קערה וירקות
      rc(g, [170, 176, 184], 1, 12, 42, 14); rc(g, [210, 216, 224], 1, 12, 42, 2); rc(g, [120, 126, 136], 1, 24, 42, 3); rc(g, [96, 100, 110], 4, 26, 3, 2); rc(g, [96, 100, 110], 37, 26, 3, 2);
      rc(g, [200, 160, 100], 5, 7, 14, 4); rc(g, [120, 84, 44], 5, 10, 14, 1); rc(g, [226, 230, 236], 24, 5, 10, 7); rc(g, [190, 70, 60], 26, 6, 6, 3); rc(g, [110, 160, 80], 37, 7, 5, 5); rc(g, [220, 224, 232], 10, 6, 6, 1);
    }),
    freezer: boxSprite(34, 62, function (g) { rc(g, [190, 198, 208], 1, 1, 32, 60); rc(g, [228, 234, 242], 1, 1, 3, 60); rc(g, [120, 128, 140], 1, 30, 32, 2); rc(g, [70, 76, 86], 25, 10, 2, 14); rc(g, [70, 76, 86], 25, 36, 2, 14); rc(g, [20, 70, 40], 8, 5, 13, 4); rc(g, [110, 220, 140], 9, 6, 4, 2); rc(g, [96, 104, 116], 1, 58, 32, 3); }),
    sacks: boxSprite(32, 30, function (g) { rc(g, [150, 126, 86], 2, 14, 28, 14); rc(g, [214, 196, 152], 2, 12, 28, 14); rc(g, [236, 222, 184], 3, 12, 8, 3); rc(g, [180, 160, 116], 2, 20, 28, 1); rc(g, [214, 196, 152], 6, 2, 20, 12); rc(g, [236, 222, 184], 7, 2, 7, 3); rc(g, [150, 126, 86], 9, 1, 14, 2); rc(g, [180, 70, 60], 12, 17, 8, 3); }),
    bin: boxSprite(16, 22, function (g) { rc(g, [110, 116, 126], 2, 4, 12, 17); rc(g, [160, 166, 176], 2, 4, 3, 17); rc(g, [70, 76, 86], 2, 18, 12, 3); rc(g, [90, 96, 106], 1, 2, 14, 3); rc(g, [60, 64, 72], 7, 0, 2, 3); }),
    pitashelf: boxSprite(46, 24, function (g) { rc(g, [110, 76, 42], 1, 20, 44, 3); rc(g, [150, 106, 58], 1, 20, 44, 1); for (let i = 0; i < 3; i++) { rc(g, [226, 200, 150], 4 + i * 14, 12, 11, 8); rc(g, [244, 224, 180], 4 + i * 14, 12, 11, 2); rc(g, [190, 160, 112], 4 + i * 14, 17, 11, 1); } rc(g, [210, 216, 224], 38, 6, 6, 14); rc(g, [150, 60, 50], 38, 6, 6, 3); }),
    clock: boxSprite(14, 14, function (g) { for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y); if (d <= 6) rc(g, d > 5 ? [60, 52, 44] : [240, 236, 224], 7 + x, 7 + y, 1, 1); } rc(g, [30, 26, 22], 7, 3, 1, 5); rc(g, [30, 26, 22], 7, 7, 3, 1); rc(g, [200, 50, 40], 7, 7, 1, 1); }),
  });
  const BB = BILLBOARD_JOKES.map(function (text) {                                         // שלט חוצות: לוח בהיר עם פס אדום, הטקסט בעברית בפיקסלים חדים, ושלוש נורות מעליו
    const c = canvasOf(100, 64), g = c.getContext('2d'), w = text.split(' '); let split = 0, best = 99, tot = text.length, run = 0;
    for (let i = 0; i < w.length - 1; i++) { run += w[i].length + 1; if (Math.abs(run - tot / 2) < best) { best = Math.abs(run - tot / 2); split = i + 1; } }
    const lines = text.length > 14 && w.length > 1 ? [w.slice(0, split).join(' '), w.slice(split).join(' ')] : [text];
    rc(g, [64, 66, 74], 22, 46, 6, 18); rc(g, [64, 66, 74], 72, 46, 6, 18); rc(g, [28, 30, 38], 0, 6, 100, 42); rc(g, [244, 232, 180], 3, 9, 94, 36); rc(g, [204, 60, 44], 3, 9, 94, 5);
    [14, 50, 86].forEach(function (x) { rc(g, [60, 62, 70], x - 1, 2, 3, 5); rc(g, EM, x - 2, 0, 5, 3); });
    const mg = canvasOf(1, 1).getContext('2d'); let fsz = 11; while (fsz > 7 && Math.max.apply(null, lines.map(function (ln) { mg.font = 'bold ' + fsz + 'px Arial'; return mg.measureText(ln).width; })) > 86) fsz--;         // הטקסט מתכווץ עד שנכנס בלוח
    lines.forEach(function (ln, i) { pixelText(g, ln, 50, (lines.length > 1 ? 24 : 31) + i * 12, 'bold ' + fsz + 'px Arial', [34, 26, 20]); });
    return dataOf(outline(c, [20, 16, 12]));
  });
  const MOHSIGN = window.CONTENT.get('city.sign.moh');
  SPR.waysign = boxSprite(128, 64, function (g) {                                          // שער דרך אל משרד הבריאות: לוח כחול מעל הכביש, שני עמודים בצדדים, וחץ למטה ("כאן עוברים")
    rc(g, [90, 94, 104], 4, 24, 4, 40); rc(g, [90, 94, 104], 120, 24, 4, 40); rc(g, [220, 228, 240], 1, 1, 126, 25); rc(g, [28, 56, 110], 3, 3, 122, 21);
    pixelText(g, MOHSIGN ? MOHSIGN.show : '', 64, 13, 'bold 15px Tahoma', [236, 242, 255], 110);       // Tahoma: ב-Arial הוו נעלמת
    rc(g, [124, 255, 96], 62, 28, 5, 4); for (let i = 0; i < 5; i++) rc(g, [124, 255, 96], 59 + i, 32 + i, 11 - i * 2, 1);
  });
  if (STORY) [[50.6, 23], [61.7, 23]].forEach(function (c) { PROPS.push({ kind: 'waysign', x: c[0], y: c[1] }); });
  /* לפטופ עם צילום מסך אמיתי מהקליקר (שחקן באמצע משחק). אותו מבנה בשבילו ולמבט מקרוב ב-E. כמה גדלים מוקטנים בהחלקה, כדי שהמסך יישאר חד מכל מרחק */
  const LAP_SRC = 'assets/doom/things/laptop-screen.jpg';
  let LAPTOP = null;
  function laptopSprite() {
    const base = canvasOf(40, 32), bg = base.getContext('2d');
    rc(bg, [150, 154, 164], 2, 25, 36, 5); rc(bg, [196, 200, 210], 2, 25, 36, 1); rc(bg, [100, 104, 114], 4, 29, 32, 2); rc(bg, [80, 84, 94], 12, 27, 16, 1);
    rc(bg, [66, 70, 80], 4, 2, 32, 24); rc(bg, [24, 26, 32], 5, 3, 30, 22); rc(bg, [86, 56, 34], 6, 4, 28, 20);
    const shell = outline(base, [20, 16, 12]);
    const mips = [6, 4, 3, 2, 1.5].map(function (k) {
      const c = canvasOf(40 * k, 32 * k), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(shell, 0, 0, c.width, c.height);
      if (LAP_SHOT.complete && LAP_SHOT.naturalWidth) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(LAP_SHOT, 6 * k, 4 * k, 28 * k, 20 * k); }
      return dataOf(c);
    });
    return { w: mips[0].w, h: mips[0].h, data: mips[0].data, canvas: mips[0].canvas, mips: mips };
  }
  function leafTree(v) {                                                                  // עץ עם עלים: גזע וצמרת מעיגולים עם הצללה מלמעלה-שמאל
    const c = canvasOf(56, 86), g = c.getContext('2d');
    rc(g, [78, 50, 28], 25, 50, 7, 35); rc(g, [102, 68, 36], 25, 50, 2, 35); rc(g, [50, 32, 18], 30, 50, 2, 35); rc(g, [78, 50, 28], 19, 46, 7, 3); rc(g, [78, 50, 28], 32, 44, 7, 3); rc(g, [50, 32, 18], 22, 84, 14, 2);
    const blobs = v === 1 ? [[28, 25, 19], [15, 35, 13], [41, 35, 13], [28, 41, 14], [19, 17, 11], [38, 16, 11]] : [[28, 27, 20], [14, 31, 12], [42, 30, 12], [28, 44, 12], [22, 14, 10], [36, 13, 10], [9, 40, 8], [47, 40, 8]];
    const base = v === 1 ? [52, 124, 48] : [40, 100, 56];
    for (let y = 0; y < 62; y++) for (let x = 0; x < 56; x++) {
      let inside = false; for (let i = 0; i < blobs.length; i++) { const b = blobs[i]; if ((x - b[0]) * (x - b[0]) + (y - b[1]) * (y - b[1]) <= b[2] * b[2]) { inside = true; break; } }
      if (!inside) continue;
      const n = hash(x, y, 31 + v), k = 1.2 - (y / 62) * 0.62 - (x / 56) * 0.14 + (hash(x >> 1, y >> 1, 41 + v) - 0.5) * 0.36 + (n < 0.1 ? -0.3 : n > 0.92 ? 0.25 : 0);
      rc(g, mulC(base, k), x, y, 1, 1);
    }
    return dataOf(outline(c, [16, 30, 14]));
  }
  SPR.ltree1 = leafTree(1); SPR.ltree2 = leafTree(2);
  /* ידיים ונשקים: js/doom-art.js (M16 מקוצר, סכין, וכדור הפלאפל הקפוא ביד). הכדור הוא ציור "פלאפל קפוא" שכבר קיים במשחק (ART.tintSprite עם GAME.UPGRADES), לא ציור חדש */
  const CW = {};
  const LAP_SHOT = new Image(); LAP_SHOT.onload = LAP_SHOT.onerror = function () { LAPTOP = laptopSprite(); }; LAP_SHOT.src = LAP_SRC;
  const FAL_IMG = new Image();                                                             // הפלאפל האמיתי של בני (assets/falafel.png), צבוע בצבעי "פלאפל קפוא" בדיוק כמו בשדרוג. לא הציור הישן שנוצר בקוד
  FAL_IMG.onload = function () {
    let fz = null; try { const u = GAME.UPGRADES.filter(function (x) { return x.id === 'fal_frozen'; })[0]; fz = ART.tintSprite(FAL_IMG, u.falafel); } catch (e) { fz = null; }
    if (fz) SPR.ball = dataOf(fz);
    Object.assign(CW, DOOM_ART.build({ ball: fz }));
    DOOM_ART.hands.ready(function () { Object.assign(CW, DOOM_ART.hands.weapon(fz)); });
  };
  FAL_IMG.src = 'assets/falafel.png';
  Object.assign(CW, DOOM_ART.build({}));
  DOOM_ART.hands.ready(function () { Object.assign(CW, DOOM_ART.hands.weapon()); });      // הסכין ביד של בני (מהצילומים), כשהתמונות מגיעות
  SPR.gren = dataOf(canvasOf(2, 2));                                                       // הרימון על הרצפה ובאוויר: אותו בקבוקון ירוק שביד (BON1A0)
  const GREN_IMG = new Image(); GREN_IMG.onload = function () { const c = canvasOf(GREN_IMG.naturalWidth, GREN_IMG.naturalHeight); c.getContext('2d').drawImage(GREN_IMG, 0, 0); SPR.gren = dataOf(c); }; GREN_IMG.src = 'assets/doom/lab/things/BON1A0.png';
  const M16_IMG = new Image();                                                             // ה-M16: ציור פיקסלים מהרנדר של בני (assets/reference/m16-rear.png) בעזרת tools/model2weapon.js, במרכז כמו נשקי דום
  M16_IMG.onload = function () { const c = canvasOf(M16_IMG.naturalWidth, M16_IMG.naturalHeight); c.getContext('2d').drawImage(M16_IMG, 0, 0); const x = Math.round(W / 2 - c.width / 2) + 6, y = VH - c.height + 30; CW.M16A = { c: c, x: x, y: y, cx: x + c.width / 2, top: y }; CW.M16B = { c: c, x: x, y: y + 5, cx: x + c.width / 2, top: y + 5 }; };
  M16_IMG.src = 'assets/doom/weapons/m16.png';
  /* מיני-מפה: כל העיר ב-64×48 פיקסלים בפינה השמאלית העליונה */
  const MM = canvasOf(MW, MH), MMG = MM.getContext('2d'), MMIMG = MMG.createImageData(MW, MH), MMB = new Uint32Array(MMIMG.data.buffer), MM_BASE = new Uint32Array(MW * MH);
  function baseMap() {                                                                   // שלב העיר קורא לזה שוב כשרחוב נדלק
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = GRID[y * MW + x], f = FT[y * MW + x]; let c;
      if (LV) c = LV.mapBase(x, y); else if (v === 1) c = [168, 56, 48]; else if (v === 2) c = [74, 150, 200]; else if (v >= 3 && v <= 5) c = [150, 150, 160]; else if (v === 9) c = [124, 88, 50];
      else c = f === 0 ? [30, 30, 36] : f === 1 ? [74, 74, 78] : f === 2 ? [28, 64, 28] : f === 3 ? [44, 44, 58] : f === 4 ? [96, 56, 44] : [92, 98, 108];
      MM_BASE[y * MW + x] = rgba(c[0], c[1], c[2]);
    }
  }
  baseMap();
  const PROPDEF = {
    fridge: { fb: 'fridge', h: 0.9 }, fryer: { fb: 'fryerFb', h: 0.46 }, drawer: { fb: 'drawer', h: 0.42 }, shawarma: { thing: 'shawarma', fb: 'shawarmaFb', h: 0.8, ds: 60 }, stove: { fb: 'stove', h: 0.42 }, jars: { fb: 'jars', h: 0.3 }, pans: { fb: 'pans', h: 0.3 }, sink: { fb: 'sink', h: 0.42 }, hood: { fb: 'hood', h: 0.28 }, rail: { fb: 'rail', h: 0.22 }, exitsign: { fb: 'exitsign', h: 0.12 }, laptop: { fb: 'clock', h: 0.32 }, billboard: { fb: 'clock', h: 1.25 }, radio: { thing: 'radio', fb: 'clock', h: 0.26, ds: 154 }, prep: { fb: 'prep', h: 0.42 }, freezer: { fb: 'freezer', h: 0.95 }, sacks: { fb: 'sacks', h: 0.4 }, bin: { fb: 'bin', h: 0.3 }, pitashelf: { fb: 'pitashelf', h: 0.2 }, clock: { fb: 'clock', h: 0.12 }, bennynpc: { fb: 'prep', h: 0.8 },
    tree: { thing: 'TRE1A0', fb: 'tree', h: 1.0, ds: 110 }, barrel: { thing: 'BAR1A0', fb: 'barrel', h: 0.28, ds: 128 }, lamp: { fb: 'lamp', h: 1.1 }, bench: { fb: 'bench', h: 0.32 }, trash: { fb: 'trash', h: 0.3 },
    waysign: { fb: 'waysign', h: 1.75 }, barrier: { fb: 'barrier', h: 0.42 }, crate: { fb: 'crate', h: 0.4 }, chair: { fb: 'chair', h: 0.32 }, salad: { fb: 'salad', h: 0.5 }, counter: { fb: 'counter', h: 0.45 }, table: { fb: 'table', h: 0.42 },
  };
  const PICK = { redkey: ['RKEYA0', 'key'], bluekey: ['BKEYA0', 'key'], health: ['MEDIA0', 'health'], bull: ['CLIPA0', 'bull'], bullbox: ['AMMOA0', 'bull'], shel: ['SHELA0', 'shel'], armor: ['ARM1A0', 'armor'], shotgun: ['SHOTA0', 'gun'], chaingun: ['MGUNA0', 'gun'], ssg: ['SGN2A0', 'gun'], gem: ['GEM', 'gem'], gren: ['GREN', 'gren'] };

  /* ---------- מצב המשחק ---------- */
  const canvas = document.getElementById('screen'); canvas.width = W; canvas.height = H;
  /* חלון גבוה מ-4:3: במקום פסים שחורים מעל ומתחת, התמונה מקבלת עוד EX שורות למעלה (תקרה ושמיים). בלי למתוח: הפיקסל נשאר באותה צורה.
     התלת־ממד מצויר על VH + EX שורות, וכל מה שמעליו (נשק, ידיים, סרגל) מצויר כמו תמיד ומוזז EX שורות למטה (ראו fit ו-draw) */
  const EXMAX = 40; let EX = 0;                   // 40: עד שם גם שכבת הידיים של הסקוויזר (js/doom-grip.js) מכסה
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const frame = ctx.createImageData(W, H + EXMAX), buf = new Uint32Array(frame.data.buffer);
  const zbuf = new Float32Array(W), camXs = new Float32Array(W), colAng = new Float32Array(W);
  for (let x = 0; x < W; x++) camXs[x] = 2 * x / W - 1;

  /* ציורי Freedoom: sprites.json (גודל והיסטים של דום), נשקים ב-assets/doom/weapons, חפצים ב-assets/doom/things */
  const SPRM = {}, IMG = {}, THING = {};
  /* הידיים בציורי הנשק של Freedoom (כפפות חומות) נצבעות בעור של מאור, כמו בדגם שלו. רק פיקסלים חומים-כתומים: מתכת, חוטים אדומים וכחולים נשארים */
  function skinned(name, im) {
    if (!/^(PIS|PLS|SHT2|PUNG)/.test(name)) return im;
    const c = canvasOf(im.naturalWidth, im.naturalHeight), g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const data = g.getImageData(0, 0, c.width, c.height), d = data.data, ramp = [[70, 36, 24], [148, 76, 50], [192, 106, 68], [236, 138, 88], [250, 164, 114], [255, 190, 146]];
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gr = d[i + 1], b = d[i + 2]; if (d[i + 3] < 8 || r < 40 || r - b < 22 || gr < r * 0.46 || gr > r * 0.86 || b > gr) continue;
      const t = Math.max(0, Math.min(4.999, (0.3 * r + 0.59 * gr + 0.11 * b - 36) / 26)), k = Math.floor(t), f = t - k;
      for (let j = 0; j < 3; j++) d[i + j] = ramp[k][j] + (ramp[k + 1][j] - ramp[k][j]) * f;
    }
    g.putImageData(data, 0, 0); return c;
  }
  fetch('assets/doom/sprites.json').then(function (r) { return r.json(); }).then(function (m) {
    Object.keys(m).forEach(function (name) {
      SPRM[name] = m[name]; const im = new Image();
      im.onload = function () { IMG[name] = skinned(name, im); if (m[name].dir === 'things') { const c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); THING[name] = dataOf(c); } };
      im.src = 'assets/doom/' + m[name].dir + '/' + name + '.png';
    });
  }).catch(function () { /* בלי ציורי דום: נשארים הציורים הזמניים */ });
  [['shawarma', 'assets/buildings/shawarma.png'], ['radio', 'assets/shop/radio.png'], ['MISLB0', 'assets/doom/lab/things/MISLB0.png'], ['MISLC0', 'assets/doom/lab/things/MISLC0.png'], ['MISLD0', 'assets/doom/lab/things/MISLD0.png']].forEach(function (a) { const im = new Image(); im.onload = function () { const c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); THING[a[0]] = dataOf(c); }; im.src = a[1]; });
  const FACES = new Image(); FACES.src = 'assets/doom/faces.png';                              // גיליון הפרצופים של מאור (ציור של בני): 6 עמודות × 5 שורות
  const FACE_COLS = [6, 70, 135, 199, 265, 328], FACE_ROWS = [3, 53, 101, 150, 198], FACE_W = 49, FACE_H = 46;
  const BENNY_IMG = new Image(); BENNY_IMG.onload = function () { ENEMY_TYPES.benny.spr = bennySet(BENNY_IMG); }; BENNY_IMG.src = 'assets/doom/benny.png';                    // הפנים בסרגל: מאור

  let P, enemies, pickups, particles, S, flow = new Int16Array(MW * MH), flowT = 0, spawnList = [], keys = {}, mouseDown = false, locked = false, msgT = 0, flashRed = 0, flashYel = 0, lightFlash = 0, lastLine = {}, mouseNX = 0, mouseIn = false;

  function snapFree(p) {                                                                 // אם חפץ נפל בתוך קיר או עץ: מזיזים לתא פנוי הקרוב ביותר
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let r = 1; r <= 4; r++) for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) { if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue; if (cx + ox > 0 && cy + oy > 0 && !isSolid(cx + ox, cy + oy)) { p.x = cx + ox + 0.5; p.y = cy + oy + 0.5; return; } }
  }
  function newGame() {
    P = { x: 44.5, y: 35.5, a: -Math.PI / 2, hp: 100, armor: 0, ammo: { bull: 40, shel: 8, ball: 0, gren: 2 }, max: { bull: 200, shel: 50, ball: 24, gren: 4 }, owned: { 1: true, 2: true, 3: false, 4: false, 5: true, 6: true }, cur: 2, seq: -1, seqT: 0, flashT: 0, alt: 0, bob: 0, moving: 0, swap: 0, dryT: 0, lowSaid: false, hasKeys: false, pend: null, z: 0, vz: 0, landT: 0, hop: 1 };
    enemies = []; particles = [];
    pickups = [                                                                            // במטבח רק בריאות ושריון. רוב התחמושת בחוץ ומפוזרת, כך שמאור חייב לצאת ולחזור. נשקים מופיעים רק אחרי כמה זמן (appear, בשניות)
      { x: 48.5, y: 32.5, k: 'health' }, { x: 48.5, y: 37.5, k: 'armor' },
      { x: 43.2, y: 38.5, k: 'gren' }, { x: 43.8, y: 38.5, k: 'gren' }, { x: 44.4, y: 38.5, k: 'gren' },                 // מתחת לדלפק של בנימין: אי אפשר לקחת הכול, יש תקרה של ארבעה רימונים
      { x: 42.7, y: 38.75, k: 'shotgun', wall: true, appear: 40 },                        // השוטגן על הקיר ליד הדלפק: נפתח רק אם נקנה בפיצוצייה
      { x: 6.5, y: 33.5, k: 'bull' }, { x: 23.5, y: 33.5, k: 'bull' }, { x: 17.5, y: 44.5, k: 'shel' },
      { x: 35.5, y: 35.5, k: 'bull' }, { x: 56.5, y: 27.5, k: 'shel' },
      { x: 31.5, y: 43.5, k: 'bull' }, { x: 31.5, y: 12.5, k: 'bull' }, { x: 45.5, y: 22.5, k: 'shel' }, { x: 2.5, y: 22.5, k: 'bullbox' },
      { x: 12.5, y: 17.5, k: 'bull' }, { x: 26.5, y: 7.5, k: 'shel' },
      { x: 45.5, y: 5.5, k: 'bull' }, { x: 58.5, y: 13.5, k: 'bull' }, { x: 60.5, y: 3.5, k: 'bullbox' }, { x: 40.5, y: 12.5, k: 'health' }, { x: 22.5, y: 27.5, k: 'health' },
    ];
    pickups.forEach(function (p) { p.taken = false; p.shown = p.appear === undefined; if (!p.wall && isSolid(Math.floor(p.x), Math.floor(p.y))) snapFree(p); });
    const ki = Math.floor(Math.random() * 3);                                              // מפתחות הרכב (עם שלט) נמצאים באחת משלוש המגירות במטבח (אקראי בכל משחק), בשתיים האחרות מעט תחמושת או כלום
    S = { wave: 0, toSpawn: 0, spawnT: 0, brk: 4, cleared: false, kills: 0, score: 0, dead: false, time: 0, paused: true, map: false, carOpened: false, target: null, kit: { shaw: mkKit(), fry: mkKit() }, balls: [], grenades: [], booms: [], carDone: {}, burns: 0, wavesCleared: 0, gems: 0, deathT: 0, killer: '', why: '', drawers: [0, 1, 2].map(function (i) { return { opened: false, content: i === ki ? 'keys' : pick(['bull', 'shel', 'empty']) }; }) };
    if (LV) { const g = LV.newGame(); Object.assign(P, g.player); enemies = g.enemies; pickups = g.pickups; }
    if (STORY) shopStart();
    computeFlow(); spawnList = SPAWNLIST.filter(function (s) { return flow[Math.floor(s.y) * MW + Math.floor(s.x)] >= 0; });
    if (!LV) say('start');
  }

  /* ---------- הודעות וכרזות גל ---------- */
  const msgEl = document.getElementById('msg'), waveEl = document.getElementById('wave'), waveSub = document.getElementById('waveSub');
  function say(key, force, secs) {
    const now = performance.now(); if (!force && lastLine[key] && now - lastLine[key] < 2500) return;
    const e = window.DIALOGUE.pick('doom.say.' + key); if (!e) return;
    lastLine[key] = now; msgEl.textContent = e.show; msgEl.style.top = ''; msgEl.style.direction = ''; msgEl.classList.add('on'); msgT = secs || 2.6; window.DIALOGUE.voice(e);
  }
  let bannerT = 0;
  function banner(title, sub, secs) { waveEl.firstChild.textContent = title; waveSub.textContent = sub || ''; waveEl.classList.add('on'); bannerT = secs; }

  /* ---------- צלילים ומוזיקה ----------
     צלילי Freedoom (assets/doom/sfx/<שם>.wav, או ogg/mp3) מנוגנים בקבצים. אם קובץ חסר, יש סינתזה קטנה בקוד. מוזיקה: ריף מסונתז בקוד (M מדליק ומכבה), או assets/doom/music.ogg אם קיים. */
  const SFX_NAMES = ['shot', 'shotgun', 'ssg', 'hurt', 'death', 'pick', 'weapon', 'zpain', 'sight1', 'sight2', 'sight3', 'groan', 'kill', 'kill2', 'kill3', 'wave', 'noway', 'door', 'claw', 'explode'], sfxBuf = {};
  let actx = null, musicOn = SET.music, musicGain = null, musicStep = 0, musicNext = 0, musicBuf = null, musicSrc = null;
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
      musicGain = actx.createGain(); musicGain.gain.value = 0.16 * SET.musicVol; musicGain.connect(actx.destination); musicNext = actx.currentTime + 0.2;
      fetch('assets/doom/music.ogg').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return actx.decodeAudioData(b); }).then(function (buf) { musicBuf = buf; }).catch(function () { /* סינתזה */ });
      if (LV) LV.SFX.forEach(function (n) { fetch('assets/doom/lab/sfx/' + n + '.wav').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return actx.decodeAudioData(b); }).then(function (buf) { sfxBuf[n] = buf; }).catch(function () { /* נשאר צליל מסונתז */ }); });
      setInterval(musicTick, 40); applyStation(SET.station, false);
    } catch (e) { actx = null; }
  }
  function noiseBuf(dur) { const n = (actx.sampleRate * dur) | 0, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  function sfx(kind, vol, rate) {
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      const name = kind === 'rifle' ? 'shot' : kind === 'sight' ? 'sight' + (1 + Math.floor(Math.random() * 3)) : kind === 'kill' && Math.random() < 0.6 ? 'kill' + (2 + Math.floor(Math.random() * 2)) : kind;
      const v = (vol || 0.6) * SET.sfx * (LV && LV.sfxGain ? LV.sfxGain(kind) : 1); if (v <= 0) return;       // sfxGain: שלב יכול להשתיק או להנמיך צלילים (הסוף של קרב הבוס)
      const t = actx.currentTime, out = actx.createGain(); out.gain.value = v; out.connect(actx.destination);
      if (sfxBuf[name]) {
        const s = actx.createBufferSource(), dry = DRY[name]; s.buffer = sfxBuf[name]; s.playbackRate.value = rate || rand(0.96, 1.04); s.connect(out); s.start(t);
        if (dry) { out.gain.setValueAtTime(v, t + dry[0]); out.gain.exponentialRampToValueAtTime(0.001, t + dry[1]); s.stop(t + dry[1] + 0.02); }
        return;
      }
      const tone = function (type, f0, f1, dur, v) { const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02); };
      if (name === 'shot' || name === 'shotgun' || name === 'ssg') tone('sawtooth', 160, 45, name === 'shot' ? 0.14 : 0.28, 0.8); else if (name === 'knife') tone('sawtooth', 1100, 260, 0.1, 0.22); else if (name === 'throw') tone('sine', 260, 130, 0.14, 0.35); else if (name === 'splat') tone('square', 170, 60, 0.1, 0.35); else if (name === 'thump') tone('sine', 90, 38, 0.13, 0.9); else if (name === 'jump') tone('sine', 190, 330, 0.09, 0.3); else if (name === 'explode') tone('sawtooth', 140, 26, 0.6, 1); else tone('square', 300, 100, 0.12, 0.3);
    } catch (e) { /* בלי אודיו */ }
  }
  const DRY = { rexplode: [0.4, 1.1] };                                                  // צלילים עם זנב הד ארוך: כמה שניות מלאים, ומתי נגמרים
  const RIFF = [82.4, 82.4, 164.8, 82.4, 82.4, 196, 82.4, 185, 82.4, 82.4, 164.8, 82.4, 82.4, 220, 196, 185];
  const RIFF2 = [110, 110, 220, 110, 165, 110, 247, 110, 110, 110, 220, 110, 196, 110, 247, 165], RIFF3 = [55, 55, 82.4, 55, 55, 98, 55, 92.5, 55, 55, 82.4, 55, 55, 110, 98, 92.5];
  let ST = { riff: RIFF, bpm: 150, wave: 'sawtooth' };                                    // התחנה שמנגנת עכשיו (מוזיקה מסונתזת)
  function stations() {                                                                    // תחנות הרדיו: כל שיר ב-GAME.RADIO_SONGS (data.js) הוא תחנה. עד שיש שירים, שלוש תחנות מסונתזות
    const songs = (window.GAME && GAME.RADIO_SONGS) || [];
    if (songs.length) return songs.map(function (s) { return { name: s.name, src: s.src }; });
    return [{ name: 'תחנה 1: ריף כבד', riff: RIFF, bpm: 150, wave: 'sawtooth' }, { name: 'תחנה 2: מהיר ועצבני', riff: RIFF2, bpm: 190, wave: 'sawtooth' }, { name: 'תחנה 3: איטי ומאיים', riff: RIFF3, bpm: 100, wave: 'square' }];
  }
  function applyStation(i, announce) {
    const list = stations(), st = list[((i % list.length) + list.length) % list.length];
    if (announce) { msgEl.textContent = '♪ ' + st.name; msgEl.classList.add('on'); msgT = 2.6; }
    if (musicSrc) { try { musicSrc.stop(); } catch (e) { /* ignore */ } musicSrc = null; }
    if (st.src) {
      if (actx) fetch(st.src).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return actx.decodeAudioData(b); }).then(function (buf) { musicBuf = buf; }).catch(function () { musicBuf = null; say('radioMissing', true); });
    } else { musicBuf = null; ST = st; musicStep = 0; }
  }
  function musicTick() {
    const lm = LV && LV.music ? LV.music() : null;                                          // שלב עם ריף משלו (קרב הבוס)
    if (!actx || S.paused || (LV ? !lm : !musicOn)) { if (musicSrc && (!musicOn || S.paused)) { try { musicSrc.stop(); } catch (e) { /* ignore */ } musicSrc = null; } if (actx) musicNext = Math.max(musicNext, actx.currentTime + 0.1); return; }
    if (lm) ST = lm; else if (musicBuf) { if (!musicSrc) { musicSrc = actx.createBufferSource(); musicSrc.buffer = musicBuf; musicSrc.loop = true; musicSrc.connect(musicGain); musicSrc.start(); } return; }
    const dur = 60 / ST.bpm / 2;
    while (musicNext < actx.currentTime + 0.25) {
      const t = musicNext, i = musicStep, o = actx.createOscillator(), g = actx.createGain(), ws = actx.createWaveShaper(), lp = actx.createBiquadFilter(), curve = new Float32Array(256);
      for (let k = 0; k < 256; k++) { const x = k / 128 - 1; curve[k] = Math.tanh(x * 6); }
      ws.curve = curve; lp.type = 'lowpass'; lp.frequency.value = 1500; o.type = ST.wave; o.frequency.value = ST.riff[i];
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
  function blockedAt(x, y, r, z) {                                                            // האם עיגול ברדיוס r בנקודה חוסם בקיר או בעצם
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (!isSolid(cx, cy)) continue;
      const nx = clamp(x, cx, cx + 1), ny = clamp(y, cy, cy + 1);
      if ((x - nx) * (x - nx) + (y - ny) * (y - ny) < r * r) return true;
    }
    for (let i = 0; i < CIRCLES.length; i++) { const c = CIRCLES[i]; if (c.top !== undefined && z > c.top) continue; if ((x - c.x) * (x - c.x) + (y - c.y) * (y - c.y) < (r + c.r) * (r + c.r)) return true; }
    return false;
  }
  function moveBody(b, dx, dy, r) {
    const barred = LV && LV.barred;                                                       // קירות שאינם תאים במפה: האולם העגול, מעקות, זכוכית
    if (!blockedAt(b.x + dx, b.y, r, b.z) && !(barred && barred(b, b.x + dx, b.y, r))) b.x += dx;
    if (!blockedAt(b.x, b.y + dy, r, b.z) && !(barred && barred(b, b.x, b.y + dy, r))) b.y += dy;
  }
  const groundAt = function (x, y, z) { return LV && LV.ground ? LV.ground(x, y, z) : 0; };      // גובה הרצפה: מדרגות ומשטחים בזירת הבוס (z: באיזו קומה עומדים)
  function stepPlayer(b, dx, dy, r) {                                                      // כמו moveBody, ועוד: עולים מדרגה נמוכה, ולא מטפסים על משטח גבוה
    if (!LV || !LV.ground) { moveBody(b, dx, dy, r); return; }
    const x = b.x, y = b.y;
    moveBody(b, dx, 0, r); if (groundAt(b.x, b.y, b.z) - b.z > 0.23) b.x = x;
    const mx = b.x; moveBody(b, 0, dy, r); if (groundAt(mx, b.y, b.z) - b.z > 0.23) b.y = y;
    const g = groundAt(b.x, b.y, b.z); if (g > b.z) b.z = g;
  }

  const hasAmmoFor = function (n) { const w = WEAPONS[n]; return !w.ammo || P.ammo[w.ammo] >= w.per; };
  function autoSwitch() { const order = LV ? LV.AUTO : STORY ? [2] : [3, 4, 2, 6]; for (let i = 0; i < order.length; i++) { const n = order[i]; if (P.owned[n] && hasAmmoFor(n)) { setWeapon(n); return; } } setWeapon(1); }
  function meleeHit() {                                                                    // דקירה: הזומבי הקרוב ביותר מול הפנים, עד טווח קצר
    const w = WEAPONS[1]; let best = null, bd = 99;
    enemies.forEach(function (e) {
      if (e.state === 'die' || e.state === 'dead') return;
      const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy); if (d > w.range + 0.25 * (e.hm || 1)) return;
      const a = Math.atan2(dy, dx) - P.a, na = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (na > 0.6 && d > 0.45) return;
      if (d < bd) { bd = d; best = e; }
    });
    if (best) { sfx('claw', 0.7); hit(best, w.dmg * rand(0.9, 1.2), Math.cos(P.a), Math.sin(P.a)); }
  }
  function throwBall() { const dx = Math.cos(P.a), dy = Math.sin(P.a); S.balls.push({ x: P.x + dx * 0.35, y: P.y + dy * 0.35, z: 0.4, vz: 1.8, dx: dx, dy: dy, sp: 10, life: 2.5 }); }
  function updateBalls(dt) {
    S.balls = S.balls.filter(function (b) {
      b.life -= dt; b.x += b.dx * b.sp * dt; b.y += b.dy * b.sp * dt; b.z += b.vz * dt; b.vz -= 7 * dt;
      let end = b.life <= 0 || b.z <= 0 || isOpaque(Math.floor(b.x), Math.floor(b.y));
      if (!end) for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e.state === 'die' || e.state === 'dead') continue; if (Math.hypot(e.x - b.x, e.y - b.y) < 0.32 * (e.hm || 1) && b.z < 0.85) { hit(e, WEAPONS[6].dmg * rand(0.85, 1.25), b.dx, b.dy); end = true; break; } }
      if (end) { for (let i = 0; i < 6; i++) particles.push({ x: b.x, y: b.y, z: Math.max(0.05, b.z), t: 0.4, c: i % 2 ? [226, 236, 246] : [172, 112, 50], vx: rand(-1, 1), vy: rand(-1, 1) }); sfx('splat', 0.3); }
      return !end;
    });
  }
  function throwGrenade() { const dx = Math.cos(P.a), dy = Math.sin(P.a); S.grenades.push({ x: P.x + dx * 0.4, y: P.y + dy * 0.4, z: 0.45, vz: 2.4, dx: dx, dy: dy, sp: 6.5, t: 2.2 }); }
  function explode(g) {                                                                    // פיצוץ: מפיל זומבים ברדיוס, וכואב גם למאור אם הוא קרוב
    sfx('explode', 1); lightFlash = 0.6; S.booms.push({ x: g.x, y: g.y, t: 0, barrel: !!(g.by && g.by.key === 'lab_barrel') }); if (LV) LV.boom(g);
    enemies.forEach(function (e) { if (e.state === 'die' || e.state === 'dead') return; const ex = e.x - g.x, ey = e.y - g.y, d = Math.hypot(ex, ey); if (d < 3.4 && lineClear(g.x, g.y, e.x, e.y)) hit(e, 150 * (1 - d / 3.4) + 12, ex / (d || 1), ey / (d || 1)); });
    const dp = Math.hypot(P.x - g.x, P.y - g.y); if (dp < 3 && !S.dead && lineClear(g.x, g.y, P.x, P.y)) hurtPlayer(Math.round(60 * (1 - dp / 3)) + 6, g.by || { key: 'grenade' });
  }
  function updateGrenades(dt) {
    S.grenades = S.grenades.filter(function (g) {
      g.t -= dt; g.vz -= 9 * dt; g.z += g.vz * dt;
      if (g.z <= 0.05) { g.z = 0.05; if (Math.abs(g.vz) > 0.8) g.vz = -g.vz * 0.45; else g.vz = 0; g.sp *= 0.7; }
      const nx = g.x + g.dx * g.sp * dt, ny = g.y + g.dy * g.sp * dt;
      if (blockedAt(nx, g.y, 0.12)) g.dx = -g.dx * 0.5; else g.x = nx;
      if (blockedAt(g.x, ny, 0.12)) g.dy = -g.dy * 0.5; else g.y = ny;
      if (g.t <= 0) { explode(g); return false; }
      return true;
    });
    S.booms.forEach(function (b) { b.t += dt; }); S.booms = S.booms.filter(function (b) { return b.t < (b.barrel ? 0.75 : 0.95); });
  }
  function fire() {
    if (LV && LV.fire && !S.dead && LV.fire()) return;                                      // קרב הבוס: לפעמים הירי הוא משהו אחר
    const w = WEAPONS[P.cur]; if (!w || P.seq >= 0 || S.dead || P.swap > 0 || P.pend) return;
    if (w.ammo && P.ammo[w.ammo] < w.per) { if (P.dryT <= 0) { sfx('noway'); P.dryT = 0.5; } return; }
    if (w.ammo) P.ammo[w.ammo] -= w.per;
    if (LV && !w.melee) LV.noise();
    P.seq = 0; P.seqT = w.seq[0][1] * TIC; P.flashT = 0; P.alt ^= 1;
    if (w.melee || w.thrown) { sfx(w.snd, 0.5); P.pend = { t: w.delay * TIC, fn: w.melee ? meleeHit : w.grenade ? throwGrenade : throwBall }; return; }
    if (w.proj) { sfx(w.snd, 0.8); if (w.delay) P.pend = { t: w.delay * TIC, fn: function () { lightFlash = 0.35; LV.launch(w); } }; else { lightFlash = 0.25; LV.launch(w); } return; }
    lightFlash = 0.2; sfx(w.snd, w.plasma ? 0.35 : 0.75);
    for (let i = 0; i < w.pellets; i++) {
      const a = P.a + (Math.random() - 0.5) * 2 * w.spread, dx = Math.cos(a), dy = Math.sin(a), wallD = castDist(P.x, P.y, dx, dy, 60);
      let best = null, bestT = wallD;
      enemies.forEach(function (e) {
        if (e.state === 'die' || e.state === 'dead') return;
        if (e.high && P.z < 0.12) return;                                                // עין הפורטל תלויה גבוה: פוגעים בה רק בקפיצה
        const ex = e.x - P.x, ey = e.y - P.y, t = ex * dx + ey * dy;
        if (t <= 0 || t >= bestT) return;
        if (Math.abs(ex * dy - ey * dx) < 0.27 * (e.hm || 1)) { best = e; bestT = t; }
      });
      if (best) hit(best, w.dmg * rand(0.85, 1.2), dx, dy);
      else if (!LV && bestT < 60) particles.push({ x: P.x + dx * (wallD - 0.05), y: P.y + dy * (wallD - 0.05), z: 0.5, t: 0.25, c: [190, 180, 150] });
      if (LV) LV.shot(w, dx, dy, wallD, best, bestT);
    }
  }
  function drop(e) {                                                                       // זומבים משאירים תחמושת (יותר מבעבר) ויהלומים נוצצים שהם נקודות
    if (LV) { LV.drop(e); return; }
    const r = Math.random(), k = r < 0.2 ? 'bull' : r < 0.28 ? (STORY ? 'bull' : 'shel') : r < 0.33 ? 'health' : null;
    if (k) pickups.push({ x: e.x, y: e.y, k: k, taken: false, shown: true, life: 60 });
    const gems = e.boss || e.key === 'benny' ? 4 : Math.random() < 0.35 ? 1 : 0;
    for (let i = 0; i < gems; i++) pickups.push({ x: e.x + rand(-0.4, 0.4), y: e.y + rand(-0.4, 0.4), k: 'gem', taken: false, shown: true, life: 30 });
  }
  function hit(e, dmg, dx, dy) {
    if (LV && e.type.big) { LV.bossHit(e, dmg, dx, dy); return; }                          // הבוס הגדול: השלב מנהל את החיים שלו
    if (LV) LV.wake(e);
    const tp = e.type, solid = tp.noPain || tp.prop;                                          // painC: אויבים כבדים לא תמיד נרתעים
    e.hp -= dmg; if (!solid && (tp.painC === undefined || Math.random() < tp.painC)) { e.pain = 0.18; e.state = 'pain'; } if (!tp.prop && Math.random() < 0.5) sfx('zpain', 0.35);
    if (!solid) moveBody(e, dx * Math.min(0.22, dmg * 0.012), dy * Math.min(0.22, dmg * 0.012), 0.24);        // דחיפה אחורה מהירי
    if (LV) LV.onHit(e, dmg, dx, dy); else for (let i = 0; i < 4; i++) particles.push({ x: e.x - dx * 0.2, y: e.y - dy * 0.2, z: rand(0.25, 0.5), t: 0.35, c: tp.blood, vx: rand(-1, 1), vy: rand(-1, 1) });
    if (e.hp <= 0) {
      if (LV) LV.onDeath(e, dmg);
      e.state = 'die'; e.t = 0; S.score += tp.score * (e.boss ? 3 : 1);
      if (!tp.prop) { S.kills++; face('grin', 0.9, 2); say('kill'); sfx('kill', LV ? 0.35 : 0.6); }
      drop(e);
      if (!LV) for (let i = 0; i < 10; i++) particles.push({ x: e.x, y: e.y, z: rand(0.2, 0.6), t: 0.55, c: tp.blood, vx: rand(-1.6, 1.6) + dx, vy: rand(-1.6, 1.6) + dy });
    }
  }
  /* פרצופו של מאור בסרגל (גיליון הפרצופים של בני): מגיב למה שקורה. face(סוג, שניות, עדיפות) קובע פרצוף זמני, ובלי זה יש מצב רגיל עם הבטות ומצמוצים */
  const FACE_SETS = { idle: [[0, 0], [5, 0], [0, 1]], glance: [[1, 0], [2, 0], [1, 1]], blink: [[3, 0]], happy: [[2, 1], [3, 1]], grin: [[4, 1], [5, 1]], laugh: [[3, 2], [4, 2]], shout: [[2, 2]], angry: [[5, 2], [5, 3]], scared: [[1, 3], [2, 3]], hurtbad: [[0, 3]], worried: [[3, 3], [2, 3]], sad: [[4, 3], [0, 4]], tired: [[1, 4], [2, 4]], annoyed: [[0, 4]], dead: [[4, 4]] };
  const FACE = { f: [0, 0], until: 0, prio: 0 };
  function face(kind, secs, prio) { const now = performance.now() / 1000; if (FACE.until > now && prio < FACE.prio) return; FACE.f = pick(FACE_SETS[kind]); FACE.until = now + secs; FACE.prio = prio; }
  function currentFace() {
    const now = performance.now() / 1000;
    if (S.dead) return FACE.until > now ? FACE.f : FACE_SETS.dead[0];
    if (now < FACE.until) return FACE.f;
    FACE.prio = 0;
    if (P.hp < 35) return FACE_SETS.sad[Math.floor(now / 3) % 2];
    const cyc = now % 6, k = Math.floor(now / 6) % 3;
    if (cyc > 5.82) return FACE_SETS.blink[0];
    if (cyc > 2.4 && cyc < 3.3) return FACE_SETS.glance[k];
    return FACE_SETS.idle[k === 1 && cyc > 4.6 ? 1 : 0];
  }
  const KILLER = { walker: 'מלצר זומבי', runner: 'שליח זומבי', tank: 'שף זומבי', benny: 'בנימין', grenade: 'הרימון של עצמך' };
  function hurtPlayer(dmg, by) {
    if (S.dead || (LV && LV.safe && LV.safe())) return;
    const ab = Math.min(P.armor, Math.ceil(dmg / 3)); P.armor -= ab; P.hp -= dmg - ab; flashRed = 0.35; sfx('hurt', 0.7); face(dmg >= 18 ? 'hurtbad' : 'scared', 0.8, 3);
    if (P.hp <= 35 && !P.lowSaid) { P.lowSaid = true; say('low', true); } else say('hurt');
    if (P.hp <= 0) endGame(by ? (KILLER[by.key] || (by.type && by.type.name) || 'זומבי') + (by.boss ? ' ענק' : '') : 'פציעות', null);
  }
  function endGame(killer, why) {                                                          // המוות מתעכב רגע (לראות את המכה) ואז נפתח מסך הסיכום
    if (S.dead) return; P.hp = 0; S.dead = true; S.deathT = killer === 'בנימין' ? 2 : 1.6; S.killer = killer; S.why = why || '';
    say('dead', true); sfx('death', 0.8); face(killer === 'בנימין' ? 'hurtbad' : 'dead', 5, 9);
  }
  const fmtTime = function (s) { const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; };
  function showDeath() {                                                                   // מסך סיכום: מי הרג אותך, גלים, חיסולים, זמן, יהלומים, ניקוד ושיא
    if (LV) { openMenu('dead', 'מאור נפל', '', LV.deathRows()); return; }
    if (STORY) { objective(''); openMenu('dead', 'מאור נפל', '', [['נהרגת על ידי', S.killer], ['זומבים שחוסלו', S.kills], ['זמן', fmtTime(S.time)]]); return; }
    const bonus = Math.floor(S.time), total = S.score + bonus; let best = 0; try { best = +localStorage.getItem('doom.best.v1') || 0; } catch (e) { /* ignore */ }
    const record = total > best; if (record) { try { localStorage.setItem('doom.best.v1', String(total)); } catch (e) { /* ignore */ } }
    const rows = [['נהרגת על ידי', S.killer + (S.why ? ' (' + S.why + ')' : '')], ['הגעת לגל', S.wave], ['גלים שנוקו', S.wavesCleared], ['זומבים שחוסלו', S.kills], ['זמן הישרדות', fmtTime(S.time)], ['יהלומים שנאספו', S.gems], ['מנות שנשרפו', S.burns], ['ניקוד', total], ['השיא שלך', Math.max(best, total) + (record ? ' (שיא חדש!)' : '')]];
    openMenu('dead', S.killer === 'בנימין' ? 'בנימין הרג אותך' : 'מאור נפל', '', rows);
  }
  function summonBenny(why) {                                                              // מנה שנשרפה: בנימין מגיע, רץ במהירות מטורפת, ואחרי מכה אחת מאור מת
    if (enemies.some(function (e) { return e.key === 'benny' && e.state !== 'dead' && e.state !== 'die'; })) return;
    const sp = pickSpawn(), tp = ENEMY_TYPES.benny;
    enemies.push({ x: sp.x, y: sp.y, type: tp, key: 'benny', hp: tp.hp, hm: 1, state: 'walk', t: 0, atkT: 0.5, pain: 0, anim: 0, spd: 1, groan: 999, boss: false, why: why });
    banner('בנימין מגיע!', why, 3.4); sfx('wave', 0.7); sfx('noway', 0.7); face('hurtbad', 5, 4);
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
    const tankP = w >= 3 ? Math.min(0.45, 0.05 * (w - 2)) : 0, runP = w >= 2 ? Math.min(0.4, 0.04 * w + 0.1) : 0, key = typeKey || (r < tankP ? 'tank' : r < tankP + runP ? 'runner' : 'walker'), tp = ENEMY_TYPES[key];
    enemies.push({ x: sp.x + rand(-0.3, 0.3), y: sp.y + rand(-0.3, 0.3), type: tp, key: key, hp: tp.hp * (1 + 0.09 * w + 0.004 * w * w) * (boss ? 3 + w / 5 : 1), hm: boss ? 1.2 : 1, state: 'walk', t: 0, atkT: 0.4, pain: 0, anim: Math.random() * 4, spd: rand(0.9, 1.1) * Math.min(1.9, 1 + 0.04 * w), groan: rand(1, 5), boss: !!boss });
  }
  function startWave(n) {
    S.wave = n; S.toSpawn = Math.round(8 + 5 * n + 0.45 * n * n); S.spawnT = 1.2; S.cleared = false;
    banner('גל ' + n, 'זומבים: ' + S.toSpawn + (n % 5 === 0 ? ' ובוס!' : ''), 3.4); sfx('wave', 0.6); say('wave', true); face('angry', 1.8, 2);
    if (n % 5 === 0) for (let b = 0; b < 1 + Math.floor(n / 20); b++) spawnEnemy('tank', true);
  }
  function waveLoot() {                                                                    // בסוף כל גל: פריט אחד בלבד, קרוב למסעדה
    for (let tries = 0; tries < 40; tries++) {
      const x = 44.5 + rand(-11, 11), y = 34.5 + rand(-9, 9);
      if (!isSolid(Math.floor(x), Math.floor(y)) && !insideBuilding(Math.floor(x), Math.floor(y))) { const r = Math.random(); pickups.push({ x: x, y: y, k: r < 0.5 ? 'bull' : r < 0.8 ? 'shel' : 'health', taken: false, life: 120 }); return; }
    }
  }
  const zsolid = function (x, y) { return isSolid(x, y) || (x >= 0 && y >= 0 && x < MW && y < MH && ZBLOCK[y * MW + x] === 1); };       // לזומבים גם שולחנות וכיסאות הם מכשול (השחקן יכול ללכת ביניהם)
  const lineFree = function (x0, y0, x1, y1) {                                             // האם אפשר ללכת ישר (בלי קיר, שולחן, ספסל וכו' בדרך, עם מרווח לצדדים)
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); if (d > 12) return false;
    const n = Math.ceil(d / 0.3), nx = -dy / (d || 1) * 0.28, ny = dx / (d || 1) * 0.28;
    for (let i = 1; i < n; i++) { const k = i / n, x = x0 + dx * k, y = y0 + dy * k; if (zsolid(Math.floor(x), Math.floor(y)) || zsolid(Math.floor(x + nx), Math.floor(y + ny)) || zsolid(Math.floor(x - nx), Math.floor(y - ny))) return false; }
    return true;
  };
  function computeFlow() {                                                                 // מרחק (בתאים) מהשחקן לכל תא פנוי: כך הזומבים מוצאים דרך סביב קירות ועצמים
    flow.fill(-1); const q = [], px = Math.floor(P.x), py = Math.floor(P.y); flow[py * MW + px] = 0; q.push(px, py);
    for (let i = 0; i < q.length; i += 2) {
      const x = q[i], y = q[i + 1], d = flow[y * MW + x];
      for (let k = 0; k < 4; k++) { const nx = x + (k === 0) - (k === 1), ny = y + (k === 2) - (k === 3); if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || zsolid(nx, ny) || flow[ny * MW + nx] >= 0) continue; flow[ny * MW + nx] = d + 1; q.push(nx, ny); }
    }
  }
  function updateEnemy(e, dt) {
    e.anim += dt * (e.key === 'benny' ? 10 : e.key === 'runner' || e.key === 'city_runner' ? 8 : 5);
    if (e.state === 'die') { e.t += dt; if (e.t > (e.type.dieT || 0.8)) e.state = 'dead'; return; }
    if (e.state === 'dead') return;
    if (e.asleep) { LV.sleeper(e, dt); return; }
    if (e.pain > 0) { e.pain -= dt; if (e.pain <= 0) e.state = 'walk'; return; }
    if (LV && LV.ai(e, dt)) return;                                                        // ירי מרחוק, זינוק, או עצם שלא זז
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy);
    e.face = Math.atan2(dy, dx);
    if (d < (e.type.reach || 0.75 * (e.hm || 1))) {                                                          // תקיפה בטווח קרוב
      e.state = 'attack';
      if (e.type.instakill) { if (!e.engaged) { e.engaged = true; e.atkT = 0.35; } e.atkT -= dt; if (e.atkT <= 0 && !S.dead) { flashRed = 0.8; sfx('claw', 0.9); endGame('בנימין', e.why); } return; }
      e.atkT -= dt;
      if (e.atkT <= 0) { e.atkT = e.type.rate || 0.9; hurtPlayer(e.type.dmg * rand(0.8, 1.2) * (e.boss && !LV ? 1.5 : 1), e); }
      return;
    }
    e.state = 'walk';
    if (e.type.noclip) { e.stepT = (e.stepT || 0) - dt; if (e.stepT <= 0) { e.stepT = 0.11; sfx('thump', clamp(1.15 - d / 22, 0.15, 1)); } e.groan -= dt; if (e.groan <= 0) { sfx('sight', clamp(1.1 - d / 30, 0.25, 1), 0.5); e.groan = 1.3; } }                // בנימין: צעדים כבדים ושאגה עמוקה, חזקים ככל שהוא קרוב
    else { e.groan -= dt; if (e.groan <= 0 && d < 12) { sfx(Math.random() < 0.5 ? 'groan' : 'sight', 0.35); e.groan = rand(4, 9); } }
    let tx = P.x, ty = P.y;
    if (!e.type.noclip && !lineFree(e.x, e.y, P.x, P.y)) {
      const cx = Math.floor(e.x), cy = Math.floor(e.y); let bd = flow[cy * MW + cx] < 0 ? 9999 : flow[cy * MW + cx], bx = cx, by = cy;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue; const nx = cx + ox, ny = cy + oy; if (zsolid(nx, ny)) continue;
        if (ox && oy && (zsolid(cx + ox, cy) || zsolid(cx, cy + oy))) continue;
        const v = flow[ny * MW + nx]; if (v >= 0 && v < bd) { bd = v; bx = nx; by = ny; }
      }
      tx = bx + 0.5; ty = by + 0.5;
    }
    const mx = tx - e.x, my = ty - e.y, md = Math.hypot(mx, my) || 1, sp = e.type.speed * e.spd * dt;
    e.face = Math.atan2(my, mx);
    if (e.type.noclip) { e.x += mx / md * sp; e.y += my / md * sp; return; }                // בנימין עובר דרך הכול, בקו ישר, כמו טיל
    if (e.sideT > 0) { e.sideT -= dt; moveBody(e, -my / md * e.side * sp, mx / md * e.side * sp, 0.24); }                // אם נתקע: צעד קצר הצידה ואז ממשיך (לא קופץ)
    else {
      const bx0 = e.x, by0 = e.y; moveBody(e, mx / md * sp, my / md * sp, 0.24);
      if (Math.hypot(e.x - bx0, e.y - by0) < sp * 0.3) { e.stuckT = (e.stuckT || 0) + dt; if (e.stuckT > 0.35) { e.stuckT = 0; e.sideT = 0.45; e.side = Math.random() < 0.5 ? 1 : -1; } } else e.stuckT = 0;
    }
    enemies.forEach(function (o) { if (o === e || o.state === 'die' || o.state === 'dead' || o.type.prop) return; const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od < 0.4 && od > 0.001) moveBody(e, ox / od * dt * 0.8, oy / od * dt * 0.8, 0.24); });
  }

  /* ---------- עדכון ---------- */
  function setWeapon(n) { if (!WEAPONS[n] || !P.owned[n] || P.cur === n || (LV && LV.noSwitch && LV.noSwitch())) return; P.cur = n; P.seq = -1; P.swap = 0.25; sfx('weapon', 0.3); }
  function cycleWeapon(dir) { const order = SLOTS.filter(function (n) { return P.owned[n] && (n === P.cur || hasAmmoFor(n)); }); let i = order.indexOf(P.cur); i = (i + dir + order.length) % order.length; setWeapon(order[i]); }
  function give(p) {                                                                       // איסוף. מחזיר false אם אין צורך או שהחפץ נעול
    const k = p.k;
    if (LV) { const r = LV.give(p); if (r !== null) return r; }
    if (k === 'health') { if (P.hp >= 100) return false; P.hp = Math.min(100, P.hp + 20); say('health'); P.lowSaid = false; }
    else if (k === 'bull') { if (P.ammo.bull >= P.max.bull) return false; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 10); say('ammo'); }
    else if (k === 'gem') { S.gems++; S.score += 25; }
    else if (k === 'gren') { if (P.ammo.gren >= P.max.gren) { say('grenFull'); return false; } P.ammo.gren++; say('gren'); }
    else if (k === 'bullbox') { if (P.ammo.bull >= P.max.bull) return false; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 25); say('ammo'); }
    else if (k === 'shel') { if (P.ammo.shel >= P.max.shel) return false; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 4); say('shells'); }
    else if (k === 'armor') { if (P.armor >= 100) return false; P.armor = Math.min(100, P.armor + 25); say('armor'); }
    else if (k === 'shotgun') { if (!HAS_SHOTGUN) { say('locked'); return false; } P.owned[3] = true; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 4); setWeapon(3); say('gun', true); }
    else if (k === 'chaingun') { P.owned[4] = true; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 20); setWeapon(4); say('gun', true); }
    else if (k === 'ssg') { P.owned[5] = true; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 4); setWeapon(5); say('gun', true); }
    return true;
  }
  /* ---------- אינטראקציה (E): מגירות, מקרר (כדורי פלאפל קפואים), שווארמה, מכונת טיגון והרכב של מאור. בלי מפתחות הרכב נעול ---------- */
  const hintEl = document.getElementById('hint'), TARGETS = { drawer: 1.5, shawarma: 1.5, fryer: 1.5, fridge: 1.5, car: 2, radio: 1.8, laptop: 1.8 };
  const lapView = document.getElementById('lapview'); lapView.querySelector('img').src = LAP_SRC;
  function showLaptop(on) { if (lapView.hidden !== !on) lapView.hidden = !on; }                  // מבט מקרוב על מסך הלפטופ: E פותח וסוגר, וגם נסגר כשמתרחקים או מפנים את המבט
  function radioUse() {                                                                    // הרדיו מחליף תחנה (המוזיקה לא נכבית). אם השחקן קבע בהגדרות מוזיקה קבועה, הוא לא מחליף
    if (SET.lock) { say('radioLocked', true); sfx('noway', 0.3); return; }
    SET.station = (SET.station + 1) % stations().length; saveSet(); musicOn = true; SET.music = true; applyStation(SET.station, true); sfx('pick', 0.4);
  }
  const SHOP_OFF = { drawer: 1, shawarma: 1, fryer: 1, fridge: 1 };
  function findTarget() {
    if (LV) return LV.target();
    let best = null, bs = 99;
    PROPS.forEach(function (p) {
      if (!p.maor && !TARGETS[p.kind]) return;
      if (STORY && (p.maor || SHOP_OFF[p.kind])) return;                                  // בסיפור אין מטבח לטפל בו ואין מפתחות: רק רדיו, לפטופ וחיפוש ברכבים
      const dx = p.x - P.x, dy = p.y - P.y, d = Math.hypot(dx, dy); if (d > (p.maor ? 2.3 : TARGETS[p.kind])) return;
      const a = Math.atan2(dy, dx) - P.a, na = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (na > 0.9 && d > 0.7) return;
      const sc = d + na * 0.9; if (sc < bs) { bs = sc; best = p; }
    });
    return best;
  }
  function hintFor(p) {
    if (LV) return LV.hint(p);
    if (p.maor) return S.carOpened ? '' : (P.hasKeys ? 'E: לפתוח את הרכב של מאור' : 'E: הרכב נעול');
    if (p.kind === 'drawer') return S.drawers[p.id].opened ? '' : 'E: לחפש במגירה';
    if (p.kind === 'radio') return SET.lock ? 'מוזיקה קבועה (נעול בהגדרות)' : 'E: להחליף תחנה ברדיו';
    if (p.kind === 'laptop') return lapView.hidden ? 'E: להסתכל בלפטופ' : 'E: לסגור';
    if (p.kind === 'car') return S.carDone[p.cid] ? '' : 'E: לחפש ברכב';
    if (p.kind === 'fridge') return 'E: לקחת כדורי פלאפל קפואים';
    const st = S.kit[p.kind === 'shawarma' ? 'shaw' : 'fry'];
    if (st.burnt) return 'E: לנקות את הקלקול ולהתחיל מחדש';
    if (st.t < 0.2) return '';
    return p.kind === 'shawarma' ? 'E: לסובב את השווארמה' : 'E: להחליף את הפלאפל בשמן';
  }
  function updateHint() { S.target = findTarget(); if (!S.target || S.target.kind !== 'laptop' || S.dead) showLaptop(false); const t = S.target ? hintFor(S.target) : ''; hintEl.textContent = t; hintEl.classList.toggle('on', !!t); }
  function useTarget() {
    const p = S.target; if (!p || S.dead || S.paused) return;
    if (LV) { LV.use(p); return; }
    if (p.maor) {
      if (S.carOpened) return;
      if (!P.hasKeys) { say('carlocked', true); sfx('noway', 0.5); return; }
      S.carOpened = true; face('grin', 2.4, 2); P.hasKeys = false; P.owned[4] = true; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 40); setWeapon(4); say('m16', true); sfx('weapon', 0.6); return;
    }
    if (p.kind === 'radio') { radioUse(); return; }
    if (p.kind === 'laptop') { const open = lapView.hidden; showLaptop(open); if (open) { say('laptop', true); sfx('pick', 0.3); } updateHint(); return; }
    if (p.kind === 'car') {                                                                // חיפוש ברכב: אפשר למצוא כל לוט (רימון, תחמושת, בריאות, שריון, יהלומים) או כלום
      if (S.carDone[p.cid]) return; S.carDone[p.cid] = true; sfx('door', 0.4); const r = Math.random();
      if (r < 0.14) { if (P.ammo.gren < P.max.gren) { P.ammo.gren++; say('carGren', true); sfx('pick', 0.5); face('happy', 1.4, 1); } else { S.carDone[p.cid] = false; say('grenFull', true); } }
      else if (r < 0.38) { P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 8); say('ammo', true); }
      else if (r < 0.48 && !STORY) { P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 3); say('shells', true); }
      else if (r < 0.60) { P.hp = Math.min(100, P.hp + 15); say('health', true); }
      else if (r < 0.66) { P.armor = Math.min(100, P.armor + 20); say('armor', true); }
      else if (r < 0.80) { S.gems += 2; S.score += 50; say('carLoot', true); }
      else say('empty', true);
      return;
    }
    if (p.kind === 'fridge') {
      if (P.ammo.ball >= P.max.ball) { say('fridgeFull', true); return; }
      P.ammo.ball = Math.min(P.max.ball, P.ammo.ball + 8); sfx('door', 0.5); say('balls', true);
      if (P.cur !== 6 && !hasAmmoFor(P.cur)) setWeapon(6);
      return;
    }
    if (p.kind === 'shawarma' || p.kind === 'fryer') {
      const k = p.kind === 'shawarma' ? 'shaw' : 'fry', st = S.kit[k];
      if (!st.burnt && st.t < 0.2) { say('fresh', true); return; }
      const wasBurnt = st.burnt; S.kit[k] = mkKit(); sfx('pick', 0.6); say(wasBurnt ? 'cleaned' : (k === 'shaw' ? 'turned' : 'swapped'), true); return;
    }
    const d = S.drawers[p.id]; if (d.opened) return;
    d.opened = true; sfx('door', 0.5);
    if (d.content === 'keys') { P.hasKeys = true; say('keys', true); }
    else if (d.content === 'bull') { P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 8); say('ammo'); }
    else if (d.content === 'shel') { P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 3); say('shells'); }
    else say('empty', true);
  }
  /* המטבח נשרף אם לא מטפלים בו: t=0 טרי, t=1 נשרף. השווארמה צריכה סיבוב והפלאפל בשמן צריך החלפה. כהה יותר ויותר, עשן, הודעות, ואז כאב */
  const KIT_SECS = { shaw: 100, fry: 130 }, KIT_POS = { shaw: [49.5, 34.5], fry: [49.5, 32.5] };
  const mkKit = function () { return { t: 0, said: 0, burnt: false, smokeT: 0, puff: 0 }; };
  const kitBurn = function (k) { const st = S.kit[k]; return st.burnt ? 1 : clamp((st.t - 0.25) / 0.75, 0, 1); };
  function updateKitchen(dt) {
    ['shaw', 'fry'].forEach(function (k) {
      const st = S.kit[k], pos = KIT_POS[k], sh = k === 'shaw';
      if (!S.dead) {
        if (!st.burnt) {
          st.t += dt / KIT_SECS[k];
          if (st.t >= 0.55 && st.said < 1) { st.said = 1; face('worried', 3, 2); say(sh ? 'hurryShaw' : 'hurryFry', true, 4.2); }
          if (st.t >= 0.82 && st.said < 2) { st.said = 2; face('scared', 3, 3); say(sh ? 'urgentShaw' : 'urgentFry', true, 4.2); sfx('noway', 0.5); }
          if (st.t >= 1) { st.t = 1; st.burnt = true; S.burns++; summonBenny(sh ? 'השווארמה נשרפה' : 'הפלאפל נשרף'); }
        }
      }
      if (st.t > 0.7) {
        st.puff -= dt;
        if (st.puff <= 0) {
          st.puff = st.burnt ? 0.07 : 0.22;
          particles.push({ x: pos[0] + rand(-0.15, 0.15), y: pos[1] + rand(-0.15, 0.15), z: 0.5, t: 1.4, c: st.burnt ? [70, 70, 74] : [150, 150, 156], vx: rand(-0.1, 0.1), vy: rand(-0.1, 0.1), vz: 0.38, sz: 0.045 });
          if (st.burnt && Math.random() < 0.5) particles.push({ x: pos[0] + rand(-0.12, 0.12), y: pos[1] + rand(-0.12, 0.12), z: 0.4, t: 0.5, c: [244, 120, 30], vx: rand(-0.05, 0.05), vy: rand(-0.05, 0.05), vz: 0.5, sz: 0.05 });
        }
      }
    });
  }
  function update(dt) {
    if (S.dead) { S.deathT -= dt; S.deadFor = (S.deadFor || 0) + dt; P.z += (-0.36 - P.z) * Math.min(1, dt * 4); if (S.deathT <= 0) { showDeath(); return; } }
    S.time += S.dead ? 0 : dt; if (!LV && !STORY) updateKitchen(dt); updateBalls(dt); updateGrenades(dt);
    if (Math.random() < 0.02) kf = 0.4 + Math.random() * 0.3; else kf = Math.min(1, kf + dt * 3);                           // מהבהוב הפלורסנט במטבח
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.classList.remove('on'); }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) waveEl.classList.remove('on'); }
    flashRed = Math.max(0, flashRed - dt); flashYel = Math.max(0, flashYel - dt); lightFlash = Math.max(0, lightFlash - dt); P.dryT = Math.max(0, P.dryT - dt); P.swap = Math.max(0, P.swap - dt);
    const w = WEAPONS[P.cur], held = !!(LV && LV.locked && LV.locked()) || !!S.leaving; updateHint();       // held: סצנה מבוימת, השליטה אצל השלב
    if (P.pend) { P.pend.t -= dt; if (P.pend.t <= 0) { const f = P.pend.fn; P.pend = null; f(); } }
    if (!S.dead && !held && P.seq < 0 && P.swap <= 0 && !P.pend && !hasAmmoFor(P.cur)) { say('noammo', true, 3.2); autoSwitch(); }
    if (P.seq >= 0) { P.seqT -= dt; P.flashT += dt; while (P.seq >= 0 && P.seqT <= 0) { P.seq++; if (P.seq >= w.seq.length) P.seq = -1; else P.seqT += w.seq[P.seq][1] * TIC; } }
    if (!S.dead) {
      P.dip = held ? 0 : Math.max(0, (P.dip || 0) - dt * 0.5);                              // נחיתה: העין צוללת רגע ואז חוזרת
      const gz = held ? P.z : groundAt(P.x, P.y, P.z);                                      // בסצנה מבוימת הגובה שייך לשלב: בלי כבידה ובלי נחיתה על כל מדרגה (זה מה שקפץ לעין בעלייה)
      if (held) P.vz = 0;
      if (P.z < gz) { P.z = gz; P.vz = Math.max(0, P.vz); }
      if (!held && keys.Space && P.z <= gz && P.vz <= 0) { P.vz = 2.8; P.hop = P.landT > 0 ? Math.min(1.4, P.hop + 0.08) : 1; }                       // קפיצה (רווח). קפיצה מיד כשנוחתים מאיצה קצת (bunny hop)
      if (P.z > gz || P.vz > 0) { P.vz -= 14 * dt; P.z += P.vz * dt; if (P.z <= gz) { P.z = gz; P.vz = 0; P.landT = 0.14; P.dip = 0.07; } }
      else { P.landT = Math.max(0, P.landT - dt); if (P.landT <= 0) P.hop = Math.max(1, P.hop - 0.6 * dt); }
      const fast = SET.autorun !== !!(keys.ShiftLeft || keys.ShiftRight), run = fast ? 1.85 : 1, sp = 3.4 * run * dt * P.hop * (LV && LV.speed ? LV.speed() : 1);      // ריצה אוטומטית: Shift הופך להליכה (ובלי ריצה אוטומטית, לריצה)
      let fx = 0, fy = 0;
      if (!held) {
      if (keys.KeyW || keys.ArrowUp) { fx += Math.cos(P.a); fy += Math.sin(P.a); }
      if (keys.KeyS || keys.ArrowDown) { fx -= Math.cos(P.a); fy -= Math.sin(P.a); }
      if (keys.KeyD) { fx -= Math.sin(P.a); fy += Math.cos(P.a); }
      if (keys.KeyA) { fx += Math.sin(P.a); fy -= Math.cos(P.a); }
      }
      const fl = Math.hypot(fx, fy);
      if (fl > 0) { const parts = Math.ceil(sp / 0.15); for (let i = 0; i < parts; i++) stepPlayer(P, fx / fl * sp / parts, fy / fl * sp / parts, 0.25); P.moving = Math.min(1, P.moving + dt * 6); P.bob += dt * 9 * Math.min(run, 1.45); } else P.moving = Math.max(0, P.moving - dt * 6);
      if (!held && keys.ArrowLeft) P.a -= 2.4 * dt; if (!held && keys.ArrowRight) P.a += 2.4 * dt;
      if (!locked && mouseIn && !held) { const m = Math.abs(mouseNX); if (m > 0.15) P.a += Math.sign(mouseNX) * Math.pow((m - 0.15) / 0.85, 1.4) * 2.8 * SET.sens * dt; }      // בלי נעילת עכבר: מזיזים את העכבר ימינה ושמאלה על המסך. בסצנה מבוימת עכבר שנח בצד לא מטה את המצלמה
      if (mouseDown && w.auto && !held) fire();
      pickups.forEach(function (p) { if (p.appear !== undefined && !p.shown && S.time >= p.appear) { p.shown = true; if (!(p.wall && !HAS_SHOTGUN)) { say('newgun', true, 3.2); sfx('wave', 0.35); } } });
      if (!held) pickups.forEach(function (p) {
        if (p.taken || !p.shown || Math.hypot(p.x - P.x, p.y - P.y) > (p.wall ? 0.75 : 0.55)) return;
        if (p.wall && !HAS_SHOTGUN) { if (!p.said) { say('locked', true); sfx('noway', 0.4); p.said = true; } return; }
        if (!give(p)) return;
        p.taken = true; flashYel = 0.2; sfx(PICK[p.k][1] === 'gun' ? 'weapon' : 'pick', 0.5);
        if (PICK[p.k][1] === 'gun') face('grin', 2, 2); else if (p.k === 'health' || p.k === 'armor') face('happy', 1.2, 1);
      });
      pickups.forEach(function (p) { if (p.life !== undefined && !p.taken && (p.life -= dt) <= 0) p.taken = true; });
    }
    // גלים: בתחילת המשחק ובין גלים יש הפסקה, ואז גל חדש. כל גל גדול וחזק יותר
    const alive = enemies.filter(function (e) { return e.state !== 'die' && e.state !== 'dead'; }).length;
    if (!S.dead && !LV) {
      if (S.toSpawn > 0) { if (alive < Math.min(90, 8 + S.wave * 3)) { S.spawnT -= dt; if (S.spawnT <= 0) { spawnEnemy(); S.toSpawn--; S.spawnT = Math.max(0.1, 1.25 - S.wave * 0.07); } } }
      else if (S.wave > 0 && alive === 0 && !S.cleared) { S.cleared = true; S.brk = 7; S.wavesCleared++; S.score += 100 * S.wave; face(S.wave % 5 === 0 ? 'shout' : 'laugh', 3, 2); if (STORY) { S.exitOpen = true; banner(line('shop.banner.clear'), line('shop.banner.go'), 4.5); sfx('wave', 0.45); } else { banner('גל ' + S.wave + ' נוקה', 'מתכוננים לגל הבא', 3.5); waveLoot(); } say('clear'); }
      if ((S.cleared && !STORY) || S.wave === 0) { S.brk -= dt; if (S.brk <= 0) startWave(S.wave + 1); }          // בסיפור יש רק את הגל הראשון
    }
    if (STORY) shopUpdate(dt);
    flowT -= dt; if (flowT <= 0) { computeFlow(); flowT = 0.25; }
    enemies.forEach(function (e) { updateEnemy(e, dt); });
    if (enemies.length > 200) enemies = enemies.filter(function (e) { return e.state !== 'dead'; }).concat(enemies.filter(function (e) { return e.state === 'dead'; }).slice(-20));
    const pdt = LV && LV.timeScale ? dt * LV.timeScale() : dt;              // הילוך איטי וקפאון (סצנות הבוס)
    particles.forEach(function (p) { p.t -= pdt; if (p.vx) { p.x += p.vx * pdt; p.y += p.vy * pdt; p.z += (p.vz !== undefined ? p.vz : -0.3) * pdt; } if (p.g) { p.vz -= p.g * pdt; if (p.z <= 0) { p.z = 0; p.t = 0; LV.landed(p); } } });        // g: כבידה (שלב המעבדה): טיפה שנוחתת משאירה כתם
    particles = particles.filter(function (p) { return p.t > 0; });
    if (LV && !S.dead) LV.update(dt);
  }

  /* ---------- מצב סיפור, שלב 1: החנות. גל אחד, ואז הולכים מזרחה בכביש הראשי ועוברים לשלב העיר. הטקסטים: js/content/doom/city.js (shop.*) ---------- */
  const SHOPEXIT = { x: 60.5, y0: 20, y1: 26 };
  function shopStart() {
    Object.assign(P, { armor: 25, owned: { 1: true, 2: true, 5: true }, ammo: { bull: 120, shel: 0, ball: 0, gren: 3 }, max: { bull: 200, shel: 50, ball: 24, gren: 8 }, cur: 2 });
    pickups = pickups.filter(function (p) { return p.k !== 'shotgun'; }); pickups.forEach(function (p) { if (p.k === 'shel') p.k = 'bull'; });
    S.exitOpen = false; S.leaving = null; objective('');
  }
  let goalEl = null, goalText = '';
  function objective(text) {                                                                // המטרה בצד המסך (אותו עיצוב כמו בשלב העיר)
    if (!goalEl) { if (!text) return; goalEl = document.createElement('div'); goalEl.id = 'objective'; goalEl.dir = 'rtl'; goalEl.appendChild(document.createElement('b')); goalEl.appendChild(document.createElement('span')); document.getElementById('stage').insertBefore(goalEl, document.getElementById('overlay')); }
    if (text) { goalEl.firstChild.textContent = line('city.obj.label'); goalEl.lastChild.textContent = text; }
    goalEl.classList.toggle('on', !!text); goalText = text;
  }
  function shopUpdate(dt) {
    if (S.dead) { if (goalText) objective(''); return; }
    if (S.leaving) {                                                                        // ממשיכים ללכת לבד אל מחוץ למפה, והמסך מחשיך
      const L = S.leaving; L.t += dt; P.a += Math.atan2(Math.sin(-P.a), Math.cos(-P.a)) * Math.min(1, dt * 5); moveBody(P, 1.5 * dt, 0, 0.25); P.moving = 1; P.bob += dt * 9;
      if (L.t > 1.8 && !L.gone) { L.gone = true; location.href = 'doom.html?level=city&from=shop'; }
      return;
    }
    if (S.exitOpen && P.x > SHOPEXIT.x && P.y >= SHOPEXIT.y0 && P.y < SHOPEXIT.y1) { S.leaving = { t: 0 }; mouseDown = false; P.seq = -1; P.pend = null; objective(''); return; }
    const text = S.exitOpen ? line('shop.obj.leave') : S.wave === 0 ? line('shop.obj.ready') : line('shop.obj.clear').replace('{n}', String(enemies.filter(isFoe).length + S.toSpawn));
    if (text !== goalText) { const fresh = !goalText || S.exitOpen; objective(text); if (fresh) { goalEl.classList.remove('on'); void goalEl.offsetWidth; goalEl.classList.add('on'); } }
  }
  function shopMap(g, ox, oy, sc) {                                                         // היציאה מזרחה: פס ירוק מהבהב במפה
    if (!S.exitOpen) return; g.fillStyle = ((performance.now() / 300) & 1) ? '#ffffff' : '#30ff60'; g.fillRect(ox + 61 * sc, oy + SHOPEXIT.y0 * sc, 2 * sc, (SHOPEXIT.y1 - SHOPEXIT.y0) * sc);
  }

  /* ---------- ציור ---------- */
  function shade(c, f) { const r = (c & 255) * f, g = ((c >> 8) & 255) * f, b = ((c >> 16) & 255) * f; return (0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)) >>> 0; }
  const lightAt = function (d, boost, base) { return clamp(Math.round(clamp(base * (1.05 - d * 0.06), 0.08, 1.15) * 16) / 16 + boost, 0.08, 1); };      // תאורה יורדת עם המרחק, בשלבים כמו בדום

  function render3D() {
    const dirX = Math.cos(P.a), dirY = Math.sin(P.a), plX = -Math.sin(P.a) * PLANE, plY = Math.cos(P.a) * PLANE, boost = lightFlash * 1.3, eye = EYE + P.z - (P.dip || 0), air = Math.abs(P.z - (P.dip || 0)) > 0.001, RH = VH + EX, HZ = HORIZON + EX;
    for (let x = 0; x < W; x++) colAng[x] = Math.atan2(dirY + plY * camXs[x], dirX + plX * camXs[x]);
    // רצפה ותקרה (ובחוץ: שמיים קבועים)
    for (let k = 0; k < HZ; k++) {                                                        // k: כמה שורות מהאופק. מתחתיו יש 84 שורות רצפה, ומעליו עוד EX שורות
      const y = HZ + k, dyy = k + 0.5, rowD = SCALE * eye / dyy, rowDc = air ? SCALE * (WALL_H - eye) / dyy : rowD, yc = HZ - 1 - k, skyY = Math.min(63, (yc * 64 / HZ) | 0);
      for (let x = 0; x < W; x++) {
        const rx = dirX + plX * camXs[x], ry = dirY + plY * camXs[x], fx = P.x + rowD * rx, fy = P.y + rowD * ry, cx = Math.floor(fx), cy = Math.floor(fy);
        const tx = ((fx - cx) * 64) & 63, ty = ((fy - cy) * 64) & 63, inb = cx >= 0 && cy >= 0 && cx < MW && cy < MH, reg = inb ? REGION[cy * MW + cx] : 0, lf = lightAt(rowD, boost, cellLight(cx, cy));
        if (y < RH) buf[y * W + x] = shade(FLOORS[inb ? FT[cy * MW + cx] : 0][ty * 64 + tx], lf);
        if (!air) buf[yc * W + x] = reg === 0 ? SKYP[skyY * 512 + ((((colAng[x] / 6.2832) + 1) * 512) | 0) % 512] : shade(CEILS[reg][ty * 64 + tx], lf * 0.9);
        else { const gx = P.x + rowDc * rx, gy = P.y + rowDc * ry, c2x = Math.floor(gx), c2y = Math.floor(gy), t2x = ((gx - c2x) * 64) & 63, t2y = ((gy - c2y) * 64) & 63, in2 = c2x >= 0 && c2y >= 0 && c2x < MW && c2y < MH, r2 = in2 ? REGION[c2y * MW + c2x] : 0; buf[yc * W + x] = r2 === 0 ? SKYP[skyY * 512 + ((((colAng[x] / 6.2832) + 1) * 512) | 0) % 512] : shade(CEILS[r2][t2y * 64 + t2x], lightAt(rowDc, boost, cellLight(c2x, c2y)) * 0.9); }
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
      if (STORY && mx === MW - 1 && my >= SHOPEXIT.y0 && my < SHOPEXIT.y1) { zbuf[x] = 60; continue; }          // היציאה בסוף הכביש: בלי קיר, הכביש ממשיך אל האופק
      const pcx = side === 0 ? mx - sx : mx, pcy = side === 1 ? my - sy : my;                  // התא שממנו הקרן הגיעה: קובע תאורה, ואם זה בפנים המסעדה: חיפוי עץ במקום לבנים
      let wx = side === 0 ? P.y + dist * rdy : P.x + dist * rdx; wx -= Math.floor(wx);
      let tx = (wx * 64) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 63 - tx;
      const lh = SCALE * WALL_H / dist, top = HZ - lh * (WALL_H - eye) / WALL_H, tex = v === 1 && insideBuilding(pcx, pcy) ? TEX.wood : (TEX[v] || TEX[1]), lf = lightAt(dist, boost, cellLight(pcx, pcy)) * (side ? 0.78 : 1);
      const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(RH - 1, Math.floor(top + lh)), stepT = 64 / lh; let tp = (y0 - top) * stepT;
      for (let y = y0; y <= y1; y++, tp += stepT) buf[y * W + x] = shade(tex[(tp & 63) * 64 + tx], lf);
    }
    // ציורים (עצמים, חפצי איסוף, זומבים, חלקיקים): מהרחוק לקרוב
    const items = [];
    PROPS.forEach(function (p) {
      const dx = p.x - P.x, dy = p.y - P.y; if (dx * dx + dy * dy > 1600) return;
      const d = PROPDEF[p.kind]; let spr, h, burn = p.kind === 'shawarma' ? kitBurn('shaw') : 0;
      if (p.kind === 'car') { spr = p.maor ? CAR_MAOR : CARS[p.v]; h = 0.5; }
      else if (p.kind === 'drawer') { spr = S.drawers[p.id].opened ? SPR.drawerOpen : SPR.drawer; h = d.h; }
      else if (p.kind === 'counter' && p.v) { spr = p.v === 1 ? SPR.counterReg : SPR.counterPlain; h = d.h; }
      else if (p.kind === 'fryer') { spr = FRYERS[Math.min(FRYERS.length - 1, Math.floor(kitBurn('fry') * FRYERS.length))]; h = d.h; }
      else if (p.kind === 'bennynpc') { spr = BENNY_IMG.complete && BENNY_IMG.naturalWidth && ENEMY_TYPES.benny.spr.walk ? ENEMY_TYPES.benny.spr.walk[0] : null; h = d.h; if (!spr) return; }
      else if (p.kind === 'laptop') { spr = LAPTOP; h = d.h; if (!spr) return; }
      else if (p.kind === 'billboard') { spr = BB[p.bi]; h = d.h; }
      else if (p.kind === 'tree' && p.leaf) { spr = SPR['ltree' + p.leaf]; h = 1.45; }
      else { const t = d.thing && THING[d.thing]; if (t) { spr = t; h = t.h / d.ds * (p.kind === 'tree' ? 1.15 : 1); } else { spr = SPR[d.fb]; h = d.h; } }
      items.push({ x: p.x, y: p.y, spr: spr, h: h, lift: p.lift || 0, burn: burn, full: p.kind === 'laptop' || p.kind === 'billboard' || p.kind === 'waysign' ? 1 : 0 });
    });
    pickups.forEach(function (p) {
      if (p.taken || !p.shown) return; const d = PICK[p.k], t = THING[d[0]], locked = p.wall && !HAS_SHOTGUN;
      items.push({ x: p.x, y: p.y, spr: t || SPR[d[1]], h: t ? t.h / 128 * 1.7 : 0.2, bob: p.wall ? 0 : Math.sin(S.time * 3 + p.x) * 0.02, lift: p.wall ? 0.38 : 0, dim: locked ? 0.4 : 1, full: p.wall && !locked ? 1 : 0 });
    });
    enemies.forEach(function (e) {
      const sp = e.type.spr; let s;
      if (e.state === 'die') s = sp.die[Math.min(3, Math.floor(e.t / 0.2))]; else if (e.state === 'dead') s = sp.die[3];
      else if (e.state === 'pain') s = sp.pain; else if (e.state === 'attack') s = sp.attack[Math.floor(e.anim) & 1]; else s = sp.walk[Math.floor(e.anim) & 3];
      items.push({ x: e.x, y: e.y, spr: s, h: e.type.h * (e.hm || 1), dim: e.state === 'dead' || (e.state === 'die' && e.t > 0.6) ? 0.8 : 1 });
    });
    particles.forEach(function (p) { items.push({ x: p.x, y: p.y, dot: p.c, h: p.sz || 0.03, lift: p.z }); });
    S.balls.forEach(function (b) { items.push({ x: b.x, y: b.y, spr: SPR.ball, h: 0.1, lift: Math.max(0, b.z - 0.05) }); });
    S.grenades.forEach(function (g) { items.push({ x: g.x, y: g.y, spr: SPR.gren, h: 0.13, lift: Math.max(0, g.z - 0.06) }); });
    S.booms.forEach(function (b) { const tt = THING[b.barrel ? 'BEXP' + 'ABCDE'[Math.min(4, Math.floor(b.t / 0.14))] + '0' : b.t < 0.17 ? 'MISLB0' : b.t < 0.42 ? 'MISLC0' : 'MISLD0']; if (!tt) return; const h = b.barrel ? Math.max(0.6, tt.h / 60) : tt.h / 48 * (0.7 + 0.3 * Math.min(1, b.t * 5) + b.t * 0.25); items.push({ x: b.x, y: b.y, spr: tt, h: h, lift: b.barrel ? 0.2 : 0.55 - h / 2 + b.t * 0.2, full: 1 }); });
    items.forEach(function (it) { it.d = (it.x - P.x) * (it.x - P.x) + (it.y - P.y) * (it.y - P.y); });
    items.sort(function (a, b) { return b.d - a.d; });
    const invDet = 1 / (plX * dirY - dirX * plY);
    items.forEach(function (it) {
      const sx = it.x - P.x, sy = it.y - P.y, tX = invDet * (dirY * sx - dirX * sy), tY = invDet * (-plY * sx + plX * sy);
      if (tY < 0.15) return;
      const scrX = Math.floor(W / 2 * (1 + tX / tY)), sh = SCALE * it.h / tY, floorY = HZ + SCALE * eye / tY - (it.bob || 0) * SCALE / tY, top = floorY - sh - (it.lift || 0) * SCALE / tY;
      const lf = it.full ? 1 : lightAt(tY, boost, cellLight(Math.floor(it.x), Math.floor(it.y))) * (it.dim || 1);
      if (it.dot) {                                                                        // חלקיק: ריבוע קטן
        const r = Math.max(1, sh * 0.5 | 0), cx = scrX, cy = Math.floor(top + sh / 2), col = rgba(it.dot[0] * lf | 0, it.dot[1] * lf | 0, it.dot[2] * lf | 0);
        for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) if (xx >= 0 && xx < W && yy >= 0 && yy < RH && tY < zbuf[xx]) buf[yy * W + xx] = col;
        return;
      }
      let spr = it.spr; if (spr.mips) spr = spr.mips.filter(function (m) { return m.h <= sh * 1.35; })[0] || spr.mips[spr.mips.length - 1];       // ציור עם כמה גדלים (הלפטופ): לוקחים את זה שקרוב לגודל על המסך, כדי שלא יתפרק מרחוק
      const sw = sh * spr.w / spr.h, xl = Math.floor(scrX - sw / 2), xr = Math.floor(scrX + sw / 2);
      for (let x = Math.max(0, xl); x <= Math.min(W - 1, xr); x++) {
        if (tY >= zbuf[x]) continue;
        const tx = Math.min(spr.w - 1, Math.floor((x - xl) / sw * spr.w)), y0 = Math.max(0, Math.floor(top)), y1 = Math.min(RH - 1, Math.floor(top + sh));
        for (let y = y0; y <= y1; y++) { const ty = Math.min(spr.h - 1, Math.floor((y - top) / sh * spr.h)), c = spr.data[ty * spr.w + tx]; if ((c >>> 24) < 128) continue; let o = (c & 0xffffff) === 0xaaf0ff ? c : shade(c, lf); if (it.burn) o = charr(o, it.burn); buf[y * W + x] = o; }
      }
    });
    // צבעי פלטה כמו בדום: קצת פחות רווי ומעט שלבי צבע, כך שהכול נראה "מחומם" ומחוספס כמו המקור
    for (let i = 0; i < W * RH; i++) {
      const c = buf[i], r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, l = (r * 3 + g * 6 + b) / 10;
      buf[i] = (0xff000000 | (((((b * 0.9 + l * 0.1) | 0)) & 0xf8) << 16) | (((((g * 0.9 + l * 0.1) | 0)) & 0xf8) << 8) | ((((r * 0.92 + l * 0.08) | 0)) & 0xf8)) >>> 0;
    }
  }

  function drawHudAt(up) {                                                               // up פחות מ-1: הסרגל עולה מלמטה (כשהשליטה חוזרת מסצנה)
    if (up === undefined || up >= 1) { drawHud(); return; }
    ctx.fillStyle = '#000'; ctx.fillRect(0, VH, W, H - VH); ctx.save(); ctx.translate(0, Math.round((1 - up) * (H - VH))); drawHud(); ctx.restore();
  }
  function drawHud() {
    ctx.drawImage(BAR, 0, VH);
    const g = ctx, w = WEAPONS[P.cur], left = enemies.filter(isFoe).length + S.toSpawn;
    g.save(); g.translate(0, VH);
    big(g, w.ammo ? P.ammo[w.ammo] : '', 44, 9, '#d02010'); big(g, Math.ceil(P.hp) + '%', 102, 9, P.hp > 35 ? '#d02010' : '#ff5020'); big(g, Math.ceil(P.armor) + '%', 230, 9, '#d02010');
    SLOTS.forEach(function (n, i) { const ok = P.owned[n] && hasAmmoFor(n); text3(g, String(n), 110 + (i % 3) * 9, (LV ? 8 : 10) + ((i / 3) | 0) * (LV ? 7 : 8), P.cur === n ? '#fff0a0' : ok ? '#e8c040' : '#6a6050'); });
    if (LV) LV.hud(g, left); else { text3(g, 'WAVE ' + Math.max(1, S.wave), 238, 3, '#d8c89a'); text3(g, 'LEFT ' + left, 238, 10, '#d8c89a'); }
    if (P.hasKeys) {                                                                       // מפתח רכב עם שלט (לא מפתח זהב): גוף שחור עם כפתורים ולהב מתכת
      rc(g, [20, 20, 24], 292, 3, 10, 13); rc(g, [64, 66, 76], 293, 4, 8, 1); rc(g, [64, 66, 76], 293, 4, 1, 11); rc(g, [200, 56, 48], 295, 6, 2, 2); rc(g, [220, 220, 224], 298, 6, 2, 2); rc(g, [70, 170, 90], 295, 10, 5, 2);
      rc(g, [196, 202, 210], 302, 8, 11, 3); rc(g, [140, 146, 156], 302, 10, 11, 1); rc(g, [196, 202, 210], 307, 11, 2, 2); rc(g, [196, 202, 210], 311, 11, 2, 2); rc(g, [120, 126, 134], 294, 13, 1, 1);
    }
    if (!LV) { text3(g, 'BULL ' + P.ammo.bull + '/' + P.max.bull + (STORY ? '' : ' GRN ' + P.ammo.gren), 238, 17, '#c8b888'); text3(g, STORY ? 'GRN ' + P.ammo.gren + '/' + P.max.gren : 'SHEL ' + P.ammo.shel + '/' + P.max.shel + ' BALL ' + P.ammo.ball, 238, 24, '#c8b888'); }
    // פנים: מאור, מאדים ככל שהבריאות יורדת
    const fx = 144, fy = 1, fs = 32;
    g.save(); g.beginPath(); g.rect(fx, fy, fs, STATUS_H - 2); g.clip();
    if (FACES.complete && FACES.naturalWidth) {
      const f = currentFace(), tmp = canvasOf(fs, 30), tg = tmp.getContext('2d'); tg.imageSmoothingEnabled = false;
      tg.drawImage(FACES, FACE_COLS[f[0]], FACE_ROWS[f[1]], FACE_W, FACE_H, 0, 0, fs, 30);
      tg.globalCompositeOperation = 'source-atop'; const red = (1 - P.hp / 100) * 0.3 + (flashRed > 0 ? 0.25 : 0); tg.fillStyle = 'rgba(190,0,0,' + red + ')'; tg.fillRect(0, 0, fs, 30);
      g.drawImage(tmp, fx, fy);
    } else { rc(g, [214, 168, 128], fx + 6, fy + 4, 20, 22); }
    g.restore(); g.restore();
  }

  /* מפה מלמעלה (Tab), כמו האוטומאפ של דום: קירות באדום, עצמים בחום, חפצים בתכלת, זומבים באדום בוהק, השחקן בצהוב */
  function drawAutomap() {
    const sc = 3, ox = Math.round((W - MW * sc) / 2), oy = Math.round((VH - EX - MH * sc) / 2), g = ctx;
    g.fillStyle = 'rgba(0,0,0,0.88)'; g.fillRect(0, -EX, W, VH + EX);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = GRID[y * MW + x], f = FT[y * MW + x];
      if (LV) { const c = LV.mapBase(x, y); g.fillStyle = 'rgb(' + c.join(',') + ')'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (v >= 1 && v <= 5) { g.fillStyle = v === 2 ? '#4a9ad0' : v >= 4 ? '#a0a0a8' : '#b02020'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (v === 9) { g.fillStyle = '#8a5a28'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (f === 2) { g.fillStyle = '#10200c'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (f === 0) { g.fillStyle = '#16161a'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
    }
    pickups.forEach(function (p) { if (p.taken || !p.shown) return; g.fillStyle = '#40e0e0'; g.fillRect(ox + p.x * sc - 1, oy + p.y * sc - 1, 3, 3); });
    enemies.forEach(function (e) { if (!isFoe(e)) return; g.fillStyle = '#ff3020'; g.fillRect(ox + e.x * sc - 1, oy + e.y * sc - 1, 3, 3); });
    const px = ox + P.x * sc, py = oy + P.y * sc, c = Math.cos(P.a), s = Math.sin(P.a);
    g.fillStyle = '#ffe040'; g.beginPath(); g.moveTo(px + c * 5, py + s * 5); g.lineTo(px - c * 3 - s * 3, py - s * 3 + c * 3); g.lineTo(px - c * 3 + s * 3, py - s * 3 - c * 3); g.closePath(); g.fill();
    if (LV) LV.mapExtras(g, ox, oy, sc);
    if (STORY) shopMap(g, ox, oy, sc);
    text3(g, 'MAP', 4, 4 - EX, '#ffe040');
  }

  function drawGauges() {                                                                  // מדי שריפה בפינה הימנית העליונה: כמה זמן נשאר עד שהשווארמה והפלאפל בשמן נשרפים (ירוק, צהוב, אדום מהבהב)
    const g = ctx, blink = ((performance.now() / 250) | 0) & 1; g.save(); g.beginPath(); g.rect(0, -EX, W, VH + EX); g.clip();
    [['shaw', 5], ['fry', 17]].forEach(function (k) {
      const st = S.kit[k[0]], y = k[1] - EX, left = st.burnt ? 0 : clamp(1 - st.t, 0, 1), x0 = 262, bw = 38;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x0 - 3, y - 3, bw + 24, 12);
      if (k[0] === 'shaw') { rc(g, [120, 70, 34], 305, y - 1, 7, 9); rc(g, [186, 112, 56], 306, y, 3, 7); rc(g, [60, 60, 66], 308, y - 2, 1, 11); rc(g, [220, 90, 40], 311, y, 1, 7); }
      else { rc(g, [186, 118, 52], 304, y + 3, 5, 5); rc(g, [210, 150, 80], 309, y + 3, 5, 5); rc(g, [196, 130, 60], 306, y - 1, 5, 5); rc(g, [255, 220, 150], 306, y - 1, 2, 1); }
      g.fillStyle = '#14100c'; g.fillRect(x0 - 1, y - 1, bw + 2, 8); g.fillStyle = '#3a3329'; g.fillRect(x0, y, bw, 6);
      g.fillStyle = st.burnt ? (blink ? '#ff3020' : '#701008') : left > 0.45 ? '#50d060' : left > 0.2 ? '#f0c030' : (blink ? '#ff4020' : '#a02010');
      g.fillRect(x0, y, Math.round(bw * left), 6); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x0, y, Math.round(bw * left), 1);
    });
    g.restore();
  }
  function drawMinimap() {                                                                 // כל העיר בפינה: זומבים באדום (גם רחוקים, ואם נשארו מעטים הם מהבהבים), מטבח בצבע המצב, הרכב של מאור בתכלת, השחקן בצהוב
    const X = 3, Y = 3 - EX, g = ctx, blink = ((S.time * 3) | 0) & 1;
    MMB.set(MM_BASE);
    pickups.forEach(function (p) { if (p.taken || !p.shown) return; const c = PICK[p.k][1] === 'gun' ? [255, 224, 64] : p.k === 'gem' ? [255, 110, 255] : [64, 224, 224]; MMB[(p.y | 0) * MW + (p.x | 0)] = rgba(c[0], c[1], c[2]); });
    MMG.putImageData(MMIMG, 0, 0);
    g.save(); g.beginPath(); g.rect(0, -EX, W, VH + EX); g.clip();
    g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(X - 2, Y - 2, MW + 4, MH + 4); g.globalAlpha = 0.92; g.drawImage(MM, X, Y); g.globalAlpha = 1;
    if (!LV && !STORY) ['shaw', 'fry'].forEach(function (k) { const st = S.kit[k], pos = KIT_POS[k]; g.fillStyle = st.burnt ? (blink ? '#ff3020' : '#701008') : st.t > 0.82 ? (blink ? '#ff3020' : '#ffb020') : st.t > 0.55 ? '#ffb020' : '#40e060'; g.fillRect(X + Math.floor(pos[0]), Y + Math.floor(pos[1]), 2, 2); });
    if (LV) LV.mapExtras(g, X, Y, 1); else if (STORY) shopMap(g, X, Y, 1); else if (!S.carOpened) { g.fillStyle = blink ? '#8fe8ff' : '#2a6a80'; g.fillRect(X + 3, Y + 45, 3, 2); }
    const left = enemies.filter(isFoe).length + S.toSpawn;
    enemies.forEach(function (e) {
      if (!isFoe(e) || (LV && e.asleep && Math.hypot(e.x - P.x, e.y - P.y) > 16)) return;
      const ex = X + Math.floor(e.x), ey = Y + Math.floor(e.y); g.fillStyle = '#ff2a18'; g.fillRect(ex - 1, ey - 1, 3, 3);
      if (left <= 4 && blink) { g.strokeStyle = '#ffffff'; g.strokeRect(ex - 3.5, ey - 3.5, 7, 7); }
    });
    const px = X + Math.floor(P.x), py = Y + Math.floor(P.y); g.fillStyle = '#ffe040'; g.fillRect(px - 1, py - 1, 3, 3); g.fillStyle = '#ffffff'; g.fillRect(px + Math.round(Math.cos(P.a) * 3), py + Math.round(Math.sin(P.a) * 3), 1, 1);
    g.restore();
  }

  /* הנשק בגוף ראשון בדיוק כמו בדום: המיקום לפי ההיסטים של הציור (x = 1 − left, y = 15.5 − top), נדנוד הליכה, הבזק מעל, והעלאה בהחלפת נשק */
  function drawWeapon() {
    if (S.dead) return;
    const w = WEAPONS[P.cur]; let name = P.seq >= 0 ? w.seq[P.seq][0] : w.ready; if (w.alt) name = w.alt[P.alt];
    const cw = CW[name], m = SPRM[name], im = IMG[name]; if (!cw && (!m || !im)) return;
    const kick = LV && P.seq >= 0 && !w.melee && !w.thrown ? 1 : 0;                           // רתע: הנשק רועד בזמן ירי
    const bx = Math.cos(P.bob * 0.5) * 7 * P.moving + kick * rand(-1.8, 1.8), by = Math.abs(Math.sin(P.bob * 0.5)) * 7 * P.moving + kick * rand(1, 4.5), raise = P.swap > 0 ? (P.swap / 0.25) * 110 : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, -EX, W, VH + EX); ctx.clip();
    ctx.filter = 'brightness(' + (0.55 + 0.45 * Math.min(1, cellLight(Math.floor(P.x), Math.floor(P.y)) + lightFlash * 2)).toFixed(2) + ')';     // הנשק מוחשך באזורים חשוכים
    const sc = w.scale || 1, dr = w.drop || 0, bm = SPRM[w.ready], ax = bm ? 1 - bm.left + bm.w / 2 : 0, ay = bm ? 15.5 - bm.top + bm.h : 0;     // קטן ונמוך יותר: מכווצים סביב אמצע-תחתית הנשק ומורידים
    const tf = function (x, y, wd, ht) { return [Math.round(ax + (x - ax) * sc), Math.round(ay + (y - ay) * sc + dr), Math.round(wd * sc), Math.round(ht * sc)]; };
    if (cw) ctx.drawImage(cw.c, Math.round(cw.x + bx), Math.round(cw.y + by + raise)); else { const q = tf(1 - m.left + bx, 15.5 - m.top + by + raise, m.w, m.h); ctx.drawImage(im, q[0], q[1], q[2], q[3]); }
    ctx.filter = 'none';
    if (cw && cw.cx !== undefined && w.cwFlash && P.seq >= 0 && P.flashT < 3 * TIC && SPRM.CHGFA0 && IMG.CHGFA0) { const fm = SPRM.CHGFA0; ctx.drawImage(IMG.CHGFA0, Math.round(cw.cx - fm.w / 2 + bx), Math.round(cw.top - fm.h * 0.55 + by + raise)); }
    if (P.seq >= 0 && w.flash) {                                                           // הבזק: ציור נפרד, תמיד בהיר
      let t = P.flashT / TIC, fn = null;
      if (w.altFlash) { if (t < 5) fn = w.altFlash[P.alt]; } else for (let i = 0; i < w.flash.length; i++) { if (t < w.flash[i][1]) { fn = w.flash[i][0]; break; } t -= w.flash[i][1]; }
      const fm = fn && SPRM[fn], fi = fn && IMG[fn]; if (fm && fi) { const q = tf(1 - fm.left + bx, 15.5 - fm.top + by, fm.w, fm.h); ctx.drawImage(fi, q[0], q[1], q[2], q[3]); }
    }
    ctx.restore();
  }
  function draw() {
    if (LV) LV.render(); else render3D(); ctx.putImageData(frame, 0, 0);
    ctx.save(); ctx.translate(0, EX);                                                       // מכאן הכול בקואורדינטות של 320×200, צמוד לתחתית. y שלילי: השורות שנוספו למעלה
    const v = LV && LV.view ? LV.view() : null;
    if (!v || !v.noWeapon) drawWeapon();
    ctx.save(); ctx.beginPath(); ctx.rect(0, -EX, W, VH + EX); ctx.clip();
    if (S.dead) { ctx.fillStyle = 'rgba(150,0,0,' + Math.min(0.6, (S.deadFor || 0) * 0.8).toFixed(3) + ')'; ctx.fillRect(0, -EX, W, VH + EX); }
    if (flashRed > 0) { ctx.fillStyle = 'rgba(200,0,0,' + Math.min(0.5, flashRed * 1.4) + ')'; ctx.fillRect(0, -EX, W, VH + EX); }
    if (flashYel > 0) { ctx.fillStyle = 'rgba(230,200,60,' + flashYel * 0.7 + ')'; ctx.fillRect(0, -EX, W, VH + EX); }
    ctx.restore(); if (S.map && !(v && v.noMap)) drawAutomap(); else { if (SET.minimap && !(v && v.noMap)) drawMinimap(); if (!LV && !STORY) drawGauges(); } drawHudAt(v ? v.hudUp : undefined);
    if (LV && LV.overlay) LV.overlay(ctx);
    if (S.leaving) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, S.leaving.t / 1.4).toFixed(3) + ')'; ctx.fillRect(0, -EX, W, H + EX); }       // יוצאים אל העיר: המסך מחשיך
    ctx.restore();
  }

  /* גודל הבמה לפי החלון: רוחב מלא, ואם נשאר גובה פנוי הוא נהיה עוד שורות בתמונה (עד EXMAX) */
  function fit() {
    const wrap = document.getElementById('wrap'), stage = document.getElementById('stage'), w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    const ex = Math.max(0, Math.min(EXMAX, Math.floor(h * W / (w * 1.2) - H + 0.01))), k = Math.min(w / W, h / ((H + ex) * 1.2));
    stage.style.aspectRatio = 'auto'; stage.style.width = (W * k).toFixed(2) + 'px'; stage.style.height = ((H + ex) * 1.2 * k).toFixed(2) + 'px';
    if (ex === EX && canvas.height === H + ex) return;
    EX = ex; canvas.height = H + ex; ctx.imageSmoothingEnabled = false; repaint = true;
  }

  /* ---------- קלט ובקרה ---------- */
  const overlay = document.getElementById('overlay'), ovTitle = document.getElementById('ovTitle'), ovText = document.getElementById('ovText'), ovBody = document.getElementById('ovBody');
  function line(id) { const e = window.CONTENT.get(id); return e ? e.show : id; }              // שורה מקובצי הטקסט
  let menuMode = 'start', menuPage = 'main', menuT = 0, menuTitle = '', menuRows = null, repaint = true;
  ['click', 'input'].forEach(function (n) { overlay.addEventListener(n, function () { repaint = true; }); });       // שינוי בהגדרות: מציירים שוב גם בהפסקה
  const HELP_KEYS = [['W A S D / חצים', 'תנועה'], ['Shift', 'להחזיק כדי ללכת לאט (הריצה אוטומטית)'], ['עכבר', 'הסתובבות (לחיצה על המסך נועלת את העכבר)'], ['לחיצה שמאלית / Ctrl', 'ירי'], ['רווח', 'קפיצה (קפיצות ברצף מאיצות)'], ['1 עד 6 / גלגל העכבר', 'החלפת נשק'],
    ['E', 'לפתוח מגירה או רכב, לסובב שווארמה, להחליף פלאפל בשמן, לקחת כדורים קפואים מהמקרר, להחליף תחנה ברדיו'], ['Tab', 'מפה גדולה'], ['M', 'מוזיקה'], ['F', 'מסך מלא'], ['Esc', 'הפסקה']];
  const HELP_GUNS = [['1', 'סכין: תמיד אצלך, אבל רק מקרוב'], ['2', 'אקדח'], ['3', 'שוטגן (אם נקנה בפיצוצייה, ומופיע אחרי כמה זמן)'], ['4', 'M16 בתא המטען של מאור (צריך את מפתחות הרכב)'], ['5', 'רימון: מוגבל לארבעה. מתחילים עם שניים, יש עוד מתחת לדלפק של בנימין, ברכבים ולפעמים מזומבים. קודם משתמשים, ואז חוסכים'], ['6', 'כדורי פלאפל קפואים מהמקרר: זורקים אותם']];
  function mel(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function helpTable(rows) { const t = mel('div', 'htable'); rows.forEach(function (r) { const row = mel('div', 'hrow'); row.appendChild(mel('kbd', '', r[0])); row.appendChild(mel('span', '', r[1])); t.appendChild(row); }); return t; }
  function statTable(rows) { const t = mel('div', 'htable'); rows.forEach(function (r) { const row = mel('div', 'hrow'); row.appendChild(mel('span', '', r[0])); row.appendChild(mel('b', '', String(r[1]))); t.appendChild(row); }); return t; }
  const go = function (url) { return function () { location.href = url; }; };
  const STAGES = [['shop', 'שלב 1: החנות'], ['city', 'שלב 2: העיר, בדרך למשרד הבריאות'], ['lab', 'שלב 3: המעבדה'], ['boss', 'שלב 4: קרב הבוס, הפלאפל הגדול']];
  /* רשימת השלבים של מצב הסיפור (doom.html?story): כרטיס לכל שלב עם תמונה מתוך השלב עצמו (assets/doom/levels/<שלב>.jpg). לחיצה פותחת את השלב, ושם "התחל משחק" */
  const STAGE_INFO = { shop: ['החנות', 'גל אחד בפיצוצייה, ואז יוצאים לכביש'], city: ['העיר', 'בדרך למשרד הבריאות, בין הרכבים הבוערים'], lab: ['המעבדה', 'שלושה אזורים, שני כרטיסים ופורטלים'], boss: ['קרב הבוס', 'הפלאפל הגדול'] };
  function stageCards() {
    const box = mel('div', 'tiles levels');
    STAGES.forEach(function (st, i) {
      const info = STAGE_INFO[st[0]], b = mel('button', 'tile'), img = new Image();
      img.alt = ''; img.src = 'assets/doom/levels/' + st[0] + '.jpg'; img.onerror = function () { img.style.visibility = 'hidden'; };
      b.appendChild(img); b.appendChild(mel('b', '', 'שלב ' + (i + 1) + ': ' + info[0])); b.appendChild(mel('small', '', info[1]));
      b.addEventListener('click', go('doom.html?level=' + st[0])); box.appendChild(b);
    });
    return box;
  }
  const HERE = STORY ? 'shop' : !LV ? null : LV.boss ? 'boss' : LV.city ? 'city' : 'lab';
  /* מסך הבחירה: שני ריבועים. הציורים בהם מורכבים ממה שכבר קיים במשחק (הזומבים של הגלים, הרכב של מאור ושלט הדרך) */
  function tileArt(kind) {
    const c = canvasOf(112, 80), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const sky = g.createLinearGradient(0, 0, 0, 80); if (kind === 'endless') { sky.addColorStop(0, '#12060a'); sky.addColorStop(1, '#4a1410'); } else { sky.addColorStop(0, '#0a1020'); sky.addColorStop(1, '#3a2c22'); }
    g.fillStyle = sky; g.fillRect(0, 0, 112, 80); g.fillStyle = '#1c1a1c'; g.fillRect(0, 66, 112, 14);
    if (kind === 'endless') [['walker', 6, 48], ['runner', 74, 46], ['tank', 32, 74], ].forEach(function (z) { const s = ENEMY_TYPES[z[0]].spr.walk[0], h = z[2], w = Math.round(s.w * h / s.h); g.drawImage(s.canvas, z[1], 77 - h, w, h); });
    else { g.drawImage(SPR.waysign.canvas, 4, 3, 104, 52); g.imageSmoothingEnabled = true; g.drawImage(CAR_MAOR.canvas || CAR_MAOR, 6, 42, 100, 34); }
    return c;
  }
  function tiles() {
    const box = mel('div', 'tiles');
    [['endless', 'מצב אינסופי', 'גלים של זומבים במסעדה', 'doom.html?mode=endless'], ['story', 'מצב סיפור', 'מהחנות אל משרד הבריאות', 'doom.html?level=shop']].forEach(function (t) {
      const b = mel('button', 'tile'); b.appendChild(tileArt(t[0])); b.appendChild(mel('b', '', t[1])); b.appendChild(mel('small', '', t[2])); b.addEventListener('click', t[0] === 'story' ? function () { menuPage = 'levels'; renderMenu(); } : go(t[3])); box.appendChild(b);
    });
    return box;
  }
  function renderMenu() {
    repaint = true;
    ovBody.textContent = ''; ovTitle.textContent = menuPage === 'help' ? 'הוראות משחק' : menuPage === 'settings' ? 'הגדרות' : menuPage === 'levels' ? 'מצב סיפור' : menuTitle; ovText.style.display = menuPage === 'main' ? '' : 'none';
    const add = function (label, fn, cls) { const b = mel('button', 'mbtn ' + (cls || ''), label); b.addEventListener('click', fn); ovBody.appendChild(b); return b; };
    if (menuPage === 'levels') {
      ovBody.appendChild(stageCards());
      add('חזרה לבחירת המצב', function () { menuPage = 'main'; renderMenu(); }, 'primary'); add('יציאה למשחק הראשי', go('index.html'), 'danger');
    } else if (menuPage === 'main') {
      if (menuMode === 'dead' && menuRows) ovBody.appendChild(statTable(menuRows));
      if (menuMode === 'choose') { ovBody.appendChild(tiles()); add('הגדרות', function () { menuPage = 'settings'; renderMenu(); }); add('יציאה למשחק הראשי', go('index.html'), 'danger'); }
      else {
      if (menuMode === 'start') add('התחל משחק', function () { beginPlay(false); }, 'primary');
      else if (menuMode === 'pause') { add('חזור למשחק', function () { beginPlay(false); }, 'primary'); add('התחל מחדש', function () { beginPlay(true); }); }
      else { if (LV && LV.next) LV.next(add); add('נסה שוב', function () { beginPlay(true); }, 'primary'); }
      if (HERE) add('רשימת שלבים', go('doom.html?story'));                              // מצב סיפור: חזרה לרשימה עם התמונות
      add('הוראות משחק', function () { menuPage = 'help'; renderMenu(); }); add('הגדרות', function () { menuPage = 'settings'; renderMenu(); }); if (LV && LV.menu) LV.menu(add, menuMode);
      add('חזרה לבחירת המצב', go('doom.html')); add('יציאה למשחק הראשי', go('index.html'), 'danger');
      }
    } else if (menuPage === 'help' && STORY) {
      ovBody.appendChild(mel('p', 'hgoal', line('shop.help')));
      ovBody.appendChild(mel('h3', '', 'מקשים')); ovBody.appendChild(helpTable(HELP_KEYS.filter(function (r) { return r[0] !== 'E' && r[0].indexOf('1 עד') !== 0; }).concat([['1, 2, 5 / גלגל העכבר', 'החלפת נשק'], ['E', 'לחפש ברכב, להחליף תחנה ברדיו, להסתכל בלפטופ']])));
      ovBody.appendChild(mel('h3', '', 'נשקים')); ovBody.appendChild(helpTable([1, 2, 5].map(function (n) { return [String(n), WEAPONS[n].name]; })));
      ovBody.appendChild(mel('p', 'hgoal', 'קרדיטים: הנשקים הרגילים והצלילים: Freedoom (רישיון BSD). שאר הציורים זמניים, ופרצופי מאור הם של בני.'));
      add('חזרה', function () { menuPage = 'main'; renderMenu(); }, 'primary');
    } else if (menuPage === 'help' && LV && LV.boss) {
      ovBody.appendChild(mel('p', 'hgoal', LV.help));
      ovBody.appendChild(mel('h3', '', 'מקשים')); ovBody.appendChild(helpTable(HELP_KEYS.filter(function (r) { return r[0] !== 'E' && r[0] !== 'M' && r[0].indexOf('1 עד') !== 0; }).concat([['1 עד 9 / גלגל העכבר', 'החלפת נשק'], ['E', 'לקרוא, להרים, ללחוץ, לקפוץ'], ['M', 'מוזיקה']])));
      ovBody.appendChild(mel('h3', '', 'נשקים')); ovBody.appendChild(helpTable(SLOTS.map(function (n) { return [String(n), WEAPONS[n].name]; })));
      ovBody.appendChild(mel('p', 'hgoal', 'קרדיטים: טקסטורות, חפצים, נשקים וצלילים: Freedoom (רישיון BSD). הפלאפל, הבקבוק, הסכין ומאור מגוף שלישי: מהציורים של המשחק. שיר הקרב: The Iron Horde Awakens (נוצר ב-Suno).'));
      add('חזרה', function () { menuPage = 'main'; renderMenu(); }, 'primary');
    } else if (menuPage === 'help' && LV && LV.city) {
      ovBody.appendChild(mel('p', 'hgoal', LV.help));
      ovBody.appendChild(mel('h3', '', 'מקשים')); ovBody.appendChild(helpTable(HELP_KEYS.filter(function (r) { return r[0] !== 'E' && r[0] !== 'M' && r[0].indexOf('1 עד') !== 0; }).concat([['1 עד 9 / גלגל העכבר', 'החלפת נשק'], ['E', 'להציל, להדליק, להפעיל'], ['M', 'מוזיקה']])));
      ovBody.appendChild(mel('h3', '', 'נשקים')); ovBody.appendChild(helpTable([1, 2, 3, 5].map(function (n) { return [String(n), WEAPONS[n].name]; })));
      ovBody.appendChild(mel('p', 'hgoal', 'קרדיטים: טקסטורות, שמיים, עצים, אש, אזרחים, חלק מהמפלצות, נשקים וצלילים: Freedoom (רישיון BSD). המלצרים, השליחים והשפים, המכוניות, הפנסים, הארגזים והמוזיקה: מהמשחק.'));
      add('חזרה', function () { menuPage = 'main'; renderMenu(); }, 'primary');
    } else if (menuPage === 'help' && LV) {
      ovBody.appendChild(mel('p', 'hgoal', 'לעבור שלושה אזורים. כרטיס אדום פותח את אזור 2, כרטיס כחול את אזור 3, והיציאה בסוף אזור 3. אויבים חדשים מגיעים רק מפורטלים, וירייה בעין המרחפת סוגרת פורטל. מי שמתרחק מספיק, המפלצות מוותרות עליו. עם החזקים במיוחד נלחמים אחד על אחד. ריפוי מצטבר עד 200%. משטח ירוק על הרצפה מקפיץ למקום אחר, טוב לבריחה. חביות מתפוצצות, ומיכלים נשברים (ולפעמים מי שבפנים יוצא). Tab פותח מפה.'));
      ovBody.appendChild(mel('h3', '', 'מקשים')); ovBody.appendChild(helpTable(HELP_KEYS.filter(function (r) { return r[0] !== 'E' && r[0] !== 'M' && r[0].indexOf('1 עד') !== 0; }).concat([['1 עד 9 / גלגל העכבר', 'החלפת נשק'], ['E', 'לפתוח דלת'], ['M', 'להעמיד או להמשיך את השיר']])));
      ovBody.appendChild(mel('h3', '', 'נשקים')); ovBody.appendChild(helpTable(SLOTS.map(function (n) { return [String(n), WEAPONS[n].name]; })));
      ovBody.appendChild(mel('p', 'hgoal', 'קרדיטים: טקסטורות, חפצים, זומבים, נשקים וצלילים של Freedoom (רישיון BSD). השיר: Taking the Long Road, benibar777 (נוצר ב-Suno).'));
      const sync = mel('button', 'mbtn', 'לסנכרן את מילות השיר'); sync.addEventListener('click', function () { location.href = 'song-sync.html'; }); ovBody.appendChild(sync);
      add('חזרה', function () { menuPage = 'main'; renderMenu(); }, 'primary');
    } else if (menuPage === 'help') {
      ovBody.appendChild(mel('p', 'hgoal', 'להחזיק את המסעדה מול גלי זומבים. אסוף תחמושת בחוץ, וחזור למטבח לפני שהשווארמה והפלאפל בשמן נשרפים. אם משהו נשרף, בנימין בא בשבילך.'));
      ovBody.appendChild(mel('h3', '', 'מקשים')); ovBody.appendChild(helpTable(HELP_KEYS)); ovBody.appendChild(mel('h3', '', 'נשקים')); ovBody.appendChild(helpTable(HELP_GUNS)); ovBody.appendChild(mel('p', 'hgoal', 'קרדיטים: הנשקים הרגילים והצלילים של Freedoom (רישיון BSD). שאר הציורים זמניים, ופרצופי מאור הם של בני.'));
      add('חזרה', function () { menuPage = 'main'; renderMenu(); }, 'primary');
    } else {
      const row = function (label, ctl) { const r = mel('div', 'srow'); r.appendChild(mel('span', '', label)); r.appendChild(ctl); ovBody.appendChild(r); };
      const tog = function (key, on, off) { const b = mel('button', 'mbtn small', SET[key] ? on : off); b.addEventListener('click', function () { SET[key] = !SET[key]; if (key === 'music') musicOn = SET.music; saveSet(); b.textContent = SET[key] ? on : off; }); return b; };
      const sld = function (key, min, max, then) { const s = document.createElement('input'); s.type = 'range'; s.min = min; s.max = max; s.step = 0.1; s.value = SET[key]; s.addEventListener('input', function () { SET[key] = +s.value; saveSet(); if (then) then(); }); return s; };
      const full = mel('button', 'mbtn small', document.fullscreenElement ? 'לצאת ממסך מלא' : 'להפעיל'); full.addEventListener('click', toggleFull); row('מסך מלא', full);
      const track = LV && !LV.boss && !LV.city; row(track ? 'השיר' : 'מוזיקה', tog(LV ? 'song' : 'music', 'פועל' + (track ? '' : 'ת'), track ? 'עצור' : 'כבויה')); row('עוצמת המוזיקה', sld('musicVol', 0, 1.5, applyMusicVol));
      row('ריצה אוטומטית', tog('autorun', 'פועלת', 'כבויה'));
      if (!LV || LV.city) { const z = tog('human', 'אנושיים (ניסיון)', 'מרובעים'); z.addEventListener('click', applyZombies); row('זומבים בגלים', z); }
      if (LV) row('הבהובים במסכים', tog('softFlash', 'עדינים', 'מלאים')); else row('הרדיו שעל הדלפק', tog('lock', 'מוזיקה קבועה', 'מחליף תחנות')); row('עוצמת אפקטים', sld('sfx', 0, 1)); row('רגישות עכבר', sld('sens', 0.4, 2)); row('מיני-מפה', tog('minimap', 'מוצגת', 'מוסתרת'));
      add('חזרה', function () { menuPage = 'main'; renderMenu(); }, 'primary');
    }
    const first = ovBody.querySelector('button'); if (first) first.focus({ preventScroll: true });
    document.getElementById('panel').classList.toggle('wide', menuPage === 'help' || menuPage === 'levels'); document.getElementById('panel').scrollTop = 0;
  }
  function applyMusicVol() { if (musicGain) musicGain.gain.value = 0.16 * SET.musicVol; if (LV) LV.volume(); }
  /* מסך מלא (מההגדרות או במקש F). במסך מלא הדפדפן מאפשר גם לתפוס את Ctrl+W, כדי שהלשונית לא תיסגר באמצע קרב */
  function toggleFull() {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    const root = document.documentElement; if (!root.requestFullscreen) return;
    root.requestFullscreen().then(function () { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['KeyW']).catch(function () { /* לא נתמך */ }); }).catch(function () { msgEl.textContent = 'הדפדפן לא אישר מסך מלא'; msgEl.classList.add('on'); msgT = 2.4; });
  }
  document.addEventListener('fullscreenchange', function () { if (menuPage === 'settings' && !overlay.classList.contains('hide')) renderMenu(); });
  function openMenu(mode, title, text, rows) {
    if (LV) LV.onPause();
    menuMode = mode; menuPage = 'main'; menuTitle = title; menuRows = rows || null; menuT = performance.now(); S.paused = true; mouseDown = false; showLaptop(false);
    ovTitle.textContent = title; ovText.textContent = text || ''; overlay.classList.remove('hide'); if (document.exitPointerLock) document.exitPointerLock();
    renderMenu();
  }
  function hideOverlay() { overlay.classList.add('hide'); S.paused = false; lastT = performance.now(); initAudio(); if (LV) LV.onPlay(); }
  const freeMouse = function () { return !!(LV && LV.freeMouse && LV.freeMouse()); };          // פאנל לצד המסך שצריך את העכבר: לא נועלים אותו ולא עוצרים כשהוא משוחרר
  function lockMouse() { if (freeMouse() || !canvas.requestPointerLock) return; const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(function () { /* לחיצה על המסך תנעל */ }); }
  function beginPlay(restart) { if (restart) newGame(); hideOverlay(); lockMouse(); }
  function menuKey(e) {
    if (e.code === 'Escape') { e.preventDefault(); if (performance.now() - menuT < 250) return; if (menuPage !== 'main') { menuPage = 'main'; renderMenu(); } else if (menuMode === 'pause') beginPlay(false); return; }
    if (menuMode === 'choose' && menuPage === 'main' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); const bs = ovBody.querySelectorAll('.tile'); bs[document.activeElement === bs[0] ? 1 : 0].focus(); return; }
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); const bs = Array.prototype.slice.call(ovBody.querySelectorAll('button')), i = bs.indexOf(document.activeElement); if (bs.length) bs[(i + (e.code === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); }
  }
  canvas.addEventListener('click', function () { if (!S.paused && !locked) lockMouse(); });
  document.addEventListener('pointerlockchange', function () { locked = document.pointerLockElement === canvas; if (!locked && !S.dead && !S.paused && !freeMouse()) openMenu('pause', 'הפסקה', ''); });
  document.addEventListener('mousemove', function (e) {
    if (!locked || S.paused || S.leaving) return;
    if (!(LV && LV.locked && LV.locked())) P.a += e.movementX * 0.0026 * SET.sens;
    else if (LV.look) LV.look(e.movementX * 0.0022 * SET.sens);                          // בסצנה מבוימת: אפשר להסיט קצת את המבט לצדדים. למעלה ולמטה רק המצלמה
  });
  canvas.addEventListener('mousemove', function (e) { const r = canvas.getBoundingClientRect(); mouseNX = ((e.clientX - r.left) / r.width) * 2 - 1; mouseIn = true; if (!locked && S && !S.paused && LV && LV.look && LV.locked && LV.locked()) LV.look(e.movementX * 0.0012 * SET.sens); });       // בסצנה: רק תזוזה של ממש מסיטה את המבט
  canvas.addEventListener('mouseleave', function () { mouseIn = false; });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); if (!S.paused) cycleWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  canvas.addEventListener('mousedown', function (e) { if (e.button === 0) { mouseDown = true; if (!S.paused) fire(); } });
  document.addEventListener('mouseup', function (e) { if (e.button === 0) mouseDown = false; });
  document.addEventListener('keydown', function (e) {
    if (LV && LV.modal && LV.modal(e)) return;                                             // מסמך פתוח על המסך
    if (!overlay.classList.contains('hide')) { menuKey(e); return; }
    keys[e.code] = true;
    if (e.ctrlKey && e.code === 'KeyW') e.preventDefault();
    if (e.code === 'KeyF' && !e.repeat) { toggleFull(); return; }
    if (e.code === 'Escape') { openMenu('pause', 'הפסקה', ''); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') { if (!S.paused) fire(); }
    const m = /^Digit([1-9])$/.exec(e.code); if (m && !S.paused) setWeapon(+m[1]);
    if (e.code === 'Tab') { e.preventDefault(); S.map = !S.map; }
    if (e.code === 'KeyM' && !e.repeat) { if (LV) LV.toggleSong(); else { musicOn = !musicOn; SET.music = musicOn; saveSet(); } }
    if (LV && LV.key && !S.paused && !S.dead && LV.key(e)) return;
    if (e.code === 'KeyE') useTarget();
  });
  document.addEventListener('keyup', function (e) { keys[e.code] = false; });

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!S.paused) update(dt);
    if (!(S.paused && menuMode === 'pause' && !overlay.classList.contains('hide')) || repaint) { repaint = false; draw(); }       // בהפסקה התמונה עומדת לגמרי: בלי רעידות ובלי הבהובים
    requestAnimationFrame(loop);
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
  if (LV) {
    LV.init({ W: W, VH: VH, EXMAX: EXMAX, get EX() { return EX; }, HORIZON: HORIZON, PLANE: PLANE, SCALE: SCALE, EYE: EYE, buf: buf, zbuf: zbuf, camXs: camXs, GRID: GRID, LMAP: LMAP, SET: SET, THING: THING, SPR: SPR, PICK: PICK,
      rgba: rgba, shade: shade, canvasOf: canvasOf, dataOf: dataOf, rand: rand, lineClear: lineClear, hurt: hurtPlayer, hit: hit, explode: explode, moveBody: moveBody,
      flowAt: function (c) { return flow[c]; }, reflow: function () { flowT = 0; },
      saveSet: saveSet, addSprite: function (name, m) { SPRM[name] = m; const im = new Image(); im.onload = function () { IMG[name] = skinned(name, im); }; im.src = 'assets/doom/' + m.dir + '/' + name + '.png'; }, sfx: sfx, banner: banner, openMenu: openMenu, setWeapon: setWeapon, fmtTime: fmtTime, text3: text3,
      note: function (text, secs, o) { msgEl.textContent = text; msgEl.style.direction = o && o.ltr ? 'ltr' : ''; msgEl.style.top = o && o.top ? o.top : o && o.low ? '64%' : LV.boss ? '12%' : ''; msgEl.classList.add('on'); msgT = secs || 2.4; },
      H: H, step: stepPlayer, restart: function () { beginPlay(true); },
      redrawMap: baseMap, CITY: { CARS: CARS, maor: function () { return CAR_MAOR; }, ENEMIES: ENEMY_TYPES },                    // לשלב העיר: המפה הקטנה, המכוניות והזומבים של הגלים
      hold: function (on) {                                                              // עוצר את המשחק בזמן שקוראים מסמך, בלי לפתוח תפריט
        if (!on && !overlay.classList.contains('hide')) return;
        S.paused = on; mouseDown = false; Object.keys(keys).forEach(function (k) { keys[k] = false; });
        if (on) { if (document.exitPointerLock) document.exitPointerLock(); return; }
        lastT = performance.now(); lockMouse();
      },
      freeMouse: function (on) { if (on) { mouseDown = false; if (document.exitPointerLock) document.exitPointerLock(); } else if (!S.paused) lockMouse(); },
      autoStop: function () { mouseDown = false; P.seq = -1; P.pend = null; },
      knife: function () { P.cur = 1; P.seq = -1; P.pend = null; P.swap = 0.25; },
      P: function () { return P; }, S: function () { return S; }, enemies: function () { return enemies; }, pickups: function () { return pickups; }, particles: function () { return particles; }, flash: function () { return lightFlash; } });
    newGame(); openMenu('start', LV.title || 'המעבדה', LV.intro || 'שלב סיפור: שלושה אזורים, שני כרטיסים, פורטלים ודלת יציאה. השיר מתחיל כשנכנסים. אזהרה: יש הבהובים חזקים (אפשר לעדן בהגדרות).');
    if (LV.auto && LV.auto()) { initAudio(); setTimeout(function () { if (actx && actx.state === 'running') hideOverlay(); }, 400); }       // הגענו במעלית: ממשיכים ישר, אם הדפדפן מרשה צליל בלי לחיצה. אם לא, נשאר תפריט ההתחלה
  }
  else if (CHOOSE) { newGame(); openMenu('choose', 'דום', 'בוחרים מצב'); if (/[?&]story(&|=|$)/.test(location.search)) { menuPage = 'levels'; renderMenu(); } }
  else if (STORY) newGame(), openMenu('start', line('shop.title'), line('shop.intro'));
  else newGame(), openMenu('start', 'המסעדה', 'הזומבים מגיעים בגלים. תחזיק את המסעדה, ותזכור: השווארמה והפלאפל בשמן נשרפים אם לא מטפלים בהם.');
  window.DOOM = { LV: LV, openMenu: openMenu, SET: SET, get P() { return P; }, get S() { return S; }, get enemies() { return enemies; }, get pickups() { return pickups; }, spawnEnemy: spawnEnemy, startWave: startWave, fire: fire, update: update, draw: draw, hideOverlay: hideOverlay, HAS_SHOTGUN: HAS_SHOTGUN, PROPS: PROPS, GRID: GRID };
  fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(document.getElementById('wrap')); else window.addEventListener('resize', fit);       // גם כשהפאנל של הווליום נפתח ומזיז את הבמה
  requestAnimationFrame(loop);
})();
