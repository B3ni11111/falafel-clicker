/* ============================================================
   גרפיקה זמנית שנוצרת בקוד, עד שיהיו קבצי תמונה אמיתיים:
   - פלאפל בפיקסל ארט, בשלושה סוגים: שלם (הראשי), חצוי, נגוס
   - בעל הבסטה (פיקסל ארט)
   אם קיימים קבצים ב-assets/ (falafel.png, falafel-half.png, falafel-bitten.png, vendor.png)
   – game.js מחליף אליהם אוטומטית.
   ============================================================ */
window.ART = (function () {
  function rng(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ---------- פלטת צבעים (כהה ← בהיר) ---------- */
  const OUT   = [36, 18, 10];
  const CRUST = [[59, 29, 10], [94, 48, 18], [126, 67, 26], [160, 90, 34], [196, 122, 46], [226, 164, 78]];
  const OLIVE = [[79, 94, 28], [107, 125, 34]];
  const GREEN = [[84, 112, 28], [128, 158, 38], [176, 200, 66], [214, 228, 124]];
  const RIM   = [[104, 56, 20], [148, 84, 30]];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* ---------- פלאפל פיקסלי ----------
     kind: 'whole' | 'half' | 'bitten'
     N   : רזולוציה (כמה פיקסלים בצלע). מגדילים ב-CSS עם image-rendering: pixelated */
  function pixelFalafel(kind, N, target) {
    const cv = target || document.createElement('canvas');
    cv.width = cv.height = N;
    const c = cv.getContext('2d');
    const img = c.createImageData(N, N), d = img.data;
    const rnd = rng(kind === 'whole' ? 7 : kind === 'half' ? 19 : 31);
    const cx = (N - 1) / 2, cy = (N - 1) / 2, R = N * 0.46;
    const lx = -0.5, ly = -0.6, lz = 0.62, ll = Math.hypot(lx, ly, lz);
    const mask = new Uint8Array(N * N);
    const col = new Array(N * N);

    function body(x, y) {
      let dx = x - cx, dy = y - cy, ry = R;
      if (kind === 'half') {                         // אליפסה מעט מוטה
        ry = R * 0.84;
        const rot = -0.18, cs = Math.cos(rot), sn = Math.sin(rot);
        const t = dx * cs - dy * sn; dy = dx * sn + dy * cs; dx = t;
      }
      const a = Math.atan2(dy / ry, dx / R);
      const wob = 1 + 0.035 * Math.sin(3 * a + 0.7) + 0.025 * Math.sin(5 * a + 2.0);
      const ex = dx / (R * wob), ey = dy / (ry * wob);
      return { ex: ex, ey: ey, e2: ex * ex + ey * ey, dx: dx, dy: dy };
    }

    function crustColor(b, x, y) {
      const nz = Math.sqrt(Math.max(0, 1 - b.e2));
      const lam = (b.ex * lx + b.ey * ly + nz * lz) / ll;      // -1..1
      // רעש בבלוקים של 2x2 – נותן גושים במקום "שלג"
      const blk = Math.abs(Math.sin((x >> 1) * 12.9898 + (y >> 1) * 78.233) * 43758.5453) % 1;
      const v = 0.50 + lam * 0.62 - b.e2 * b.e2 * 0.30 + (blk - 0.5) * 0.30 + (rnd() - 0.5) * 0.10;
      const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const idx = clamp(Math.floor(v * (CRUST.length - 1) + th), 0, CRUST.length - 1);
      if (rnd() < 0.04) return OLIVE[rnd() < 0.5 ? 0 : 1];      // נקודות ירוקות (עשבי תיבול)
      return CRUST[idx];
    }

    function greenColor(v, x, y) {
      const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const idx = clamp(Math.floor(v * (GREEN.length - 1) + th), 0, GREEN.length - 1);
      return GREEN[idx];
    }

    // נגיסה: עיגול שנחתך מהצד השמאלי-עליון
    const bx = cx - R * 0.52, by = cy - R * 0.6, rb = R * 0.52;

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const b = body(x, y);
        if (b.e2 > 1) continue;
        let color;

        if (kind === 'half') {
          // פנים ירוק (חתך) בחלק העליון של הכדור
          const fx = b.dx / (R * 0.86), fy = (b.dy + R * 0.12) / (R * 0.60);
          const f2 = fx * fx + fy * fy;
          if (f2 <= 1) {
            if (f2 > 0.82) color = RIM[rnd() < 0.5 ? 0 : 1];
            else {
              let v = 0.55 - fy * 0.14 + (rnd() - 0.5) * 0.6;
              if (rnd() < 0.05) v = 0.05;                        // גרגירי חומוס כהים
              color = greenColor(v, x, y);
            }
          } else color = crustColor(b, x, y);
        } else if (kind === 'bitten' && Math.hypot(x - bx, y - by) < rb) {
          const db = Math.hypot(x - bx, y - by) / rb;           // 0 במרכז הנגיסה
          if (db > 0.86) color = RIM[rnd() < 0.5 ? 0 : 1];
          else {
            let v = 0.35 + (1 - db) * 0.5 + (rnd() - 0.5) * 0.55;
            color = greenColor(v, x, y);
          }
        } else {
          color = crustColor(b, x, y);
        }
        mask[y * N + x] = 1;
        col[y * N + x] = color;
      }
    }

    // קו מתאר כהה סביב כל הצורה
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (!mask[i]) continue;
        const edge = x === 0 || y === 0 || x === N - 1 || y === N - 1 ||
          !mask[i - 1] || !mask[i + 1] || !mask[i - N] || !mask[i + N];
        const rgb = edge ? OUT : col[i];
        d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  /* ---------- סוגי פלאפל: צביעה מחדש של ציור קיים ----------
     מקבלת ציור (תמונה או קנבס) ומחזירה קנבס חדש בצבעים אחרים.
     פיקסל ירוק (הפנים של החצוי והנגוס, ועשבי התיבול) נצבע לפי t.inner, כל השאר (הקליפה והקו המתאר) לפי t.crust.
     t = { inner: { h, s, l }, crust: { h, s, l }, rainbow }  (ראו הסבר ב-data.js)
     שגיאה (SecurityError) אם התמונה נטענה מ-file://: הקורא תופס אותה ומשתמש בציור שנוצר בקוד. */
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    return [h < 0 ? h + 360 : h, s, l];
  }
  function hsl2rgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const k = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [Math.round((k[0] + m) * 255), Math.round((k[1] + m) * 255), Math.round((k[2] + m) * 255)];
  }
  // רעש חלק דו-ממדי (value noise) קבוע לפי seed: מחזיר פונקציה (x, y) → מספר בין 0 ל-1. לכתמי שריפה ולעיוותי צורה.
  function noise2(seed) {
    const R = rng(seed * 31 + 7), g = [];
    for (let i = 0; i < 256; i++) g.push(R());
    const at = function (ix, iy) { return g[((ix * 73856093) ^ (iy * 19349663)) & 255]; };
    const lerp = function (a, b, t) { return a + (b - a) * t; };
    return function (x, y) {
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return lerp(lerp(at(ix, iy), at(ix + 1, iy), sx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy);
    };
  }
  const smooth = function (a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* t: ההגדרות של סוג הפלאפל (data.js):
       inner / crust – צבעים (ראו למעלה)
       burn  (0..1)  – כתמי שריפה: אזורים כהים יותר בקליפה
       warp  (פיקסלים) – עיוות קל של הצורה, כדי שלא יהיה עיגול מושלם
       squash [x, y] – כיווץ לאורך הצירים (ערכים עד 1, כדי שהצורה לא תיחתך), tilt – סיבוב במעלות
       specks { c: [r,g,b], d } – נקודות (שומשום, פלפל) בצפיפות d
       crust.ramp – קליפה בפלטה אחת של צבעים (כהה ← בהיר).  glow [r,g,b] – הילה של שני פיקסלים סביב הצורה (הקנבס גדל ב-4)
       swirl { arms, tight, amp } – זרועות ספירלה בקליפה.  ring { r, w, amp } – טבעת בהירה ברדיוס r (0..1), ו-r=0 זו ליבה בהירה
       seed – מספר קבוע, כדי שאותו סוג ייראה תמיד אותו דבר
     שומר על הגודל של הציור המקורי ועל מראה הפיקסלים (דגימה בלי החלקה). */
  function tintSprite(src, t) {
    const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(src, 0, 0);
    const sd = c.getImageData(0, 0, w, h).data;
    const out = c.createImageData(w, h), d = out.data;
    const seed = t.seed || 1, R = rng(seed * 977 + 13), nA = noise2(seed), nB = noise2(seed + 101), nC = noise2(seed + 202);
    const num = function (v, def) { return v == null ? def : v; };

    // 1) צורה: דוגמים את הציור המקורי דרך עיוות, כיווץ וסיבוב
    const warp = t.warp || 0, sx = t.squash ? t.squash[0] : 1, sy = t.squash ? t.squash[1] : 1;
    const tilt = (t.tilt || 0) * Math.PI / 180, ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u0 = x + 0.5 - w / 2, v0 = y + 0.5 - h / 2;
        let u = (u0 * ct + v0 * st) / sx, v = (-u0 * st + v0 * ct) / sy;
        if (warp) { u += (nA(x / 5, y / 5) - 0.5) * 2 * warp; v += (nB(x / 5, y / 5) - 0.5) * 2 * warp; }
        const X = Math.floor(u + w / 2), Y = Math.floor(v + h / 2);
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const si = (Y * w + X) * 4, di = (y * w + x) * 4;
        d[di] = sd[si]; d[di + 1] = sd[si + 1]; d[di + 2] = sd[si + 2]; d[di + 3] = sd[si + 3];
      }
    }

    // 2) צבעים. קודם מסמנים אילו פיקסלים הם "פנים" (הירוק של החצוי והנגוס, ועשבי התיבול)
    const inn = t.inner || null, cr = t.crust || {}, burn = t.burn || 0, sp = t.specks || null;
    const n = w * h, H = new Float32Array(n), Sa = new Float32Array(n), Li = new Float32Array(n), inside = new Uint8Array(n), seeds = new Uint8Array(n);
    for (let p = 0; p < n; p++) {
      if (d[p * 4 + 3] < 8) continue;
      const o = rgb2hsl(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
      H[p] = o[0]; Sa[p] = o[1]; Li[p] = o[2];
      if (o[0] >= 55 && o[1] > 0.2) { inside[p] = 1; seeds[p] = 1; }
    }
    // כשצובעים את הפנים בפלטה אחת (ramp), לוקחים גם טבעת של פיקסל אחד סביבו (צהבהבים ובהירים), כדי שלא תישאר מסגרת ירוקה
    const ramp = inn && inn.ramp;
    if (ramp) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if (inside[p] || d[p * 4 + 3] < 8 || H[p] < 36 || Li[p] < 0.28 || Sa[p] < 0.35) continue;
          for (let dy = -1; dy <= 1 && !inside[p]; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const X = x + dx, Y = y + dy;
              if (X >= 0 && Y >= 0 && X < w && Y < h && seeds[Y * w + X]) { inside[p] = 1; break; }
            }
          }
        }
      }
    }
    const rampAt = function (stops, l) {                              // בהירות → צבע לאורך פלטה (כהה ← בהיר). פיקסלים כהים מאוד נשארים כהים
      const f = clamp((l - 0.12) / 0.6, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f)), k = f - i;
      const dark = 0.35 + 0.65 * clamp(l / 0.14, 0, 1);
      return [0, 1, 2].map(function (j) { return Math.round((stops[i][j] + (stops[i + 1][j] - stops[i][j]) * k) * dark); });
    };
    for (let p = 0; p < n; p++) {
      const i = p * 4;
      if (d[i + 3] < 8) continue;
      const px = p % w, py = (p - px) / w;
      let hh = H[p], ss = Sa[p], ll = Li[p], rgb = null;
      if (inside[p]) {
        if (ramp) rgb = rampAt(ramp, ll);
        else if (inn) { hh = num(inn.h, hh); ss = clamp(ss * num(inn.s, 1), 0, 1); ll = clamp(ll + num(inn.l, 0), 0, 1); }
      } else {                                                        // קליפה וקו מתאר
        hh += num(cr.h, 0); ss = clamp(ss * num(cr.s, 1), 0, 1); ll = clamp(ll + num(cr.l, 0), 0, 1);
        if ((t.swirl || t.ring) && Li[p] > 0.16) {                     // עומק וטקסטורה: זרועות ספירלה, וטבעת בהירה (או ליבה) סביב המרכז
          const ddx = px + 0.5 - w / 2, ddy = py + 0.5 - h / 2, rr = Math.hypot(ddx, ddy) / (Math.min(w, h) / 2);
          if (t.swirl) ll += t.swirl.amp * Math.sin(t.swirl.arms * Math.atan2(ddy, ddx) + t.swirl.tight * rr * 10);
          if (t.ring) ll += t.ring.amp * Math.exp(-Math.pow((rr - t.ring.r) / t.ring.w, 2));
          ll = clamp(ll, 0, 1);
        }
        if (burn) { const k = burn * smooth(0.42, 0.78, nC(px / 4.5, py / 4.5)); ll *= 1 - 0.62 * k; ss *= 1 - 0.3 * k; hh -= 8 * k; }
        if (cr.ramp) rgb = rampAt(cr.ramp, ll);                        // קליפה בפלטה אחת (זהב, קרח, מתכת...)
      }
      if (t.rainbow && Li[p] > 0.14) { hh = (px + py) / (w + h) * 330; ss = Math.max(ss, 0.7); ll = clamp(ll + 0.08, 0, 1); }
      if (!rgb) rgb = hsl2rgb(((hh % 360) + 360) % 360, ss, ll);
      if (sp && !inside[p] && Li[p] > 0.16 && R() < sp.d) { const k = 0.85 + R() * 0.3; rgb = [clamp(sp.c[0] * k, 0, 255), clamp(sp.c[1] * k, 0, 255), clamp(sp.c[2] * k, 0, 255)]; }
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
    }
    c.putImageData(out, 0, 0);
    if (!t.glow) return cv;

    // זוהר: הילה של שני פיקסלים סביב הצורה (הקנבס גדל ב-2 פיקסלים מכל צד): הפנימית חזקה, החיצונית חלשה
    const pad = 2, W2 = w + pad * 2, H2 = h + pad * 2;
    const big = document.createElement('canvas');
    big.width = W2; big.height = H2;
    const bc = big.getContext('2d');
    bc.drawImage(cv, pad, pad);
    const bimg = bc.getImageData(0, 0, W2, H2), bd = bimg.data;
    const solid = new Uint8Array(W2 * H2), ring1 = new Uint8Array(W2 * H2);
    for (let p = 0; p < W2 * H2; p++) solid[p] = bd[p * 4 + 3] > 8 ? 1 : 0;
    const near = function (arr, x, y) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < W2 && Y < H2 && arr[Y * W2 + X]) return true;
      }
      return false;
    };
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (!solid[y * W2 + x] && near(solid, x, y)) ring1[y * W2 + x] = 1;
    for (let y = 0; y < H2; y++) {
      for (let x = 0; x < W2; x++) {
        const p = y * W2 + x;
        if (solid[p]) continue;
        const a = ring1[p] ? 230 : near(ring1, x, y) ? 105 : 0;
        if (!a) continue;
        bd[p * 4] = t.glow[0]; bd[p * 4 + 1] = t.glow[1]; bd[p * 4 + 2] = t.glow[2]; bd[p * 4 + 3] = a;
      }
    }
    bc.putImageData(bimg, 0, 0);
    return big;
  }


  /* ---------- סדר החומרים: אותו סדר בכל פריט שיש לו איקונים בחומרים (חתולים, בנק, קורקינט, מלקחיים, מאור) ----------
     קודם שלוש גרסאות רגילות (הציור עצמו ושני צבעים אחרים שלו: colorwaySprite), ואחריהן חומר אחד לכל דרגה, תמיד באותו סדר:
     1 אבן, 2 כסף, 3 זהב, 4 יהלום, 5 אנטי-חומר, ומעבר לאנטי-חומר: 6 פלזמה, 7 חומר אפל, 8 קוונטים, 9 זמן, 10 קוסמוס, 11 קשת, 12 אינסוף.
     (השמות ב-data.js, MATERIAL_NAMES. החומרים מ-6 ומעלה זמניים, עד שבני יחליט.)
     כל חומר: ramp = רמפת צבע שמחליפה את הצבעים לפי הבהירות של הפיקסל המקורי (כהה לבהיר), ואפקטים לפי הצורך:
     speck כתמי אבן, sparkle נצנוץ לבן, stars כוכבים, scan פסי סריקה, bands פסי חול, rainbow קשת לפי המיקום, blackLines קווים שחורים,
     outline + glow = קו מתאר בהיר והילה בשוליים הריקים של התמונה (בלי להגדיל אותה). */
  const MATERIALS = [
    null,
    { ramp: [[26, 24, 22], [84, 80, 74], [142, 136, 126], [200, 194, 184]], speck: 0.22 },
    { ramp: [[34, 38, 48], [112, 120, 134], [196, 204, 216], [255, 255, 255]] },
    { ramp: [[56, 30, 0], [160, 100, 6], [236, 184, 36], [255, 244, 150]] },
    { ramp: [[6, 40, 62], [34, 140, 178], [120, 226, 248], [255, 255, 255]], sparkle: true },
    { ramp: [[0, 0, 0], [12, 3, 26], [36, 10, 74], [86, 38, 146]], blackLines: true, outline: [200, 150, 255], glow: [200, 120, 255] },
    { ramp: [[40, 0, 24], [176, 12, 92], [255, 108, 44], [255, 236, 160]], outline: [255, 180, 100], glow: [255, 90, 60] },
    { ramp: [[0, 0, 4], [8, 10, 30], [26, 26, 70], [64, 58, 128]], stars: 0.08, outline: [96, 86, 180], glow: [70, 60, 160] },
    { ramp: [[0, 20, 26], [0, 110, 124], [44, 232, 192], [222, 255, 242]], scan: true, outline: [130, 255, 224], glow: [40, 230, 190] },
    { ramp: [[44, 26, 8], [136, 100, 44], [224, 194, 112], [255, 250, 220]], bands: true, outline: [255, 238, 176], glow: [230, 190, 90] },
    { ramp: [[10, 0, 44], [70, 12, 126], [178, 64, 206], [255, 176, 242]], stars: 0.06, outline: [255, 160, 236], glow: [196, 112, 255] },
    { rainbow: true, outline: [255, 255, 255], glow: [255, 255, 255] },
    { ramp: [[70, 60, 40], [200, 180, 120], [255, 244, 190], [255, 255, 255]], sparkle: true, outline: [255, 255, 255], glow: [255, 244, 180] },
  ];
  const EYES = { person: { sclera: [[13, 16], [21, 17]], pupil: [[14, 16], [15, 16], [22, 17], [23, 17]] } };     // פיקסלי העיניים בתמונה של מאור (48×48): לבן ושחור של האישון, אחד אחד
  const pixHash = function (x, y) { return (((x * 73856093) ^ (y * 19349663)) & 1023) / 1023; };
  function tierSprite(src, kind, tier) {
    // הקנבס באותו גודל כמו התמונה המקורית (לא מוסיפים שוליים בשביל ההילה, כדי שהאיקון לא יתכווץ). ההילה והמתאר מצוירים רק במקום שיש בו מקום בתוך התמונה:
    // מה שנחתך בקצה התמונה (למשל מאור למטה) פשוט נחתך, בלי הילה ובלי קו מתאר שם
    const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, pad = 0, W2 = w, H2 = h;
    const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const c = cv.getContext('2d'); c.drawImage(src, pad, pad);
    const img = c.getImageData(0, 0, W2, H2), d = img.data, n = W2 * H2, mat = MATERIALS[tier] || MATERIALS[2], ramp = mat.ramp || MATERIALS[2].ramp;
    const alpha = new Uint8Array(n); for (let p = 0; p < n; p++) alpha[p] = d[p * 4 + 3] > 8 ? 1 : 0;
    const rampAt = function (l) { const f = clamp((l - 0.04) / 0.86, 0, 1) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(f)), k = f - i; return [0, 1, 2].map(function (j) { return ramp[i][j] + (ramp[i + 1][j] - ramp[i][j]) * k; }); };
    for (let p = 0; p < n; p++) {
      if (!alpha[p]) continue;
      const i = p * 4, o = rgb2hsl(d[i], d[i + 1], d[i + 2]), x = p % W2 - pad, y = Math.floor(p / W2) - pad, hv = pixHash(x, y);
      if (kind === 'tongs' && y < h * 0.5 && o[0] >= 12 && o[0] <= 50 && o[1] > 0.35 && o[2] > 0.05 && o[2] < 0.8) continue;       // הכדור שבקצה נשאר
      let col = mat.rainbow ? hsl2rgb((x * 9 + y * 7) % 360, 0.85, clamp(0.1 + o[2] * 0.72, 0.08, 0.92)) : rampAt(o[2]);
      if (kind === 'person' && tier >= 6) col = col.map(function (v) { return v * 0.4; });                                       // מאור אחרי האנטי-חומר: כל הגוף כהה, והעיניים זוהרות (למטה)
      if (mat.blackLines && o[2] < 0.16) col = [0, 0, 0];                                                              // קווים שחורים
      if (mat.speck) { if (hv < mat.speck * 0.5) col = col.map(function (v) { return v * 0.72; }); else if (hv < mat.speck) col = col.map(function (v) { return Math.min(255, v * 1.18 + 8); }); }     // כתמי אבן
      if (mat.sparkle && o[2] > 0.6 && ((x * 7 + y * 13) % 11 === 0)) col = [255, 255, 255];                           // נצנוצים
      if (mat.stars && o[2] > 0.1 && hv < mat.stars) col = [235, 240, 255];                                             // כוכבים
      if (mat.scan && y % 3 === 0) col = col.map(function (v) { return v + (255 - v) * 0.4; });                         // פסי סריקה
      if (mat.bands && (x + y) % 9 < 2) col = col.map(function (v) { return Math.min(255, v * 1.22 + 10); });          // פסי חול
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
    }
    if (kind === 'person' && tier >= 5) {                                                                              // העיניים: כל פיקסל של לבן ושל אישון מוחלף בסגול בהיר (הרובריין), בלי גושים
      [['sclera', tier === 5 ? [240, 215, 255] : mat.glow.map(function (v) { return Math.round(v + (255 - v) * 0.75); })], ['pupil', tier === 5 ? [196, 140, 255] : mat.glow]].forEach(function (g) {
        EYES.person[g[0]].forEach(function (q) { const i = ((q[1] + pad) * W2 + q[0] + pad) * 4; if (d[i + 3] > 8) { d[i] = g[1][0]; d[i + 1] = g[1][1]; d[i + 2] = g[1][2]; } });
      });
    }
    if (mat.glow) {                                                                                                     // קו מתאר בהיר, והילה מבחוץ
      const oc = mat.outline, gc = mat.glow;
      const edge = new Uint8Array(n), ring = new Uint8Array(n), nb = function (arr, x, y) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W2 && Y < H2 && arr[Y * W2 + X]) return true; } return false; };
      const solid = function (X, Y) { return X < 0 || Y < 0 || X >= W2 || Y >= H2 || alpha[Y * W2 + X] === 1; };       // מחוץ לתמונה נחשב מלא: בקצה החתוך אין קו מתאר
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const p = y * W2 + x; if (alpha[p] && (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1))) edge[p] = 1; }
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const p = y * W2 + x; if (!alpha[p] && nb(alpha, x, y)) ring[p] = 1; }
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const p = y * W2 + x, i = p * 4;
        if (edge[p]) { d[i] = oc[0]; d[i + 1] = oc[1]; d[i + 2] = oc[2]; }
        else if (!alpha[p]) { const a = ring[p] ? 220 : nb(ring, x, y) ? 100 : 0; if (a) { d[i] = gc[0]; d[i + 1] = gc[1]; d[i + 2] = gc[2]; d[i + 3] = a; } } }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  /* ---------- הגרסאות הרגילות: אותו ציור בצבע אחר (k = 1 או 2; 0 הוא הציור עצמו) ----------
     כף: תערובת כתומה וצהובה. צ'יפסר: סל כחול ואדום. סניף זכיין: סוכך כחול וירוק. עמדת תפילין: הצהוב באדום ובכחול. אגודל: גוון עור בהיר וכהה (המילוי הלבן בלבד). חתול: כתום, שחור (הפרווה האפורה והפסים בלבד; הלבן, הוורוד והצווארון נשארים). בנק: אבן חול, מרמור ירוק. קורקינט: הפרטים הצהובים באדום, בכחול.
     מלקחיים ומאור: אין (נשארים באיקון הרגיל). מחזיר קנבס באותו גודל כמו התמונה המקורית. */
  const CAT_FUR = [
    [[0.25, [120, 60, 20]], [0.42, [176, 92, 32]], [0.69, [236, 152, 72]], [0.82, [246, 196, 128]]],
    [[0.25, [24, 24, 30]], [0.42, [38, 38, 46]], [0.69, [66, 66, 76]], [0.82, [96, 96, 108]]],
  ];
  const BANK_TINT = [
    [[0.06, [50, 36, 24]], [0.35, [130, 100, 70]], [0.6, [200, 170, 125]], [0.9, [250, 238, 214]]],
    [[0.06, [20, 44, 34]], [0.35, [80, 130, 100]], [0.6, [150, 200, 168]], [0.9, [236, 252, 242]]],
  ];
  const THUMB_SKIN = [
    [[0.06, [90, 50, 30]], [0.5, [200, 140, 100]], [0.8, [245, 200, 160]], [0.95, [255, 224, 192]]],
    [[0.06, [40, 22, 12]], [0.5, [120, 70, 40]], [0.8, [165, 105, 65]], [0.95, [190, 130, 85]]],
  ];
  function pieceRamp(pts, l) {
    if (l <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (l <= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = (l - a[0]) / (b[0] - a[0]); return [0, 1, 2].map(function (j) { return a[1][j] + (b[1][j] - a[1][j]) * t; }); }
    return pts[pts.length - 1][1];
  }
  function colorwaySprite(src, kind, k) {
    const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.drawImage(src, 0, 0);
    if (!k || ['cat', 'bank', 'scooter', 'thumb', 'scoop', 'chipser', 'franchise', 'station'].indexOf(kind) < 0) return cv;
    const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let p = 0; p < w * h; p++) {
      const i = p * 4; if (d[i + 3] < 8) continue;
      const o = rgb2hsl(d[i], d[i + 1], d[i + 2]); let col = null;
      if (kind === 'cat') { if (o[1] < 0.1 && o[2] > 0.25 && o[2] < 0.82) col = pieceRamp(CAT_FUR[k - 1], o[2]); }
      else if (kind === 'bank') { if (o[2] > 0.06) col = pieceRamp(BANK_TINT[k - 1], o[2]); }
      else if (kind === 'thumb') { if (o[2] > 0.3) col = pieceRamp(THUMB_SKIN[k - 1], o[2]); }                      // האגודל: הלבן הופך לגוון עור, הקו השחור נשאר
      else if (kind === 'scooter' || kind === 'station') { if (o[0] >= 35 && o[0] <= 75 && o[1] > 0.25) col = hsl2rgb(k === 1 ? 2 : 214, Math.max(o[1], 0.6), o[2]); }        // הפרטים הצהובים באדום או בכחול
      else if (kind === 'franchise') { if ((o[0] < 22 || o[0] > 338) && o[1] > 0.4) col = hsl2rgb(k === 1 ? 214 : 130, Math.max(o[1], 0.6), o[2]); }                  // הסוכך והשלט האדומים בכחול או בירוק
      else if (kind === 'scoop') { if (o[0] >= 60 && o[0] <= 170 && o[1] > 0.2) col = hsl2rgb(k === 1 ? 24 : 52, Math.max(o[1], 0.55), o[2]); }                          // תערובת הפלאפל בכתום או בצהוב
      else if (kind === 'chipser') { if (o[2] > 0.12 && o[2] < 0.93) col = hsl2rgb(k === 1 ? 210 : 2, Math.max(o[1], 0.4), o[2]); }                                       // הסל בכחול או באדום
      if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  /* ---------- יחידות אוכל נדירות בגשם (לא פלאפל): צ'יפס אחד ופלפל שיפקה ---------- */
  const hash2 = function (x, y) { return Math.abs(((x * 73856093) ^ (y * 19349663)) % 100) / 100; };
  function pixelSprite(N, fn, outline) {                    // fn(x, y) מחזירה צבע או null. מוסיפים קו מתאר כהה
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), col = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) col[y * N + x] = fn(x, y);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = col[y * N + x];
      if (!c) continue;
      const edge = x === 0 || y === 0 || x === N - 1 || y === N - 1 || !col[y * N + x - 1] || !col[y * N + x + 1] || !col[(y - 1) * N + x] || !col[(y + 1) * N + x];
      const k = edge ? outline : c;
      g.fillStyle = 'rgb(' + k[0] + ',' + k[1] + ',' + k[2] + ')'; g.fillRect(x, y, 1, 1);
    }
    return cv;
  }
  // צ'יפס אחד, דק (אורך פי 5 מהעובי). פאה עליונה בהירה, פאה צדדית כהה, קו ברק על הרכס, קצוות חתוכים בצהוב חיוור, וכתמים קריספיים חומים
  function chipSprite() {
    const a = 0.8, ca = Math.cos(a), sa = Math.sin(a);                      // יותר באלכסון וארוך, כדי שימלא את הריבוע
    return pixelSprite(36, function (x, y) {
      const dx = x - 17.5, dy = y - 17.5, u = dx * ca + dy * sa, v = -dx * sa + dy * ca + 0.008 * u * u;     // עיקול קל
      const half = 16 - (hash2(x, y + 3) < 0.2 ? 0.8 : 0);                                                   // קצה לא ישר
      if (Math.abs(u) > half || Math.abs(v) > 3) return null;
      if (Math.abs(u) > half - 1.7) return [250, 232, 150];                                                    // החתך: פנים חיוור
      const spot = hash2(x, y) < 0.14;
      if (v > 0.6) return spot ? [150, 86, 14] : v > 1.9 ? [196, 126, 22] : [214, 148, 30];                    // פאה צדדית כהה
      if (v > 0) return [255, 238, 150];                                                                        // ברק על הרכס
      return spot ? [186, 112, 20] : v < -1.8 ? [255, 226, 110] : [244, 196, 56];                               // פאה עליונה בהירה
    }, [104, 60, 10]);
  }
  // פלפל שיפקה: הפלפל הירוק השמאלי מהציור הקיים של "חריף של סבתא" (assets/upgrades/harif.png), קצת יותר צהוב.
  // חותכים את העמודות עד leftCols (שם נמצא אותו פלפל). אם מחליפים את הציור, צריך לעדכן את המספר.
  function pepperSprite(img, leftCols, maxRow) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const X1 = leftCols == null ? 14 : leftCols, Y1 = maxRow == null ? 34 : maxRow;       // מתחת לשורה 34 נמצא זנב של הפלפל האדום, ולא לוקחים אותו
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, w, h).data, keep = new Uint8Array(w * h), green = new Uint8Array(w * h);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y <= Y1 && y < h; y++) for (let x = 0; x <= X1 && x < w; x++) {          // קודם: הפיקסלים הירוקים
      const i = (y * w + x) * 4;
      if (d[i + 3] < 8) continue;
      const o = rgb2hsl(d[i], d[i + 1], d[i + 2]);
      if (o[0] >= 55 && o[0] <= 175 && o[1] > 0.2) green[y * w + x] = 1;
    }
    for (let y = 0; y <= Y1 && y < h; y++) for (let x = 0; x <= X1 && x < w; x++) {          // ואז: ירוק, וקו מתאר כהה בעובי פיקסל אחד סביבו (בלי הצל והקו הישר שיורד למטה)
      const p = y * w + x;
      if (d[p * 4 + 3] < 8) continue;
      let ok = green[p] === 1;
      for (let dy = -1; dy <= 1 && !ok; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h && green[Y * w + X] && rgb2hsl(d[p * 4], d[p * 4 + 1], d[p * 4 + 2])[2] < 0.22) { ok = true; break; }
      }
      if (!ok) continue;
      keep[p] = 1;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    if (x1 < 0) return null;
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = document.createElement('canvas'); out.width = cw; out.height = ch;
    const og = out.getContext('2d'), oi = og.createImageData(cw, ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const p = (y + y0) * w + (x + x0);
      if (!keep[p]) continue;
      const s = p * 4, t = (y * cw + x) * 4;
      oi.data[t] = d[s]; oi.data[t + 1] = d[s + 1]; oi.data[t + 2] = d[s + 2]; oi.data[t + 3] = 255;
    }
    og.putImageData(oi, 0, 0);
    return tintSprite(out, { inner: { h: 80, s: 1.0, l: 0.04 } });                         // ירוק ← ירוק-צהבהב
  }
  // חציל מטוגן: פרוסה אחת. מסגרת שחורה (הקליפה), ובפנים חום-זהוב מטוגן עם כתמים לא סדירים (כהים וחיוורים) וקצה שנשרף קצת.
  // בכוונה בלי טבעות או דוגמה סימטרית (זה נראה כמו לב)
  function eggplantSprite() {
    const nA = noise2(5), nB = noise2(9), nC = noise2(14);
    return pixelSprite(32, function (x, y) {
      const dx = x - 15.5, dy = y - 15.5, ang = Math.atan2(dy, dx), wob = 1 + 0.035 * Math.sin(2 * ang + 0.6) + 0.025 * Math.sin(5 * ang + 1.7);
      const e = Math.hypot(dx / (14.2 * wob), dy / (11.4 * wob));
      if (e > 1) return null;
      if (e > 0.85) return hash2(x, y) < 0.3 ? [34, 24, 40] : [16, 11, 20];                 // הקליפה: שחורה
      const lit = 0.5 - (dx * 0.4 + dy * 0.5) / 20, a = nA(x / 2.6, y / 2.6), b = nB(x / 3.4, y / 3.4), c = nC(x / 2.2, y / 2.2);
      if (e > 0.72 && c > 0.4) return [150, 86, 22];                                          // קצה שנשרף קצת
      if (a > 0.66) return lit > 0.5 ? [160, 94, 26] : [132, 74, 20];                       // כתמים כהים
      if (b < 0.2) return [244, 214, 132];                                                    // כתמים חיוורים
      if (c > 0.82) return [120, 66, 16];                                                     // נקודות כהות קטנות
      return lit > 0.5 ? [232, 172, 70] : [210, 146, 48];                                    // בשר מטוגן
    }, [6, 4, 8]);
  }

  /* ---------- מנהל הבסטה (פיקסל ארט 56x48) ----------
     מצויר בקוד: צורות + הצללה עם ציפוי נקודות (dither) + קו מתאר.
     כל צבע וכל מיקום נמצאים כאן, אפשר לשחק איתם.                      */
  function drawVendor(canvas) {
    const W = 56, H = 48;
    canvas.width = W;
    canvas.height = H;
    const buf = new Array(W * H).fill(null);
    const put = function (x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c; };
    const at = function (x, y) { return (x >= 0 && y >= 0 && x < W && y < H) ? buf[y * W + x] : null; };
    const rect = function (x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };
    const line = function (x0, y0, x1, y1, c, th) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        for (let dy = 0; dy < (th || 1); dy++) for (let dx = 0; dx < (th || 1); dx++) put(x + dx, y + dy, c);
      }
    };
    const ell = function (cx, cy, rx, ry, fn) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, e2 = nx * nx + ny * ny;
          if (e2 <= 1) put(x, y, fn(x, y, nx, ny, e2));
        }
      }
    };
    const th = function (x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; };
    const tone = function (arr, v, x, y) { return arr[clamp(Math.floor(v * (arr.length - 1) + th(x, y)), 0, arr.length - 1)]; };
    const shade = function (nx, ny, e2) { const nz = Math.sqrt(Math.max(0, 1 - e2)); return 0.55 + (nx * -0.45 + ny * -0.55 + nz * 0.7) * 0.5 - e2 * e2 * 0.18; };
    let seed = 99; const rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const SK = [[142,86,50], [180,114,68], [210,146,92], [234,176,120], [248,204,150]];   // עור
    const DK = [34, 22, 16];                                                              // קו מתאר
    const WH = [[196,188,166], [222,214,192], [240,234,214]];                             // לבן מלוכלך
    const AP = [[150,144,112], [180,174,140], [204,198,164]];                             // סינר
    const STAIN = [[196,152,38], [150,96,40], [112,70,30]];                               // כתמי שמן

    // ---------- גוף עליון: גופייה, כתפיים, סינר ----------
    for (let y = 34; y < H; y++) {
      const hw = Math.min(27, 13 + (y - 34) * 1.5);
      for (let x = Math.ceil(28 - hw); x <= Math.floor(27 + hw); x++) {
        const side = Math.abs(x + 0.5 - 28) / hw;                       // 0 במרכז, 1 בקצה
        if (y >= 36 && side > 0.62) {                                    // כתף/זרוע חשופה
          put(x, y, tone(SK, 0.55 - side * 0.25 + (x < 28 ? 0.12 : -0.08), x, y));
          if (rnd() < 0.16) put(x, y, SK[0]);                            // שיער על הזרוע
        } else {
          put(x, y, tone(WH, 0.62 + (x < 28 ? 0.08 : -0.12) - (y - 34) * 0.004, x, y));
        }
      }
    }
    // סינר (חזייה) עם רצועות
    for (let y = 38; y < H; y++) for (let x = 17; x <= 38; x++) put(x, y, tone(AP, 0.6 + (x < 28 ? 0.1 : -0.1), x, y));
    line(19, 38, 24, 33, AP[1], 2);
    line(37, 38, 32, 33, AP[0], 2);
    rect(17, 38, 38, 38, AP[0]);
    // כתמי שמן על הגופייה והסינר
    const stain = function (cx, cy, rx, ry, c) { ell(cx, cy, rx, ry, function (x, y, nx, ny, e2) { return (e2 > 0.7 && rnd() < 0.5) ? (at(x, y) || c) : c; }); };
    stain(23, 42, 3, 2.4, STAIN[0]); stain(33, 44, 2.6, 2, STAIN[1]); stain(29, 40, 1.6, 1.4, STAIN[2]);
    stain(10, 41, 2, 1.6, STAIN[0]); stain(44, 40, 1.6, 1.4, STAIN[1]); stain(26, 46, 2, 1.2, STAIN[0]);
    // חלק מהסינר "נוטף"
    for (let i = 0; i < 6; i++) put(22 + i * 2, 47, STAIN[1]);

    // ---------- צוואר + שיער חזה ----------
    for (let y = 30; y <= 37; y++) for (let x = 22; x <= 34; x++) {
      const v = 0.38 + (x < 28 ? 0.06 : -0.04);
      put(x, y, tone(SK, v, x, y));
    }
    for (let i = 0; i < 14; i++) put(23 + Math.floor(rnd() * 11), 34 + Math.floor(rnd() * 4), [74, 48, 32]);

    // ---------- אוזניים ----------
    ell(15.5, 22, 2.4, 3.6, function (x, y, nx, ny, e2) { return tone(SK, 0.42 + nx * 0.1, x, y); });
    ell(40.5, 22, 2.4, 3.6, function (x, y, nx, ny, e2) { return tone(SK, 0.36 + nx * 0.1, x, y); });
    put(15, 22, SK[0]); put(41, 22, SK[0]);

    // ---------- ראש ----------
    ell(28, 20.5, 12.4, 12.8, function (x, y, nx, ny, e2) { return tone(SK, shade(nx, ny, e2), x, y); });
    // סנטר כפול וצל מתחת לסנטר
    for (let x = 20; x <= 36; x++) { put(x, 32, SK[1]); put(x, 33, SK[0]); }
    for (let x = 22; x <= 34; x++) put(x, 31, tone(SK, 0.3, x, 31));

    // ---------- זיפים (חמישה בערב) ----------
    for (let y = 23; y <= 33; y++) for (let x = 17; x <= 39; x++) {
      const c = at(x, y); if (!c) continue;
      const dx = Math.abs(x + 0.5 - 28), inStache = (y >= 24 && y <= 28 && dx < 10.5) || (dx < 3 && y < 25);
      if (inStache) continue;
      if (rnd() < 0.42 && th(x, y) > 0.35) put(x, y, [112, 72, 48]);
    }

    // ---------- עיניים: כבדות, עם שקיות ----------
    [[23, 1], [33, -1]].forEach(function (e) {
      const cx = e[0];
      rect(cx - 2, 16, cx + 2, 18, [242, 238, 226]);                       // לובן
      rect(cx + (e[1] > 0 ? 0 : -1), 16, cx + (e[1] > 0 ? 1 : 0), 17, [28, 18, 14]);  // אישון שמסתכל הצידה
      put(cx + (e[1] > 0 ? 1 : -1) , 16, [28, 18, 14]);
      rect(cx - 3, 15, cx + 3, 15, [96, 54, 36]);                           // עפעף עליון כבד
      rect(cx - 2, 19, cx + 2, 19, SK[0]);                                  // שקית מתחת לעין
      put(cx - 3, 19, SK[1]); put(cx + 3, 19, SK[1]);
    });
    // גבות עבות וזועפות
    line(19, 12, 26, 14, [48, 30, 22], 2);
    line(37, 12, 30, 14, [48, 30, 22], 2);
    put(20, 11, [48, 30, 22]); put(36, 11, [48, 30, 22]);
    // קמטי מצח
    for (let x = 23; x <= 33; x += 1) if (x % 3 !== 0) put(x, 11, SK[1]);

    // ---------- אף גדול ----------
    ell(28, 22.2, 3.4, 4.3, function (x, y, nx, ny, e2) { return tone(SK, shade(nx, ny, e2) + 0.06, x, y); });
    put(26, 25, [92, 48, 34]); put(30, 25, [92, 48, 34]); put(27, 25, [118, 66, 44]); put(29, 25, [118, 66, 44]);
    put(27, 20, SK[4]); put(27, 21, SK[3]);                                 // ברק של זיעה על האף
    for (let y = 19; y <= 24; y++) put(31, y, y < 21 ? SK[1] : SK[0]);       // צד כהה של האף
    put(25, 22, SK[3]); put(25, 23, SK[2]);

    // ---------- שפם עבות ----------
    const MS = [[40, 26, 18], [62, 40, 28], [92, 62, 42]];
    [[22, 34, 24], [19, 37, 25], [18, 38, 26], [18, 23, 27], [33, 38, 27], [18, 19, 28], [37, 38, 28]].forEach(function (r) {
      for (let x = r[0]; x <= r[1]; x++) put(x, r[2], tone(MS, 0.5 + (rnd() - 0.5) * 0.8, x, r[2]));
    });
    for (let x = 24; x <= 32; x++) put(x, 28, tone(MS, 0.3, x, 28));
    // פה מתחת לשפם + קיסם
    rect(25, 29, 31, 29, [120, 40, 40]);
    put(26, 29, [236, 226, 200]); put(30, 29, [236, 226, 200]);
    rect(26, 30, 30, 30, SK[1]);
    line(30, 30, 38, 27, [226, 196, 120], 1);

    // ---------- כובע נייר ----------
    for (let y = 1; y <= 8; y++) for (let x = 18; x <= 38; x++) {
      let c = tone(WH, 0.74 + (x < 28 ? 0.08 : -0.08) + ((x - 18) % 5 === 0 ? -0.2 : 0), x, y);
      put(x, y, c);
    }
    for (let x = 17; x <= 39; x++) { put(x, 9, WH[1]); put(x, 10, WH[0]); }
    // כובע מוטה: צד אחד נמוך יותר
    for (let x = 17; x <= 21; x++) put(x, 11, WH[0]);
    // כתמי שמן על הכובע
    stain(23, 4, 2, 1.4, STAIN[0]); stain(33, 6, 1.4, 1.2, STAIN[1]);

    // ---------- קו מתאר חיצוני ----------
    const mask = buf.map(function (v) { return v ? 1 : 0; });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (mask[y * W + x]) continue;
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + d[0], yy = y + d[1];
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && mask[yy * W + xx]) { buf[y * W + x] = DK; break; }
      }
    }
    // קו מתאר בין הראש לכובע ובין הצוואר לסינר
    for (let x = 17; x <= 39; x++) if (at(x, 11) && at(x, 11) !== DK) put(x, 11, [120, 112, 94]);
    for (let x = 17; x <= 38; x++) put(x, 37, [120, 114, 86]);

    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(W, H);
    buf.forEach(function (c, i) { if (!c) return; img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255; });
    ctx.putImageData(img, 0, 0);
  }

  /* בנימין נהנה מהרדיו (אושר בסקיצה benny-music-sketch.html): עיניים עצומות כקשתות (^ ^), לחיים מורמות, וגבות רגועות פיקסל אחד גבוה יותר.
     מקבל את הקנבס של drawVendor ומחזיר קנבס חדש באותו גודל */
  function vendorBliss(base) {
    const W = base.width, H = base.height, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(base, 0, 0);
    const skin = g.getImageData(28, 13, 1, 1).data, sk = 'rgb(' + skin[0] + ',' + skin[1] + ',' + skin[2] + ')';
    const px = function (x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    [23, 33].forEach(function (cx) {
      g.fillStyle = sk; g.fillRect(cx - 3, 15, 7, 4);
      const D = 'rgb(40,24,16)';
      px(cx - 2, 17, D); px(cx - 1, 16, D); px(cx, 16, D); px(cx + 1, 16, D); px(cx + 2, 17, D);
      px(cx - 3, 18, 'rgb(180,114,68)'); px(cx + 3, 18, 'rgb(180,114,68)');
    });
    g.fillStyle = sk; g.fillRect(19, 11, 8, 4); g.fillRect(30, 11, 8, 4);
    const B = 'rgb(48,30,22)';
    for (let x = 19; x <= 26; x++) { px(x, x < 21 || x > 24 ? 12 : 11, B); px(x, x < 21 || x > 24 ? 13 : 12, B); }
    for (let x = 30; x <= 37; x++) { px(x, x < 32 || x > 35 ? 12 : 11, B); px(x, x < 32 || x > 35 ? 13 : 12, B); }
    return c;
  }

  /* ================= אייקוני המכתבים בתגליות (48×48) וכפתור הדום =================
     ארבעה אייקונים שמסלימים עם העלילה (אושרו בסקיצה): מכתב רגיל, טופס משרד הבריאות, מעטפה ממשלתית, ומכתב מקומט עם כתמי דם.
     איזה מסמך מקבל איזה אייקון: הדגל {icon=} ב-js/content/clicker/documents.js. */
  function sprite48(draw) {
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const g = c.getContext('2d');
    const rect = function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const px = function (x, y, col) { rect(x, y, 1, 1, col); };
    const poly = function (p, col) {                                               // מילוי מצולע לפי מרכז הפיקסל, בלי החלקה
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
        const X = x + 0.5, Y = y + 0.5; let inside = false;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
          const a = p[i], b = p[j];
          if ((a[1] > Y) !== (b[1] > Y) && X < (b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
        }
        if (inside) px(x, y, col);
      }
    };
    const line = function (x0, y0, x1, y1, col) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
      for (let i = 0; i <= n; i++) px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), col);
    };
    const disc = function (cx, cy, r, col) { for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) px(x, y, col); };
    draw({ rect: rect, px: px, poly: poly, line: line, disc: disc });
    const d = g.getImageData(0, 0, 48, 48).data;                                   // קו מתאר כהה סביב הכול
    const solid = function (x, y) { return x >= 0 && y >= 0 && x < 48 && y < 48 && d[(y * 48 + x) * 4 + 3] > 0; };
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) px(x, y, '#1b1208');
    return c.toDataURL();
  }
  // הצלב של משרד הבריאות, מוקטן ל-15×14 מהלוגו (assets/documents/health.png): שורה לכל שורת פיקסלים, צבע לכל פיקסל
  const CROSS = [
    ',,,,,198aae,198baf,198baf,188aaf,198aaf,,,,,',
    ',,,,,178aaf,198bb0,198cb1,188ab0,178ab0,,,,,',
    ',,,,,1689af,188aaf,188bb0,178ab0,168ab0,,,,,',
    ',,,,,1789af,188ab0,188bb1,178ab0,1689b0,,,,,',
    '19689f,18699f,186aa0,176ba1,147ca8,138bab,148dac,158ead,148ead,108ca9,048883,02857e,02857c,02827a,048179',
    '19689e,196a9f,186a9f,186ba0,1478a6,128ca9,138eab,138fac,128fac,0f8da5,02877f,01857c,02847b,01837a,028279',
    '18689e,19699f,196aa0,196ba1,1675a5,118ca9,138eab,138fac,1390ad,0d8c9c,02867d,02857b,02847b,02847a,028279',
    '17669c,18689e,196a9f,1a6ca1,1971a3,138aab,138dab,148fac,148faa,068987,02857c,02847b,02847b,02837a,028179',
    '17659c,18689d,18699f,1a6ca1,1b6fa4,177aa7,148bab,118ca6,088a8d,03877e,02847b,02837b,02847b,02837a,018179',
    '16649a,16669c,17689d,186b9f,176c9c,136a8f,0e7187,047877,037973,037c75,02827a,02817a,02827b,02827a,028179',
    ',,,,,036363,036261,026261,026260,026161,,,,,',
    ',,,,,036160,03605f,02605f,025f5e,025f5f,,,,,',
    ',,,,,035f5f,035f5d,025e5d,025d5d,025c5d,,,,,',
    ',,,,,035d5e,035c5c,025c5c,025b5c,02595b,,,,,',
  ];
  const LETTERS = {
    letter: function (a) {                                                         // מעטפה רגילה, מהגב
      const rect = a.rect, poly = a.poly, line = a.line;
      rect(4, 12, 40, 26, '#efe5c8');
      poly([[4, 38], [24, 23], [44, 38]], '#e2d5b2');
      line(4, 37, 20, 25, '#b7a77f'); line(43, 37, 27, 25, '#b7a77f');
      poly([[4, 12], [44, 12], [24, 29]], '#fbf5e1');
      line(4, 12, 23, 28, '#a89870'); line(43, 12, 24, 28, '#a89870');
      line(5, 14, 23, 29, '#d6c8a3'); line(42, 14, 24, 29, '#d6c8a3');
      rect(4, 37, 40, 1, '#cbbb93');
    },
    form: function (a) {                                                           // טופס משרד הבריאות בקטן: הצלב מהלוגו, קו בצבעי הצלב, שורות, חתימה וחותמת
      const rect = a.rect, px = a.px, line = a.line;
      const PAGE = '#f4f2e8', INK = '#132a4e', GREY = '#8d96a0', TEAL = '#08706e', BARS = ['#05605f', '#08857c', '#1593ad', '#1c6ba1'];
      rect(8, 2, 32, 44, PAGE); rect(37, 3, 3, 43, '#dcd9c9');
      CROSS.forEach(function (row, y) { row.split(',').forEach(function (c, x) { if (c) px(16 + x, 4 + y, '#' + c); }); });
      BARS.forEach(function (c, i) { rect(15 + i * 4, 20, i === 3 ? 6 : 4, 2, c); });
      rect(17, 24, 14, 1, INK);
      [[28, 0], [30, 3], [32, 1], [34, 9]].forEach(function (r) { rect(11 + r[1], r[0], 26 - r[1], 1, GREY); });
      line(11, 41, 13, 39, INK); line(13, 39, 15, 42, INK); line(15, 42, 19, 40, INK);          // חתימה
      rect(21, 37, 11, 6, TEAL); rect(22, 38, 9, 4, PAGE); rect(23, 39, 2, 2, TEAL); rect(26, 39, 4, 1, TEAL); rect(26, 40, 3, 1, '#6aa9a5');          // חותמת
      BARS.forEach(function (c, i) { rect(11 + i * 3, 44, i === 3 ? 5 : 3, 1, c); });
    },
    gov: function (a) {                                                            // מעטפה ממשלתית: חומה, שרוך אדום, סמל וחותמת
      const rect = a.rect, poly = a.poly, line = a.line, disc = a.disc;
      rect(3, 10, 42, 31, '#c69457');
      rect(3, 38, 42, 3, '#a87b43'); rect(42, 10, 3, 31, '#b2844a');
      poly([[3, 10], [45, 10], [36, 22], [12, 22]], '#dcae72');
      line(3, 10, 12, 21, '#8a6234'); line(12, 21, 35, 21, '#8a6234'); line(35, 21, 44, 10, '#8a6234');
      line(13, 22, 35, 22, '#b2844a');
      line(24, 18, 22, 23, '#8f1a12'); line(22, 23, 26, 27, '#8f1a12'); line(26, 27, 24, 31, '#8f1a12'); line(24, 18, 27, 23, '#8f1a12'); line(27, 23, 21, 28, '#8f1a12');
      disc(24, 17, 3, '#8f1a12'); disc(24, 17, 1.5, '#d8432e'); disc(24, 30, 3, '#8f1a12'); disc(24, 30, 1.5, '#d8432e');
      disc(10, 32, 5, '#f2ead2'); disc(10, 32, 4, '#2f4d86'); rect(9, 29, 2, 7, '#f2ead2'); rect(7, 31, 6, 2, '#f2ead2');
      rect(30, 28, 12, 8, '#b3201a'); rect(31, 29, 10, 6, '#c69457'); rect(33, 31, 6, 1, '#b3201a'); rect(32, 33, 8, 1, '#b3201a');
    },
    blood: function (a) {                                                          // דף מקומט (פאות וקמטים) עם התזת דם, מריחה וטיפות
      const rect = a.rect, px = a.px, poly = a.poly, line = a.line, disc = a.disc;
      poly([[9, 6], [17, 4], [24, 7], [33, 3], [40, 9], [38, 17], [43, 25], [39, 32], [41, 42], [31, 39], [23, 44], [15, 40], [7, 42], [9, 33], [4, 25], [8, 17]], '#ddd0ae');
      poly([[9, 6], [17, 4], [24, 7], [18, 20], [8, 17]], '#f1e8cd');
      poly([[24, 7], [33, 3], [40, 9], [28, 19]], '#c4b48c');
      poly([[8, 17], [18, 20], [9, 33], [4, 25]], '#bfae85');
      poly([[18, 20], [28, 19], [23, 31], [9, 33]], '#ece2c4');
      poly([[28, 19], [38, 17], [43, 25], [31, 33]], '#e7dcbb');
      poly([[23, 31], [31, 33], [23, 44], [15, 40]], '#b9a77d');
      line(24, 7, 18, 20, '#9c8a60'); line(18, 20, 8, 17, '#a8976d'); line(18, 20, 23, 31, '#a8976d'); line(28, 19, 24, 7, '#a8976d'); line(28, 19, 38, 17, '#9c8a60');
      line(23, 31, 9, 33, '#9c8a60'); line(23, 31, 31, 33, '#a8976d'); line(31, 33, 28, 19, '#a8976d'); line(31, 33, 39, 32, '#9c8a60');
      [[13, 11, 8], [22, 13, 6], [12, 24, 6], [20, 25, 12], [13, 29, 8], [22, 17, 5]].forEach(function (r) { rect(r[0], r[1], r[2], 1, '#7f745a'); });
      poly([[27, 26], [30, 28], [33, 24], [34, 29], [40, 28], [37, 32], [41, 36], [35, 35], [34, 40], [31, 36], [26, 39], [28, 34], [23, 32], [28, 31]], '#8e100b');
      poly([[29, 29], [33, 28], [35, 32], [32, 35], [29, 33]], '#a81a12');
      rect(31, 37, 2, 6, '#8e100b'); px(31, 44, '#8e100b'); rect(36, 36, 1, 4, '#8e100b');
      line(9, 35, 17, 41, '#7c0e09'); line(10, 34, 19, 40, '#8e120c'); line(9, 38, 13, 41, '#7c0e09'); line(13, 34, 18, 37, '#a81a12');
      disc(35, 10, 1.8, '#8e120c'); rect(37, 12, 2, 1, '#8e120c'); px(32, 8, '#a81a12'); px(30, 13, '#a81a12'); px(39, 15, '#8e120c'); px(13, 15, '#8e120c'); disc(16, 16, 1, '#8e120c');
      px(39, 22, '#8e120c'); px(23, 22, '#a81a12'); px(25, 36, '#8e120c'); px(40, 40, '#8e120c'); px(24, 28, '#8e120c');
    },
  };
  const letterCache = {};
  function letterIcon(kind) { const k = LETTERS[kind] ? kind : 'letter'; return letterCache[k] || (letterCache[k] = sprite48(LETTERS[k])); }

  // כפתור הדום בשורה של מאור: 75×24, פיקסל אחד יותר בכל צד מכפתור הבורסה (73×22). מסגרת צהובה ארקיידית, גוף אדום, ו-DOOM באותיות פיקסלים
  let doomURL = '';
  function doomButton() {
    if (doomURL) return doomURL;
    const W = 75, H = 24, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), R = function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const box = function (i, col) { R(i + 2, i, W - 2 * i - 4, H - 2 * i, col); R(i, i + 2, W - 2 * i, H - 2 * i - 4, col); R(i + 1, i + 1, W - 2 * i - 2, H - 2 * i - 2, col); };       // פינות מדורגות
    box(0, '#ffc94a'); box(1, '#140202'); box(2, '#6d0904');
    R(3, 3, W - 6, H - 6, '#d8200f'); R(3, 3, W - 6, 6, '#f23d22'); R(3, 3, W - 6, 1, '#ff8a5c'); R(3, H - 7, W - 6, 4, '#a3120a');
    const D = ['111100', '110110', '110011', '110011', '110011', '110110', '111100'], O = ['011110', '110011', '110011', '110011', '110011', '110011', '011110'], M = ['1100011', '1110111', '1111111', '1101011', '1100011', '1100011', '1100011'];
    const s = 2, total = (6 + 1 + 6 + 1 + 6 + 1 + 7) * s, x0 = Math.floor((W - total) / 2), y0 = Math.floor((H - 7 * s) / 2);
    const word = function (dx, dy, col, top) {
      let x = x0;
      [D, O, O, M].forEach(function (glyph) {
        glyph.forEach(function (row, j) { for (let i = 0; i < row.length; i++) if (row[i] === '1') R(x + i * s + dx, y0 + j * s + dy, s, s, top && j < 2 ? top : col); });
        x += (glyph[0].length + 1) * s;
      });
    };
    [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]].forEach(function (o) { word(o[0], o[1], '#140202'); });
    word(0, 0, '#ffc94a', '#fff1b8');
    doomURL = c.toDataURL();
    return doomURL;
  }

  return { pixelFalafel: pixelFalafel, drawVendor: drawVendor, vendorBliss: vendorBliss, tintSprite: tintSprite, chipSprite: chipSprite, pepperSprite: pepperSprite, eggplantSprite: eggplantSprite, tierSprite: tierSprite, colorwaySprite: colorwaySprite, MATERIAL_COUNT: MATERIALS.length - 1, letterIcon: letterIcon, doomButton: doomButton };
})();
