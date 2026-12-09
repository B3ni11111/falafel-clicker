/* מאור מגוף שלישי: דגם תלת-ממדי קטן, בנוי לפי assets/buildings/kid_row_1.png (כובע כחול כהה, תלתלים, טי-שירט לבנה,
   ג'ינס רחב ונעליים לבנות; ילד, בלי נשק של חייל). כל תנוחה היא נקודות במרחב, והדגם מצויר מהן לשמונה זוויות, בסדר הזוויות
   של דום: 1 מולנו, 3 פונה שמאלה, 5 מהגב, 7 פונה ימינה. מלפנים מודבקים הפרצופים מגיליון הפרצופים של מאור.

   window.MAOR_MODEL.build(faces) מחזיר { תנוחה: { 1..8: canvas } }. התנוחות: stand, up (סכין מעל הראש), down (צלילה ודקירה),
   air (נופל), crouch (נוחת), half (קם).
   יחידות הדגם הן פיקסלים: y כלפי מעלה מהרצפה, z לכיוון שאליו הוא פונה, x אל הצד שלו. */
(function () {
  'use strict';
  const W = 80, H = 104, PX = 0.0134;                           // PX: כמה יחידות עולם שווה פיקסל

  /* שלושה גוונים לכל חומר: מואר, בסיס, צל. הצבעים לקוחים מהתמונה של מאור */
  const MAT = {
    skin: [[255, 168, 112], [240, 140, 88], [176, 94, 60]],
    hair: [[96, 62, 44], [62, 38, 28], [34, 18, 12]],
    cap: [[76, 78, 128], [48, 50, 90], [28, 28, 52]],
    shirt: [[250, 238, 230], [228, 214, 206], [180, 160, 158]],
    jeans: [[92, 80, 82], [62, 50, 52], [36, 28, 30]],
    shoe: [[255, 246, 240], [226, 212, 206], [150, 136, 132]],
    sole: [[150, 134, 128], [104, 90, 88], [60, 50, 50]],
    dark: [[40, 22, 16], [26, 12, 8], [16, 8, 6]],
    grip: [[84, 84, 96], [44, 44, 54], [20, 20, 28]],
    steel: [[252, 254, 255], [178, 190, 208], [104, 114, 136]],
  };

  /* התנוחות. כל יד: כתף, מרפק, כף. כל רגל: ירך, ברך, קרסול. הראשונה בכל זוג היא בצד x החיובי */
  const POSES = {
    stand: {
      hip: [0, 29, 0], chest: [0, 43, 0], head: [0, 55, 0.8], face: [0, 0],
      arms: [[[6.8, 44, 0], [9.6, 35.5, -0.6], [10.4, 27, 0.8]], [[-6.8, 44, 0], [-9.6, 35.5, -0.6], [-10.4, 27, 0.8]]],
      legs: [[[3.4, 27.5, 0], [4.4, 16, 0.4], [5.2, 4.6, 0]], [[-3.4, 27.5, 0], [-4.4, 16, 0.4], [-5.2, 4.6, 0]]],
    },
    up: {
      hip: [0, 29, 0], chest: [0, 43, -1.8], head: [0, 54.6, -1], face: [2, 2],
      arms: [[[6.8, 44, -1.8], [10.6, 55, -1], [2.2, 63.5, 1]], [[-6.8, 44, -1.8], [-10.6, 55, -1], [-2.2, 63.5, 1]]],
      legs: [[[3.4, 27.5, 0], [4.4, 21, 9.5], [4.8, 10.5, 5]], [[-3.4, 27.5, 0], [-4.4, 17.5, -3], [-5.2, 11, -12]]],
      knife: { at: [0, 63.8, 1.2], dir: [0, 0.84, -0.54] },
    },
    down: {
      hip: [0, 30, -6], chest: [0, 40, 4], head: [0, 50.5, 8.5], face: [5, 3],
      arms: [[[6.8, 41, 4.5], [8.6, 32.5, 11], [2.2, 29, 18.5]], [[-6.8, 41, 4.5], [-8.6, 32.5, 11], [-2.2, 29, 18.5]]],
      legs: [[[3.4, 29, -6.5], [4.8, 21, -11], [5.2, 23.5, -22]], [[-3.4, 29, -6.5], [-4.8, 18.5, -8], [-5.8, 15.5, -19]]],
      knife: { at: [0, 29, 19], dir: [0, -0.99, 0.14] },
    },
    ready: {                                                  // עומד אחרי הנחיתה: רגליים בפישוק, אחת קדימה, כתפיים פתוחות
      hip: [0, 28.4, 0], chest: [0, 42.4, 0.4], head: [0, 54.4, 1.2], face: [0, 0],
      arms: [[[7, 43.4, 0.2], [12.2, 35.4, -1.4], [13.4, 26.6, 1]], [[-7, 43.4, 0.2], [-11.4, 35, 0.6], [-11.6, 26.4, 3.4]]],
      legs: [[[3.6, 26.8, 0], [6.8, 15.8, 1.6], [8.8, 4.6, 2.6]], [[-3.6, 26.8, 0], [-7, 15.6, -1], [-9, 4.6, -3]]],
    },
    air: {
      hip: [0, 27, 0], chest: [0, 41, 1], head: [0, 53, 2.4], face: [2, 2],
      arms: [[[6.8, 42, 1], [15, 44, 0], [21, 51, 3]], [[-6.8, 42, 1], [-15, 44, 0], [-21, 51, 3]]],
      legs: [[[3.4, 26, 0], [6, 18, 7], [6.4, 9.5, 1]], [[-3.4, 26, 0], [-6, 16, 5], [-7, 7.5, -3]]],
    },
    crouch: {
      hip: [0, 13, -3], chest: [0, 23.5, 3.5], head: [0, 34, 7.5], face: [5, 2],
      arms: [[[7, 24.5, 3.5], [14, 25, -3], [20, 21, -8]], [[-7, 24.5, 3.5], [-10, 14.5, 10], [-8, 4, 13.5]]],
      legs: [[[3.6, 12, -3], [9, 15, 8], [9.4, 4.6, 2]], [[-3.6, 12, -3], [-7.5, 5.6, 6.5], [-8.4, 4.6, -6]]],
    },
    half: {
      hip: [0, 22, -2], chest: [0, 35, 2], head: [0, 46.6, 4], face: [0, 0],
      arms: [[[6.8, 36, 2], [10.4, 27, 2], [10, 19, 7]], [[-6.8, 36, 2], [-10.4, 27, 2], [-10, 19, 7]]],
      legs: [[[3.4, 21, -2], [6.2, 13.5, 5.5], [6.6, 4.6, 0]], [[-3.4, 21, -2], [-6.2, 13.5, 5.5], [-6.6, 4.6, 0]]],
    },
  };

  const add = function (p, x, y, z) { return [p[0] + x, p[1] + y, p[2] + z]; };
  const mix = function (a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

  /* מתנוחה לרשימת גופים: כל גוף הוא קפסולה (כדורים לאורך קטע), עם חומר, ואם צריך חתך בגובה */
  function parts(s, faceless) {
    const list = [], cap = function (a, b, ra, rb, m, lo, hi) { list.push({ a: a, b: b, ra: ra, rb: rb, m: m, lo: lo, hi: hi }); }, ball = function (p, r, m, lo, hi) { cap(p, p, r, r, m, lo, hi); };
    const h = s.head;
    s.legs.forEach(function (l) {
      cap(l[0], l[1], 3.9, 3.5, 'jeans'); cap(l[1], l[2], 3.5, 4.1, 'jeans'); ball(add(l[2], 0, -0.4, 0), 4.2, 'jeans', l[2][1] - 1.8);       // ג'ינס רחב: מתרחב מעל הנעל
      const a = add(l[2], 0, -1.9, -0.8), b = add(l[2], 0, -2.3, 4.6);
      cap(a, b, 2.8, 2.5, 'shoe', l[2][1] - 3.3); cap(a, b, 3, 2.7, 'sole', l[2][1] - 5, l[2][1] - 3.3);
    });
    cap(add(s.hip, -2.6, 0, 0), add(s.hip, 2.6, 0, 0), 4.1, 4.1, 'jeans');
    [-1, 0, 1].forEach(function (k) { cap(add(s.hip, k * 2.5, 2.6, 0), add(s.chest, k * 3.4, 0, 0), k ? 3.5 : 3.9, k ? 3.9 : 4.2, 'shirt'); });
    cap(add(s.chest, -6.1, 0.7, 0), add(s.chest, 6.1, 0.7, 0), 3.5, 3.5, 'shirt');
    [-1, 1].forEach(function (k) { cap(add(s.chest, k * 1.9, -1.5, 2.2), add(s.chest, k * 4.3, -0.9, 1.7), 3.3, 3.1, 'shirt'); });      // חזה: שני שרירים מתחת לחולצה, בלי לעבות את שאר הגוף
    cap(add(s.chest, 0, 3, 0), add(h, 0, -4.5, -0.6), 2.1, 2.1, 'skin');
    s.arms.forEach(function (m) {
      const top = add(m[0], m[0][0] > 0 ? 0.6 : -0.6, 0, 0), cut = mix(top, m[1], 0.62);
      cap(top, cut, 2.8, 2.55, 'shirt'); cap(cut, m[1], 2.15, 2.2, 'skin'); cap(m[1], m[2], 2.4, 2.05, 'skin'); ball(m[2], 2.35, 'skin');
    });
    /* הראש: עור, תלתלים מסביב ומאחור, וכובע עם מצחייה */
    const skull = list.length;
    ball(h, 6.1, 'skin');
    ball(add(h, 0, 1, -1.7), 6.3, 'hair', h[1] - 3.6);
    [[5.2, 0.2, -0.6, 2.4], [-5.2, 0.2, -0.6, 2.4], [4.6, -2.2, -2.8, 2.2], [-4.6, -2.2, -2.8, 2.2], [0, -2.6, -4.6, 2.8], [3.6, 3.4, 3.4, 1.8], [-1.6, 3.8, 4.6, 1.6], [-4.4, 2.8, 2.4, 1.7]].forEach(function (c) { ball(add(h, c[0], c[1], c[2]), c[3], 'hair'); });
    ball(add(h, 0, 3.2, -0.6), 6.1, 'cap', h[1] + 2.9);
    cap(add(h, 0, 3.6, 4), add(h, 0, 3.2, 8.2), 3, 2.3, 'cap', h[1] + 2.6, h[1] + 4.2);
    if (!faceless) {
      [-1, 1].forEach(function (k) { ball(add(h, k * 2.3, 0.3, 5.5), 0.95, 'dark'); });
      ball(add(h, 0, -1.3, 6), 1.1, 'skin'); cap(add(h, -1.3, -3.2, 5.2), add(h, 1.3, -3.2, 5.2), 0.55, 0.55, 'dark');
    }
    if (s.yaw) {                                                // ראש מסובב ביחס לגוף
      const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), spin = function (p) { const x = p[0] - h[0], z = p[2] - h[2]; return [h[0] + x * cs - z * sn, p[1], h[2] + x * sn + z * cs]; };
      for (let i = skull; i < list.length; i++) { list[i].a = spin(list[i].a); list[i].b = spin(list[i].b); }
    }
    if (s.knife) {
      const k = s.knife, d = k.dir, at = function (n) { return add(k.at, d[0] * n, d[1] * n, d[2] * n); };
      cap(at(-6), at(0.6), 1.5, 1.6, 'grip'); ball(at(-6.4), 1.8, 'steel'); cap(add(at(1.8), -3, 0, 0), add(at(1.8), 3, 0, 0), 0.95, 0.95, 'steel');
      cap(at(2.4), at(13), 1.9, 1.7, 'steel'); cap(at(13), at(20), 1.7, 0.3, 'steel');
    }
    return list;
  }

  /* תנוחה מזווית אחת: לכל פיקסל מחפשים את המשטח הקרוב ביותר, מצלילים בשלושה גוונים, ומוסיפים קו מתאר */
  function render(s, rot, faces) {
    const th = (rot - 1) * Math.PI / 4, cs = Math.cos(th), sn = Math.sin(th), front = rot === 1 || rot === 2 || rot === 8;
    const pasted = front && faces && faces.complete && faces.naturalWidth;
    const turn = function (p) { return [p[0] * cs - p[2] * sn, p[1], p[0] * sn + p[2] * cs]; };
    const depth = new Float32Array(W * H).fill(-1e9), mat = new Array(W * H), tone = new Uint8Array(W * H);
    const L = [-0.46, 0.62, 0.64];
    parts(s, pasted).forEach(function (o) {
      const a = turn(o.a), b = turn(o.b), len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(len / 0.5));
      for (let i = 0; i <= n; i++) {
        const k = i / n, cx = a[0] + (b[0] - a[0]) * k, cy = a[1] + (b[1] - a[1]) * k, cz = a[2] + (b[2] - a[2]) * k, r = o.ra + (o.rb - o.ra) * k;
        const x0 = Math.max(0, Math.floor(W / 2 + cx - r)), x1 = Math.min(W - 1, Math.ceil(W / 2 + cx + r)), y0 = Math.max(0, Math.floor(H - 2 - cy - r)), y1 = Math.min(H - 1, Math.ceil(H - 2 - cy + r));
        for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
          const dx = px + 0.5 - W / 2 - cx, dy = H - 2 - py - 0.5 - cy, q = r * r - dx * dx - dy * dy; if (q < 0) continue;
          const wy = cy + dy; if ((o.lo !== undefined && wy < o.lo) || (o.hi !== undefined && wy > o.hi)) continue;
          const dz = Math.sqrt(q), z = cz + dz, at = py * W + px; if (z <= depth[at]) continue;
          const l = (dx * L[0] + dy * L[1] + dz * L[2]) / (r || 1);
          depth[at] = z; mat[at] = o.m; tone[at] = l > 0.8 ? 0 : l > 0.3 ? 1 : 2;
        }
      }
    });
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    const put = function (at, col) { d[at * 4] = col[0]; d[at * 4 + 1] = col[1]; d[at * 4 + 2] = col[2]; d[at * 4 + 3] = 255; };
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const at = py * W + px, near = [px > 0 ? at - 1 : -1, px < W - 1 ? at + 1 : -1, py > 0 ? at - W : -1, py < H - 1 ? at + W : -1];
      if (!mat[at]) { if (near.some(function (n) { return n >= 0 && mat[n]; })) put(at, [8, 6, 8]); continue; }
      let t = tone[at];
      if (near.some(function (n) { return n >= 0 && mat[n] && depth[n] - depth[at] > 3.2; })) t = 2;       // מה שמאחורי יד או רגל מוצל, כדי שהן לא יתמזגו
      let col = MAT[mat[at]][t];
      if (mat[at] === 'jeans' && ((px * 5 + py * 3) % 11 === 0)) col = MAT.jeans[Math.min(2, t + 1)];     // קפלים בבד
      put(at, col);
    }
    g.putImageData(img, 0, 0);
    if (pasted) {                                               // הפרצוף עצמו, מהגיליון: כולל הכובע והתלתלים
      const p = turn(s.head), face = s.face, w = rot === 1 ? 17 : 15.5, sh = rot === 2 ? -1.8 : rot === 8 ? 1.8 : 0;
      g.imageSmoothingEnabled = false;
      g.drawImage(faces, [6, 70, 135, 199, 265, 328][face[0]], [3, 53, 101, 150, 198][face[1]], 49, 46, Math.round(W / 2 + p[0] + sh - w / 2), Math.round(H - 2 - p[1] - 9.2), Math.round(w), Math.round(w * 46 / 49));
    }
    return c;
  }

  function build(faces) {
    const out = {};
    Object.keys(POSES).forEach(function (name) { out[name] = {}; for (let rot = 1; rot <= 8; rot++) out[name][rot] = render(POSES[name], rot, faces); });
    return out;
  }

  /* תנוחה בין שתי תנוחות, לזווית אחת. k: כמה מ-from אל to. breath: 0..1 החזה והכתפיים עולים. head: סיבוב הראש ברדיאנים */
  function frame(o, rot, faces) {
    const a = POSES[o.from], b = POSES[o.to || o.from], k = o.k || 0, up = o.breath || 0;
    const lift = function (p, y, x) { return [p[0] + (x || 0), p[1] + y, p[2]]; };
    const limb = function (m, n) { return m.map(function (p, i) { return mix(p, n[i], k); }); };
    const s = {
      hip: mix(a.hip, b.hip, k), chest: lift(mix(a.chest, b.chest, k), up * 1.1), head: lift(mix(a.head, b.head, k), up * 0.9), face: (k < 0.5 ? a : b).face, yaw: o.head || 0,
      arms: a.arms.map(function (m, i) { const j = limb(m, b.arms[i]), out = j[0][0] > 0 ? 1 : -1; return [lift(j[0], up * 1.2, out * up * 0.3), lift(j[1], up * 0.6, out * up * 0.5), j[2]]; }),
      legs: a.legs.map(function (m, i) { return limb(m, b.legs[i]); }),
    };
    return render(s, rot, faces);
  }

  /* ---------- הידיים של מאור בגוף ראשון: אותו דגם (קפסולות בשלושה ממדים, אותם גווני עור), מצויר מהעיניים שלו ----------
     קפסולה: [ax, ay, az, bx, by, bz, ra, rb]. כאן x ימינה, y למטה, z אל הצופה, ביחידות של ציור הסכין (230 על 270).
     כל קבוצה מצוירת לחוד ומקבלת קו קצה כהה, כדי שהאצבעות לא יתמזגו. מצויר בחצי רזולוציה: פיקסל גס כמו בשאר הנשקים */
  const FLESH = [[255, 190, 146], [250, 164, 114], [236, 138, 88], [192, 106, 68], [148, 76, 50]], NAIL = [[255, 224, 208], [250, 200, 182], [236, 178, 160], [208, 146, 128], [170, 112, 96]];
  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function paint(caps, w, h, ramp5) {
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), depth = new Float32Array(hw * hh).fill(-1e9), lit = new Float32Array(hw * hh), has = new Uint8Array(hw * hh), L = [-0.5, 0.6, 0.62];
    caps.forEach(function (o) {
      const ax = o[0] / 2, ay = o[1] / 2, az = o[2] / 2, bx = o[3] / 2, by = o[4] / 2, bz = o[5] / 2, ra = o[6] / 2, rb = o[7] / 2, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.5));
      for (let i = 0; i <= n; i++) {
        const k = i / n, cx = ax + (bx - ax) * k, cy = ay + (by - ay) * k, cz = az + (bz - az) * k, r = ra + (rb - ra) * k;
        for (let py = Math.max(0, Math.floor(cy - r)); py <= Math.min(hh - 1, Math.ceil(cy + r)); py++) for (let px = Math.max(0, Math.floor(cx - r)); px <= Math.min(hw - 1, Math.ceil(cx + r)); px++) {
          const dx = px + 0.5 - cx, dy = py + 0.5 - cy, q = r * r - dx * dx - dy * dy; if (q < 0) continue;
          const dz = Math.sqrt(q), z = cz + dz, at = py * hw + px; if (z <= depth[at]) continue;
          depth[at] = z; has[at] = 1; lit[at] = (dx * L[0] - dy * L[1] + dz * L[2]) / (r || 1);
        }
      }
    });
    const small = document.createElement('canvas'); small.width = hw; small.height = hh;
    const sg = small.getContext('2d'), img = sg.createImageData(hw, hh), d = img.data;
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
      const at = y * hw + x; if (!has[at]) continue;
      const edge = (x > 0 && !has[at - 1]) || (x < hw - 1 && !has[at + 1]) || (y > 0 && !has[at - hw]) || (y < hh - 1 && !has[at + hw]);
      const t = Math.max(0, Math.min(3.999, (0.96 - lit[at]) * 3.9 + (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.8)), i = Math.floor(t + 0.5);
      const col = edge ? [104, 52, 34] : ramp5[Math.min(4, i)];
      d[at * 4] = col[0]; d[at * 4 + 1] = col[1]; d[at * 4 + 2] = col[2]; d[at * 4 + 3] = 255;
    }
    sg.putImageData(img, 0, 0);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, hw * 2, hh * 2);
    return c;
  }
  function compose(w, h, groups) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    groups.forEach(function (q) { if (!q) return; g.drawImage(Array.isArray(q) ? paint(q, w, h, FLESH) : q.nail ? paint(q.nail, w, h, NAIL) : q, 0, 0); });
    return c;
  }
  /* אגרוף שאוחז בידית שעומדת ב-x=100, מגובה 110 עד 172: כף ואמה מאחור, ארבע אצבעות מקדימה ואגודל על הגב. end: איפה נגמרת האמה */
  function grip(end, handle) {
    const mx = 136 + (end[0] - 136) * 0.58, my = 174 + (end[1] - 174) * 0.58;
    const back = [[136, 174, -8, mx, my, -4, 19, end[2]], [mx, my, -4, end[0], end[1], -2, end[2], end[2] * 0.94], [150, 196, -2, mx + 4, my - 4, 2, 15, end[2] - 6], [128, 160, -10, 138, 178, -8, 19, 20], [118, 124, -14, 134, 160, -10, 15, 19], [124, 138, -8, 140, 156, -6, 13, 15]];
    const fingers = [0, 1, 2, 3].map(function (i) {
      const y = 115 + i * 13, tip = i === 3 ? 94 : 88 - (i === 1 ? 2 : 0), r = i === 3 ? 6 : 7;
      return [[132, y + 5, 0, 116, y + 1, 12, r + 0.6, r], [116, y + 1, 12, 100, y, 15, r, r - 0.2], [100, y, 15, tip, y + 4, 6, r - 0.2, r - 1.4]];
    });
    const thumb = [[142, 146, 0, 132, 118, 12, 12, 9], [132, 118, 12, 120, 103, 12, 9, 7.4], [120, 103, 12, 108, 98, 8, 7.4, 6]];
    return [back, handle].concat(fingers.reverse(), [thumb, { nail: [[112, 98, 18, 107, 96.5, 17, 3.2, 2.8]] }]);
  }
  function knifeHand(blade) { return compose(230, 270, grip([224, 292, 31], blade)); }
  let fistImg = null;
  function fist() { return fistImg || (fistImg = compose(360, 440, grip([340, 446, 38], null))); }       // אגרוף עם אמה ארוכה, שתצא מהמסך. נקודת האחיזה: (112, 140)
  /* הכף שמחזיקה את הכדור הקפוא (230 על 240, מרכז 110): מאחור כף ואמה, מקדימה אצבעות. open: אחרי הזריקה */
  function ballHand(open) {
    const arm = [[118, 130, -10, 170, 198, -6, 20, 31], [170, 198, -6, 214, 256, -4, 31, 30], [132, 158, -4, 168, 190, 2, 16, 25], [110, 112, -12, 120, 134, -10, 27, 22], [98, 96, -16, 126, 100, -16, 20, 20]];
    if (open) {
      const up = [0, 1, 2, 3].map(function (i) { const x = 87 + i * 14, top = 46 + Math.abs(i - 1.4) * 7; return [[x + 5, 104, -10, x + 1, 74, -6, 8, 7], [x + 1, 74, -6, x - 2, top, -6, 7, 5.6]]; });
      return { back: compose(230, 240, up.concat([arm, [[132, 118, -4, 152, 96, 6, 13, 9], [152, 96, 6, 162, 78, 6, 9, 6.4]]])), front: compose(230, 240, []) };
    }
    const fingers = [0, 1, 2, 3].map(function (i) { const y = 70 + i * 11.5, tip = i === 3 ? 94 : 86; return [[138, y + 6, 0, 122, y + 1, 14, 7.4, 6.6], [122, y + 1, 14, 104, y, 17, 6.6, 6.2], [104, y, 17, tip, y - 2, 8, 6.2, 5]]; });
    const thumb = [[84, 104, 2, 76, 84, 12, 12, 9], [76, 84, 12, 80, 66, 8, 9, 6.4]];
    return { back: compose(230, 240, [arm]), front: compose(230, 240, fingers.reverse().concat([thumb, { nail: [[79, 66, 15, 80, 63, 14, 3, 2.6]] }])) };
  }

  window.MAOR_MODEL = { W: W, H: H, PX: PX, build: build, frame: frame, knifeHand: knifeHand, ballHand: ballHand, fist: fist };
})();
