/* ============================================================
   דום: המסעדה. משחק עצמאי בסגנון דום, בלי ספריות (כמו Wolfenstein/Doom: קסטינג קירות, רצפה ותקרה עם טקסטורה, ציורי פיקסלים).
   רזולוציה 320×200 כמו המקור: 168 שורות לתצוגה ו-32 לסרגל הסטטוס בתחתית (פנים, תחמושת, בריאות, שריון, נשקים).
   כל הציורים כאן (קירות, זומבים, נשקים, חפצים) מצוירים בקוד והם זמניים: בני מחליף אותם בציורים משלו ובנשקים ישראליים.
   מה לערוך: WEAPONS (נשקים), LINES (המשפטים של הדמות), MAP_ROWS (המפה), ENEMY_TYPES (הזומבים).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- קבועים ---------- */
  const W = 320, H = 200, STATUS_H = 32, VH = H - STATUS_H, HORIZON = VH / 2;
  const PLANE = 0.66;                       // חצי רוחב מישור המצלמה (שדה ראייה של 66 מעלות)
  const SCALE = W / (2 * PLANE);            // פיקסלים ליחידה במרחק 1
  const WALL_H = 1.0, EYE = 0.5;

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
    dead: ['מאור נפל...'],
    clear: ['נקי. בינתיים.'],
  };

  /* ---------- נשקים (בני יוסיף כאן M16 או נגב משלו: slot הוא המספר שלוחצים עליו) ---------- */
  const WEAPONS = {
    2: { name: 'אקדח', ammo: 'bull', dmg: 14, pellets: 1, spread: 0.012, delay: 0.38, auto: false, draw: 'pistol' },
    3: { name: 'שוטגן', ammo: 'shel', dmg: 8, pellets: 7, spread: 0.1, delay: 0.85, auto: false, draw: 'shotgun' },
    4: { name: 'M16 (זמני)', ammo: 'bull', dmg: 11, pellets: 1, spread: 0.035, delay: 0.11, auto: true, draw: 'rifle' },
  };

  /* ---------- זומבים ---------- */
  const ENEMY_TYPES = {
    walker: { kind: 'waiter', hp: 30, speed: 1.1, dmg: 9, h: 0.68, skin: [118, 158, 92], shirt: [232, 232, 222], pants: [34, 34, 44], blood: [150, 20, 20], hair: [30, 24, 20], score: 10 },       // מלצר
    runner: { kind: 'runner', hp: 18, speed: 2.2, dmg: 6, h: 0.64, skin: [150, 172, 98], shirt: [190, 44, 40], pants: [40, 38, 44], blood: [120, 10, 10], score: 15 },                              // שליח
    tank: { kind: 'chef', hp: 130, speed: 0.75, dmg: 20, h: 0.92, skin: [88, 126, 80], shirt: [238, 238, 232], pants: [36, 36, 42], blood: [110, 18, 18], score: 40 },                              // שף
  };

  /* ---------- המפה: מסעדה במרכז, רחוב מסביב. # ו-B לבנים, G חלון, T אריחים (שירותים), K נירוסטה (מטבח), o שולחן, . ריק ---------- */
  const IN = '.'; const MAP_ROWS = [];
  (function buildMap() {
    const interior = [      // 22 תווים לשורה, עמודות 4 עד 25 (שורות 3 עד 18)
      '.....T......K.........',
      '.....T......K.........',
      '.....T......K.........',
      '.....T................',
      'TT.TTT......K.........',
      '............K.........',
      '............KCK..KCKKK',
      '......................',
      '....o...o...o...o.....',
      '......................',
      '......................',
      '....o...o...o...o.....',
      '......................',
      '......................',
      '..o.o.......o.o.......',
      '......................',
    ];
    const street = '#............................#', edge = '#'.repeat(30);
    MAP_ROWS.push(edge, street);
    MAP_ROWS.push('#..BBBBBBBBBBBBBBBBBBBB.BBB..#');                                   // גג עליון עם דלת אחורית (במטבח)
    interior.forEach(function (row, i) {
      let L = 'B', R = 'B';
      const y = i + 3;
      if (y === 11) L = '.';                                                           // דלת צדדית
      if (y === 15) L = 'G';
      if (y === 6 || y === 14) R = 'G';
      MAP_ROWS.push('#..' + L + row + R + '..#');
    });
    MAP_ROWS.push('#..BBBGGGGBBB..BBBGGGGBBBBB..#');                                   // קיר תחתון: חלונות ודלת הכניסה (שני תאים פתוחים)
    MAP_ROWS.push(street, edge);
  })();
  const MW = 30, MH = MAP_ROWS.length;
  const GRID = new Uint8Array(MW * MH);
  MAP_ROWS.forEach(function (row, y) {
    if (row.length !== MW) throw new Error('שורה ' + y + ' באורך ' + row.length);
    for (let x = 0; x < MW; x++) {
      const c = row[x];
      GRID[y * MW + x] = c === '#' || c === 'B' ? 1 : c === 'G' ? 2 : c === 'T' ? 3 : c === 'K' ? 4 : c === 'C' ? 5 : c === 'o' ? 9 : 0;
    }
  });
  const cellAt = function (x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? 1 : GRID[y * MW + x]; };
  const isSolid = function (x, y) { return cellAt(x, y) > 0; };                         // קירות ושולחנות
  const isOpaque = function (x, y) { const v = cellAt(x, y); return v >= 1 && v <= 5; };// רק קירות חוסמים ראייה וירי
  const insideBuilding = function (x, y) { return x >= 3 && x <= 26 && y >= 2 && y <= 19; };

  /* אזורים (כמו סקטורים בדום): 0 רחוב (חשוך, שמיים), 1 חדר אוכל (מעומעם וחם), 2 מטבח (פלורסנט חזק שמהבהב), 3 שירותים */
  const REGION = new Uint8Array(MW * MH), BASE_LIGHT = [0.5, 0.82, 1.12, 0.95];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) REGION[y * MW + x] = !insideBuilding(x, y) ? 0 : (x >= 17 && x <= 25 && y >= 3 && y <= 8) ? 2 : (x >= 4 && x <= 8 && y >= 3 && y <= 6) ? 3 : 1;
  let kf = 1;
  const regionAt = function (cx, cy) { return cx < 0 || cy < 0 || cx >= MW || cy >= MH ? 0 : REGION[cy * MW + cx]; };
  const cellLight = function (cx, cy) { const r = regionAt(cx, cy); return BASE_LIGHT[r] * (r === 2 ? kf : 1); };
  const SPAWNS = [[2.5, 20.5], [27.5, 20.5], [14, 20.5], [1.5, 10.5], [28.5, 12.5], [23.5, 1.5], [5.5, 1.5], [27.5, 5.5]];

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
  const FLOORS = [FLOOR_OUT, FLOOR_IN, FLOOR_KIT, FLOOR_RR], CEILS = [null, CEIL_IN, CEIL_IN, CEIL_IN];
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

  /* נשקים בגוף ראשון: ציור מרכזי בתחתית המסך כמו בדום. fire = הבזק */
  function weaponSprite(kind, fire) {
    const c = canvasOf(96, 80), g = c.getContext('2d'), skin = [226, 172, 128], sleeve = [232, 232, 224];
    const bev = function (x, y, w, h, col) { rc(g, col, x, y, w, h); rc(g, mulC(col, 1.4), x, y, w, 1); rc(g, mulC(col, 1.2), x, y, 1, h); rc(g, mulC(col, 0.55), x, y + h - 1, w, 1); rc(g, mulC(col, 0.7), x + w - 1, y, 1, h); };
    const hand = function (x, y, w, h) { bev(x, y, w, h, skin); for (let i = 0; i < 3; i++) rc(g, mulC(skin, 0.68), x + 2, y + 4 + i * 5, w - 4, 1); rc(g, mulC(skin, 1.15), x + 3, y + 1, 5, 3); };
    const cuff = function (x, y, w) { bev(x, y, w, 80 - y, sleeve); rc(g, mulC(sleeve, 0.65), x, y + 2, w, 1); };
    const star = function (x, y, r) { rc(g, [255, 150, 30], x - r, y - 1, r * 2, 3); rc(g, [255, 150, 30], x - 1, y - r, 3, r * 2); rc(g, [255, 220, 100], x - (r >> 1), y - (r >> 1), r, r); rc(g, [255, 255, 235], x - 2, y - 2, 5, 5); };
    if (kind === 'pistol') {
      bev(41, 18, 14, 36, [66, 68, 76]); rc(g, [20, 20, 26], 47, 15, 3, 4); rc(g, [34, 34, 40], 43, 22, 10, 2); rc(g, [140, 142, 150], 44, 19, 2, 30);
      bev(40, 52, 16, 8, [48, 50, 56]); bev(43, 58, 12, 14, [34, 34, 40]);
      hand(36, 58, 24, 20); cuff(32, 72, 34);
      if (fire) star(48, 10, 9);
    } else if (kind === 'shotgun') {
      bev(43, 2, 11, 44, [74, 76, 84]); rc(g, [24, 24, 30], 48, 0, 2, 3); rc(g, [150, 152, 160], 45, 4, 2, 40);
      bev(38, 28, 21, 22, [128, 82, 44]); for (let i = 0; i < 5; i++) rc(g, mulC([128, 82, 44], 0.6), 40 + i * 4, 31, 1, 16);
      bev(42, 48, 14, 18, [56, 58, 66]); rc(g, [20, 20, 24], 50, 52, 4, 5);
      hand(33, 44, 30, 20); cuff(28, 66, 40);
      if (fire) { star(48, 4, 11); rc(g, [210, 210, 210], 40, 14, 4, 3); rc(g, [180, 180, 180], 52, 18, 5, 3); }
    } else {
      bev(45, 4, 7, 30, [30, 32, 38]); rc(g, [10, 10, 14], 47, 0, 3, 5); rc(g, [96, 98, 108], 46, 6, 1, 26);
      bev(36, 32, 26, 16, [44, 46, 54]); bev(38, 20, 20, 6, [34, 36, 44]); bev(52, 46, 9, 22, [26, 28, 34]);
      bev(40, 46, 12, 12, [50, 52, 60]);
      hand(32, 54, 28, 18); cuff(30, 70, 38);
      if (fire) star(48, 2, 8);
    }
    return dataOf(outline(c, [12, 10, 12]));
  }
  const WSPR = {};
  Object.keys(WEAPONS).forEach(function (k) { const d = WEAPONS[k].draw; WSPR[d] = [weaponSprite(d, false), weaponSprite(d, true)]; });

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

  /* ---------- מצב המשחק ---------- */
  const canvas = document.getElementById('screen'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const frame = ctx.createImageData(W, H), buf = new Uint32Array(frame.data.buffer);
  const zbuf = new Float32Array(W), camXs = new Float32Array(W);
  for (let x = 0; x < W; x++) camXs[x] = 2 * x / W - 1;

  const faceImg = new Image(); faceImg.src = 'assets/buildings/kid.png';                    // הפנים בסרגל: מאור
  let mouseNX = 0, mouseIn = false, P, enemies, pickups, particles, S, flow, flowT, keys = {}, mouseDown = false, locked = false, msgT = 0, flashRed = 0, flashYel = 0, lightFlash = 0, lastLine = {};

  function newGame() {
    P = { x: 14.5, y: 12.5, a: Math.PI / 2, hp: 100, armor: 0, ammo: { bull: 50, shel: 12 }, max: { bull: 200, shel: 50 }, owned: { 2: true, 3: true, 4: false }, cur: 3, fireT: 0, fireAnim: 0, bob: 0, moving: 0, lowSaid: false };
    enemies = []; particles = [];
    pickups = [
      { x: 20.5, y: 4.5, k: 'health' }, { x: 22.5, y: 7.5, k: 'shel' }, { x: 6.5, y: 4.5, k: 'bull' }, { x: 24.5, y: 4.5, k: 'armor' }, { x: 21.5, y: 5.5, k: 'gun' },
      { x: 9.5, y: 17.5, k: 'health' }, { x: 24.5, y: 17.5, k: 'bull' }, { x: 5.5, y: 8.5, k: 'shel' }, { x: 15.5, y: 6.5, k: 'armor' },
    ];
    pickups.forEach(function (p) { p.taken = false; });
    S = { wave: 0, toSpawn: 0, spawnT: 0, brk: 3, kills: 0, score: 0, dead: false, time: 0, paused: true };
    flow = new Int16Array(MW * MH); flowT = 0;
    say('start');
  }

  /* ---------- הודעות ---------- */
  const msgEl = document.getElementById('msg');
  function say(key, force) {
    const arr = LINES[key]; if (!arr) return;
    const now = performance.now(); if (!force && lastLine[key] && now - lastLine[key] < 2500) return;
    lastLine[key] = now; msgEl.textContent = pick(arr); msgEl.classList.add('on'); msgT = 2.6;
  }

  /* ---------- צלילים ----------
     צלילים מסונתזים בקוד (זמניים), ואם קיים קובץ assets/doom/sfx/<שם>.ogg (או mp3 או wav) הוא מחליף את הסינתזה.
     השמות: shot (אקדח), shotgun, rifle, hurt (מאור נפגע), pick (איסוף), groan (זומבי נוהם), kill (זומבי נופל), wave (גל חדש). */
  const SFX_NAMES = ['shot', 'shotgun', 'rifle', 'hurt', 'pick', 'groan', 'kill', 'wave'], sfxBuf = {};
  let actx = null;
  function initAudio() {
    if (actx) return;
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      SFX_NAMES.forEach(function (n) {
        (function tryExt(i) {
          const ext = ['ogg', 'mp3', 'wav'][i]; if (!ext) return;
          fetch('assets/doom/sfx/' + n + '.' + ext).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return actx.decodeAudioData(b); }).then(function (buf) { sfxBuf[n] = buf; }).catch(function () { tryExt(i + 1); });
        })(0);
      });
    } catch (e) { actx = null; }
  }
  function noiseBuf(dur) { const n = (actx.sampleRate * dur) | 0, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  function sfx(kind) {
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime, out = actx.createGain(); out.gain.value = 0.5; out.connect(actx.destination);
      if (sfxBuf[kind]) { const s = actx.createBufferSource(); s.buffer = sfxBuf[kind]; s.playbackRate.value = rand(0.95, 1.05); s.connect(out); s.start(t); return; }
      const burst = function (dur, f0, f1, q, vol) { const s = actx.createBufferSource(); s.buffer = noiseBuf(dur); const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = actx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t); };
      const tone = function (type, f0, f1, dur, vol, delay) { const d = delay || 0, o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(f1, t + d + dur); g.gain.setValueAtTime(vol, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + dur); o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + dur + 0.02); };
      if (kind === 'shot') { burst(0.14, 2400, 500, 0.7, 0.9); tone('sine', 140, 45, 0.16, 0.8); }
      else if (kind === 'shotgun') { burst(0.32, 1800, 220, 0.5, 1.2); tone('sine', 100, 30, 0.3, 1.0); }
      else if (kind === 'rifle') { burst(0.09, 3000, 800, 0.8, 0.8); tone('square', 180, 60, 0.07, 0.25); }
      else if (kind === 'hurt') tone('sawtooth', 220, 70, 0.22, 0.35);
      else if (kind === 'pick') { tone('square', 660, 660, 0.06, 0.12); tone('square', 990, 990, 0.1, 0.12, 0.06); }
      else if (kind === 'groan') { tone('sawtooth', rand(70, 110), rand(45, 70), 0.7, 0.14); burst(0.5, 400, 150, 1, 0.08); }
      else if (kind === 'kill') { burst(0.25, 700, 120, 0.8, 0.5); tone('sawtooth', 120, 40, 0.3, 0.3); }
      else if (kind === 'wave') { tone('sawtooth', 110, 110, 0.5, 0.2); tone('sawtooth', 82, 82, 0.5, 0.2, 0.35); }
    } catch (e) { /* בלי אודיו */ }
  }

  /* ---------- ירי, קרניים ותנועה ---------- */
  function castDist(x, y, dx, dy, maxD) {                                                  // מרחק לקיר הראשון לאורך קרן (DDA)
    let mx = Math.floor(x), my = Math.floor(y); const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
    let sx, sy, sdx, sdy;
    if (dx < 0) { sx = -1; sdx = (x - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - x) * ddx; }
    if (dy < 0) { sy = -1; sdy = (y - my) * ddy; } else { sy = 1; sdy = (my + 1 - y) * ddy; }
    let d = 0;
    for (let i = 0; i < 80; i++) {
      if (sdx < sdy) { d = sdx; sdx += ddx; mx += sx; } else { d = sdy; sdy += ddy; my += sy; }
      if (d > maxD) return maxD;
      if (isOpaque(mx, my)) return d;
    }
    return maxD;
  }
  const lineClear = function (x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); return d < 0.001 || castDist(x0, y0, dx / d, dy / d, d) >= d - 0.01; };
  function blockedAt(x, y, r) {                                                            // האם עיגול ברדיוס r בנקודה חוסם בקיר או בשולחן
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
    const w = WEAPONS[P.cur]; if (!w || P.fireT > 0 || S.dead) return;
    if (P.ammo[w.ammo] < 1) { P.fireT = 0.25; return; }
    P.ammo[w.ammo]--; P.fireT = w.delay; P.fireAnim = Math.min(w.delay, 0.28); lightFlash = 0.22; sfx(P.cur === 3 ? 'shotgun' : P.cur === 4 ? 'rifle' : 'shot');
    for (let i = 0; i < w.pellets; i++) {
      const a = P.a + (Math.random() - 0.5) * 2 * w.spread, dx = Math.cos(a), dy = Math.sin(a), wallD = castDist(P.x, P.y, dx, dy, 40);
      let best = null, bestT = wallD;
      enemies.forEach(function (e) {
        if (e.state === 'die' || e.state === 'dead') return;
        const ex = e.x - P.x, ey = e.y - P.y, t = ex * dx + ey * dy;
        if (t <= 0 || t >= bestT) return;
        const perp = Math.abs(ex * dy - ey * dx);
        if (perp < 0.27) { best = e; bestT = t; }
      });
      if (best) hit(best, w.dmg * rand(0.85, 1.2), dx, dy);
      else if (bestT < 40) particles.push({ x: P.x + dx * (wallD - 0.05), y: P.y + dy * (wallD - 0.05), z: 0.5, t: 0.25, c: [190, 180, 150] });
    }
  }
  function hit(e, dmg, dx, dy) {
    e.hp -= dmg; e.pain = 0.18; e.state = 'pain';
    moveBody(e, dx * Math.min(0.22, dmg * 0.012), dy * Math.min(0.22, dmg * 0.012), 0.24);                                  // דחיפה אחורה מהירי
    for (let i = 0; i < 4; i++) particles.push({ x: e.x - dx * 0.2, y: e.y - dy * 0.2, z: rand(0.25, 0.5), t: 0.35, c: e.type.blood, vx: rand(-1, 1), vy: rand(-1, 1) });
    if (e.hp <= 0) {
      e.state = 'die'; e.t = 0; S.kills++; S.score += e.type.score; say('kill'); sfx('kill');
      for (let i = 0; i < 10; i++) particles.push({ x: e.x, y: e.y, z: rand(0.2, 0.6), t: 0.55, c: e.type.blood, vx: rand(-1.6, 1.6) + dx, vy: rand(-1.6, 1.6) + dy });
    }
  }
  function hurtPlayer(dmg) {
    if (S.dead) return;
    const ab = Math.min(P.armor, Math.ceil(dmg / 3)); P.armor -= ab; P.hp -= dmg - ab; flashRed = 0.35; sfx('hurt');
    if (P.hp <= 35 && !P.lowSaid) { P.lowSaid = true; say('low', true); } else say('hurt');
    if (P.hp <= 0) { P.hp = 0; S.dead = true; say('dead', true); showOverlay('מאור נפל', 'סיימת ' + S.wave + ' גלים וחיסלת ' + S.kills + ' זומבים. לחץ R כדי לנסות שוב.'); }
  }

  /* ---------- זומבים ---------- */
  function spawnEnemy(typeKey) {
    const sp = pick(SPAWNS), key = typeKey || (S.wave >= 4 && Math.random() < 0.15 ? 'tank' : S.wave >= 2 && Math.random() < 0.4 ? 'runner' : 'walker'), tp = ENEMY_TYPES[key];
    enemies.push({ x: sp[0] + rand(-0.3, 0.3), y: sp[1] + rand(-0.3, 0.3), type: tp, key: key, hp: tp.hp * (1 + S.wave * 0.08), state: 'walk', t: 0, atkT: 0.4, pain: 0, anim: Math.random() * 4, spd: rand(0.85, 1.15), groan: rand(1, 5) });
  }
  function computeFlow() {                                                                 // מרחק (בתאים) מהשחקן לכל תא פנוי: כך הזומבים מוצאים דרך סביב קירות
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
    if (d < 0.75) {                                                                        // תקיפה בטווח קרוב
      e.state = 'attack'; e.atkT -= dt;
      if (e.atkT <= 0) { e.atkT = 0.9; hurtPlayer(e.type.dmg * rand(0.8, 1.2)); }
      return;
    }
    e.state = 'walk';
    e.groan -= dt; if (e.groan <= 0 && d < 9) { sfx('groan'); e.groan = rand(3.5, 8); }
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
  function update(dt) {
    S.time += dt;
    if (Math.random() < 0.02) kf = 0.4 + Math.random() * 0.3; else kf = Math.min(1, kf + dt * 3);                           // מהבהוב הפלורסנט במטבח
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.classList.remove('on'); }
    flashRed = Math.max(0, flashRed - dt); flashYel = Math.max(0, flashYel - dt); lightFlash = Math.max(0, lightFlash - dt);
    P.fireT = Math.max(0, P.fireT - dt); P.fireAnim = Math.max(0, P.fireAnim - dt);
    if (!S.dead) {
      const run = keys.ShiftLeft || keys.ShiftRight ? 1.6 : 1, sp = 3.0 * run * dt;
      let fx = 0, fy = 0;
      if (keys.KeyW || keys.ArrowUp) { fx += Math.cos(P.a); fy += Math.sin(P.a); }
      if (keys.KeyS || keys.ArrowDown) { fx -= Math.cos(P.a); fy -= Math.sin(P.a); }
      if (keys.KeyD) { fx -= Math.sin(P.a); fy += Math.cos(P.a); }
      if (keys.KeyA) { fx += Math.sin(P.a); fy -= Math.cos(P.a); }
      const fl = Math.hypot(fx, fy);
      if (fl > 0) { moveBody(P, fx / fl * sp, fy / fl * sp, 0.25); P.moving = Math.min(1, P.moving + dt * 6); P.bob += dt * 9 * run; } else P.moving = Math.max(0, P.moving - dt * 6);
      if (keys.ArrowLeft) P.a -= 2.4 * dt; if (keys.ArrowRight) P.a += 2.4 * dt;
      if (!locked && mouseIn) { const m = Math.abs(mouseNX); if (m > 0.15) P.a += Math.sign(mouseNX) * Math.pow((m - 0.15) / 0.85, 1.4) * 2.8 * dt; }      // בלי נעילת עכבר: מזיזים את העכבר ימינה ושמאלה על המסך, וככל שרחוק מהמרכז מסתובבים מהר יותר
      if (mouseDown && WEAPONS[P.cur].auto) fire();
      pickups.forEach(function (p) {
        if (p.taken || Math.hypot(p.x - P.x, p.y - P.y) > 0.55) return;
        if (p.k === 'health') { if (P.hp >= 100) return; P.hp = Math.min(100, P.hp + 25); say('health'); P.lowSaid = false; }
        else if (p.k === 'bull') { if (P.ammo.bull >= P.max.bull) return; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 20); say('ammo'); }
        else if (p.k === 'shel') { if (P.ammo.shel >= P.max.shel) return; P.ammo.shel = Math.min(P.max.shel, P.ammo.shel + 8); say('shells'); }
        else if (p.k === 'armor') { if (P.armor >= 100) return; P.armor = Math.min(100, P.armor + 50); say('armor'); }
        else if (p.k === 'gun') { P.owned[4] = true; P.cur = 4; P.ammo.bull = Math.min(P.max.bull, P.ammo.bull + 30); say('gun', true); }
        p.taken = true; p.back = 25; flashYel = 0.2; sfx('pick');
      });
      pickups.forEach(function (p) { if (p.taken && p.k !== 'gun' && (p.back -= dt) <= 0) p.taken = false; });           // חפצים חוזרים אחרי זמן
    }
    // גלים
    const alive = enemies.filter(function (e) { return e.state !== 'die' && e.state !== 'dead'; }).length;
    if (!S.dead) {
      if (S.toSpawn > 0) { S.spawnT -= dt; if (S.spawnT <= 0) { spawnEnemy(); S.toSpawn--; S.spawnT = Math.max(0.45, 1.7 - S.wave * 0.12); } }
      else if (alive === 0) { S.brk -= dt; if (S.brk <= 0) { S.wave++; S.toSpawn = 3 + S.wave * 3; S.spawnT = 1.5; S.brk = 5; say('wave', true); sfx('wave'); } else if (S.wave > 0 && S.brk > 4.5) say('clear'); }
    }
    flowT -= dt; if (flowT <= 0) { computeFlow(); flowT = 0.25; }
    enemies.forEach(function (e) { updateEnemy(e, dt); });
    if (enemies.length > 60) enemies = enemies.filter(function (e) { return e.state !== 'dead'; }).concat(enemies.filter(function (e) { return e.state === 'dead'; }).slice(-20));
    particles.forEach(function (p) { p.t -= dt; if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; p.z -= dt * 0.3; } });
    particles = particles.filter(function (p) { return p.t > 0; });
  }

  /* ---------- ציור ---------- */
  function shade(c, f) { const r = (c & 255) * f, g = ((c >> 8) & 255) * f, b = ((c >> 16) & 255) * f; return (0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)) >>> 0; }
  const lightAt = function (d, boost, base) { return clamp(Math.round(clamp(base * (1.05 - d * 0.06), 0.08, 1.15) * 16) / 16 + boost, 0.08, 1); };      // תאורה יורדת עם המרחק, בשלבים כמו בדום

  const colAng = new Float32Array(W);
  function render3D() {
    const dirX = Math.cos(P.a), dirY = Math.sin(P.a), plX = -Math.sin(P.a) * PLANE, plY = Math.cos(P.a) * PLANE, boost = lightFlash * 1.3;
    for (let x = 0; x < W; x++) colAng[x] = Math.atan2(dirY + plY * camXs[x], dirX + plX * camXs[x]);
    // רצפה ותקרה (ובחוץ: שמיים קבועים)
    for (let y = HORIZON; y < VH; y++) {
      const rowD = SCALE * EYE / (y - HORIZON + 0.5), yc = VH - 1 - y, skyY = Math.min(63, (yc * 64 / HORIZON) | 0);
      for (let x = 0; x < W; x++) {
        const rx = dirX + plX * camXs[x], ry = dirY + plY * camXs[x], fx = P.x + rowD * rx, fy = P.y + rowD * ry, cx = Math.floor(fx), cy = Math.floor(fy);
        const tx = ((fx - cx) * 64) & 63, ty = ((fy - cy) * 64) & 63, reg = regionAt(cx, cy), lf = lightAt(rowD, boost, cellLight(cx, cy));
        buf[y * W + x] = shade(FLOORS[reg][ty * 64 + tx], lf);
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
      for (let i = 0; i < 80 && !v; i++) { if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; } const c = cellAt(mx, my); if (c >= 1 && c <= 5) v = c; }
      const dist = Math.max(0.05, side === 0 ? sdx - ddx : sdy - ddy); zbuf[x] = dist;
      const pcx = side === 0 ? mx - sx : mx, pcy = side === 1 ? my - sy : my;                  // התא שממנו הקרן הגיעה: קובע תאורה, ואם זה בפנים: חיפוי עץ במקום לבנים
      let wx = side === 0 ? P.y + dist * rdy : P.x + dist * rdx; wx -= Math.floor(wx);
      let tx = (wx * 64) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 63 - tx;
      const lh = SCALE * WALL_H / dist, top = HORIZON - lh * (WALL_H - EYE) / WALL_H, tex = v === 1 && insideBuilding(pcx, pcy) ? TEX.wood : (TEX[v] || TEX[1]), lf = lightAt(dist, boost, cellLight(pcx, pcy)) * (side ? 0.78 : 1);
      const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(VH - 1, Math.floor(top + lh)), stepT = 64 / lh; let tp = (y0 - top) * stepT;
      for (let y = y0; y <= y1; y++, tp += stepT) buf[y * W + x] = shade(tex[(tp & 63) * 64 + tx], lf);
    }
    // ציורים (זומבים, חפצים, שולחנות, חלקיקים): מהרחוק לקרוב
    const items = [];
    for (let cy = 0; cy < MH; cy++) for (let cx = 0; cx < MW; cx++) if (GRID[cy * MW + cx] === 9) items.push({ x: cx + 0.5, y: cy + 0.5, spr: SPR.table, h: 0.45 });
    pickups.forEach(function (p) { if (!p.taken) items.push({ x: p.x, y: p.y, spr: SPR[p.k], h: p.k === 'gun' ? 0.16 : 0.2, bob: Math.sin(S.time * 3 + p.x) * 0.02 }); });
    enemies.forEach(function (e) {
      const sp = e.type.spr; let s;
      if (e.state === 'die') s = sp.die[Math.min(3, Math.floor(e.t / 0.2))]; else if (e.state === 'dead') s = sp.die[3];
      else if (e.state === 'pain') s = sp.pain; else if (e.state === 'attack') s = sp.attack[Math.floor(e.anim) & 1]; else s = sp.walk[Math.floor(e.anim) & 3];
      items.push({ x: e.x, y: e.y, spr: s, h: e.type.h, dead: e.state === 'dead' || (e.state === 'die' && e.t > 0.6) });
    });
    particles.forEach(function (p) { items.push({ x: p.x, y: p.y, dot: p.c, h: 0.03, lift: p.z, alpha: Math.min(1, p.t * 4) }); });
    items.forEach(function (it) { it.d = (it.x - P.x) * (it.x - P.x) + (it.y - P.y) * (it.y - P.y); });
    items.sort(function (a, b) { return b.d - a.d; });
    const invDet = 1 / (plX * dirY - dirX * plY);
    items.forEach(function (it) {
      const sx = it.x - P.x, sy = it.y - P.y, tX = invDet * (dirY * sx - dirX * sy), tY = invDet * (-plY * sx + plX * sy);
      if (tY < 0.15) return;
      const scrX = Math.floor(W / 2 * (1 + tX / tY)), sh = SCALE * it.h / tY, floorY = HORIZON + SCALE * EYE / tY - (it.bob || 0) * SCALE / tY, top = floorY - sh - (it.lift || 0) * SCALE / tY;
      const lf = lightAt(tY, boost, cellLight(Math.floor(it.x), Math.floor(it.y)));
      if (it.dot) {                                                                        // חלקיק: ריבוע קטן
        const r = Math.max(1, sh * 0.5 | 0), cx = scrX, cy = Math.floor(top + sh / 2), col = rgba(it.dot[0] * lf | 0, it.dot[1] * lf | 0, it.dot[2] * lf | 0);
        for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) if (xx >= 0 && xx < W && yy >= 0 && yy < VH && tY < zbuf[xx]) buf[yy * W + xx] = col;
        return;
      }
      const spr = it.spr, sw = sh * spr.w / spr.h, xl = Math.floor(scrX - sw / 2), xr = Math.floor(scrX + sw / 2);
      for (let x = Math.max(0, xl); x <= Math.min(W - 1, xr); x++) {
        if (tY >= zbuf[x]) continue;
        const tx = Math.min(spr.w - 1, Math.floor((x - xl) / sw * spr.w)), y0 = Math.max(0, Math.floor(top)), y1 = Math.min(VH - 1, Math.floor(top + sh));
        for (let y = y0; y <= y1; y++) { const ty = Math.min(spr.h - 1, Math.floor((y - top) / sh * spr.h)), c = spr.data[ty * spr.w + tx]; if ((c >>> 24) < 128) continue; buf[y * W + x] = shade(c, it.dead ? lf * 0.8 : lf); }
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
    const g = ctx, w = WEAPONS[P.cur];
    g.save(); g.translate(0, VH);
    big(g, P.ammo[w.ammo], 44, 9, '#d02010'); big(g, Math.ceil(P.hp) + '%', 102, 9, P.hp > 35 ? '#d02010' : '#ff5020'); big(g, Math.ceil(P.armor) + '%', 230, 9, '#d02010');
    [2, 3, 4].forEach(function (n, i) { text3(g, String(n), 112 + i * 9, 12, P.owned[n] ? (P.cur === n ? '#fff0a0' : '#e8c040') : '#6a6050'); });
    text3(g, 'WAVE ' + Math.max(1, S.wave), 238, 3, '#d8c89a'); text3(g, 'KILL ' + S.kills, 238, 10, '#d8c89a');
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

  /* מפה מלמעלה (Tab), כמו האוטומאפ של דום: קירות באדום, חפצים בתכלת, זומבים באדום בוהק, השחקן בצהוב */
  function drawAutomap() {
    const sc = 7, ox = Math.round((W - MW * sc) / 2), oy = Math.round((VH - MH * sc) / 2), g = ctx;
    g.fillStyle = 'rgba(0,0,0,0.88)'; g.fillRect(0, 0, W, VH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = GRID[y * MW + x];
      if (v >= 1 && v <= 5) { g.fillStyle = v === 2 ? '#4a9ad0' : v >= 4 ? '#a0a0a8' : '#b02020'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
      else if (v === 9) { g.fillStyle = '#8a5a28'; g.fillRect(ox + x * sc + 2, oy + y * sc + 2, sc - 4, sc - 4); }
      else if (insideBuilding(x, y)) { g.fillStyle = '#16200f'; g.fillRect(ox + x * sc, oy + y * sc, sc, sc); }
    }
    pickups.forEach(function (p) { if (p.taken) return; g.fillStyle = '#40e0e0'; g.fillRect(ox + p.x * sc - 1, oy + p.y * sc - 1, 3, 3); });
    enemies.forEach(function (e) { if (e.state === 'die' || e.state === 'dead') return; g.fillStyle = '#ff3020'; g.fillRect(ox + e.x * sc - 1, oy + e.y * sc - 1, 3, 3); });
    const px = ox + P.x * sc, py = oy + P.y * sc, c = Math.cos(P.a), s = Math.sin(P.a);
    g.fillStyle = '#ffe040'; g.beginPath(); g.moveTo(px + c * 5, py + s * 5); g.lineTo(px - c * 3 - s * 3, py - s * 3 + c * 3); g.lineTo(px - c * 3 + s * 3, py - s * 3 - c * 3); g.closePath(); g.fill();
    text3(g, 'MAP', 4, 4, '#ffe040');
  }
  function draw() {
    render3D(); ctx.putImageData(frame, 0, 0);
    // נשק בגוף ראשון, עם נדנוד הליכה וחזרת אחורה בירי
    const wspr = WSPR[WEAPONS[P.cur].draw], fs = P.fireAnim > 0.12 ? wspr[1] : wspr[0], bobX = Math.sin(P.bob * 0.5) * 5 * P.moving, bobY = Math.abs(Math.cos(P.bob * 0.5)) * 4 * P.moving, kick = P.fireAnim > 0 ? (P.fireAnim / 0.28) * 7 : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VH); ctx.clip();
    ctx.filter = 'brightness(' + (0.55 + 0.45 * Math.min(1, cellLight(Math.floor(P.x), Math.floor(P.y)) + lightFlash * 2)).toFixed(2) + ')';     // הנשק מוחשך באזורים חשוכים
    ctx.drawImage(fs.canvas, Math.round(W / 2 - fs.w / 2 + bobX), Math.round(VH - fs.h + 6 + bobY + kick)); ctx.filter = 'none';
    // כוונת קטנה
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(W / 2 - 1, HORIZON - 1, 2, 2);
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
  function cycleWeapon(dir) { const order = [2, 3, 4].filter(function (n) { return P.owned[n]; }); let i = order.indexOf(P.cur); i = (i + dir + order.length) % order.length; P.cur = order[i]; }
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); if (!S.paused) cycleWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  canvas.addEventListener('mousedown', function (e) { if (e.button === 0) { mouseDown = true; if (!S.paused) fire(); } });
  document.addEventListener('mouseup', function (e) { if (e.button === 0) mouseDown = false; });
  document.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.code === 'Space' || e.code === 'ControlLeft') { if (!S.paused) fire(); }
    const m = /^Digit([1-9])$/.exec(e.code); if (m && WEAPONS[+m[1]] && P.owned[+m[1]]) P.cur = +m[1];
    if (e.code === 'Tab') { e.preventDefault(); S.map = !S.map; }
    if (e.code === 'KeyR') { newGame(); hideOverlay(); }
  });
  document.addEventListener('keyup', function (e) { keys[e.code] = false; });

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!S.paused) update(dt);
    draw(); requestAnimationFrame(loop);
  }
  /* ציורי נשק משלך: assets/doom/weapon_<מספר נשק>.png (במנוחה) ו-weapon_<מספר נשק>_fire.png (בירי), למשל weapon_4.png. אם הקובץ קיים הוא מחליף את הציור הזמני */
  Object.keys(WEAPONS).forEach(function (slot) {
    const d = WEAPONS[slot].draw;
    [['', 0], ['_fire', 1]].forEach(function (v) { const im = new Image(); im.onload = function () { const c = canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); WSPR[d][v[1]] = dataOf(c); }; im.src = 'assets/doom/weapon_' + slot + v[0] + '.png'; });
  });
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
  window.DOOM = { get P() { return P; }, get S() { return S; }, get enemies() { return enemies; }, spawnEnemy: spawnEnemy, fire: fire, update: update, draw: draw, hideOverlay: hideOverlay, MAP_ROWS: MAP_ROWS };
  requestAnimationFrame(loop);
})();
