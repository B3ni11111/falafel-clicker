/* בנימין בטלפון, מגוף ראשון: המכשיר (זמני, מצויר בקוד) ושתי הידיים מהסרטון של בני (assets/doom/hands/phone-*.png, אושר על ידו).
   הקצב והמסלול מהסרטון: היד הימנית מרימה, השמאלית עולה כטפר ורועדת; הניתוק עצבני (משיכה לאחור, מכה מהירה בדיוק על הניתוק, ונפילה), בלי אפקטים סביבו.
   גם phone-sketch.html מנגן מכאן.
   window.DOOM_PHONE.draw(g, { s: זמן בשיר, ring, up, hang, shake: מתי מתחילים לרעוד, mad: 0..1, clock, look, benny, text: { name, in, end } }) */
(function () {
  'use strict';
  const MOVE = [[-11,81],[-8,66],[-6,53],[-4,41],[-2,30],[0,20],[1,10],[2,2],[4,-6],[5,-12],[5,-14],[6,-16],[5,-17],[4,-16],[3,-15],[2,-14],[2,-14],[2,-13],[2,-13],[2,-12],[3,-12],[3,-12],[4,-12],[4,-12],[5,-12],[5,-12],[5,-11],[5,-10],[4,-9],[4,-7],[3,-5],[2,-4],[1,-2],[0,0],[-1,1],[-2,2],[-2,3],[-2,4],[-2,6],[-4,7],[-5,7],[-6,8],[-8,8],[-10,8],[-11,9],[-12,8],[-11,8],[-11,7],[-10,7],[-10,6],[-10,5],[-11,4],[-10,2],[-10,1],[-9,0],[-9,-1],[-10,-1],[-9,0],[-9,-1],[-9,-1],[-8,-1],[-8,-2],[-7,-2],[-7,-2],[-6,-2],[-6,-2],[-6,-1],[-6,-2],[-6,-2],[-6,-2],[-5,-2],[-5,-1],[-6,0],[-6,1],[-6,1],[-6,2],[-5,2],[-4,1],[-3,1],[-3,1],[-3,0],[-2,0],[-3,-1],[-3,-1],[-3,-1],[-4,-1],[-5,-2],[-5,-2],[-5,-2],[-5,-3],[-5,-3],[-6,-3],[-7,-3],[-8,-3],[-9,-2],[-9,-2],[-9,-3],[-9,-3],[-9,-3],[-9,-4],[-8,-4],[-8,-5],[-8,-6],[-8,-6],[-9,-6],[-9,-6],[-8,-6],[-9,-6],[-8,-6],[-7,-5],[-2,-5],[-2,-5],[-2,-6],[-2,-7],[-2,-7],[-3,-7],[-3,-6],[-4,-6],[-4,-6],[-5,-6],[-6,-6],[-9,-5],[-12,-5],[-12,-4],[-11,-3],[-10,-1],[-9,2],[-9,0],[-9,-1],[-8,-1],[-8,-1],[-8,-2],[-8,-2],[-8,-2],[-8,-2],[-8,-2],[-8,-1],[-8,-1],[-8,0],[-8,1],[-8,3],[-8,5],[-8,7],[-8,10],[-7,14],[-7,20],[-6,27],[-6,38],[-6,50],[-7,73],[-13,86],[-11,112],[-15,132],[-20,153],[-22,157]];                 // לכל פריים בסרטון, מפריים 12: כמה המכשיר זז מהמקום שבו הוא מוחזק
  const FIRST = 12, LEFT0 = 56, LEFTEND = 152, LAST = 166, PRESS = 137;        // פריימים בסרטון (30 בשנייה). ליד השמאלית יש תא לכל שני פריימים
  const OX = 199, OY = 49, KX = 0.54, KY = 0.475;                              // איפה יושב המכשיר (100 על 180 ביחידות שלו) כשהוא מוחזק
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, lerp = function (a, b, k) { return a + (b - a) * k; }, ease = function (k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const rand = function () { return Math.random() * 2 - 1; };
  const canvasOf = function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const words = {};
  function heb(s, px, col) {                                  // כיתוב בעברית בפיקסלים חדים, כקנבס קטן
    const key = [s, px, col].join('|'); if (words[key]) return words[key];
    const font = 'bold ' + px + 'px Arial, sans-serif', probe = canvasOf(4, 4).getContext('2d'); probe.font = font;
    const c = canvasOf(Math.max(4, Math.ceil(probe.measureText(s).width) + 6), Math.ceil(px * 1.5)), g = c.getContext('2d');
    g.font = font; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, c.width / 2, c.height / 2);
    const img = g.getImageData(0, 0, c.width, c.height), p = img.data; if (px > 9) for (let i = 3; i < p.length; i += 4) p[i] = p[i] > 100 ? 255 : 0; g.putImageData(img, 0, 0);
    return (words[key] = c);
  }
  const put = function (g, c, cx, cy, maxW) { const k = maxW && c.width > maxW ? maxW / c.width : 1; g.drawImage(c, Math.round(cx - c.width * k / 2), Math.round(cy - c.height * k / 2), Math.round(c.width * k), Math.round(c.height * k)); };
  const dot = function (g, x, y, r, col) { g.fillStyle = col; for (let k = -Math.floor(r); k <= r; k++) { const h = Math.round(Math.sqrt(Math.max(0, r * r - k * k))); g.fillRect(Math.round(x) - h, Math.round(y) + k, h * 2 + 1, 1); } };
  function handset(g, x, y, tilt) { g.save(); g.translate(x, y); g.rotate(tilt); g.fillStyle = '#fff'; g.fillRect(-6, -3, 12, 3); g.fillRect(-7, -2, 4, 5); g.fillRect(3, -2, 4, 5); g.restore(); }
  const at = function (n) { const i = clamp(n - FIRST, 0, MOVE.length - 1), a = Math.floor(i), b = Math.min(MOVE.length - 1, a + 1), k = i - a; return [lerp(MOVE[a][0], MOVE[b][0], k), lerp(MOVE[a][1], MOVE[b][1], k)]; };
  const swing = function (n, lo, hi) { const w = hi - lo, m = (n - lo) % (2 * w); return lo + (m <= w ? m : 2 * w - m); };         // הלוך ושוב: כשהשיר ארוך מהסרטון
  const WIND = 0.34, SNAP = 0.09, HOLD = 0.3, FALL = 0.2;      // הניתוק עצבני: משיכה לאחור, מכה בתשע מאיות, האצבע נשארת רגע, ושתי הידיים נופלות מהר
  const claw = function (t, shake) { const n = LEFT0 + Math.max(0, t - shake) * 30; return n > 122 ? swing(n, 88, 122) : n; };        // הטפר: עולה, ואז רועד הלוך ושוב
  function moment(o) {                                        // איזה פריים בסרטון רואים עכשיו. left: האם היד השנייה כבר שם. lx, ly: תוספת לתנועה שלה. fall: 0..1
    const s = o.s, wind = o.hang - WIND, snap = o.hang - SNAP, after = s - o.hang;
    if (s >= o.shake || s >= wind) {
      if (s < wind) return { n: claw(s, o.shake), left: true, lx: 0, ly: 0, fall: 0 };
      if (s < snap) { const q = ease((s - wind) / (snap - wind)); return { n: claw(wind, o.shake), left: true, lx: -34 * q, ly: -9 * q, fall: 0 }; }
      if (after < 0) { const q = Math.pow((s - snap) / SNAP, 2); return { n: lerp(124, PRESS, q), left: true, lx: -34 * (1 - q), ly: -9 * (1 - q), fall: 0 }; }
      return { n: Math.min(LEFTEND, PRESS + after * 60), left: true, lx: 0, ly: 0, fall: Math.pow(clamp((after - HOLD) / FALL, 0, 1), 2) };
    }
    const u = s - o.up; if (u < 0) return { n: FIRST, left: false, lx: 0, ly: 0, fall: 0 };
    const n = FIRST + u * 30; return { n: n <= 90 ? n : swing(n, LEFT0, 90), left: false, lx: 0, ly: 0, fall: 0 };
  }
  function draw(g, o) {
    const s = o.s, hands = window.DOOM_ART && window.DOOM_ART.hands; if (s < o.ring || !hands) return;
    const m = moment(o), hung = s >= o.hang, raised = s >= o.up, mad = o.mad || 0, clock = o.clock;
    let d = at(m.n); if (!raised) d = [d[0], lerp(185, at(FIRST)[1], ease((s - o.ring) / 0.3))];
    const buzz = s < o.up + 0.4 && (s - o.ring) % 0.62 < 0.36, jit = (buzz ? (raised ? 0.7 : 1.9) : 0) + (hung ? 0 : mad * 1.3);
    const hit = hung ? Math.exp(-(s - o.hang) * 15) * Math.cos((s - o.hang) * 52) : 0, turn = -(o.look || 0) * 25, down = m.fall * 205;        // hit: המכשיר נדחף מהמכה וחוזר
    const dx = Math.round(d[0] + turn + hit * 12 + rand() * jit), dy = Math.round(Math.max(-11, d[1] + rand() * jit * 0.7) + hit * 8 + down), ox = OX + dx, oy = OY + dy;
    g.save(); g.translate(ox, oy); g.scale(KX, KY);
    const box = function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x + 3, y, w - 6, h); g.fillRect(x + 1, y + 1, w - 2, h - 2); g.fillRect(x, y + 3, w, h - 6); };
    box(0, 0, 100, 180, '#050507'); box(1, 1, 98, 178, '#4a4e58'); box(3, 3, 94, 174, '#121318');
    g.fillStyle = hung ? '#1c0b0b' : '#0f261a'; g.fillRect(6, 11, 88, 158);
    g.fillStyle = '#50545e'; g.fillRect(40, 6, 20, 2);
    g.fillStyle = hung ? '#3a1c18' : '#2a5a40'; g.fillRect(22, 28, 56, 46);
    const b = o.benny; if (b && b.complete && b.naturalWidth) { const q = Math.min(56 / b.naturalWidth, 46 / b.naturalHeight), w = b.naturalWidth * q, h = b.naturalHeight * q; g.drawImage(b, Math.round(50 - w / 2), Math.round(74 - h), Math.round(w), Math.round(h)); }
    const ring = function (x, col, q) { g.strokeStyle = col; g.globalAlpha = 1 - q; g.lineWidth = 2; g.beginPath(); g.arc(x, 148, 13 + q * 11, 0, 6.2832); g.stroke(); g.globalAlpha = 1; };
    dot(g, 28, 148, 13, hung ? '#ff5a40' : '#d8281c'); handset(g, 28, 148, 0);
    if (!hung) { ring(72, '#7cff90', (clock * 1.6) % 1); dot(g, 72, 148, 13, '#28b44a'); handset(g, 72, 148, -0.75); }
    if (buzz) { g.strokeStyle = 'rgba(190,255,200,0.85)'; g.lineWidth = 3; [[-8, Math.PI], [108, 0]].forEach(function (q) { for (let i = 1; i <= 2; i++) { g.beginPath(); g.arc(q[0], 40, 5 + i * 8, q[1] - 0.8, q[1] + 0.8); g.stroke(); } }); }
    g.restore();
    const mid = ox + 50 * KX;                                 // הכיתוב מצויר בגודל מלא, כדי שיישאר קריא במכשיר הקטן
    put(g, heb(o.text.name, 12, '#f6f8f0'), mid, oy + 92 * KY, 100 * KX - 4);
    if (hung || (clock * 2.2) % 1 < 0.75) put(g, heb(hung ? o.text.end : o.text.in, 9, hung ? '#ff7a64' : '#9fe8b8'), mid, oy + 19 * KY, 100 * KX + 2);
    hands.draw(g, 'phone-right', 0, { dx: dx, dy: dy });
    if (m.left) {
      const shake = hung || m.lx ? 0 : mad * 1.8;
      hands.draw(g, 'phone-left', clamp(Math.round((m.n - LEFT0) / 2), 0, (LEFTEND - LEFT0) / 2), { dx: turn + m.lx - m.fall * 40 + (hung ? hit * 7 : 0) + rand() * shake, dy: m.ly + down + (hung ? hit * 4 : 0) + rand() * shake });
    }
  }
  window.DOOM_PHONE = { draw: draw };
})();
