/* מטבח הנירוסטה מאחורי בנימין, וסוכת הפיצוציה האדומה במקום השלט.
   כל הציורים נגזרים מהתמונה של בני (assets/reference/clicker-panel-direction.webp), בלי לצייר מחדש אף אובייקט:
   הרקע מנוקה מהכדור הגדול, מבנימין ומהמונה (שהם שכבות חיות במשחק), והפריימים של מאור נחתכים מהתמונה:
   היד, האחיזה, הידית, הסל והכדורים שבו מסתובבים כגוש קשיח אחד סביב המרפק, והכדורים עולים ונעלמים בסל.
   חדשים (אין בתמונה): עשן הסיגריה, הג'וקים (קטנים ושחורים) ופריימי הטיפה הירוקה (הנקודה הירוקה שבתמונה, מאונימת).
   מיקום: מותאם לרוחב העמודה (scale = רוחב / 784), מעוגן לתחתית. ראו kitchen-sketch.html (הסקיצה המאושרת). */
window.PANELBG = (function () {
  const REFW = 784, REFH = 1362, STRIP_Y = 520, MAOR = { x: 0, y: 820, w: 284, h: 280 }, FRAME = { x: 0, y: 900, w: 300, h: 200 }, DRIP_BOX = { x: 660, y: 700, w: 40, h: 210 };
  const BAR_Y = 1186, FDUR = .3, FRAMES = 8, MARKS = { benny: 1285 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function mkc(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; return [c, x]; }
  const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
  const ref = new Image(); let ready = false, built = false;
  let B, BF, AW, frames = [], SMOKE = [], ROACH = [], DRIP = [];
  let els = null, s = 0, dpr = 1, lastKey = '';

  function build() {
    const W = REFW, H = REFH, [O, o] = mkc(W, H); o.drawImage(ref, 0, 0);
    const [Bc, b] = mkc(W, H); b.drawImage(ref, 0, 0); B = Bc;
    function fillRows(ctx, y0, y1, xl, xr, edgeFn) { const d = ctx.getImageData(0, y0, W, y1 - y0 + 1);
      for (let y = 0; y <= y1 - y0; y++) { const [a, c] = edgeFn(y + y0, xl, xr), L = [], R = []; for (let k = 0; k < 3; k++) { L[k] = d.data[(y * W + clamp(a - 2, 0, W - 1)) * 4 + k]; R[k] = d.data[(y * W + clamp(c + 2, 0, W - 1)) * 4 + k]; }
        for (let x = a; x <= c; x++) { const t = (x - a) / Math.max(1, c - a), n = (Math.random() - .5) * 6; for (let k = 0; k < 3; k++) d.data[(y * W + x) * 4 + k] = clamp(L[k] + (R[k] - L[k]) * t + n, 0, 255); } }
      ctx.putImageData(d, 0, y0); }
    const rectEdge = (y, xl, xr) => [xl, xr], circEdge = (cx, cy, r) => (y) => { const dy = y - cy, h = Math.sqrt(Math.max(0, r * r - dy * dy)); return [Math.round(cx - h) - 1, Math.round(cx + h) + 1]; };
    fillRows(b, 186, 370, 72, 714, rectEdge);                                                      // המונה (חי במשחק)
    fillRows(b, 380, 858, 0, 0, circEdge(392, 618, 240));                                           // הכדור הגדול (חי במשחק)
    (function ring() { const CX = 392, CY = 618, R = 240, WID = 30, d = b.getImageData(0, 0, W, H), od = o.getImageData(0, 0, W, H);        // השתקפות סביב הכדור: כשהוא מתכווץ הקצה נראה טבעי
      for (let y = CY - R; y <= CY + R; y++) for (let x = CX - R; x <= CX + R; x++) { const dx = x - CX, dy = y - CY, r = Math.hypot(dx, dy); if (r > R || r < R - WID) continue; const r2 = 2 * R - r + 1.5, sx = Math.round(CX + dx * r2 / r), sy = Math.round(CY + dy * r2 / r);
        if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue; if (sx > 70 && sx < 718 && sy > 186 && sy < 372) continue; if (sx > 148 && sx < 265 && sy > 836 && sy < 965) continue;
        const di = (y * W + x) * 4, si = (sy * W + sx) * 4; for (let k = 0; k < 3; k++) d.data[di + k] = od.data[si + k]; }
      b.putImageData(d, 0, 0); })();
    fillRows(b, 905, 1005, 283, 548, rectEdge); fillRows(b, 1006, 1192, 271, 548, rectEdge); fillRows(b, 1193, 1288, 278, 592, rectEdge);     // בנימין (חי במשחק), גם החזה שמאחורי השרוכית
    // הבר (שרוכית, מגשים, דלפק): שכבה קדמית. הזכוכית שקופה כדי שבנימין ייראה דרכה
    [BF] = mkc(W, H - BAR_Y); const bf = BF.getContext('2d'); bf.imageSmoothingEnabled = false; bf.drawImage(O, 0, BAR_Y, W, H - BAR_Y, 0, 0, W, H - BAR_Y);
    bf.clearRect(16, 1198 - BAR_Y, 752, 86); bf.fillStyle = 'rgba(205,230,250,.11)'; bf.fillRect(16, 1198 - BAR_Y, 752, 86); bf.fillStyle = 'rgba(255,255,255,.14)';
    [[70, 40], [150, 24], [470, 36], [560, 22], [690, 34]].forEach(([x, w]) => { bf.beginPath(); bf.moveTo(x + 30, 1198 - BAR_Y); bf.lineTo(x + 30 + w, 1198 - BAR_Y); bf.lineTo(x + w, 1284 - BAR_Y); bf.lineTo(x, 1284 - BAR_Y); bf.closePath(); bf.fill(); });
    // הסוכה האדומה: הטקסט נמחק (הטקסט החי הוא שם הדוכן)
    [AW] = mkc(W, 144); const aw = AW.getContext('2d'); aw.imageSmoothingEnabled = false; aw.drawImage(O, 0, 0, W, 144, 0, 0, W, 144); { const d = aw.getImageData(0, 0, W, 144); for (let y = 16; y <= 104; y++) { const xl = 222, xr = 562, L = [], R = []; for (let k = 0; k < 3; k++) { L[k] = d.data[(y * W + xl - 2) * 4 + k]; R[k] = d.data[(y * W + xr + 2) * 4 + k]; } for (let x = xl; x <= xr; x++) { const t = (x - xl) / (xr - xl); for (let k = 0; k < 3; k++) d.data[(y * W + x) * 4 + k] = clamp(L[k] + (R[k] - L[k]) * t + (Math.random() - .5) * 4, 0, 255); } } aw.putImageData(d, 0, 0); }
    // כדורים (חיתוך עגול), ניקוי המקום שלהם, וחיתוך הסל והידיים לפי קווי מתאר
    function cropBall(cx, cy, r) { const [c, x] = mkc(r * 2 + 4, r * 2 + 4); const d = o.getImageData(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4); for (let yy = 0; yy < d.height; yy++) for (let xx = 0; xx < d.width; xx++) { const a = clamp((r + .5 - Math.hypot(xx - (r + 2), yy - (r + 2))) / 1.5, 0, 1); d.data[(yy * d.width + xx) * 4 + 3] = Math.round(d.data[(yy * d.width + xx) * 4 + 3] * a); } x.putImageData(d, 0, 0); return c; }
    const BALLS = [cropBall(46, 961, 14), cropBall(76, 958, 14), cropBall(81, 989, 14)];
    function circ(ctx, cx, cy, r) { fillRows(ctx, cy - r, cy + r, 0, 0, (y) => { const h = Math.sqrt(Math.max(0, r * r - (y - cy) ** 2)); return [Math.round(cx - h) - 1, Math.round(cx + h) + 1]; }); }
    [[46, 961, 17], [76, 958, 17], [81, 989, 17], [53, 1011, 11], [82, 1013, 11], [112, 1011, 11]].forEach(([x, y, r]) => circ(b, x, y, r));
    b.putImageData(o.getImageData(694, 704, 12, 24), 676, 704);                                      // מנקים את הנקודה הירוקה הישנה (מאונימת מחדש)
    const BASKET = [[14, 1016], [150, 1016], [152, 1042], [196, 1038], [198, 1054], [152, 1050], [128, 1083], [40, 1083], [14, 1050]];
    const ARM = [[283, 1004], [262, 1006], [240, 1026], [214, 1033], [200, 1042], [198, 1056], [214, 1066], [238, 1062], [262, 1050], [283, 1044]];
    const LEFT = [[124, 1014], [176, 1002], [188, 1020], [186, 1056], [150, 1060], [124, 1046]];
    const px = (d, x, y) => { const i = (clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)) * 4; return [d.data[i], d.data[i + 1], d.data[i + 2]]; };
    function fillPoly(pts, srcFn) { const d = b.getImageData(0, 0, W, H), [mc, mx] = mkc(W, H); mx.fillStyle = '#fff'; poly(mx, pts); mx.fill(); const md = mx.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (md.data[(y * W + x) * 4 + 3] > 128) { const c = srcFn(x, y, d), i = (y * W + x) * 4; d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; } b.putImageData(d, 0, 0); void mc; }
    function cutPoly(pts) { const [c, x] = mkc(W, H); x.save(); poly(x, pts); x.clip(); x.drawImage(O, 0, 0); x.restore(); return c; }
    const BASKET_IMG = cutPoly(BASKET), ARM_IMG = cutPoly(ARM);
    fillPoly(BASKET, (x, y, d) => { const t = clamp((y - 1010) / 82, 0, 1), a = px(d, x, 1010), c = px(d, x, 1092); return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t]; });
    fillPoly(ARM, (x, y, d) => px(d, x, y + 54));
    fillPoly(LEFT, (x, y, d) => { const t = clamp((y - 1010) / 46, 0, 1), a = px(d, x, 994), c = px(d, x, 1062); return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t]; });      // היד השנייה בכיס
    // פריימים של מאור: גוש קשיח (יד, אחיזה, ידית, סל, כדורים) מסתובב סביב המרפק; כדורים באוויר נעלמים בסל
    const ANG = [0, 1.6, 3.2, 4.8, 3.2, 1.2, -1.2, -1.6], PIV = [279, 1022], PH = [0, .34, .67], HEIGHT = [78, 74, 46], BX = [46, 76, 81];
    frames = [];
    for (let fr = 0; fr < FRAMES; fr++) {
      const [c, x] = mkc(FRAME.w, FRAME.h), a = ANG[fr] * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), rot = (qx, qy) => [PIV[0] + (qx - PIV[0]) * cs - (qy - PIV[1]) * sn, PIV[1] + (qx - PIV[0]) * sn + (qy - PIV[1]) * cs];
      x.drawImage(B, FRAME.x, FRAME.y, FRAME.w, FRAME.h, 0, 0, FRAME.w, FRAME.h);
      x.save(); x.translate(PIV[0] - FRAME.x, PIV[1] - FRAME.y); x.rotate(a); x.translate(-(PIV[0] - FRAME.x), -(PIV[1] - FRAME.y)); x.drawImage(BASKET_IMG, -FRAME.x, -FRAME.y); x.drawImage(ARM_IMG, -FRAME.x, -FRAME.y); x.restore();
      for (let i = 0; i < 3; i++) { const p = ((fr / FRAMES) + PH[i]) % 1; if (p < .07 || p > .93) continue; const [sx0, sy0] = rot(BX[i], 1030), by = sy0 - HEIGHT[i] * Math.sin(p * Math.PI), bx = sx0 + Math.sin(p * 6.28 + i) * 3, sp = BALLS[i]; x.drawImage(sp, Math.round(bx - sp.width / 2 - FRAME.x), Math.round(by - sp.height / 2 - FRAME.y)); }
      frames.push(c);
    }
    // חדשים: עשן סיגריה (5), ג'וק שחור קטן (2), טפטוף ירוק (6)
    SMOKE = [0, 1, 2, 3, 4].map(i => { const [c, x] = mkc(40, 90); for (let y = 0; y < 86; y++) { const t = y / 86, xx = 20 + Math.sin(y * .13 + i * 1.25) * (3 + t * 9) + t * 6, a = (1 - t) * .8; for (let w = -2; w <= 2; w++) { x.fillStyle = 'rgba(232,232,232,' + (a * (Math.abs(w) < 1 ? 1 : Math.abs(w) < 2 ? .55 : .25)) + ')'; x.fillRect(Math.round(xx + w), 88 - y, 1, 1); } } return c; });
    ROACH = [0, 1].map(i => { const [c, x] = mkc(22, 10); x.fillStyle = '#050505'; for (let yy = -2; yy <= 2; yy++) for (let xx = -7; xx <= 7; xx++) if ((xx / 7) ** 2 + (yy / 2.5) ** 2 <= 1) x.fillRect(9 + xx, 5 + yy, 1, 1);
      x.fillRect(16, 4, 3, 2); const o2 = i ? 1 : -1; for (let j = 0; j < 3; j++) { x.fillRect(5 + j * 4 + o2 * (j % 2 ? -1 : 1), 7, 1, 3); x.fillRect(5 + j * 4 - o2 * (j % 2 ? -1 : 1), 0, 1, 3); } x.fillRect(19, 3, 3, 1); x.fillRect(19, 6, 3, 1); return c; });
    DRIP = [0, 1, 2, 3, 4, 5].map(i => { const [c, x] = mkc(20, 36); const ellp = (cx, cy, rx, ry) => { for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const u = xx / rx, v = yy / ry; if (u * u + v * v <= 1) { x.fillStyle = u + v < -.2 ? '#d7ff8a' : v > .4 ? '#3e9a1c' : '#6ee03a'; x.fillRect(cx + xx, cy + yy, 1, 1); } } };
      if (i < 3) { x.fillStyle = '#4fb82a'; x.fillRect(9, 0, 3, [3, 6, 10][i]); ellp(10, [5, 9, 14][i], [3, 4, 4][i], [3, 4, 5][i]); } else if (i < 5) ellp(10, 8 + (i - 3) * 10, 3, 5); else { ellp(10, 30, 8, 2); x.fillStyle = '#6ee03a'; x.fillRect(3, 27, 2, 2); x.fillRect(16, 28, 2, 2); } return c; });
    built = true;
  }

  // ---- אלמנטים בדף ----
  function mkEl(id, parent, before) { let c = document.getElementById(id); if (!c) { c = document.createElement('canvas'); c.id = id; c.className = 'pbg'; c.setAttribute('aria-hidden', 'true'); if (before) parent.insertBefore(c, before); else parent.appendChild(c); } return c; }
  function place(c, cssLeft, cssBottom, cssW, cssH) { const w = Math.max(1, Math.round(cssW)), h = Math.max(1, Math.round(cssH)); c.style.left = cssLeft + 'px'; c.style.bottom = cssBottom + 'px'; c.style.width = w + 'px'; c.style.height = h + 'px'; const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } c._k = 'x'; }
  function layout() {
    if (!built) return;
    const main = document.getElementById('main'); if (!main || !main.clientWidth) return;
    const ns = main.clientWidth / REFW; dpr = Math.min(window.devicePixelRatio || 1, 1.5); s = ns; main.style.setProperty('--ks', ns.toFixed(4));
    const rain = document.getElementById('rain'), zone = document.getElementById('vendorZone'), sign = document.getElementById('sign');
    els = els || {};
    els.back = mkEl('kitchenBack', main, rain); els.drip = mkEl('kDrip', main, rain); els.maor = mkEl('maorFront', main); els.bar = mkEl('barFront', zone); els.awn = sign ? mkEl('awning', sign, sign.firstChild) : null;
    // רקע המטבח: רצועה מתחתית הפאנל, עם דהייה רכה בקצה העליון
    const sh = (REFH - STRIP_Y) * ns; place(els.back, 0, 0, main.clientWidth, sh);
    const bx = els.back.getContext('2d'); bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high'; bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, els.back.width, els.back.height); bx.globalCompositeOperation = 'source-over'; bx.drawImage(B, 0, STRIP_Y, REFW, REFH - STRIP_Y, 0, 0, els.back.width, els.back.height);
    bx.globalCompositeOperation = 'destination-in'; const g = bx.createLinearGradient(0, 0, 0, 70 * ns * dpr); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); bx.fillStyle = g; bx.fillRect(0, 0, els.back.width, els.back.height); bx.globalCompositeOperation = 'source-over';
    place(els.drip, DRIP_BOX.x * ns, (REFH - DRIP_BOX.y - DRIP_BOX.h) * ns, DRIP_BOX.w * ns, DRIP_BOX.h * ns);
    place(els.maor, 0, (REFH - MAOR.y - MAOR.h) * ns, MAOR.w * ns, MAOR.h * ns);
    place(els.bar, 0, 0, main.clientWidth, (REFH - BAR_Y) * ns); drawBar([]);
    if (els.awn) { const aw = els.awn, w = main.clientWidth, h = 144 * ns; aw.style.cssText = 'position:absolute;left:0;top:0;width:' + w + 'px;height:' + h + 'px;pointer-events:none;z-index:0'; const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (aw.width !== cw || aw.height !== ch) { aw.width = cw; aw.height = ch; } const ax = aw.getContext('2d'); ax.imageSmoothingEnabled = true; ax.imageSmoothingQuality = 'high'; ax.drawImage(AW, 0, 0, REFW, 144, 0, 0, cw, ch); }
    lastKey = '';
  }
  function drawBar(roaches) {
    const c = els && els.bar; if (!c) return; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.drawImage(BF, 0, 0, REFW, REFH - BAR_Y, 0, 0, c.width, c.height);
    const k = c.width / REFW; roaches.forEach(r => { x.save(); x.translate(r.x * k, (r.y - BAR_Y) * k); if (r.dir < 0) x.scale(-1, 1); x.drawImage(ROACH[Math.floor(r.age * (6 + r.sp / 18)) % 2], -11 * k, -5 * k, 22 * k, 10 * k); x.restore(); });
  }

  // ---- אנימציה (נקראת מלולאת המשחק, 30 פריימים בשנייה) ----
  const roaches = []; let nextRoach = 3, lastT = 0, hadRoach = false; const LANES = [1291, 1196], DX = 681, DY0 = 712, POTY = 902, DPER = 60;      // טפטוף: פעם בדקה
  function tick(t) {
    if (!built || !els || !els.maor || document.hidden) return; const dt = Math.min(.1, t - lastT || 1 / 30); lastT = t;
    // מאור + עשן (מצוירים רק כשמשתנה פריים)
    const fi = Math.floor(t / FDUR) % FRAMES, si = Math.floor(t * 2.4) % 5, key = fi + ':' + si;
    if (key !== lastKey) { lastKey = key; const c = els.maor, x = c.getContext('2d'), k = c.width / MAOR.w; x.imageSmoothingEnabled = true; x.clearRect(0, 0, c.width, c.height);
      x.save(); x.beginPath(); x.rect(0, (FRAME.y - MAOR.y) * k, MAOR.w * k, FRAME.h * k); x.clip(); x.drawImage(frames[fi], 0, (FRAME.y - MAOR.y) * k, FRAME.w * k, FRAME.h * k); x.restore();
      x.drawImage(SMOKE[si], (154 - MAOR.x) * k, (830 - MAOR.y) * k, 40 * k, 90 * k); }
    // טיפה ירוקה מהקולט, נוגעת בסיר ודועכת
    const dc = els.drip, dx = dc.getContext('2d'), kk = dc.width / DRIP_BOX.w, dp = (t + DPER - 6) % DPER; let dsig = 'none';
    if (dp < 10) dsig = 'g' + (dp < 4 ? 0 : dp < 8 ? 1 : 2); else if (dp < 11.4) dsig = 'f' + Math.round(dp * 30); else if (dp < 13.4) dsig = 's' + Math.round(dp * 10);
    if (dsig !== dc._sig) { dc._sig = dsig; dx.clearRect(0, 0, dc.width, dc.height); dx.imageSmoothingEnabled = true;
      const put = (img, ix, iy, a) => { dx.globalAlpha = a == null ? 1 : a; dx.drawImage(img, (ix - DRIP_BOX.x) * kk, (iy - DRIP_BOX.y) * kk, img.width * kk, img.height * kk); dx.globalAlpha = 1; };
      if (dp < 10) put(DRIP[dp < 4 ? 0 : dp < 8 ? 1 : 2], DX - 10, DY0 - 2); else if (dp < 11.4) { const q = (dp - 10) / 1.4, fy = DY0 + 12 + q * q * (POTY - DY0 - 30); put(DRIP[q < .5 ? 3 : 4], DX - 10, fy); } else if (dp < 13.4) put(DRIP[5], DX - 10, POTY - 30, 1 - (dp - 11.4) / 2); }
    // ג'וקים: הולכים ישר מצד לצד על הבר והשרוכית, כל אחד במהירות משלו, לפעמים שניים
    if (t > nextRoach) { const n = Math.random() < .3 ? 2 : 1; for (let i = 0; i < n; i++) { const dir = Math.random() < .5 ? 1 : -1; roaches.push({ x: dir > 0 ? -20 : REFW + 20, y: LANES[Math.floor(Math.random() * LANES.length)] + (Math.random() * 6 - 3), dir, sp: 35 + Math.random() * 110, age: 0 }); } nextRoach = t + 6 + Math.random() * 10; }
    for (let i = roaches.length - 1; i >= 0; i--) { const r = roaches[i]; r.age += dt; r.x += r.dir * r.sp * dt; if (r.x < -30 || r.x > REFW + 30) roaches.splice(i, 1); }
    if (roaches.length || hadRoach) { drawBar(roaches); hadRoach = roaches.length > 0; }
  }

  ref.onload = function () { build(); ready = true; layout(); };
  ref.src = 'assets/reference/clicker-panel-direction.webp';
  window.addEventListener('resize', function () { layout(); });
  if (window.ResizeObserver) { const m = document.getElementById('main'); if (m) new ResizeObserver(function () { layout(); }).observe(m); }
  return { layout: layout, tick: tick, get ks() { return s; }, MARKS: MARKS };
})();
