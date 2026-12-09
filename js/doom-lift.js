/* המעלית שבין השלבים, כמו המעלית של זירת הבוס (js/doom-chamber.js ו-js/doom-boss.js, שם היא נשארה כמו שהיא): תא אמיתי בתוך המפה,
   עם דלתות SPCDOOR3 שנפתחות לצדדים, קורה עם צג קומה, פנל אור בתקרה, פסי אור שרצים בזמן הנסיעה ואבק שנושר.
   משמשת את סוף העיר (יורדים), את תחילת המעבדה (מגיעים) ואת סוף המעבדה (יורדים אל הבוס). התמונה עוברת למבנה של קולנוע (פס שחור למעלה ולמטה).
   cabin(spec): בונה תא. spec = { x: מישור הדלת, back: הקיר שמולה, y0, y1, z: גובה הרצפה, h: גובה התא }.
   start(cab, mode, o): mode = 'arrive' (מגיעים: נסיעה, עצירה, הדלתות נפתחות והשליטה חוזרת) או 'leave' (יוצאים: מסתובבים אל הדלת, היא נסגרת, יורדים, מחשיך, ואז o.done).
   שום דבר לא מחכה ללחיצה. */
(function () {
  'use strict';
  const clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  const ease = function (v) { v = clamp(v); return v * v * (3 - 2 * v); };
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const DUST = [120, 112, 100];
  const RIDE = 4.9, OPEN = 5.7, OPENING = 1.35, ARRIVED = 7.1, RISING = 0.6;          // מגיעים (אותם זמנים כמו אצל הבוס)
  const SHUT = 1.2, CLOSED = 2.55, GO = 3.4, FADE = 5.0, GONE = 5.9;                  // יוצאים

  let cabs = [], cur = null, rise = null;

  /* ---------- התא ---------- */
  function cabin(spec) {
    const c = Object.assign({ door: 1, ride: 0, riding: false, up: false, floorNo: '' }, spec);
    c.s = c.back > c.x ? 1 : -1;                                            // לאיזה כיוון (ב-x) התא נמצא ביחס לדלת
    c.y = (c.y0 + c.y1) / 2; c.mid = c.x + (c.back - c.x) * 0.74;           // איפה עומדים בתוכו
    c.face = c.s > 0 ? Math.PI : 0;                                         // אל הדלת
    c.top = c.z + c.h; c.dh = c.h - 0.3; c.d0 = c.y0 + 0.52; c.d1 = c.y1 - 0.52;                 // רוחב הפתח כמו אצל הבוס
    return c;
  }
  /* מלבן שעומד: במישור x או y קבוע, ופונה ל-facing (+1 או -1) */
  const faceX = function (K, add, x, ya, yb, zt, zb, facing, tex, extra) { add(facing < 0 ? K.make([x, ya, zt], [0, yb - ya, 0], [0, 0, zb - zt], tex, extra) : K.make([x, yb, zt], [0, ya - yb, 0], [0, 0, zb - zt], tex, extra)); };
  const faceY = function (K, add, y, xa, xb, zt, zb, facing, tex, extra) { add(facing > 0 ? K.make([xa, y, zt], [xb - xa, 0, 0], [0, 0, zb - zt], tex, extra) : K.make([xb, y, zt], [xa - xb, 0, 0], [0, 0, zb - zt], tex, extra)); };
  /* החלקים שלא זזים. K = { add: מוסיף מלבן לעולם, make: יוצר מלבן, block: עיגול שחוסם הליכה } */
  function build(c, K) {
    const add = K.add, quad = function (o, u, v, tex, extra) { add(K.make(o, u, v, tex, extra)); };
    const s = c.s, x = c.x, y0 = c.y0, y1 = c.y1, z = c.z, top = c.top, zd = z + c.dh;
    const xa = Math.min(c.x, c.back), len = Math.abs(c.back - c.x), w = y1 - y0;
    cabs = cabs.filter(function (o) { return o.x !== c.x || o.y0 !== c.y0; }); cabs.push(c); c.K = K;
    quad([xa, y0, z + 0.004], [len, 0, 0], [0, w, 0], 'FCGRATE2', { gain: 1.1 });
    faceY(K, add, y0 + 0.012, xa, xa + len, top, z, 1, 'SHAWN2', { gain: 1.2 }); faceY(K, add, y1 - 0.012, xa, xa + len, top, z, -1, 'SHAWN2', { gain: 1.2 });
    faceX(K, add, c.back - s * 0.012, y0, y1, top, z, -s, 'METAL2', { gain: 1.4 });
    const lx = x + (c.back - x) * 0.5;
    quad([lx - 0.45, c.y + 0.2, top - 0.006], [0.9, 0, 0], [0, -0.4, 0], 'ELLIGHT', { full: true });
    /* חזית: קורה עם צג הקומה, ועמודים בצדדים. משני צדי הדלת */
    faceX(K, add, x - s * 0.07, y0, y1, top, zd, -s, 'SUPPORT2', { gain: 1.7 }); faceX(K, add, x + s * 0.07, y0, y1, top, zd, s, 'METAL2', { gain: 1.5 });
    const zi0 = zd + Math.min(0.27, top - zd - 0.02), zi1 = zd + 0.03;
    faceX(K, add, x - s * 0.09, c.y - 0.32, c.y + 0.32, zi0, zi1, -s, 'ELIND', { full: true }); faceX(K, add, x + s * 0.09, c.y - 0.32, c.y + 0.32, zi0, zi1, s, 'ELIND', { full: true });
    [[y0, c.d0], [c.d1, y1]].forEach(function (p) { faceX(K, add, x - s * 0.08, p[0], p[1], zd, z, -s, 'SUPPORT2', { gain: 1.8 }); faceX(K, add, x + s * 0.08, p[0], p[1], zd, z, s, 'SUPPORT2', { gain: 1.6 }); });
    faceY(K, add, c.d0, x - 0.08, x + 0.08, zd, z, 1, 'METAL2', { gain: 1.3 }); faceY(K, add, c.d1, x - 0.08, x + 0.08, zd, z, -1, 'METAL2', { gain: 1.3 });
    quad([x - 0.08, c.d1, zd], [0.16, 0, 0], [0, c.d0 - c.d1, 0], 'METAL2', { gain: 1.1 });
    K.block(x, y0 + 0.28, 0.28); K.block(x, y1 - 0.28, 0.28);                      // העמודים: אי אפשר לעבור דרכם
  }
  /* הדלתות ופסי האור: זזים, ולכן נבנים מחדש בכל תמונה */
  function quads() {
    const list = [], add = function (q) { list.push(q); };
    cabs.forEach(function (c) {
      const K = c.K, s = c.s, k = c.door, z = c.z, zd = z + c.dh, w = (c.d1 - c.d0) / 2;
      if (k < 0.995) {
        const left = w * (1 - k);
        [-1, 1].forEach(function (f) {                                       // שני הצדדים של הדלת: f לאן המלבן פונה
          const x = c.x + f * 0.025, gain = f === -s ? 1.5 : 1.35;
          const leaf = function (ya, yb, u0, u1) { faceX(K, add, x, ya, yb, zd, z, f, 'SPCDOOR3', { gain: gain, u0: f > 0 ? 1 - u1 : u0, u1: f > 0 ? 1 - u0 : u1 }); };
          leaf(c.d0, c.d0 + left, 0.5 * k, 0.5); leaf(c.d1 - left, c.d1, 0.5, 1 - 0.5 * k);
        });
      }
      if (c.riding) for (let i = 0; i < 3; i++) {                            // יורדים = הפסים עולים
        const m = (c.ride * 1.7 + i * 0.62) % 1.9, zz = c.up ? 1.55 - m : m - 0.35;
        if (zz <= 0.06 || zz >= c.dh) continue;
        faceX(K, add, c.x + s * 0.035, c.y - 0.022, c.y + 0.022, z + zz + 0.16, z + zz, s, 'ELLIGHT', { full: true });
        const xb = c.x + s * 0.5, xe = c.x + s * 0.16;
        faceY(K, add, c.y0 + 0.02, Math.min(xb, xe), Math.max(xb, xe), z + zz + 0.05, z + zz, 1, 'ELLIGHT', { full: true });
        faceY(K, add, c.y1 - 0.02, Math.min(xb, xe), Math.max(xb, xe), z + zz + 0.05, z + zz, -1, 'ELLIGHT', { full: true });
      }
    });
    return list;
  }

  /* ---------- הציורים הקטנים: פנל האור וצג הקומה ---------- */
  let TEX = null, E = null;
  function textures(engine, walls) {
    E = engine; TEX = walls;
    const c = E.canvasOf(8, 8), g = c.getContext('2d'); g.fillStyle = '#e8ffc8'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#b8e890'; g.fillRect(0, 6, 8, 2); TEX.ELLIGHT = E.dataOf(c);
    floorNo(cur ? cur.cab.floorNo : '');
  }
  function floorNo(s) {
    if (!E) return;
    const c = E.canvasOf(40, 14), g = c.getContext('2d'); g.fillStyle = '#0a0604'; g.fillRect(0, 0, 40, 14); g.fillStyle = '#3a1a08'; g.fillRect(1, 1, 38, 12);
    E.text3(g, s, 20 - (s.length * 4 - 1) / 2, 5, '#ffb030'); TEX.ELIND = E.dataOf(c);
  }
  function setFloor(c, s, sound) { if (c.floorNo === s) return; c.floorNo = s; floorNo(s); if (sound) E.sfx('tink', 0.35, 0.6); }

  /* ---------- מוזיקת מעלית: שירי הרדיו, חלשים ומעומעמים כאילו מרמקול קטן בתקרה. בעיקר "Falafel", לפעמים "פלאפל של בנימין" ---------- */
  const MUZAK = ['assets/songs/falafel.mp3', 'assets/songs/falafel.mp3', 'assets/songs/falafel-shel-binyamin.mp3'];
  let mz = null;
  function muzakStart() {
    if (mz || !E || (E.SET && E.SET.music === false)) return;
    try {
      const el = new Audio(MUZAK[(Math.random() * MUZAK.length) | 0]); el.loop = true; el.preload = 'auto';
      const ctx = new (window.AudioContext || window.webkitAudioContext)(), src = ctx.createMediaElementSource(el);
      const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 1100; lo.Q.value = 0.8;            // רמקול קטן ועמום
      const hi = ctx.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 260;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(hi); hi.connect(lo); lo.connect(gain); gain.connect(ctx.destination);
      mz = { el: el, ctx: ctx, gain: gain, want: 0.2 * (E.SET && E.SET.musicVol !== undefined ? E.SET.musicVol : 1) };
      el.addEventListener('loadedmetadata', function () { if (mz && mz.el === el && el.duration > 40) el.currentTime = rand(0, el.duration - 30); }, { once: true });
      const p = el.play(); if (p) p.catch(function () { /* בלי לחיצה הדפדפן לא מנגן: אז בלי מוזיקה */ });
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      gain.gain.setTargetAtTime(mz.want, ctx.currentTime, 0.6);
    } catch (e) { mz = null; }
  }
  function muzakStop(slow) {
    if (!mz) return; const m = mz; mz = null;
    try { m.gain.gain.setTargetAtTime(0, m.ctx.currentTime, slow ? 0.5 : 0.05); } catch (e) { /* */ }
    setTimeout(function () { try { m.el.pause(); m.el.src = ''; m.ctx.close(); } catch (e) { /* */ } }, slow ? 2200 : 300);
  }

  /* ---------- הסצנה ---------- */
  function place(c, x, y, a, z) { const P = E.P(); P.x = x; P.y = y; P.a = a; P.z = z; P.vz = 0; P.moving = 0; P.dip = 0; }
  /* מי שרודף נשאר בחוץ: אף אחד לא נכנס אל התא בזמן הסצנה, גם לא דרך דלת סגורה */
  function keepOut(c) {
    E.enemies().forEach(function (e) { if (e.type.prop || e.y < c.y0 - 0.3 || e.y > c.y1 + 0.3) return; if (c.s * (e.x - c.x) > -0.7 && Math.abs(e.x - c.x) < Math.abs(c.back - c.x) + 1) e.x = c.x - c.s * 0.7; });
  }
  /* o = { floors: רשימת קומות (מהראשונה לאחרונה), shake(v), done() } */
  function start(c, mode, o) {
    const P = E.P();
    cur = { cab: c, mode: mode, o: o, t: 0, said: {}, from: { x: P.x, y: P.y, a: P.a } }; rise = null;
    E.autoStop(); c.up = false; c.ride = 0;
    if (mode === 'arrive') { c.door = 0; c.riding = true; place(c, c.mid, c.y, c.face, c.z); } else c.door = 1;
    c.floorNo = ''; setFloor(c, o.floors[0]);
    document.body.classList.add('boss-cine'); muzakStart();
  }
  function stop() { muzakStop(false); cur = null; rise = null; cabs.forEach(function (c) { c.door = 1; c.riding = false; }); document.body.classList.remove('boss-cine'); }
  const once = function (k) { if (cur.said[k]) return false; cur.said[k] = true; return true; };
  function rumble(dt, c) {
    cur.o.shake(0.14);
    if (Math.random() < dt * 1.2) E.sfx(Math.random() < 0.5 ? 'creak' : 'metal', 0.28, rand(0.35, 0.6));
  }
  function update(dt) {
    if (rise !== null) { rise += dt; if (rise >= RISING) rise = null; }
    if (!cur) return;
    const c = cur.cab, o = cur.o, n = o.floors.length; cur.t += dt; const t = cur.t;
    keepOut(c);
    if (cur.mode === 'arrive') {
      if (once('go')) E.sfx('liftstart', 0.9, 0.6);
      c.ride = t; c.riding = t < RIDE;
      setFloor(c, t < RIDE ? o.floors[Math.min(Math.max(0, n - 2), Math.floor(t / RIDE * (n - 1)))] : o.floors[n - 1], true);
      place(c, c.mid, c.y, c.face, c.z + (c.riding ? Math.sin(t * 23) * 0.004 : 0));
      if (c.riding) {
        rumble(dt, c);
        if (Math.random() < dt * (1 + t)) { const list = E.particles(), xa = Math.min(c.x, c.back); for (let i = 0; i < 7; i++) list.push({ x: rand(xa + 0.3, xa + Math.abs(c.back - c.x) - 0.3), y: rand(c.y0 + 0.2, c.y1 - 0.2), z: c.top - 0.04, t: rand(0.6, 1.2), c: DUST, vx: 0.001, vy: 0, vz: -rand(0.2, 0.8), g: 1.2, sz: rand(0.008, 0.016) }); }
      } else if (once('stop')) { o.shake(0.7); E.sfx('liftstop', 1, 0.7); E.sfx('slam', 0.6, 0.5); }
      if (t > OPEN && once('open')) { E.sfx('door', 1, 0.7); muzakStop(true); }
      c.door = ease((t - OPEN) / OPENING);
      if (t >= ARRIVED) { c.door = 1; c.riding = false; place(c, c.mid, c.y, c.face, c.z); cur = null; rise = 0; document.body.classList.remove('boss-cine'); if (o.done) o.done(); }
      return;
    }
    if (once('shutting')) E.sfx('door', 0.9, 0.7);
    const k = ease(t / 1.1), turn = Math.atan2(Math.sin(c.face - cur.from.a), Math.cos(c.face - cur.from.a));
    place(c, cur.from.x + (c.mid - cur.from.x) * k, cur.from.y + (c.y - cur.from.y) * k, cur.from.a + turn * k, c.z);
    c.door = 1 - ease((t - SHUT) / (CLOSED - SHUT));
    if (t > CLOSED && once('shut')) { E.sfx('slam', 0.6, 0.5); o.shake(0.3); }
    if (t > GO) {
      if (once('up')) E.sfx('liftstart', 0.9, 0.6);
      c.riding = true; c.ride = t - GO; rumble(dt, c); E.P().z = c.z + Math.sin(t * 23) * 0.004;
      if (t > (GO + FADE) / 2 + 0.3) setFloor(c, o.floors[n - 1], true);
    }
    if (t >= GONE && once('done') && o.done) o.done();
  }
  /* מעל התמונה: הכול יושב באמצע עם פס שחור למעלה ולמטה, צג הקומה, והחשכה בסוף הדרך (ובתחילתה, כשמגיעים) */
  function draw(g) {
    if (!cur && rise === null) return;
    const mid = Math.round((E.H - E.VH) / 2), off = cur ? mid : Math.round(mid * (1 - ease(rise / RISING))), rows = E.VH + E.EX, W = E.W;
    if (off > 0) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(g.canvas, 0, 0, W, rows, 0, off, W, rows); g.fillStyle = '#000'; g.fillRect(0, 0, W, off); if (cur) g.fillRect(0, rows + off, W, E.H - E.VH - off); g.restore(); }
    if (!cur) return;
    const c = cur.cab, t = cur.t, arriving = cur.mode === 'arrive', moving = arriving ? t < RIDE : true;
    const alpha = arriving ? clamp((6.4 - t) / 0.5) : clamp((t - 1.2) / 0.5);
    if (alpha > 0) {                                                        // צג הקומה: מספר וחץ למטה מהבהב
      g.save(); g.translate(0, off - E.EX); g.globalAlpha = alpha;
      g.fillStyle = '#6a6e76'; g.fillRect(133, 15, 54, 17); g.fillStyle = '#080604'; g.fillRect(135, 17, 50, 13);
      const col = moving ? '#ffb020' : '#7cff60';
      g.save(); g.translate(170 - (c.floorNo.length * 4 - 1), 19); g.scale(2, 2); E.text3(g, c.floorNo, 0, 0, col); g.restore();
      if (!moving || (t * 3) % 1 < 0.65) { g.fillStyle = col; for (let i = 0; i < 4; i++) g.fillRect(143 + i, 20 + i * 2, 7 - i * 2, 2); }
      g.restore();
    }
    const dark = arriving ? 1 - clamp(t / 0.7) : clamp((t - FADE) / (GONE - FADE - 0.05));
    if (dark > 0) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(0,0,0,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, W, E.H + E.EX); g.restore(); }
  }

  window.DOOM_LIFT = {
    cabin: cabin, build: build, quads: quads, textures: textures, start: start, stop: stop, update: update, draw: draw,
    view: function () { return cur ? { noWeapon: true, noMap: true } : rise !== null ? { hudUp: ease(rise / RISING) } : null; },
    get active() { return !!cur; }, get busy() { return !!cur || rise !== null; }, get mode() { return cur && cur.mode; }, get t() { return cur ? cur.t : 0; }, get cabs() { return cabs; },
  };
})();
