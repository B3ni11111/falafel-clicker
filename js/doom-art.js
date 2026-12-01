/* ============================================================
   doom-art.js: ידיים ונשקים בגוף ראשון לדום, מצוירים בקוד (זמניים, בני יחליף).
   אותה אסתטיקה כמו הנשקים של Freedoom: הצללה חלקה (גרדיאנט עם ריצוד קל), הבהקים וצללים, כפפות עור חומות, בלי קו מתאר שחור.
   M16 מקוצר עם ידית נשיאה: מבט מאחורה ומימין, מכוון למרכז המסך, עם פרספקטיבה (הקצה הקרוב גדול) כמו ב-Counter-Strike 1.6.
   הכדור הקפוא הוא ציור "פלאפל קפוא" שכבר קיים במשחק (ART.tintSprite עם GAME.SKINS), לא ציור חדש.
   window.DOOM_ART.build({ ball }) מחזיר { M16A, M16B, KNF0..3, BAL0..2 }: כל אחד {c, x, y}, ולנשק האש גם muzzle.
   ============================================================ */
(function () {
  'use strict';
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const canvasOf = function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hash = function (x, y, s) { let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1442695041; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 100000) / 100000; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* שכבת פיקסלים: מצולעים מלאים עם פונקציית צבע לכל פיקסל (גרדיאנט) */
  function Layer(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  Layer.prototype.set = function (x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; };
  Layer.prototype.poly = function (pts, col) {
    let y0 = 1e9, y1 = -1e9; pts.forEach(function (p) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const fn = typeof col === 'function' ? col : function () { return col; };
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
      const yy = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort(function (p, q) { return p - q; });
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, fn(x, y));
    }
  };
  Layer.prototype.rect = function (x, y, w, h, col) { this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col); };
  Layer.prototype.canvas = function () { const c = canvasOf(this.w, this.h); c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; };

  /* צבע לפי פלטה (בהיר ← כהה) עם ריצוד קל, כמו שיפוע ההצללה בציורי דום */
  function ramp(stops, t, x, y) {
    t = clamp(t + (BAYER[((y & 3) << 2) + (x & 3)] / 16 - 0.5) * 0.09, 0, 0.999);
    const f = t * (stops.length - 1), i = Math.floor(f), k = f - i, a = stops[i], b = stops[i + 1];
    return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
  }
  const METAL = [[170, 176, 190], [120, 126, 142], [74, 78, 92], [40, 42, 52], [20, 22, 28]];
  const POLY = [[104, 108, 122], [66, 70, 82], [42, 44, 54], [24, 26, 32], [12, 12, 16]];
  const GLOVE = [[232, 168, 96], [194, 126, 66], [148, 90, 46], [102, 60, 30], [60, 34, 18]];
  const SKIN = [[248, 200, 156], [222, 166, 122], [184, 124, 88], [134, 86, 60], [88, 54, 38]];
  const BLADE = [[255, 255, 255], [226, 234, 246], [178, 190, 208], [124, 136, 156], [76, 86, 104]];
  const SLEEVE = [[250, 250, 244], [214, 214, 206], [166, 166, 160], [112, 112, 108]];
  const vgrad = function (stops, y0, y1) { return function (x, y) { return ramp(stops, (y - y0) / (y1 - y0), x, y); }; };
  const hgrad = function (stops, x0, x1) { return function (x, y) { return ramp(stops, (x - x0) / (x1 - x0), x, y); }; };

  function rotated(src, deg) {                                                            // סיבוב בפיקסלים חדים (ללא החלקה)
    const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), w = src.width, h = src.height;
    const W2 = Math.ceil(Math.abs(w * cs) + Math.abs(h * sn)) + 2, H2 = Math.ceil(Math.abs(w * sn) + Math.abs(h * cs)) + 2;
    const out = canvasOf(W2, H2), g = out.getContext('2d'); g.imageSmoothingEnabled = false;
    g.translate(W2 / 2, H2 / 2); g.rotate(a); g.drawImage(src, -w / 2, -h / 2);
    const im = g.getImageData(0, 0, W2, H2), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 127 ? 255 : 0; g.putImageData(im, 0, 0);
    return { c: out, map: function (x, y) { const dx = x - w / 2, dy = y - h / 2; return [W2 / 2 + dx * cs - dy * sn, H2 / 2 + dx * sn + dy * cs]; } };
  }
  function rim(c, k) {                                                                    // מכהה פיקסלים בקצה הציור: במקום קו מתאר שחור, צל קצה כמו בציורי דום
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, src = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) src[i] = d[i * 4 + 3] > 8 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!src[y * w + x]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !src[y * w + x - 1] || !src[y * w + x + 1] || !src[(y - 1) * w + x] || !src[(y + 1) * w + x]) { const i = (y * w + x) * 4; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    }
    g.putImageData(im, 0, 0); return c;
  }
  function place(res, pivot, tx, ty) { const m = res.map(pivot[0], pivot[1]); return { c: rim(res.c, 0.45), x: Math.round(tx - m[0]), y: Math.round(ty - m[1]) }; }

  /* ---------- M16 מקוצר: מערכת צירים של הנשק (x לאורך הקנה מהלוע לקת, y למטה), זווית ופרספקטיבה ---------- */
  function rifleFrame(ox, oy, K) {                                                        // הנשק מצויר ישר (לוע שמאלה) עם פרספקטיבה קלה (הקצה הקרוב לצופה גבוה יותר), ואחר כך מסובב
    const persp = function (lx) { return 0.8 + 0.2 * clamp(lx / 190, 0, 1.3); };
    return {
      pt: function (lx, ly) { return [ox + lx * K, oy + ly * K * persp(lx)]; },
      ly: function (x, y) { return (y - oy) / (K * persp((x - ox) / K)); },
      lx: function (x) { return (x - ox) / K; },
    };
  }
  function rifleLayer() {
    const L = new Layer(300, 190), F = rifleFrame(10, 44, 1);
    const P = function (pts) { return pts.map(function (p) { return F.pt(p[0], p[1]); }); };
    const box = function (x0, x1, y0, y1, col) { L.poly(P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), col); };
    const vg = function (stops, y0, y1) { return function (x, y) { return ramp(stops, (F.ly(x, y) - y0) / (y1 - y0), x, y); }; };
    const quad = function (a, b, c, d, col) { L.poly(P([a, b, c, d]), col); };
    // אמה שמאל (מאחור): עור, יורדת מתחת לידית ההגנה
    L.poly([F.pt(76, 24), F.pt(108, 22), [118, 188], [64, 188]], hgrad(SKIN, 66, 118));
    // לוע (מדכא הבזק עם חריצים) וקנה
    box(0, 15, -5, 5, vg(METAL, -5, 5)); [3, 7, 11].forEach(function (x) { box(x, x + 1.4, -5, 5, [8, 8, 11]); });
    box(15, 66, -2.8, 2.8, vg(METAL, -2.8, 2.8));
    // כוונת קדמית: בסיס, עמוד ואוזניים
    box(40, 54, -9, -2, vg(METAL, -9, -2)); box(45.5, 49, -25, -9, vg(METAL, -25, -9)); box(43, 52, -12, -9, vg(METAL, -12, -9)); box(54, 63, -5, 4, vg(POLY, -5, 4));
    // ידית הגנה משולשת עם צלעות
    quad([64, -7], [118, -9.5], [118, 10.5], [64, 8], vg(POLY, -9, 10));
    for (let x = 70; x < 116; x += 5) box(x, x + 1.4, -8.5, 9.5, [8, 8, 12]);
    box(64, 118, -9, -6, vg(METAL, -9, -5)); box(116, 123, -12, 13, vg(METAL, -12, 13));
    // תא עליון: פנל עליון בהיר (עומק), חלון פליטה, forward assist
    box(123, 178, -10.5, 9.5, vg(POLY, -10.5, 9.5)); box(123, 178, -10.5, -6.5, vg(METAL, -10.5, -5.5));
    box(145, 160, -4, 3, [10, 10, 14]); box(145, 160, -4, -2.6, [112, 118, 134]); box(129, 136, -5, 2.5, vg(METAL, -5, 2.5)); box(129, 136, 1.6, 2.5, [8, 8, 12]);
    // ידית נשיאה (המאפיין של M16): גשר עם פנל עליון בהיר, רגליים, וחלל באמצע
    box(126, 178, -28, -22, vg(METAL, -28, -21)); box(126, 178, -28, -25.5, [190, 196, 210]); box(126, 136, -22, -10, vg(POLY, -22, -10)); box(168, 178, -22, -10, vg(POLY, -22, -10));
    box(165, 183, -34, -21, vg(METAL, -34, -21)); box(171, 176, -30, -25, [4, 4, 6]); box(165, 183, -34, -32, [200, 206, 220]); box(170, 178, -14, -9, vg(METAL, -14, -9));
    // תא תחתון, מחסנית (קצת קדימה), מגן הדק, ידית אחיזה, צינור חיץ וקת
    box(124, 178, 9.5, 20, vg(POLY, 9.5, 20)); box(131, 154, 9.5, 23, vg(POLY, 9.5, 23));
    quad([132, 22], [151, 22], [146, 66], [127, 66], vg(METAL, 22, 66)); for (let y = 30; y < 64; y += 6) quad([130 - (y - 22) * 0.11, y], [149 - (y - 22) * 0.11, y], [149 - (y - 22) * 0.11, y + 1.2], [130 - (y - 22) * 0.11, y + 1.2], [6, 6, 10]);
    box(152, 176, 19, 22, vg(POLY, 19, 22)); box(152, 155, 19, 33, vg(POLY, 19, 33)); box(152, 176, 30, 33, vg(POLY, 30, 33)); box(158, 160.5, 21, 29, vg(METAL, 21, 29));
    quad([168, 20], [184, 20], [194, 60], [177, 60], vg(POLY, 20, 60)); for (let y = 26; y < 58; y += 5) quad([169 + (y - 20) * 0.24, y], [184 + (y - 20) * 0.24, y], [184 + (y - 20) * 0.24, y + 1.2], [169 + (y - 20) * 0.24, y + 1.2], [8, 8, 12]);
    box(178, 224, -6.5, 6.5, vg(METAL, -6.5, 6.5)); box(192, 193.4, -6.5, 6.5, [10, 10, 14]); box(206, 207.4, -6.5, 6.5, [10, 10, 14]);
    quad([222, -19], [236, -17], [238, 20], [224, 18], vg(POLY, -19, 18));
    // כפפה שמאל: סביב ידית ההגנה, ארבע אצבעות עם הצללה ואגודל
    quad([68, -9], [112, -11], [114, 12], [74, 21], vg(GLOVE, -11, 22)); quad([66, 6], [76, 22], [100, 28], [112, 14], vg(GLOVE, 6, 28));
    for (let i = 0; i < 4; i++) { const x = 74 + i * 9.5; quad([x, -13 + (i & 1) * 2], [x + 8.5, -13 + (i & 1) * 2], [x + 9.2, 14], [x - 0.5, 14], hgrad(GLOVE, x - 1, x + 10)); box(x + 8.4, x + 9.6, -12, 14, [60, 34, 18]); }
    quad([72, -17], [104, -20], [106, -12], [74, -9], vg(GLOVE, -20, -9)); box(72, 104, -21, -19, [250, 200, 130]);
    // כפפה ימין: סביב ידית האחיזה, אצבעות, אגודל על התא, ואמה ימינה-למטה
    L.poly([F.pt(186, 50), F.pt(204, 44), [262, 188], [200, 188]], hgrad(SKIN, 190, 262));
    quad([160, 14], [190, 12], [200, 36], [198, 66], vg(GLOVE, 12, 66)); quad([158, 16], [172, 18], [178, 58], [164, 56], hgrad(GLOVE, 158, 178));
    for (let i = 0; i < 3; i++) { const y = 24 + i * 9; quad([150, y], [172, y + 1], [173, y + 8.5], [150.5, y + 8], vg(GLOVE, y, y + 9)); box(150, 172, y + 8, y + 9.4, [60, 34, 18]); }
    quad([156, 8], [190, 6], [194, 14], [160, 18], vg(GLOVE, 6, 18)); box(156, 190, 5.5, 7.5, [252, 204, 136]);
    quad([136, 20], [160, 18], [161, 26], [138, 27], vg(GLOVE, 18, 27)); box(136, 160, 17.5, 19.5, [250, 200, 130]);
    return { layer: L, F: F };
  }

  /* ---------- סכין חדה: להב מחודד עם שיפוע, קצה בוהק וגב כהה, וכפפה חומה סביב הידית ---------- */
  function knifeLayer() {
    const L = new Layer(180, 230), cx = 86;
    L.poly([[cx - 12, 168], [cx + 22, 168], [cx + 84, 230], [cx + 22, 230]], hgrad(SKIN, cx - 12, cx + 80));                      // אמה
    L.poly([[cx + 26, 192], [cx + 58, 184], [cx + 94, 230], [cx + 30, 230]], hgrad(SLEEVE, cx + 26, cx + 94));
    L.poly([[cx - 1, 3], [cx + 8, 44], [cx + 8, 100], [cx - 8, 100], [cx - 8, 38]], hgrad(BLADE, cx - 8, cx + 8));                 // להב: קצה בוהק משמאל, גב כהה מימין
    L.poly([[cx - 1, 3], [cx - 8, 38], [cx - 8, 100], [cx - 5, 100], [cx - 4, 44]], [255, 255, 255]);                              // קצה חד: קו בהיר
    L.rect(cx + 3, 24, 1.4, 74, [86, 96, 116]); L.rect(cx - 3, 40, 1, 56, [236, 242, 252]);                                      // חריץ וברק
    L.poly([[cx - 16, 100], [cx + 16, 100], [cx + 14, 108], [cx - 14, 108]], vgrad(METAL, 100, 108)); L.rect(cx - 16, 100, 32, 1.4, [200, 206, 222]);   // מגן
    L.poly([[cx - 8, 108], [cx + 8, 108], [cx + 9, 158], [cx - 9, 158]], hgrad(POLY, cx - 9, cx + 9)); for (let y = 114; y < 156; y += 5) L.rect(cx - 8, y, 16, 1.4, [8, 8, 12]);   // ידית
    L.poly([[cx - 10, 158], [cx + 10, 158], [cx + 8, 165], [cx - 8, 165]], vgrad(METAL, 158, 165));
    // אגרוף: גב היד, ארבע אצבעות מעוגלות, אגודל, ושרוול
    L.poly([[cx - 26, 132], [cx + 24, 130], [cx + 30, 178], [cx - 16, 182]], vgrad(GLOVE, 130, 182));
    for (let i = 0; i < 4; i++) { const y = 112 + i * 8; L.poly([[cx - 20, y + 1], [cx - 18, y], [cx + 18, y], [cx + 20, y + 1], [cx + 20, y + 7], [cx + 18, y + 8], [cx - 18, y + 8], [cx - 20, y + 7]], vgrad(GLOVE, y - 1, y + 9)); L.rect(cx - 19, y + 7.4, 38, 1.2, [58, 32, 16]); L.rect(cx - 17, y + 0.4, 30, 1, [250, 206, 140]); }
    L.poly([[cx - 30, 108], [cx - 18, 112], [cx - 15, 140], [cx - 32, 134]], hgrad(GLOVE, cx - 32, cx - 14)); L.rect(cx - 28, 109, 8, 1.4, [252, 210, 146]);
    L.poly([[cx - 26, 132], [cx - 14, 134], [cx - 12, 150], [cx - 24, 146]], vgrad(GLOVE, 132, 150));
    return L;
  }

  /* ---------- כדור פלאפל קפוא ביד (הציור הקיים של "פלאפל קפוא"): אצבעות מקיפות את החלק התחתון, ושחרור עם כף פתוחה ---------- */
  function ballLayer(open, ball) {
    const L = new Layer(180, 210), cx = 90;
    L.poly([[cx - 14, 110], [cx + 20, 110], [cx + 82, 210], [cx + 18, 210]], hgrad(SKIN, cx - 14, cx + 80));
    L.poly([[cx + 26, 150], [cx + 58, 142], [cx + 92, 210], [cx + 32, 210]], hgrad(SLEEVE, cx + 26, cx + 92));
    if (ball && !open) { const bw = ball.width, bh = ball.height; blit(L, ball, cx - Math.round(bw / 2), 54 - Math.round(bh / 2)); }
    if (open) {
      L.poly([[cx - 26, 84], [cx + 24, 82], [cx + 22, 118], [cx - 24, 120]], vgrad(GLOVE, 82, 120));
      [-24, -12, 0, 12].forEach(function (dx, i) { const hh = 36 - Math.abs(i - 1.5) * 5, x = cx + dx; L.poly([[x, 82 - hh + 3], [x + 2, 82 - hh], [x + 9, 82 - hh], [x + 11, 82 - hh + 3], [x + 11, 84], [x, 84]], hgrad(GLOVE, x, x + 11)); L.rect(x + 10, 82 - hh + 3, 1.2, hh, [58, 32, 16]); });
      L.poly([[cx + 18, 98], [cx + 42, 78], [cx + 48, 86], [cx + 24, 112]], hgrad(GLOVE, cx + 18, cx + 48));
    } else {
      L.poly([[cx - 26, 68], [cx + 26, 66], [cx + 24, 112], [cx - 24, 114]], vgrad(GLOVE, 66, 114));
      for (let i = 0; i < 4; i++) { const y = 62 + i * 8; L.poly([[cx - 22, y + 1], [cx - 20, y], [cx + 20, y], [cx + 22, y + 1], [cx + 22, y + 7], [cx + 20, y + 8], [cx - 20, y + 8], [cx - 22, y + 7]], vgrad(GLOVE, y - 1, y + 9)); L.rect(cx - 21, y + 7.4, 42, 1.2, [58, 32, 16]); L.rect(cx - 19, y + 0.4, 32, 1, [250, 206, 140]); }
      L.poly([[cx - 32, 56], [cx - 20, 60], [cx - 17, 92], [cx - 34, 86]], hgrad(GLOVE, cx - 34, cx - 16)); L.rect(cx - 30, 57, 8, 1.4, [252, 210, 146]);
    }
    return L;
  }
  function blit(L, img, x0, y0) {                                                         // מצייר תמונה (קנבס) על שכבה, עם שקיפות
    const c = canvasOf(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3] > 127) L.set(x0 + x, y0 + y, [d[i], d[i + 1], d[i + 2]]); }
  }

  function build(opts) {
    opts = opts || {};
    const out = {}, R = rifleLayer(), RR = rotated(R.layer.canvas(), 36), rp = R.F.pt(150, 0), tip = R.F.pt(-4, 0), mm = RR.map(tip[0], tip[1]), pm = RR.map(rp[0], rp[1]);
    const rx = Math.round(268 - pm[0]), ry = Math.round(122 - pm[1]);
    out.M16A = { c: rim(RR.c, 0.5), x: rx, y: ry, muzzle: { x: Math.round(mm[0] + rx), y: Math.round(mm[1] + ry) } };
    out.M16B = { c: out.M16A.c, x: rx + 3, y: ry + 5, muzzle: { x: out.M16A.muzzle.x + 3, y: out.M16A.muzzle.y + 5 } };
    const K = knifeLayer().canvas(), pk = [86, 130];
    out.KNF0 = place(rotated(K, -16), pk, 222, 138); out.KNF1 = place(rotated(K, -4), pk, 256, 166); out.KNF2 = place(rotated(K, -24), pk, 192, 104); out.KNF3 = place(rotated(K, -18), pk, 208, 126);
    const ball = opts.ball || null;
    out.BAL0 = place(rotated(ballLayer(false, ball).canvas(), -8), [90, 80], 216, 124); out.BAL1 = place(rotated(ballLayer(false, ball).canvas(), 8), [90, 80], 254, 98); out.BAL2 = place(rotated(ballLayer(true, ball).canvas(), -14), [90, 90], 178, 94);
    return out;
  }
  window.DOOM_ART = { build: build };
})();
