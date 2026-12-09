/* ============================================================
   doom-grip.js: הסקוויזר הענק בגוף ראשון, בקרב הבוס. מוחזק מעל הראש, הפיה למטה ומעט קדימה, והתווית הפוכה.
   הידיים: פיקסל־ארט מהסרטון של בני (assets/doom/hands/squeeze.png): שלוש תנוחות (אוחזות, נסגרות, לוחצות), כל אחת בשתי שכבות:
   למעלה בגיליון מה שעובר מאחורי הבקבוק, למטה האגודלים והכפות שלפניו.
   הבקבוק: מחושב כאן פעם אחת, והתווית היא התווית החיה (המילים: boss.label). הצורה לפי תמונת בקבוק הלחיצה של בני.
   האור: לפי מה שמאחורי הידיים באותו רגע (כהה מול קירות כהים, אור חם מהלבה מלמטה).
   window.DOOM_GRIP: build(תווית), look(g) לפני שמציירים משהו על המסך, draw(g, תנוחה, dx, dy), mouth פי הפיה.
   ============================================================ */
(function () {
  'use strict';
  const CW = 480, CH = 408, X0 = -80, OY = 128;                    // תא: x במסך מ־80- עד 400, ושורות מסך מ־128- עד 280: כדי לשאת, לנער ולהפיל בלי לחשוף קצה
  const WIDE = 1.3, R = 62, JUNCTION = 34, NOSE = 2.3, END = 330;  // רוחב, גודל, גובה החיבור בין הפקק לגוף, אורך הפיה, ואיפה הבקבוק נגמר למעלה
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hash = function (x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* [גובה בתמונת הבקבוק (פי הפיה 117), חצי רוחב] */
  const PROFILE = [[117, 6.5], [135, 8], [136, 10.5], [140, 10.5], [141, 9], [161, 14], [162, 24], [174, 26], [175, 39], [180, 45], [189, 49], [190, 53], [220, 54], [221, 52], [224, 52], [229, 62], [515, 62]];
  const profile = function (y) { let n = 1; while (n < PROFILE.length - 1 && PROFILE[n][0] < y) n++; const a = PROFILE[n - 1], b = PROFILE[n]; return a[1] + (b[1] - a[1]) * clamp((y - a[0]) / (b[0] - a[0] || 1), 0, 1); };
  const corner = function (y, end) { const k = clamp((y - end + 7) / 7, 0, 1); return Math.sqrt(1 - 0.2 * k * k); };       // תחתית שטוחה: רק הפינה מעוגלת
  const half = function (y) { return profile(y) * corner(y, END); };
  const along = function (y) { return y >= 162 ? 222 - y : 60 + (162 - y) * NOSE; };

  /* התנוחות: press כמה הבקבוק נמעך; wl, wr: איפה האצבעות הנסגרות משאירות את שני צדי הבקבוק [שורת מסך, עמודה בתא] */
  const POSES = [
    { press: 0 },
    { press: 0.5, wl: [[-60, 90], [0, 185], [19, 180], [34, 183], [44, 176], [58, 124]], wr: [[-60, 400], [0, 296], [19, 297], [34, 296], [44, 304], [58, 364]] },
    { press: 1, wl: [[-60, 90], [0, 188], [19, 188], [36, 192], [46, 182], [62, 124]], wr: [[-60, 400], [0, 290], [19, 288], [36, 286], [46, 298], [62, 364]] },
  ];

  /* הבקבוק: משטח סיבוב בפרספקטיבה, עם מאגר עומק. tex: התווית (192×192) */
  function giant(tex, press) {
    const F = 200, PX = 160, PY = 100.8, s = R / F / 62, N = CW * CH;
    const A = [0, 0.66, 0.751], V = [0, -0.751, 0.66], Jy = (JUNCTION - PY) / F;
    const ll = Math.hypot(-0.5, 0.35, -0.8), LX = -0.5 / ll, LY = 0.35 / ll, LZ = -0.8 / ll;
    const z = new Float32Array(N).fill(1e9), body = new Uint8ClampedArray(N * 4);
    let p0 = 0, p1 = 0, p2 = 0;
    function put(nx, ny, nz, r, g, b, gloss) {
      if (p2 < 0.2) return; const x = Math.floor(PX + p0 / p2 * F - X0), y = Math.floor((PY + p1 / p2 * F) / 1.2) + OY; if (x < 0 || y < 0 || x >= CW || y >= CH) return;
      const i = y * CW + x; if (p2 >= z[i]) return; const away = (nx * p0 + ny * p1 + nz * p2) / Math.hypot(p0, p1, p2); if (away > 0.25) return; z[i] = p2;       // הצד שפונה מאיתנו לא מצויר: הוא היה מציץ דרך חורי דגימה
      const d = Math.max(0, nx * LX + ny * LY + nz * LZ), face = Math.max(0, -away);
      let sh = 0.56 + 0.5 * d - 0.26 * (1 - face) * (1 - face) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.085; sh = Math.round(sh * 11) / 11;
      const shine = Math.pow(d, 22) * 120 * gloss, warm = Math.max(0, ny) * 34, o = i * 4;              // הלבה שמתחת מאירה את הצד התחתון
      body[o] = r * sh + shine + warm; body[o + 1] = g * sh + shine + warm * 0.35; body[o + 2] = b * sh + shine; body[o + 3] = 255;
    }
    function point(y, th, rm) {
      const q = press * Math.exp(-Math.pow((y - 268) / 42, 2)), r = half(y) * s * rm * WIDE, ru = r * (1 - 0.24 * q), rv = r * (1 + 0.08 * q), t = along(y) * s, sn = Math.sin(th), cs = Math.cos(th);
      p0 = sn * ru; p1 = Jy + A[1] * t + V[1] * cs * rv; p2 = 1 + A[2] * t + V[2] * cs * rv;
    }
    for (let y = 117; y <= END; y += 0.3) {
      const slope = clamp((half(y + 1.2) - half(y - 1.2)) / 2.4, -1.4, 1.4);                            // למדרגות המעוגלות של הפקק
      for (let th = -Math.PI; th < Math.PI; th += 1 / 190) {
        const sn = Math.sin(th), cs = Math.cos(th), ph = Math.atan2(-sn, -cs);                           // זווית מהצד שרואים
        let nx = sn, ny = V[1] * cs + A[1] * slope, nz = V[2] * cs + A[2] * slope; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        let r, g, b, gl = 1;
        if (y < 221) {                                                                                  // פיה ופקק: פלסטיק חלבי
          r = y < 161 ? 222 : 232; g = y < 161 ? 230 : 234; b = y < 161 ? 206 : 224;
          if (y < 161 && Math.abs(ph) < 0.5) { r = 196; g = 218; b = 160; }                              // הטחינה נראית דרך הפיה
          if (y > 191 && y < 219 && ((th * 15 + 100) | 0) % 2) { r = 204; g = 208; b = 196; }            // חריצי ההברגה
          if ((y > 188 && y < 191.5) || (y > 218.5 && y < 221) || (y > 172.5 && y < 175.5)) { r = 160; g = 166; b = 150; }
        } else {                                                                                         // הגוף: פלסטיק חלבי מלא טחינה ירוקה
          const fleck = hash(Math.floor(th * 26), Math.floor(y / 3.4));
          if (fleck > 0.9) { r = 112; g = 150; b = 62; } else if (fleck > 0.78) { r = 150; g = 186; b = 94; } else { r = 176; g = 208; b = 118; }
          if (y < 227) { r = 214; g = 226; b = 190; }
          const u = 92 + ph * 47, v = 74 + (y - 229) / 46 * 70;                                          // התווית הפוכה עם הבקבוק: הראש שלה לכיוון הפיה
          if (u >= 47 && u < 137 && v >= 73 && v < 145) { const j = (Math.floor(v) * 192 + Math.floor(u)) * 4; r = tex[j]; g = tex[j + 1]; b = tex[j + 2]; gl = 0.45; }
          if (ph > 0.62 && ph < 0.7 && y > 232) { r += 55; g += 55; b += 55; }                           // הברק הארוך לאורך הפלסטיק
        }
        point(y, th, 1); put(nx, ny, nz, Math.min(255, r), Math.min(255, g), Math.min(255, b), gl);
      }
    }
    for (let rm = 0; rm <= 1; rm += 0.04) for (let th = 0; th < 6.29; th += 0.05) { point(117, th, rm); put(0, A[1], A[2], rm > 0.5 ? 226 : 120, rm > 0.5 ? 232 : 160, rm > 0.5 ? 214 : 70, 0); }      // פי הפיה
    return { body: body };
  }
  function heal(d) {                                                 // חורי דגימה של פיקסל בודד: ממלאים מהשכנים, שלא יקבלו קו כהה
    const src = new Uint8ClampedArray(d);
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) {
      const i = y * CW + x; if (src[i * 4 + 3]) continue; let n = 0, from = -1;
      for (const j of [i - 1, i + 1, i - CW, i + CW, i - CW - 1, i - CW + 1, i + CW - 1, i + CW + 1]) if (src[j * 4 + 3]) { n++; if (from < 0) from = j; }
      if (n >= 5) { d[i * 4] = src[from * 4]; d[i * 4 + 1] = src[from * 4 + 1]; d[i * 4 + 2] = src[from * 4 + 2]; d[i * 4 + 3] = 255; }
    }
    return d;
  }
  function straighten(d) {                                           // מה שמעל לראש התמונה קרוב מאוד לעין, ובפרספקטיבה מתרחב כמו דלי: מיישרים אותו בהדרגה, שיישאר גליל
    const src = new Uint8ClampedArray(d), mid = 160 - X0, top = OY - 2;
    for (let y = 0; y < top; y++) {
      const k = 1 - 0.27 * clamp((top - y) / 104, 0, 1);
      for (let x = 0; x < CW; x++) { const from = Math.round(mid + (x - mid) / k), o = (y * CW + x) * 4; if (from < 0 || from >= CW) { d[o + 3] = 0; continue; } const j = (y * CW + from) * 4; d[o] = src[j]; d[o + 1] = src[j + 1]; d[o + 2] = src[j + 2]; d[o + 3] = src[j + 3]; }
    }
    return d;
  }
  function flatBase(d) {                                             // התחתית של הבקבוק: שטוחה, עם פינות קצרות ושפה (רואים אותה רק כשהוא מורם או נופל)
    let top = 0; const has = function (y) { for (let x = 0; x < CW; x++) if (d[(y * CW + x) * 4 + 3]) return true; return false; };
    while (top < CH && !has(top)) top++;
    const y0 = top + 26; if (y0 >= CH) return d; let a = -1, b = -1; for (let x = 0; x < CW; x++) if (d[(y0 * CW + x) * 4 + 3]) { if (a < 0) a = x; b = x; }
    const mid = (a + b) / 2, w = (b - a) / 2 + 1;
    for (let x = 0; x < CW; x++) {
      const u = (x - mid) / w, au = Math.abs(u), c = clamp((au - 0.86) / 0.14, 0, 1), edge = Math.round(top + 5 * u * u + 11 * (1 - Math.sqrt(1 - c * c)));       // קשת רדודה מאוד, כי העין כמעט בגובה התחתית
      for (let y = top; y < y0; y++) {
        const o = (y * CW + x) * 4; if (au >= 1 || y < edge) { d[o + 3] = 0; continue; }
        if (!d[o + 3]) continue; const row = y - edge;
        if (row < 5) { const k = 0.55; d[o] += (226 - d[o]) * k; d[o + 1] += (232 - d[o + 1]) * k; d[o + 2] += (206 - d[o + 2]) * k; }      // שפת הפלסטיק
        else if (row >= 8 && row < 11) { d[o] *= 0.62; d[o + 1] *= 0.64; d[o + 2] *= 0.58; }                                            // החריץ שמעליה
        else if (row >= 11 && row < 13) { d[o] = Math.min(255, d[o] * 1.16); d[o + 1] = Math.min(255, d[o + 1] * 1.14); d[o + 2] = Math.min(255, d[o + 2] * 1.14); }
      }
    }
    return d;
  }
  /* אותו בקבוק, עומד על הרצפה (לפני שמרימים אותו, וכשהוא ריק): פיה למעלה, תווית ישרה, בסיס שטוח עם שפה. רואים אותו קצת מלמעלה */
  const SW = 184, SH = 304, SBOT = 420, SNOSE = 1.35, SLABEL = 282, SWIDE = 1.05;
  function standing(tex) {
    const s = (SH - 14) / ((162 - 117) * SNOSE + SBOT - 162), d = new Uint8ClampedArray(SW * SH * 4), cx = 100;
    const row = function (y) { return 5 + (y < 162 ? (y - 117) * SNOSE : (162 - 117) * SNOSE + y - 162) * s; };
    const rad = function (y) { return profile(y) * corner(y, SBOT) * s * SWIDE; };
    const ll = Math.hypot(-0.5, 0.45, 0.75), LX = -0.5 / ll, LY = 0.45 / ll, LZ = 0.75 / ll;
    function put(x, y, r, g, b, nx, ny, nz, gloss) {
      x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SW || y >= SH) return;
      const k = Math.max(0, nx * LX + ny * LY + nz * LZ);
      let sh = 0.55 + 0.55 * k - 0.24 * (1 - nz) * (1 - nz) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.085; sh = Math.round(sh * 11) / 11;
      const shine = Math.pow(k, 20) * 105 * gloss, o = (y * SW + x) * 4;
      d[o] = r * sh + shine; d[o + 1] = g * sh + shine; d[o + 2] = b * sh + shine; d[o + 3] = 255;
    }
    for (let y = 117; y <= SBOT; y += 0.3) {
      const r0 = rad(y), slope = clamp((profile(y - 1.2) - profile(y + 1.2)) / 2.4, -1.4, 1.4), nl = Math.hypot(1, slope);
      for (let th = -1.5708; th <= 1.5708; th += 1 / 150) {
        const sn = Math.sin(th), cs = Math.cos(th);
        let r, g, b, gl = 1;
        if (y < 221) {
          r = y < 161 ? 222 : 232; g = y < 161 ? 230 : 234; b = y < 161 ? 206 : 224;
          if (y < 161 && Math.abs(th) < 0.5) { r = 196; g = 218; b = 160; }
          if (y > 191 && y < 219 && ((th * 15 + 100) | 0) % 2) { r = 204; g = 208; b = 196; }
          if ((y > 188 && y < 191.5) || (y > 218.5 && y < 221) || (y > 172.5 && y < 175.5)) { r = 160; g = 166; b = 150; }
        } else {
          const fleck = hash(Math.floor(th * 26), Math.floor(y / 3.4));
          if (fleck > 0.9) { r = 112; g = 150; b = 62; } else if (fleck > 0.78) { r = 150; g = 186; b = 94; } else { r = 176; g = 208; b = 118; }
          if (y < 227) { r = 214; g = 226; b = 190; }
          const u = 92 + th * 47, v = 74 + (y - SLABEL) / 93 * 70;
          if (tex && u >= 47 && u < 137 && v >= 73 && v < 145) { const j = (Math.floor(v) * 192 + Math.floor(u)) * 4; r = tex[j]; g = tex[j + 1]; b = tex[j + 2]; gl = 0.3; }
          if (th < -0.74 && th > -0.82 && y > 232) { r += 55; g += 55; b += 55; }
          if (y > SBOT - 17) { const f = SBOT - y; if (f < 6) { r = 224; g = 230; b = 204; } else if (f < 9) { r = 108; g = 126; b = 78; } else if (f > 14) { r += 30; g += 30; b += 26; } }      // השפה בתחתית
        }
        put(cx + sn * r0, row(y) + cs * r0 * 0.1, Math.min(255, r), Math.min(255, g), Math.min(255, b), sn / nl, slope / nl, cs / nl, gl);
      }
    }
    for (let rm = 0; rm <= 1; rm += 0.05) for (let th = 0; th < 6.29; th += 0.05) put(cx + Math.sin(th) * rad(117) * rm, row(117) + Math.cos(th) * rad(117) * rm * 0.3, rm > 0.55 ? 226 : 96, rm > 0.55 ? 232 : 132, rm > 0.55 ? 214 : 60, 0, 0.9, 0.4, 0);       // פי הפיה
    const out = new Uint8ClampedArray(d);
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      const i = y * SW + x; if (d[i * 4 + 3]) continue;
      if ((x > 0 && d[i * 4 - 1]) || (x < SW - 1 && d[i * 4 + 7]) || (y > 0 && d[(i - SW) * 4 + 3]) || (y < SH - 1 && d[(i + SW) * 4 + 3])) { out[i * 4] = 38; out[i * 4 + 1] = 40; out[i * 4 + 2] = 24; out[i * 4 + 3] = 255; }
    }
    let bottom = SH - 1; const filled = function (y) { for (let x = 0; x < SW; x++) if (out[(y * SW + x) * 4 + 3]) return true; return false; };
    while (bottom > 0 && !filled(bottom)) bottom--;
    return { d: out, w: SW, h: bottom + 1 };                          // נגמר בדיוק בתחתית: עומד על הרצפה ולא מרחף
  }
  function outline(d) {                                              // קו כהה אחד מסביב, כמו בשאר הציורים
    const out = new Uint8ClampedArray(d);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x; if (d[i * 4 + 3]) continue;
      if ((x > 0 && d[i * 4 - 1]) || (x < CW - 1 && d[i * 4 + 7]) || (y > 0 && d[(i - CW) * 4 + 3]) || (y < CH - 1 && d[(i + CW) * 4 + 3])) { out[i * 4] = 48; out[i * 4 + 1] = 42; out[i * 4 + 2] = 28; out[i * 4 + 3] = 255; }
    }
    return out;
  }
  function waist(body, pose) {                                       // איפה שהידיים נסגרות הבקבוק הרך נכנע: כל שורה שלו נמשכת פנימה בין שני הקצוות שהאצבעות משאירות
    if (!pose.wl) return body;
    const out = new Uint8ClampedArray(body.length), mid = 160 - X0;
    const at = function (pts, y) { let n = 1; while (n < pts.length - 1 && pts[n][0] < y) n++; const a = pts[n - 1], b = pts[n], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
    for (let y = 0; y < CH; y++) {
      let a = -1, b = -1; for (let x = 0; x < CW; x++) if (body[(y * CW + x) * 4 + 3]) { if (a < 0) a = x; b = x; }
      if (a < 0) continue;
      const L = Math.max(a, at(pose.wl, y - OY)), Rt = Math.min(b, at(pose.wr, y - OY));
      for (let x = Math.ceil(L); x <= Rt; x++) {
        const u = x < mid ? (x - mid) / (mid - L) : (x - mid) / (Rt - mid), v = Math.sign(u) * Math.pow(Math.abs(u), 1.12), sx = clamp(Math.round(v < 0 ? mid + v * (mid - a) : mid + v * (b - mid)), a, b);
        const i = (y * CW + x) * 4, j = (y * CW + sx) * 4, fold = Math.max(0, 1 - Math.min(x - L, Rt - x) / 7), k = 1 - 0.22 * fold * Math.min(1, (Math.max(0, L - a) + Math.max(0, b - Rt)) / 24);
        out[i] = body[j] * k; out[i + 1] = body[j + 1] * k; out[i + 2] = body[j + 2] * k; out[i + 3] = body[j + 3];
      }
      for (const x of [Math.ceil(L), Math.floor(Rt)]) { const i = (y * CW + x) * 4; out[i] = 48; out[i + 1] = 42; out[i + 2] = 28; out[i + 3] = 255; }
    }
    return out;
  }
  /* הרכבה: אצבעות מאחור, הבקבוק, והאגודלים והכפות מלפנים. עם צל הידיים על הפלסטיק וקו איפה שעור מונח עליו */
  function compose(tex, back, front, n) {
    const pose = POSES[n], g = giant(tex, pose.press), N = CW * CH;
    flatBase(straighten(heal(g.body)));
    const body = new Uint8ClampedArray(waist(outline(g.body), pose));
    const bk = new Uint8ClampedArray(back);
    const on = function (d, x, y) { return x >= 0 && y >= 0 && x < CW && y < CH && d[(y * CW + x) * 4 + 3] > 0; };
    const dim = function (d, i, k, kb) { d[i] *= k; d[i + 1] *= k; d[i + 2] *= kb || k; };
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = (y * CW + x) * 4, side = x + X0 < 160 ? -1 : 1;
      if (body[i + 3]) { let c = 0; [[3, 3], [6, 5], [4, 7], [2, 9]].forEach(function (o) { if (on(front, x + o[0] * side, y + o[1])) c++; }); if (c) dim(body, i, 1 - 0.12 * c, (1 - 0.12 * c) * 1.04); }
      if (bk[i + 3] && !body[i + 3]) { let c = 0; if (on(body, x - 2 * side, y)) c++; if (on(body, x - 4 * side, y)) c++; if (c) dim(bk, i, 1 - 0.09 * c); }        // האצבעות מתכהות כשהן נעלמות מאחוריו
    }
    const all = new Uint8ClampedArray(N * 4);
    [bk, body, front].forEach(function (l) { for (let i = 0; i < N * 4; i += 4) if (l[i + 3]) { all[i] = l[i]; all[i + 1] = l[i + 1]; all[i + 2] = l[i + 2]; all[i + 3] = 255; } });
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) {
      const i = (y * CW + x) * 4; if (!front[i + 3]) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (o) { return !on(front, x + o[0], y + o[1]) && on(body, x + o[0], y + o[1]); })) { all[i] = 58; all[i + 1] = 32; all[i + 2] = 20; }
    }
    const edge = new Float32Array(N);                                // הקצוות התחתונים תופסים את האור מלמטה, העליונים פונים ממנו
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      if (!on(all, x, y)) continue; let e = 0; if (!on(all, x, y + 2)) e = 1; else if (!on(all, x, y + 4)) e = 0.55; else if (!on(all, x, y + 7)) e = 0.25;
      if (!on(all, x, y - 3) && on(all, x, y + 7)) e = -0.4; edge[y * CW + x] = e;
    }
    return { d: all, edge: edge };
  }

  /* ---------- בדפדפן ---------- */
  const cells = [];
  let atlas = null, label = null, started = false;
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function work() {
    if (started || !atlas || !label) return; started = true;
    const a = canvas(atlas.naturalWidth, atlas.naturalHeight), ag = a.getContext('2d', { willReadFrequently: true }); ag.drawImage(atlas, 0, 0);
    const tex = label.getContext('2d').getImageData(0, 0, 192, 192).data;
    let n = 0;
    (function next() { cells[n] = compose(tex, ag.getImageData(n * CW, 0, CW, CH).data, ag.getImageData(n * CW, CH, CW, CH).data, n); if (++n < POSES.length) setTimeout(next, 30); })();       // תנוחה אחת בכל פעם, בלי להיתקע
  }
  function build(tex) {
    label = tex; if (atlas) { work(); return; }
    const m = new Image(); m.onload = function () { atlas = m; work(); }; m.src = 'assets/doom/hands/squeeze.png';
  }

  /* האור: רשת גסה של צבעי הסצנה, שמשתנה בעדינות כדי שהידיים לא ירצדו עם הלבה */
  const GW = 16, GH = 9, grid = new Float32Array(GW * GH * 3);
  let small = null, sg = null, seen = false;
  function look(g) {
    if (!small) { small = canvas(80, 42); sg = small.getContext('2d', { willReadFrequently: true }); }
    sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high'; sg.drawImage(g.canvas, 0, g.canvas.height - 200, 320, 168, 0, 0, 80, 42);
    const d = sg.getImageData(0, 0, 80, 42).data;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      let r = 0, gr = 0, b = 0, n = 0;
      for (let y = Math.floor((j * 168 / GH - 10) / 4); y < Math.floor(((j + 1) * 168 / GH + 10) / 4); y++) for (let x = Math.floor((i * 20 - 10) / 4); x < Math.floor((i * 20 + 30) / 4); x++) {
        if (x < 0 || x >= 80) continue; const k = (clamp(y, 5, 33) * 80 + x) * 4; r += d[k]; gr += d[k + 1]; b += d[k + 2]; n++;           // בלי פסי הקולנוע
      }
      const o = (j * GW + i) * 3, mix = seen ? 0.22 : 1;
      grid[o] += (r / n - grid[o]) * mix; grid[o + 1] += (gr / n - grid[o + 1]) * mix; grid[o + 2] += (b / n - grid[o + 2]) * mix;
    }
    seen = true;
  }
  const near = [0, 0, 0], under = [0, 0, 0];
  function sample(x, y, out) {
    const u = clamp(x / 20 - 0.5, 0, GW - 1.001), v = clamp(y / (168 / GH) - 0.5, 0, GH - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, p = (j * GW + i) * 3, q = p + GW * 3;
    for (let c = 0; c < 3; c++) out[c] = (grid[p + c] * (1 - a) + grid[p + 3 + c] * a) * (1 - b) + (grid[q + c] * (1 - a) + grid[q + 3 + c] * a) * b;
  }
  const M = 40, OW = 320 + M * 2, OH = 168 + M * 2;
  let out = null, og = null, im = null;
  /* תנוחה n במקום האפוי שלה, מוזזת ב־dx,dy פיקסלים של המסך, ומוארת לפי מה שמאחוריה */
  function draw(g, n, dx, dy) {
    const cell = cells[n]; if (!cell) return false;
    if (!out) { out = canvas(OW, OH); og = out.getContext('2d'); im = og.createImageData(OW, OH); }
    dx = Math.round(dx || 0); dy = Math.round(dy || 0);
    const src = cell.d, edge = cell.edge, dst = im.data; dst.fill(0);
    for (let oy = 0; oy < OH; oy++) {
      const y = oy - M, row = y - dy + OY; if (row < 0 || row >= CH) continue;
      for (let ox = 0; ox < OW; ox++) {
        const x = ox - M, col = x - dx - X0; if (col < 0 || col >= CW) continue;
        const i = row * CW + col, k = i * 4; if (!src[k + 3]) continue;
        sample(x, y, near); sample(x, y + 34, under);
        const L = (0.3 * near[0] + 0.59 * near[1] + 0.11 * near[2]) / 255, dith = BAYER[(row & 3) * 4 + (col & 3)] / 16 - 0.47;
        let m = 0.34 + 0.9 * Math.min(0.62, L) + 0.3 * Math.max(0, (y - 24) / 144) - 0.3 * Math.max(0, (56 - y) / 56) - 0.26 * Math.max(0, (Math.abs(x - 160) - 60) / 100);        // ליד התקרה ובצדדים: צל
        m = Math.round((m + dith * 0.07) * 14) / 14;
        const e = edge[i], rim = Math.max(0, e) * (0.25 + Math.max(0, (under[0] - under[2]) / 255)) * 100, f = m * (e < 0 ? 1 + e * 0.75 : 1), avg = Math.max(30, (near[0] + near[1] + near[2]) / 3), o = (oy * OW + ox) * 4;
        dst[o] = src[k] * f * (0.86 + 0.14 * Math.min(1.8, near[0] / avg)) + rim;
        dst[o + 1] = src[k + 1] * f * (0.86 + 0.14 * Math.min(1.8, near[1] / avg)) + rim * 0.5;
        dst[o + 2] = src[k + 2] * f * (0.86 + 0.14 * Math.min(1.8, near[2] / avg)) + rim * 0.08;
        dst[o + 3] = 255;
      }
    }
    og.putImageData(im, 0, 0); g.drawImage(out, -M, -M);
    return true;
  }
  function stand(tex) {                                              // tex: קנבס התווית. מחזיר קנבס של הבקבוק העומד
    const r = standing(tex ? tex.getContext('2d').getImageData(0, 0, 192, 192).data : null), c = canvas(r.w, r.h), g = c.getContext('2d'), im = g.createImageData(r.w, r.h);
    im.data.set(r.d.subarray(0, r.w * r.h * 4)); g.putImageData(im, 0, 0); return c;
  }
  window.DOOM_GRIP = { build: build, look: look, draw: draw, stand: stand, compose: compose, mouth: [160, 106], size: { w: CW, h: CH } };
})();
