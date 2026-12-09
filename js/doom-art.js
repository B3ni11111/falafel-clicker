/* ============================================================
   doom-art.js: ידיים וסכין בגוף ראשון לדום, מצוירים בקוד בפיקסלים (זמניים, בני יחליף).
   הסכין והיד לפי הרפרנס של בני (יד חשופה מימין-למטה, סכין מתקפלת עם להב אפור שמכוון למעלה-שמאלה, אגודל על גב הידית, אצבעות מקיפות).
   הצללה חלקה עם ריצוד קל וצל קצה, כמו נשקי Freedoom. הכדור הקפוא הוא הציור האמיתי של "פלאפל קפוא" (assets/falafel.png צבוע), לא מסובב ולא משונה.
   ה-M16 הוא לא כאן: assets/doom/weapons/m16.png (tools/model2weapon.js).
   window.DOOM_ART.build({ ball }) מחזיר { KNF0..3, GRN0..5, BAL0..2 }: כל אחד {c, x, y}. ball: קנבס של הפלאפל הקפוא האמיתי.
   ============================================================ */
(function () {
  'use strict';
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const canvasOf = function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hash = function (x, y, s) { let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1442695041; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 100000) / 100000; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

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
  Layer.prototype.disc = function (cx, cy, r, col) { const fn = typeof col === 'function' ? col : function () { return col; }; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.5) this.set(Math.round(cx + x), Math.round(cy + y), fn(Math.round(cx + x), Math.round(cy + y))); };
  Layer.prototype.canvas = function () { const c = canvasOf(this.w, this.h); c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; };

  function ramp(stops, t, x, y) {                                                         // צבע לפי פלטה (בהיר ← כהה) עם ריצוד קל, כמו שיפוע ההצללה בציורי דום
    t = clamp(t + (BAYER[((y & 3) << 2) + (x & 3)] / 16 - 0.5) * 0.09, 0, 0.999);
    const f = t * (stops.length - 1), i = Math.floor(f), k = f - i, a = stops[i], b = stops[i + 1];
    return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
  }
  const METAL = [[196, 202, 214], [140, 148, 164], [90, 96, 112], [52, 56, 68], [26, 28, 36]];
  const POLY = [[118, 122, 136], [74, 78, 90], [46, 48, 58], [28, 30, 36], [14, 14, 18]];
  const SKIN = [[252, 214, 176], [232, 178, 134], [196, 136, 98], [146, 94, 66], [96, 58, 42]];
  const BLADE = [[255, 255, 255], [230, 236, 246], [186, 196, 212], [132, 142, 162], [84, 94, 112]];
  const vgrad = function (stops, y0, y1) { return function (x, y) { return ramp(stops, (y - y0) / (y1 - y0), x, y); }; };
  const hgrad = function (stops, x0, x1) { return function (x, y) { return ramp(stops, (x - x0) / (x1 - x0), x, y); }; };

  function rotated(src, deg) {                                                            // סיבוב בפיקסלים חדים (ללא החלקה). map: איפה נקודה מהציור המקורי נוחתת
    const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), w = src.width, h = src.height;
    const W2 = Math.ceil(Math.abs(w * cs) + Math.abs(h * sn)) + 2, H2 = Math.ceil(Math.abs(w * sn) + Math.abs(h * cs)) + 2;
    const out = canvasOf(W2, H2), g = out.getContext('2d'); g.imageSmoothingEnabled = false;
    g.translate(W2 / 2, H2 / 2); g.rotate(a); g.drawImage(src, -w / 2, -h / 2);
    const im = g.getImageData(0, 0, W2, H2), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 127 ? 255 : 0; g.putImageData(im, 0, 0);
    return { c: out, map: function (x, y) { const dx = x - w / 2, dy = y - h / 2; return [W2 / 2 + dx * cs - dy * sn, H2 / 2 + dx * sn + dy * cs]; } };
  }
  function rim(c, k) {                                                                    // מכהה פיקסלים בקצה הציור: צל קצה כמו בציורי דום, במקום קו מתאר שחור
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, src = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) src[i] = d[i * 4 + 3] > 8 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!src[y * w + x]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !src[y * w + x - 1] || !src[y * w + x + 1] || !src[(y - 1) * w + x] || !src[(y + 1) * w + x]) { const i = (y * w + x) * 4; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    }
    g.putImageData(im, 0, 0); return c;
  }

  /* אצבע מעוגלת עם הצללה, קמט תחתון ופס אור עליון; אמה חשופה בגוון עור */
  function finger(L, x0, y, w, h) {
    L.poly([[x0 + 3, y], [x0 + w - 3, y], [x0 + w, y + 3], [x0 + w, y + h - 3], [x0 + w - 3, y + h], [x0 + 3, y + h], [x0, y + h - 3], [x0, y + 3]], vgrad(SKIN, y - 1, y + h + 2));
    L.rect(x0 + 3, y + 1, w - 8, 1, [255, 232, 200]); L.rect(x0 + 2, y + h - 1, w - 4, 1, [120, 72, 50]);
  }
  function forearm(L, x0, y0, x1, y1, w) {                                               // אמה חשופה מהיד לפינה הימנית-תחתונה, עם שיפוע מהצד המואר לצד הכהה
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len * w / 2, ny = dx / len * w / 2;
    const A = [x0 + nx, y0 + ny], B = [x0 - nx, y0 - ny], C = [x1 - nx, y1 - ny], D = [x1 + nx, y1 + ny];
    L.poly([A, B, C, D], function (x, y) { const t = ((x - B[0]) * (A[0] - B[0]) + (y - B[1]) * (A[1] - B[1])) / (w * w); return ramp(SKIN, 1 - t, x, y); });
    for (let i = 0; i < 7; i++) L.set(Math.round(x0 + dx * (0.2 + hash(i, 3, 1) * 0.7) + nx * (hash(i, 8, 2) - 0.5) * 1.6), Math.round(y0 + dy * (0.2 + hash(i, 3, 1) * 0.7) + ny * (hash(i, 8, 2) - 0.5) * 1.6), [150, 98, 70]);
  }

  /* ---------- סכין מתקפלת (רפרנס של בני): להב אפור מחודד עם שיפוע, כוונת עוגן כסופה, ידית שחורה, אצבעות מלפנים ואגודל על הגב ---------- */
  function knifeLayer(bare) {
    const L = new Layer(230, 270), cx = 100;
    if (!bare) {
      forearm(L, cx + 30, 168, cx + 118, 262, 40);                                                 // אמה
      L.poly([[cx + 6, 106], [cx + 36, 110], [cx + 50, 142], [cx + 44, 176], [cx + 8, 174]], vgrad(SKIN, 106, 176));  // גב היד
    }
    // להב "drop point": הגב ישר מימין, הקצה החד משמאל עם בטן מעוגלת
    L.poly([[cx - 2, 6], [cx + 6, 22], [cx + 10, 56], [cx + 10, 94], [cx - 10, 94], [cx - 11, 58], [cx - 8, 30]], hgrad(BLADE, cx - 11, cx + 10));
    L.poly([[cx - 2, 6], [cx - 8, 30], [cx - 11, 58], [cx - 10, 94], [cx - 6, 94], [cx - 6, 52], [cx - 3, 24]], [252, 253, 255]);                  // קצה חד: קו בהיר
    L.rect(cx + 6, 40, 1.4, 52, [96, 106, 126]); L.rect(cx - 4, 36, 1, 50, [238, 244, 252]);                                                 // חריץ וברק
    L.poly([[cx + 6, 22], [cx + 10, 56], [cx + 10, 94], [cx + 7, 94], [cx + 7, 56]], [104, 114, 134]);                                       // הגב כהה
    L.poly([[cx - 12, 94], [cx + 12, 94], [cx + 11, 108], [cx - 11, 108]], vgrad(METAL, 94, 108)); L.rect(cx - 12, 94, 24, 1.4, [226, 232, 244]); L.disc(cx, 100, 3, [74, 80, 96]); L.disc(cx - 1, 99, 1, [240, 244, 250]);   // כוונת עוגן ופיר
    // ידית שחורה עם חריצי אצבעות ומגן קצה כסוף וטבעת
    L.poly([[cx - 9, 108], [cx + 9, 108], [cx + 11, 166], [cx - 11, 166]], hgrad(POLY, cx - 11, cx + 11)); for (let y = 118; y < 160; y += 10) L.rect(cx - 10, y, 5, 3, [8, 8, 12]);
    L.poly([[cx - 11, 166], [cx + 11, 166], [cx + 9, 173], [cx - 9, 173]], vgrad(METAL, 166, 173)); L.disc(cx + 14, 174, 4, [110, 118, 134]); L.disc(cx + 14, 174, 2, [20, 22, 28]);
    if (bare) return L;
    // אצבעות מלפנים (ארבע, מעוגלות, מקיפות את הידית) עם פרקים בולטים, ואגודל על גב הידית
    for (let i = 0; i < 4; i++) { const w = 44 - (i === 3 ? 6 : 0), y = 112 + i * 11, x = cx - 17 + (i === 3 ? 4 : 0); finger(L, x, y, w, 10); L.disc(x + w - 4, y + 5, 5, vgrad(SKIN, y, y + 10)); }
    L.poly([[cx + 30, 136], [cx + 10, 104], [cx + 5, 94], [cx + 13, 90], [cx + 21, 98], [cx + 40, 128]], vgrad(SKIN, 90, 136)); L.rect(cx + 8, 92, 8, 5, [252, 228, 204]); L.rect(cx + 9, 93, 5, 2, [255, 244, 232]);   // אגודל עם ציפורן
    return L;
  }

  /* ---------- כדור קפוא ביד: כף חשופה ואצבעות שמקיפות את החלק התחתון, אגודל מלפנים. הכדור עצמו מצויר מעל בלי סיבוב ---------- */
  function ballLayers(open) {
    const back = new Layer(230, 240), front = new Layer(230, 240), cx = 110;
    forearm(back, cx + 8, 130, cx + 96, 236, 42);
    back.poly([[cx - 30, 78], [cx + 30, 76], [cx + 36, 124], [cx + 8, 140], [cx - 24, 124]], vgrad(SKIN, 76, 140));
    if (open) {                                                                                     // כף פתוחה אחרי הזריקה: ארבע אצבעות למעלה ואגודל
      [-26, -14, -2, 10].forEach(function (dx, i) { const hh = 40 - Math.abs(i - 1.5) * 6, x = cx + dx; back.poly([[x, 80 - hh + 3], [x + 2, 80 - hh], [x + 10, 80 - hh], [x + 12, 80 - hh + 3], [x + 12, 82], [x, 82]], hgrad(SKIN, x, x + 12)); back.rect(x + 11, 80 - hh + 4, 1.2, hh - 2, [120, 72, 50]); });
      back.poly([[cx + 24, 96], [cx + 48, 72], [cx + 56, 82], [cx + 30, 112]], hgrad(SKIN, cx + 24, cx + 56)); back.rect(cx + 45, 74, 6, 4, [252, 228, 204]);
    } else {
      for (let i = 0; i < 4; i++) { const w = 46 - (i === 3 ? 6 : 0), y = 66 + i * 10, x = cx - 24; finger(front, x, y, w, 9); front.disc(x + w - 4, y + 4, 5, vgrad(SKIN, y, y + 9)); }
      front.poly([[cx - 38, 62], [cx - 22, 66], [cx - 18, 100], [cx - 40, 94]], hgrad(SKIN, cx - 40, cx - 18)); front.rect(cx - 36, 63, 8, 1.4, [255, 236, 210]); front.rect(cx - 38, 94, 20, 1, [120, 72, 50]);   // אגודל
    }
    return { back: back, front: front, cx: cx };
  }

  function place(c, map, pivot, tx, ty) { const m = map(pivot[0], pivot[1]); return { c: c, x: Math.round(tx - m[0]), y: Math.round(ty - m[1]) }; }
  /* הידיים הן של דגם מאור (js/maor-model.js), והלהב והידית הם הציור שכאן. בלי הדגם: הידיים המצוירות הישנות */
  const knifeCanvas = function () { return window.MAOR_MODEL && window.MAOR_MODEL.knifeHand ? window.MAOR_MODEL.knifeHand(rim(knifeLayer(true).canvas(), 0.5)) : rim(knifeLayer().canvas(), 0.5); };
  function hands(open) { if (!window.MAOR_MODEL || !window.MAOR_MODEL.ballHand) return ballLayers(open); const h = window.MAOR_MODEL.ballHand(open); return { back: { canvas: function () { return h.back; } }, front: { canvas: function () { return h.front; } }, cx: 110 }; }
  function knifeFrame(K, deg, tx, ty, streak) {
    const R = rotated(K, deg), c = rim(R.c, 0.5), p = place(c, R.map, [100, 140], tx, ty);
    if (streak) { const g = c.getContext('2d'), tip = R.map(98, 6); g.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 4; i++) g.fillRect(Math.round(tip[0] + 7 + i * 5), Math.round(tip[1] + 20 + i * 9), 2, 22 - i * 3); }
    return p;
  }
  function ballFrame(open, deg, tx, ty, ball) {                                                    // כף אחורית, הכדור האמיתי (בלי סיבוב), ואצבעות קדמיות מעליו
    const Ly = hands(open), rb = rotated(Ly.back.canvas(), deg), rf = rotated(Ly.front.canvas(), deg), out = canvasOf(rb.c.width, rb.c.height), g = out.getContext('2d');
    g.drawImage(rim(rb.c, 0.5), 0, 0);
    if (ball && !open) { const bc = rb.map(Ly.cx, 46); g.drawImage(ball, Math.round(bc[0] - ball.width / 2), Math.round(bc[1] - ball.height / 2)); }
    if (!open) g.drawImage(rim(rf.c, 0.5), 0, 0);
    return place(out, rb.map, [Ly.cx, 80], tx, ty);
  }

  /* ---------- הידיים והסכין ---------- פיקסל־ארט בסגנון המשחק (assets/doom/hands): המבנה, האצבעות וזווית המבט מהתמונה ומהסרטון של בני. אושר על ידו.
     כל תא 352×180, והמקום על המסך אפוי בתוכו (x מ־16-). knife: ארבע תנוחות של הדקירה הרגילה (מנוחה, הנפה, דקירה, המשך); grenade: הרימון (הבקבוקון הירוק BON1A0) ביד לפי תמונת העכבר של בני, והזריקה לפי הסרטון; run: הריצה; raise: ההנפה בקפיצה; push: היד השנייה מצטרפת והדחיפה, רק לרגע של הסוף; phone-right, phone-left: סצנת הטלפון (js/doom-phone.js) */
  const HANDS = (function () {
    const CW0 = 352, CH0 = 180, X0 = -16, COUNT = { knife: 4, grenade: 6, run: 11, raise: 13, push: 21, 'phone-right': 1, 'phone-left': 49 }, img = {}, cache = {}, wait = [];
    let left = 0;
    Object.keys(COUNT).forEach(function (n) {
      const m = new Image(); left++;
      m.onload = function () { img[n] = m; if (!--left) wait.splice(0).forEach(function (f) { f(); }); };
      m.src = 'assets/doom/hands/' + n + '.png';
    });
    function cell(name, i, tint) {
      if (!img[name]) return null; i = clamp(i | 0, 0, COUNT[name] - 1);
      const key = name + i + (tint || ''); if (cache[key]) return cache[key];
      const c = canvasOf(CW0, CH0), g = c.getContext('2d');
      g.drawImage(img[name], -(i % 4) * CW0, -Math.floor(i / 4) * CH0);
      if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, CW0, CH0); }
      return (cache[key] = c);
    }
    /* o: dx, dy הזזה מהמקום האפוי, tint אור על העור */
    function draw(g, name, i, o) {
      o = o || {}; const c = cell(name, i, o.tint); if (!c) return false;
      g.drawImage(c, Math.round(X0 + (o.dx || 0)), Math.round(o.dy || 0));
      return true;
    }
    /* הפלאפל הקפוא ביד (אושר בסקיצה frozen-hand-sketch.html): אותה יד בדיוק כמו של הרימון. מוחקים מהתמונה רק את הבקבוקון
       (הגוש הגדול של פיקסלים ירוקים/אפורים), ומציירים את הכדור הקפוא האמיתי מאחורי האצבעות, קטן קצת מהבקבוקון כדי שהאצבעות יעטפו אותו מהצד */
    function isBottle(r, g, b) {
      if (g > r + 8 && g > b) return true;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      return mx - mn < 26 && !(r > g + 6 && g > b);
    }
    function frozenCell(i, ball) {
      const key = 'frozen' + i; if (cache[key]) return cache[key];
      const src = cell('grenade', i), c = canvasOf(CW0, CH0), g = c.getContext('2d'); g.drawImage(src, 0, 0);
      if (i >= 4) return (cache[key] = c);                                                       // 4 ו-5: כף פתוחה אחרי הזריקה, אין מה להחליף
      const W = CW0, H = CH0, id = g.getImageData(0, 0, W, H), d = id.data, m = new Uint8Array(W * H), seen = new Uint8Array(W * H);
      for (let p = 0; p < W * H; p++) { const k = p * 4; if (d[k + 3] > 0 && isBottle(d[k], d[k + 1], d[k + 2])) m[p] = 1; }
      let best = null;
      for (let p = 0; p < W * H; p++) if (m[p] && !seen[p]) {
        const st = [p], comp = []; seen[p] = 1;
        while (st.length) { const q = st.pop(); comp.push(q); const x = q % W, y = (q / W) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) { const xx = x + o[0], yy = y + o[1]; if (xx < 0 || yy < 0 || xx >= W || yy >= H) return; const r = yy * W + xx; if (m[r] && !seen[r]) { seen[r] = 1; st.push(r); } }); }
        if (!best || comp.length > best.length) best = comp;
      }
      if (!best) return (cache[key] = c);
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      best.forEach(function (q) { d[q * 4 + 3] = 0; const x = q % W, y = (q / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      g.putImageData(id, 0, 0);
      const size = Math.max(x1 - x0, y1 - y0) * 0.74, cx = (x0 + x1) / 2 + 3, cy = (y0 + y1) / 2 + 3;
      g.globalCompositeOperation = 'destination-over'; g.imageSmoothingEnabled = false;
      g.drawImage(ball, Math.round(cx - size / 2), Math.round(cy - size / 2), Math.round(size), Math.round(size));
      g.globalCompositeOperation = 'source-over';
      // חורים: איפה שהיה הבקבוקון, והכדור הקטן לא מכסה, נשארו רווחים שקופים בין הכדור לכף ולאצבעות. ממלאים אותם בעור של כף היד בצל
      // (זה החלק של היד שהבקבוקון הסתיר). רק פיקסל שיש משני צדדיו (אופקית או אנכית, עד 12 פיקסלים) יד או כדור, כדי לא להוסיף עור באוויר
      const fd = g.getImageData(0, 0, W, H), f = fd.data, R = 12, op = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H && f[(y * W + x) * 4 + 3] > 0; };
      let sr = 0, sg = 0, sb = 0, sn = 0;                                                         // הצבע: ממוצע העור שסביב הבקבוקון, כהה יותר
      for (let y = Math.max(0, y0 - 8); y < Math.min(H, y1 + 8); y++) for (let x = Math.max(0, x0 - 8); x < Math.min(W, x1 + 8); x++) { const k = (y * W + x) * 4; if (d[k + 3] && d[k] > d[k + 1] + 10 && d[k + 1] > d[k + 2]) { sr += d[k]; sg += d[k + 1]; sb += d[k + 2]; sn++; } }
      const skin = sn ? [sr / sn * 0.72, sg / sn * 0.68, sb / sn * 0.66] : [150, 88, 56];
      const between = function (x, y, dx, dy) { let a = false, b = false; for (let i = 1; i <= R && !(a && b); i++) { if (!a && op(x - dx * i, y - dy * i)) a = true; if (!b && op(x + dx * i, y + dy * i)) b = true; } return a && b; };
      const fill = [];
      best.forEach(function (q) { const x = q % W, y = (q / W) | 0; if (f[q * 4 + 3] === 0 && (between(x, y, 1, 0) || between(x, y, 0, 1))) fill.push(q); });
      fill.forEach(function (q) { const x = q % W, y = (q / W) | 0, j = ((x + y) & 1) ? 1 : 0.94, k = q * 4; f[k] = skin[0] * j; f[k + 1] = skin[1] * j; f[k + 2] = skin[2] * j; f[k + 3] = 255; });
      // שאריות קטנות של הפקק שנשארו באוויר ליד הכדור: כל גוש קטן (פחות מ-40 פיקסלים) שלא מחובר ליד נמחק
      const vis = new Uint8Array(W * H);
      for (let p = 0; p < W * H; p++) if (f[p * 4 + 3] && !vis[p]) {
        const st = [p], comp = []; vis[p] = 1;
        while (st.length) { const q = st.pop(); comp.push(q); const x = q % W, y = (q / W) | 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (f[r * 4 + 3] && !vis[r]) { vis[r] = 1; st.push(r); } } }
        if (comp.length < 40) comp.forEach(function (q) { f[q * 4 + 3] = 0; });
      }
      g.putImageData(fd, 0, 0);
      return (cache[key] = c);
    }
    function weapon(ball) {                                                                      // הסכין (ארבע תנוחות), הרימון (אחיזה, הנפה, שחרור וכף פתוחה), ואותה יד עם הפלאפל הקפוא
      if (left) return {};
      const out = {}; for (let i = 0; i < 4; i++) out['KNF' + i] = { c: cell('knife', i), x: X0, y: 0 };
      for (let i = 0; i < 6; i++) out['GRN' + i] = { c: cell('grenade', i), x: X0, y: 0 };
      if (ball) for (let i = 0; i < 6; i++) out['FBL' + i] = { c: frozenCell(i, ball), x: X0, y: 0 };
      return out;
    }
    return { count: COUNT, draw: draw, weapon: weapon, ready: function (f) { if (left) wait.push(f); else f(); } };
  })();

  function build(opts) {
    opts = opts || {};
    const out = {}, K = knifeCanvas(), ball = opts.ball || null;
    out.KNF0 = knifeFrame(K, -24, 224, 146, false); out.KNF1 = knifeFrame(K, -6, 258, 172, false); out.KNF2 = knifeFrame(K, -34, 186, 98, true); out.KNF3 = knifeFrame(K, -28, 206, 122, false);
    out.BAL0 = ballFrame(false, -8, 214, 128, ball); out.BAL1 = ballFrame(false, 10, 254, 100, ball); out.BAL2 = ballFrame(true, -16, 180, 96, ball);
    [0, 0, 1, 1, 2, 2].forEach(function (b, i) { out['FBL' + i] = out['BAL' + b]; });          // עד שהיד של הרימון נטענת: הפריימים הישנים
    Object.assign(out, HANDS.weapon(ball));                                                          // הצילומים מחליפים את הסכין המצוירת (כשהם נטענו)
    return out;
  }
  window.DOOM_ART = { hands: HANDS, build: build, blade: function () { return rim(knifeLayer(true).canvas(), 0.5); }, knife: knifeCanvas };
})();
