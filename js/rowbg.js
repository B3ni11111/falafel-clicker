/* רקעי שורות הבניינים (העמודה האמצעית), מצוירים בפיקסלים בקנבס ונשמרים כמשתני CSS (--bg-<id>).
   כמעט כל המלבן הוא החומר עצמו; הקצוות (סרגל תחתון, קשת קערה) נושאים את הפרטים. ראו memory: feedback-building-backgrounds.
   כרגע: scoop (בלילה בקערה), tongs (מלא כדורי פלאפל), chipser (שמן עמוק במכונה). הבן של בעל הבית בכוונה בלי. */
(function () {
let W = 320; const H = 94, R = 10;       // W משתנה לפי רוחב השורה בפועל (כדי שהתמונה לא תימתח)
let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgb = (h) => h.match(/\w\w/g).map(x => parseInt(x, 16));
const hex = (a) => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const pa = rgb(a), pb = rgb(b); return hex(pa.map((v, i) => v + (pb[i] - v) * t)); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 0.001) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function rect(g, x0, y0, x1, y1, c) { g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
function disc(g, cx, cy, r, fn) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const u = (x + .5 - cx) / r, v = (y + .5 - cy) / r; if (u * u + v * v <= 1) px(g, x, y, fn(u, v)); } }

// ---- מסגרת ----
function depth(x, y) { const ax = Math.abs(x + .5 - W / 2), ay = Math.abs(y + .5 - H / 2), qx = ax - (W / 2 - R), qy = ay - (H / 2 - R);
  return -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R); }
function frameColor(x, y) { const d = depth(x, y), lit = (x + .5 - W / 2) / (W / 2) + (y + .5 - H / 2) / (H / 2) < 0, n = noise(x / 3, y / 3) * .12;
  if (d < 1) return lit ? '#fbfcff' : '#3f4552'; if (d < 2) return lit ? '#e2e6ee' : '#5b6171';
  if (d < 3) return mix(lit ? '#b9bfcb' : '#7d8392', '#ffffff', n); return mix(lit ? '#8e95a3' : '#656b7a', '#000000', n); }

// ---- כף פלאפל: בלילה כמעט על כל המלבן, ובתחתית קשת כסופה קטנה של הקערה ----
function sceneBowl(g) {
  const yb = (x) => H - 18 + 8 * (1 - Math.pow((x - W / 2) / (W / 2), 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const b = yb(x), u = (x - W / 2) / (W / 2);
    if (y < b - 1.5) {
      const sh = clamp(.66 - Math.abs(u) * .16 - clamp((y - H * .5) / H, 0, 1) * .5, 0, 1), ch = noise(x / 7, y / 6) * .4 + noise(x / 2.6, y / 2.6) * .3 + noise(x / 1.5, y / 9) * .2 + hash(x, y) * .1;
      px(g, x, y, mix('#6c7d33', '#e8e19c', clamp(sh + (ch - .5) * .75, 0, 1)));
    } else if (y < b - .2) px(g, x, y, '#ffffff');
    else {
      const t = clamp((y - b) / (H - b), 0, 1), streak = Math.abs(x - 70) < 4 ? 1 - Math.abs(x - 70) / 4 : Math.abs(x - 236) < 3 ? 1 - Math.abs(x - 236) / 3 : 0;
      px(g, x, y, mix(mix('#d6dae4', '#464c5b', Math.pow(t, .8)), '#ffffff', streak * .6 * (1 - t * .5)));
    }
  }
  for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * (H - 22); px(g, x, y, '#566a27'); px(g, x + 1, y, '#566a27'); px(g, x + 2, y + 1, '#6c7f33'); }   // סדקים כהים בין הגושים
  for (let i = 0; i < 520; i++) { const x = rnd() * W, y = rnd() * (H - 22), r = 1.1 + rnd() * 1.8;                         // גרגרי חומוס
    disc(g, x, y, r, (u, v) => mix('#d2c27f', '#f5efbf', clamp(.55 - u * .5 - v * .5, 0, 1))); px(g, x + r * .7, y + r * .7, '#8c8140'); }
  for (let i = 0; i < 420; i++) { const x = rnd() * W, y = rnd() * (H - 22); px(g, x, y, rnd() < .5 ? '#3d6a1d' : '#5c8e29'); if (rnd() < .4) px(g, x + 1, y, '#4f7d24'); if (rnd() < .2) px(g, x, y + 1, '#2f5516'); }   // עשבים
  for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * (H - 24); px(g, x, y, '#fffbd0'); px(g, x + 1, y, '#f6f0b8'); }          // נצנוצי לחות
}

