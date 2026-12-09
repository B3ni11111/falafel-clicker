/* אור צבעוני לקרב הבוס: אחרי שהתמונה מצוירת, כל פיקסל מקבל אור מהמקורות שסביבו (מסכים, פורטלים, יריות, פיצוצים, לבה).
   בלי צללים: לכל פיקסל יודעים את העומק (ld), מזה את המקום שלו בעולם, ומזה כמה אור מגיע אליו.
   מקור אור: add(x, y, z, רדיוס, אדום, ירוק, כחול). צבע 1 = חזק, אפשר גם יותר. */
(function () {
  'use strict';
  const MAX = 96;
  const L = []; let n = 0;                                    // המקורות של הפריים הנוכחי (ממחזרים את אותם אובייקטים)
  let N = 0, wx = null, wy = null, wz = null, lr = null, lg = null, lb = null;
  const AMB = [0.66, 0.68, 0.8];                               // אור הסביבה: מספיק כדי לראות את כל החדר, מעט כחלחל, כדי שהצבעים יבלטו
  const SPILL = 38;                                           // כמה צבע נוסף גם על משטחים כהים
  const KEEP = 0.5;                                           // lm 2: מואר כרגיל, אבל אף פעם לא כהה מחלק הזה של הצבע שלו (העיסה אחרי הפיצוץ)

  function alloc(size) { N = size; wx = new Float32Array(size); wy = new Float32Array(size); wz = new Float32Array(size); lr = new Float32Array(size); lg = new Float32Array(size); lb = new Float32Array(size); }
  function begin() { n = 0; }
  function add(x, y, z, r, cr, cg, cb) {
    if (n >= MAX || r <= 0 || cr + cg + cb < 0.04) return;
    const o = L[n] || (L[n] = {}); n++;
    o.x = x; o.y = y; o.z = z; o.r = r; o.cr = cr; o.cg = cg; o.cb = cb;
  }

  /* buf: התמונה. ld: עומק לכל פיקסל (לאורך המבט). lm: 1 = זוהר בעצמו, לא נוגעים. cam: כמו בציור. E: המנוע */
  function apply(buf, ld, lm, cam, E, amb, em) {
    const W = E.W, VH = E.VH + E.EX, SCALE = E.SCALE, camXs = E.camXs, HZ = cam.hz, size = W * VH, A = amb || AMB;
    if (N !== size) alloc(size);
    for (let y = 0; y < VH; y++) {
      const k = (HZ - y - 0.5) / SCALE;
      for (let x = 0, i = y * W; x < W; x++, i++) {
        const d = Math.min(60, ld[i]);
        wx[i] = cam.x + d * (cam.dx + cam.px * camXs[x]); wy[i] = cam.y + d * (cam.dy + cam.py * camXs[x]); wz[i] = cam.z + d * k;
      }
    }
    lr.fill(0); lg.fill(0); lb.fill(0);
    for (let li = 0; li < n; li++) {
      const o = L[li], ox = o.x - cam.x, oy = o.y - cam.y, f = ox * cam.dx + oy * cam.dy, s = -ox * cam.dy + oy * cam.dx, r = o.r;
      if (f + r <= 0.05) continue;                            // כולו מאחורי המצלמה
      let x0 = 0, x1 = W - 1, y0 = 0, y1 = VH - 1;
      if (f - r > 0.25) {                                     // כולו מקדימה: מחפשים רק במלבן שהוא יכול להגיע אליו
        const near = f - r, far = f + r;
        const sx = function (v, d) { return W / 2 * (1 + v / (E.PLANE * d)); }, sy = function (v, d) { return HZ - v * SCALE / d; };
        x0 = Math.max(0, Math.floor(Math.min(sx(s - r, near), sx(s - r, far)))); x1 = Math.min(W - 1, Math.ceil(Math.max(sx(s + r, near), sx(s + r, far))));
        const oz = o.z - cam.z;
        y0 = Math.max(0, Math.floor(Math.min(sy(oz + r, near), sy(oz + r, far)))); y1 = Math.min(VH - 1, Math.ceil(Math.max(sy(oz - r, near), sy(oz - r, far))));
        if (x1 < x0 || y1 < y0) continue;
      }
      const r2 = r * r, inv = 1 / r2, dmin = f - r, dmax = f + r;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0, i = y * W + x0; x <= x1; x++, i++) {
          const d = ld[i]; if (d < dmin || d > dmax) continue;
          const dx = wx[i] - o.x, dy = wy[i] - o.y, dz = wz[i] - o.z, q = dx * dx + dy * dy + dz * dz; if (q >= r2) continue;
          let k = 1 - q * inv; k *= k;
          lr[i] += k * o.cr; lg[i] += k * o.cg; lb[i] += k * o.cb;
        }
      }
    }
    const ar = A[0], ag = A[1], ab = A[2];
    for (let i = 0; i < size; i++) {
      if (lm[i] === 1) {                                      // זוהר בעצמו. אם האולם הוחשך (A[3]), גם המסכים והפסים נעמעמים
        if (em && em[i] && A[3] !== undefined) { const c = buf[i], k = A[3]; buf[i] = (0xff000000 | ((((c >>> 16) & 255) * k) << 16) | ((((c >>> 8) & 255) * k) << 8) | ((c & 255) * k)) >>> 0; }
        continue;
      }
      const c = buf[i], R = lr[i], G = lg[i], B = lb[i];
      let r = (c & 255) * (ar + R) + R * SPILL, g = ((c >>> 8) & 255) * (ag + G) + G * SPILL, b = ((c >>> 16) & 255) * (ab + B) + B * SPILL;
      if (lm[i] === 2) { const kr = (c & 255) * KEEP, kg = ((c >>> 8) & 255) * KEEP, kb = ((c >>> 16) & 255) * KEEP; if (r < kr) r = kr; if (g < kg) g = kg; if (b < kb) b = kb; }
      /* אור חזק מדי לא "נשרף" לצבע אחד: מעל הסף הוא נדחס */
      if (r > 200) r = 200 + (r - 200) * 0.34; if (g > 200) g = 200 + (g - 200) * 0.34; if (b > 200) b = 200 + (b - 200) * 0.34;
      buf[i] = (0xff000000 | ((b > 255 ? 248 : b & 0xf8) << 16) | ((g > 255 ? 248 : g & 0xf8) << 8) | (r > 255 ? 248 : r & 0xf8)) >>> 0;
    }
  }

  window.DOOM_LIGHT = { begin: begin, add: add, apply: apply, AMB: AMB, get count() { return n; } };
})();
