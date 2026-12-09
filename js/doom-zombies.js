/* זומבים אנושיים (ניסיון, מופעל מההגדרות של דום): דמות האזרח של Freedoom (SSWV, רישיון BSD) צבועה מחדש למלצר, שליח ושף.
   לא מצויר כאן שום דבר חדש מלבד צבע: עור ירקרק, בגדים לפי התפקיד, הכובע של הדמות (שיער, קסדה של שליח, כובע שף), עיניים אדומות וכתמי דם.
   הציורים הישנים (המרובעים) נשארים ברירת המחדל עד שבני יאשר. */
window.DOOM_ZOMBIES = (function () {
  'use strict';
  const LOOKS = {
    walker: { skin: [146, 164, 122], shirt: [56, 52, 62], pants: [52, 50, 60], cap: [44, 32, 24] },              // מלצר: אפודה שחורה על חולצה לבנה
    runner: { skin: [168, 172, 116], shirt: [192, 50, 40], pants: [66, 62, 64], cap: [236, 196, 40] },           // שליח: חולצה אדומה וקסדה צהובה
    tank: { skin: [118, 144, 106], shirt: [228, 224, 208], pants: [76, 76, 88], cap: [240, 240, 234] },          // שף: מעיל וכובע לבנים
  };
  const BLOOD = [118, 16, 14], EYE = [255, 74, 42], W = 98, H = 72;
  const noise = function (x, y) { let n = (x | 0) * 374761393 + (y | 0) * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 1000) / 1000; };

  /* בפריימים של הנפילה הכובע עף הצידה: מוחקים כתם אדום קטן שמנותק מהגוף */
  function dropLoose(d, w, h) {
    const seen = new Uint8Array(w * h), parts = [];
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || d[s * 4 + 3] < 8) continue;
      const list = [s]; seen[s] = 1; let red = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i], x = p % w, y = (p / w) | 0;
        if (d[p * 4] > 40 && d[p * 4 + 1] < 90 && d[p * 4 + 2] < 60) red++;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const nx = x + ox, ny = y + oy, q = ny * w + nx; if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[q] && d[q * 4 + 3] >= 8) { seen[q] = 1; list.push(q); } }
      }
      parts.push({ list: list, red: red });
    }
    const body = parts.reduce(function (a, b) { return b.list.length > a.list.length ? b : a; }, { list: [] });
    parts.forEach(function (p) { if (p !== body && p.list.length < 120 && p.red > p.list.length * 0.4) p.list.forEach(function (i) { d[i * 4 + 3] = 0; }); });
  }

  const isSkin = function (r, g, b) { return r > 105 && r - g >= 34 && r - b >= 54 && b >= 34; };
  const isRed = function (r, g, b) { return r > 40 && g < 30 && b < 30; };
  /* איפה הפנים: השורה הראשונה מלמעלה עם כמה פיקסלים של עור, והאמצע שלהם */
  function face(d, w, h, left) {
    for (let y = 0; y < h; y++) {
      let n = 0; for (let dx = -9; dx <= 9; dx++) { const x = left + dx; if (x < 0 || x >= w) continue; const i = (y * w + x) * 4; if (d[i + 3] >= 8 && isSkin(d[i], d[i + 1], d[i + 2])) n++; }
      if (n < 4) continue;
      let sum = 0, m = 0; for (let yy = y; yy < y + 5; yy++) for (let dx = -9; dx <= 9; dx++) { const x = left + dx, i = (yy * w + x) * 4; if (x >= 0 && x < w && d[i + 3] >= 8 && isSkin(d[i], d[i + 1], d[i + 2])) { sum += dx; m++; } }
      return { top: y, cx: Math.round(sum / m) };
    }
    return null;
  }
  function pixels(img, H2) { const c = H2.canvasOf(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height); }

  function paint(img, meta, look, o, H2) {
    const w = img.width, h = img.height, c = H2.canvasOf(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const im = g.getImageData(0, 0, w, h), d = im.data;
    if (o.loose) dropLoose(d, w, h);
    const f = o.upright ? face(d, w, h, meta.left) : null;
    if (f && o.hat) {                                                                         // בתקיפה (פריימים בלי כובע): מניחים את הכובע של פריים ההליכה על הראש
      const s = pixels(o.hat.img, H2), sf = face(s.data, s.width, s.height, o.hat.meta.left);
      for (let y = 0; y < sf.top; y++) for (let x = 0; x < s.width; x++) {
        const i = (y * s.width + x) * 4; if (s.data[i + 3] < 8 || !isRed(s.data[i], s.data[i + 1], s.data[i + 2])) continue;
        const tx = meta.left + (x - o.hat.meta.left) + f.cx - sf.cx, ty = y + f.top - sf.top, j = (ty * w + tx) * 4; if (tx < 0 || tx >= w || ty < 0) continue;
        d[j] = s.data[i]; d[j + 1] = s.data[i + 1]; d[j + 2] = s.data[i + 2]; d[j + 3] = 255;
      }
    }
    const blobs = o.upright ? [[-5, 19, 3.4], [5, 14, 2.6], [1, 27, 2.4], [-6, 44, 2.8]] : [];                    // כתמי דם, ביחס לראש ולאמצע הגוף
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (d[i + 3] < 8) continue;
      const r = d[i], gr = d[i + 1], b = d[i + 2], avg = (r + gr + b) / 3, cx = x - meta.left;
      let col = null, k = 1, cloth = false;
      if (b > r + 40 && b > gr + 40) { col = look.shirt; k = Math.max(0.42, Math.min(1.12, avg / 128)); cloth = true; }                      // הז'קט
      else if (r > 150 && gr > 120 && b < 80) { col = look.shirt; k = 0.7; cloth = true; }                                                    // כותפות וכפתורים זהובים
      else if (f && y >= f.top - 4 && y <= f.top && Math.abs(cx) <= 10 && isRed(r, gr, b)) { col = look.cap; k = Math.max(0.45, Math.min(1.05, r / 170)); }           // הכובע
      else if (isSkin(r, gr, b)) { col = look.skin; k = Math.max(0.35, Math.min(1.12, r / 215)); }           // עור
      else if (r > gr && gr > b && r - b >= 22 && r - b <= 72 && r - gr < 34 && (!o.upright || y > h * 0.4)) { col = look.pants; k = Math.max(0.42, Math.min(1.2, avg / 108)); cloth = true; }
      else if (Math.abs(r - gr) < 14 && Math.abs(gr - b) < 14 && r > 128) { col = [r, gr, b - 18]; k = 0.86; cloth = true; }                  // חולצה לבנה, מלוכלכת
      if (f && y === f.top + 1 && Math.abs(Math.abs(cx - f.cx) - 2) < 0.5) { col = EYE; k = 1; cloth = false; }                      // שתי עיניים אדומות
      if (cloth) for (let n = 0; n < blobs.length; n++) { const dx = cx - blobs[n][0], dy = y - blobs[n][1]; if (Math.sqrt(dx * dx + dy * dy) + noise(x, y) * 1.6 < blobs[n][2]) { col = BLOOD; k = 0.75 + noise(y, x) * 0.5; } }
      if (!col) continue;
      let nr = col[0] * k, ng = col[1] * k, nb = col[2] * k;
      if (o.hurt) { nr += (255 - nr) * 0.45; ng += (255 - ng) * 0.45; nb += (255 - nb) * 0.45; }
      d[i] = Math.min(255, nr); d[i + 1] = Math.min(255, ng); d[i + 2] = Math.min(255, nb);
    }
    g.putImageData(im, 0, 0);
    const out = H2.canvasOf(W, H), og = out.getContext('2d'); og.drawImage(c, (W >> 1) - meta.left, H - 1 - h);        // כל הפריימים על קנבס אחד: רגליים בתחתית, מרכז באמצע
    return H2.dataOf(H2.outline(out, [18, 12, 12]));
  }

  function load(H2, done) {
    const dir = 'assets/doom/lab/';
    fetch(dir + 'lab.json').then(function (r) { return r.json(); }).then(function (m) {
      const mon = m.monsters.SSWV, name = function (l) { const f = mon.frames[l]; return (f['1'] || f['0'])[0]; };
      const img = {};
      return Promise.all('ABCDHIJKLM'.split('').map(function (l) {
        return new Promise(function (ok, bad) { const i = new Image(); i.onload = function () { img[l] = i; ok(); }; i.onerror = bad; i.src = dir + 'monsters/' + name(l) + '.png'; });
      })).then(function () {
        const sets = {};
        Object.keys(LOOKS).forEach(function (key) {
          const f = function (l, o) { return paint(img[l], mon.files[name(l)], LOOKS[key], o, H2); };
          const hat = { img: img.A, meta: mon.files[name('A')] };
          sets[key] = {
            walk: ['A', 'B', 'C', 'D'].map(function (l) { return f(l, { upright: true }); }),
            attack: [f('J', { upright: true, loose: true, hat: hat }), f('I', { upright: true, loose: true, hat: hat })],
            pain: f('H', { upright: true, hurt: true }),
            die: [f('H', { upright: true }), f('K', { loose: true }), f('L', { loose: true }), f('M', { loose: true })],
          };
        });
        done(sets);
      });
    }).catch(function (e) { console.warn('human zombies: ' + (e && e.message || 'assets missing')); });                // בלי הקבצים נשארים עם הזומבים המרובעים
  }
  return { load: load };
})();