// ---- מלקחיים: מלא כדורי הפלאפל הקיימים, בלי מסגרת ----
function sceneBalls(g, img) {
  rect(g, 0, 0, W, H, '#241509');
  const items = [];
  [[8, 0], [27, 17], [46, 4], [65, 20], [84, 9]].forEach(([cy, off]) => { for (let x = -20 + off; x < W + 20; x += 30 + Math.floor(rnd() * 4)) items.push([x + Math.floor(rnd() * 5), cy + Math.floor(rnd() * 5) - 2, 33 + Math.floor(rnd() * 4)]); });
  items.forEach(([x, y, d]) => {
    g.fillStyle = 'rgba(8,4,0,.6)'; g.beginPath(); g.ellipse(x + 2, y + d / 2 - 3, d / 2, d / 2.1, 0, 0, 6.283); g.fill();
    g.imageSmoothingEnabled = false; g.drawImage(img, x - d / 2, y - d / 2, d, d);
  });
}

// ---- שמן עמוק: רוב המלבן שמן; בסרגל תחתון דק פרטי מכונה ----
function seg(g, x, y, d, on) {  // ספרה של שבעה מקטעים, 6×10
  const S7 = { 1: [0, 1, 1, 0, 0, 0, 0], 8: [1, 1, 1, 1, 1, 1, 1], 0: [1, 1, 1, 1, 1, 1, 0] }, s = S7[d], lit = '#42ff6a', dim = '#103a1c';
  const r = [[1, 0, 5, 1], [5, 1, 6, 5], [5, 6, 6, 10], [1, 10, 5, 11], [0, 6, 1, 10], [0, 1, 1, 5], [1, 5, 5, 6]];
  r.forEach((q, i) => rect(g, x + q[0], y + q[1], x + q[2], y + q[3], s[i] ? lit : dim));
}
function sceneFryer(g) {
  const px0 = W - 64;                                                    // לוח הבקרה: פס צר בצד ימין של המלבן, וכל השאר שמן
  const oilAt = (x, y) => { const t = y / H, n = noise(x / 8, y / 5) * .5 + noise(x / 3, y / 2.2) * .3; return mix(mix('#6b3f0c', '#d99b22', Math.pow(t, .85)), '#f4bd4a', clamp((n - .45) * .5, 0, .35)); };
  for (let y = 0; y < H; y++) for (let x = 0; x < px0; x++) px(g, x, y, oilAt(x, y));
  for (let i = 0; i < Math.round(W * .22); i++) { const x = rnd() * px0, y = 4 + rnd() * (H - 8), w = 2 + Math.floor(rnd() * 4);         // חתיכות שרופות
    for (let k = 0; k < w; k++) { px(g, x + k, y + (rnd() < .4 ? 1 : 0), '#2a1505'); if (rnd() < .5) px(g, x + k, y - 1, '#5a3410'); } }
  for (let i = 0; i < Math.round(W * .85); i++) { const x = rnd() * px0, y = 3 + rnd() * (H - 5), r = rnd() < .8 ? 1.4 + rnd() * 1.3 : 3 + rnd() * 2.5;   // המון בועות קטנות, שקופות
    disc(g, x, y, r, (u, v) => { const e = Math.hypot(u, v), base = oilAt(x + u * r, y + v * r);
      if (e > .72) return mix(base, mix('#ffe9a0', '#b0701a', clamp((u + v) * .5 + .5, 0, 1) * .55), .55);
      return mix(base, '#f6cc66', clamp(.1 - u * .12 - v * .12, 0, .22)); });
    if (r > 1.9) px(g, x - r * .35, y - r * .35, '#fff4cf'); }
  for (let x = 0; x < px0; x++) { px(g, x, 0, '#f6c455'); if (rnd() < .7) px(g, x, 1, '#c98a1d'); }
  // לוח הבקרה
  rect(g, px0, 0, W, H, '#2d323e'); rect(g, px0, 0, px0 + 1, H, '#e4e8f0'); rect(g, px0 + 1, 0, px0 + 2, H, '#9ba1af'); rect(g, px0 + 2, 0, px0 + 3, H, '#1a1d25');
  for (let y = 0; y < H; y++) for (let x = px0 + 3; x < W; x++) px(g, x, y, mix('#323846', '#232832', y / H + (noise(x, y / 2) - .5) * .25));
  [[W - 48, '#38e060', '#c4ffd2'], [W - 32, '#ff4545', '#ffcfc8'], [W - 16, '#ffb52e', '#fff3bd']].forEach(([cx, c, hl]) => {     // נורות
    const cy = 12; disc(g, cx, cy, 7, (u, v) => mix('#2d323e', c, clamp(.38 - Math.hypot(u, v) * .38, 0, .32)));
    disc(g, cx, cy, 4.6, () => '#14171d'); disc(g, cx, cy, 3.7, (u, v) => mix(mix(c, '#000000', .45), mix(c, hl, .8), clamp(.62 - u * .5 - v * .5 - Math.hypot(u, v) * .2, 0, 1)));
    px(g, cx - 1.3, cy - 1.5, '#ffffff'); });
  rect(g, W - 58, 23, W - 6, 36, '#0a0c10'); rect(g, W - 57, 24, W - 7, 35, '#6b7282'); rect(g, W - 56, 25, W - 8, 34, '#06150b');       // תצוגה
  seg(g, W - 50, 24, 1, 1); seg(g, W - 37, 24, 8, 1); seg(g, W - 24, 24, 0, 1);
  const dx = W - 42, dy = 46; disc(g, dx, dy, 7.5, (u, v) => mix('#1d2028', '#f2f4f9', clamp(.55 - u * .45 - v * .45 - Math.hypot(u, v) * .15, 0, 1)));   // כפתור סיבוב
  disc(g, dx, dy, 5.4, (u, v) => mix('#4a505e', '#c8cdd8', clamp(.5 - u * .4 - v * .4, 0, 1)));
  for (let a = -2.4; a <= 2.4; a += .45) px(g, dx + Math.sin(a) * 10, dy - Math.cos(a) * 10 * .92, '#d6dae4');
  rect(g, dx - 1, dy - 5, dx + 1, dy, '#ffffff'); disc(g, dx, dy, 1.4, () => '#2a2e38');
  [W - 22, W - 12].forEach((x, i) => { rect(g, x - 3, 39, x + 4, 52, '#13161c'); rect(g, x - 2, 40, x + 3, 51, '#0b0d11');             // מתגים
    const ly = i ? 47 : 40; rect(g, x - 2, ly, x + 3, ly + 4, '#d5d9e3'); rect(g, x - 2, ly, x - 1, ly + 4, '#ffffff'); rect(g, x + 2, ly, x + 3, ly + 4, '#7d8392'); });
  for (let x = W - 58; x < W - 6; x += 5) { rect(g, x, 70, x + 2, 90, '#0f1218'); rect(g, x + 2, 70, x + 3, 90, '#6b7282'); }                   // אוורור (מתחת לכפתור הפלאפל הזהוב)
  [[px0 + 8, 6], [W - 8, 6], [px0 + 8, H - 7], [W - 8, H - 7]].forEach(([x, y]) => { disc(g, x, y, 2.6, (u, v) => mix('#4b5160', '#f2f4f9', clamp(.5 - u * .5 - v * .5, 0, 1))); rect(g, x - 1, y, x + 2, y + 1, '#2a2e38'); });
}

  const SCENES = { scoop: [sceneBowl, 1], tongs: [function (g) { sceneBalls(g, FALAFEL_IMG); }, 0], chipser: [sceneFryer, 1] };
  let FALAFEL_IMG = null;
  function make(id, w) {
    if (w) W = w;
    seed = 21;
    const cc = document.createElement('canvas'); cc.width = W; cc.height = H;
    const g = cc.getContext('2d'); SCENES[id][0](g);
    const data = g.getImageData(0, 0, W, H).data, out = document.createElement('canvas'); out.width = W; out.height = H;
    const q = out.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = depth(x, y); if (d <= 0) continue; const i = (y * W + x) * 4;
      q.fillStyle = SCENES[id][1] && d < 4 ? frameColor(x, y) : 'rgb(' + data[i] + ',' + data[i + 1] + ',' + data[i + 2] + ')';
      q.fillRect(x, y, 1, 1);
    }
    return out;
  }
  function rowWidth() {
    const r = document.querySelector('#view-stand .row'), st = document.getElementById('view-stand');
    const w = r ? r.offsetWidth : (st ? st.clientWidth : 0);
    return w > 40 ? Math.round(w * H / 96) : 0;                          // גובה השורה 96px, התמונה 94: אותו יחס, בלי מתיחה
  }
  let lastW = 0;
  function build(cb) {
    const img = new Image();
    img.onload = function () {
      FALAFEL_IMG = img;
      const w = rowWidth() || lastW || 320; lastW = w;
      Object.keys(SCENES).forEach(function (id) { if (!IMG_IDS[id]) document.documentElement.style.setProperty('--bg-' + id, 'url(' + make(id, w).toDataURL() + ')'); });
      if (cb) cb();
    };
    img.src = 'assets/falafel.png';
  }
  function refit() {                                                      // כשרוחב הבסטה משתנה: מציירים מחדש לפי הרוחב החדש
    const w = rowWidth(); if (!w || Math.abs(w - lastW) < 3 || !FALAFEL_IMG) return;
    lastW = w; Object.keys(SCENES).forEach(function (id) { if (!IMG_IDS[id]) document.documentElement.style.setProperty('--bg-' + id, 'url(' + make(id, w).toDataURL() + ')'); });
  }
  let rafId = 0;
  function scheduleRefit() { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(refit); }
  /* תמונות רקע מוכנות: כל קובץ assets/rows/row-<מספר הבניין לפי הסדר בחנות>.<png|jpg|jpeg|webp|gif> הופך לרקע של אותו בניין
     (מחליף את המצויר, או נותן רקע למי שלא היה לו). התמונה ממלאת את גובה השורה ביחס המקורי שלה, צמודה לימין, וחוזרת על עצמה לרוחב אם השורה רחבה ממנה (בלי מתיחה). בלי קובץ: הרקע הרגיל.
     רשימת הקבצים נקראת מהשרת (רשימת התיקייה), וחוזרת לבדוק שוב בכל פעם שחוזרים ללשונית, אז מספיק לגרור קובץ ולחזור למשחק. */
  const IMG_IDS = {}, EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
  function bldIds() { return (window.GAME && GAME.BUILDINGS) ? GAME.BUILDINGS.map(function (b) { return b.id; }) : Object.keys(SCENES); }
  function findFiles() {                                                  // מחזיר הבטחה למפה {מספר: שם קובץ}
    return fetch('assets/rows/', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }).then(function (html) {
      const found = {}; let m; const re = /href="([^"]*?row-(\d+)\.(png|jpe?g|webp|gif))"/gi;
      while ((m = re.exec(html))) found[+m[2]] = decodeURIComponent(m[1]).replace(/^.*\//, '');
      if (Object.keys(found).length || html) return found;
      return probeBlind();                                                // אין רשימת תיקייה (אירוח אחר): בודקים קובץ-קובץ
    });
  }
  function probeBlind() {
    const n = bldIds().length, found = {}, jobs = [];
    for (let i = 1; i <= n; i++) (function (i) {
      jobs.push(EXTS.reduce(function (p, ext) {
        return p.then(function (ok) { return ok ? ok : new Promise(function (res) { const im = new Image(); im.onload = function () { res('row-' + i + '.' + ext); }; im.onerror = function () { res(null); }; im.src = 'assets/rows/row-' + i + '.' + ext; }); });
      }, Promise.resolve(null)).then(function (f) { if (f) found[i] = f; }));
    })(i);
    return Promise.all(jobs).then(function () { return found; });
  }
  function applyImages() {
    const ids = bldIds(), stamp = Date.now();
    return findFiles().then(function (found) {
      let css = '';
      ids.forEach(function (id, idx) {
        const f = found[idx + 1], root = document.documentElement.style;
        if (f) {
          IMG_IDS[id] = true; root.setProperty('--bg-' + id, 'url("assets/rows/' + f + '?t=' + stamp + '")');
          css += '#center .row[data-id="' + id + '"] { background: var(--bg-' + id + ') right top / auto 100% repeat-x; border: 0; box-shadow: none; image-rendering: pixelated; }\n';
        } else if (IMG_IDS[id]) {                                          // הקובץ נמחק: חוזרים לרקע שמצויר בקוד (או בלי רקע)
          delete IMG_IDS[id]; root.removeProperty('--bg-' + id);
        }
      });
      let el = document.getElementById('rowbg-images');
      if (!el) { el = document.createElement('style'); el.id = 'rowbg-images'; document.head.appendChild(el); }
      el.textContent = css;
      lastW = 0; refit();                                                  // מציירים מחדש את הרקעים המצוירים שחזרו
    });
  }
  function probeImages() { applyImages(); }
  window.addEventListener('focus', probeImages);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) probeImages(); });
  window.ROWBG = { ids: Object.keys(SCENES), make: make, build: build, refit: scheduleRefit, images: IMG_IDS };
  build();
  probeImages();
  const st = document.getElementById('view-stand');
  if (st && window.ResizeObserver) new ResizeObserver(scheduleRefit).observe(st);
  window.addEventListener('resize', scheduleRefit);
})();
