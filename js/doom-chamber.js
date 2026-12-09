/* האולם של קרב הבוס (doom.html?level=boss): תא עגול וגבוה, מדרגות ספירלה לאורך הקיר, משטח ו"קרש" מברזל, חדר הזכוכית שלמעלה,
   המעלית, עמדת הבקרה עם המסכים ומצלמות האבטחה, והפורטלים. כאן רק המבנה והציור שלו. הבוס והשלבים: js/doom-boss.js.
   כל המרקמים מ-Freedoom (assets/doom/lab), ומה שחסר (זכוכית, סדקים, קרש) מחושב בקוד.
   זוויות: במעלות סביב מרכז התא. 0 = מזרח (שם חדר הזכוכית), 180 = מערב (המעלית), 300 = עמדת הבקרה. */
(function () {
  'use strict';
  const MW = 64, MH = 48, TALL = 13.6;
  const CX = 24, CY = 24, R = 13;
  const H = 10.2, UC = 13.4;                                                       // רצפת החדר העליון והתקרה שלו
  const ROOM = { x0: 36.4, x1: 45, y0: 20.5, y1: 27.5 };
  const LAND = { x0: 34.6, x1: 36.4, y0: 21.2, y1: 27.3 };
  const PLANK = { x0: 30.5, x1: 34.6, y0: 23.6, y1: 24.4 };
  const GLASSX = 36.85, GAP = [21.5, 25.5];
  const STAIR = { a0: 232, a1: 14, n: 52, r0: R - 1.75, r1: R };
  const STEP = (STAIR.a0 - STAIR.a1) / STAIR.n, RISE = H / STAIR.n;
  const EL = { x0: 11.2, x1: 13.6, y0: 22.9, y1: 25.1, h: 1.85 };
  const CONSOLE = 300;
  const PORTALS = [{ a: 45 }, { a: 340 }, { a: 135 }];
  const PILLARS = [[18, 18], [18, 29], [29, 18], [29, 29]];
  const LAVA = { x0: 21.2, x1: 26.8, y0: 30.8, y1: 34.4 };                          // בריכת הלבה בדרום, מוקפת אבן שפה וגדר
  const SIGN = { x: 22.7, y: 30.28, w: 1.36, z0: 0.34, z1: 1.2 };                    // השלט שלפני הבריכה
  const RAD = Math.PI / 180, BAYS = 12, BAY = Math.PI * 2 * R / BAYS;

  const pol = function (a, r) { return [CX + Math.cos(a * RAD) * r, CY + Math.sin(a * RAD) * r]; };
  const angOf = function (x, y) { const a = Math.atan2(y - CY, x - CX) / RAD; return a < 0 ? a + 360 : a; };
  const inBox = function (x, y, b) { return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; };
  const hits = function (x, y, r, x0, y0, x1, y1) { const nx = x < x0 ? x0 : x > x1 ? x1 : x, ny = y < y0 ? y0 : y > y1 ? y1 : y; return (x - nx) * (x - nx) + (y - ny) * (y - ny) < r * r; };
  const hash = function (a, b) { let n = (a | 0) * 374761393 + (b | 0) * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 100000) / 100000; };

  function stairH(x, y) {                                                            // גובה המדרגה מעל הנקודה (0: אין שם מדרגות)
    const d = Math.hypot(x - CX, y - CY); if (d < STAIR.r0 || d > R + 0.6) return 0;
    const a = angOf(x, y); if (a < STAIR.a1 || a > STAIR.a0) return 0;
    return (Math.min(STAIR.n - 1, Math.floor((STAIR.a0 - a) / STEP)) + 1) * RISE;
  }

  function setup(K) {
    let E = null;
    const S = { door: 0, gate: 0, wreck: false, broken: false, ride: 0, riding: false, up: false, floorNo: 'B3', screens: 'lyrics', crack: 0, cable: { a: 0, b: 0, spark: 0 }, dim: 1 };
    /* ארבעה כבלים עבים מחוברים ללוח שמתחת למסך הגדול. a ו-b: כמה הכבל השני והשלישי נתלשו מהשקע */
    const CABLES = [[-0.78, 1.06, 'CAB0'], [-0.27, 0.99, 'CAB1'], [0.27, 1.1, 'CAB2'], [0.78, 0.97, 'CAB3']];
    const PANEL = (function () { const a = CONSOLE * RAD; return { c: pol(CONSOLE, R - 0.45), n: [-Math.cos(a), -Math.sin(a)], t: [-Math.sin(a), Math.cos(a)] }; })();
    const spot = function (off, z, out) { return [PANEL.c[0] + PANEL.t[0] * off + PANEL.n[0] * out, PANEL.c[1] + PANEL.t[1] * off + PANEL.n[1] * out, z]; };
    const socket = function (i) { return spot(CABLES[i][0], CABLES[i][1], 0.1); };
    let arenaArea = 0, upperArea = 0;
    const GLASS = [], REMAINS = [], SCREENS = [], HIGH = [], UPPER = [], PQ = [], GATEQ = [], WRECKQ = [];

    /* ---------- הרצפה בכל גובה ---------- */
    function ground(x, y, z) {
      if (z !== undefined && z >= H - 0.4 && (inBox(x, y, ROOM) || inBox(x, y, LAND) || inBox(x, y, PLANK))) return H;
      const s = stairH(x, y); if (!s) return 0;
      if (z === undefined) return s < 1.4 ? s : 0;
      if (z >= s - 0.3) return s;
      return s >= 1.4 ? 0 : s;                                                       // מדרגה גבוהה: עוברים מתחתיה
    }
    /* מה חוסם מעבר לקירות הרגילים: הקיר העגול, המעקות, הזכוכית, השער והמעלית. b.z חסר אצל אויבים */
    function barred(b, x, y, r) {
      const z = b.z || 0;
      if (z < 1.9 && hits(x, y, r, LAVA.x0 - 0.16, LAVA.y0 - 0.16, LAVA.x1 + 0.16, LAVA.y1 + 0.16)) return true;       // הגדר של בריכת הלבה
      if (z < SIGN.z1 && hits(x, y, r, SIGN.x - SIGN.w / 2, SIGN.y, SIGN.x + SIGN.w / 2, SIGN.y + 0.07)) return true;
      if (z < EL.h) {
        if (hits(x, y, r, EL.x0, EL.y0 - 0.06, EL.x1, EL.y0 + 0.06) || hits(x, y, r, EL.x0, EL.y1 - 0.06, EL.x1, EL.y1 + 0.06) || hits(x, y, r, EL.x0 - 0.2, EL.y0, EL.x0 + 0.06, EL.y1)) return true;
        if (S.door < 0.75 && hits(x, y, r, EL.x1 - 0.06, EL.y0, EL.x1 + 0.06, EL.y1)) return true;
      }
      if (z < 0.6) { const d = Math.hypot(x - CX, y - CY), a = angOf(x, y); if (d > R - 1.95 - r && a > CONSOLE - 19 && a < CONSOLE + 19) return true; }
      if (z >= H - 0.4) {                                                            // למעלה: משטח, קרש, חדר
        const inGap = S.broken && y >= GAP[0] + r * 0.6 && y <= GAP[1] - r * 0.6;
        if (Math.abs(x - GLASSX) < r + 0.14 && !inGap) return true;
        if (inBox(x, y, ROOM)) return y < ROOM.y0 + r || y > ROOM.y1 - r || x > ROOM.x1 - r;
        return !(inBox(x, y, LAND) || inBox(x, y, PLANK) || stairH(x, y) >= H - 0.4);
      }
      if (Math.hypot(x - CX, y - CY) > R - r - 0.05) return true;
      const here = b.z === undefined ? 0 : ground(b.x, b.y, z);
      if (here > 0.6 && z >= here - 0.35 && ground(x, y, z) < here - 0.45) return true;        // מעקה: מהמדרגות לא נופלים
      if (S.gate < 0.9) { const s = stairH(x, y); if (s && s < 1.4 && !stairH(b.x, b.y)) return true; }
      return false;
    }

    /* ---------- המפה: אילו תאים הם רצפה ---------- */
    function layout() {
      arenaArea = K.area([0, 0, 0, 0], ['SHAWN2'], 'FLOOR4_8', 'CEIL5_1', 0.64, { lamp: 'AQF014' });
      K.fill([0, 0, 0, 0], 0);
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (Math.hypot(x + 0.5 - CX, y + 0.5 - CY) <= R + 0.72) K.fill([x, y, x, y], arenaArea);
      upperArea = K.area([37, 20, 44, 27], ['SHAWN2'], 'FLOOR4_8', 'CEIL3_5', 0.72, {});
      K.area([11, 23, 12, 24], ['SHAWN2'], 'FCGRATE2', 'CEIL3_5', 0.8, {});
    }

    /* ---------- בנייה ---------- */
    const q = function (o, u, v, tex, extra) { return K.quad(o, u, v, tex, extra); };
    const top = function (x, y, w, d, z, tex, extra) { return q([x, y, z], [w, 0, 0], [0, d, 0], tex, extra); };
    const under = function (x, y, w, d, z, tex, extra) { return q([x, y, z], [0, d, 0], [w, 0, 0], tex, extra); };
    const facePX = function (x, y0, y1, z1, z0, tex, extra) { return q([x, y1, z1], [0, y0 - y1, 0], [0, 0, z0 - z1], tex, extra); };       // פונה ל-+x
    const faceNX = function (x, y0, y1, z1, z0, tex, extra) { return q([x, y0, z1], [0, y1 - y0, 0], [0, 0, z0 - z1], tex, extra); };
    const facePY = function (y, x0, x1, z1, z0, tex, extra) { return q([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], tex, extra); };       // פונה ל-+y
    const faceNY = function (y, x0, x1, z1, z0, tex, extra) { return q([x1, y, z1], [x0 - x1, 0, 0], [0, 0, z0 - z1], tex, extra); };
    /* לוח על הקיר העגול, פונה אל המרכז. a: זווית, r: מרחק מהמרכז */
    function wallPanel(a, r, w, z1, z0, tex, extra, list) {
      const c = pol(a, r), ux = -Math.sin(a * RAD) * w, uy = Math.cos(a * RAD) * w;
      const p = q([c[0] - ux / 2, c[1] - uy / 2, z1], [ux, uy, 0], [0, 0, z0 - z1], tex, extra); if (list) list.push(p); return p;
    }

    function stairs() {
      for (let i = 0; i < STAIR.n; i++) {
        const hiA = STAIR.a0 - i * STEP, loA = hiA - STEP, h = (i + 1) * RISE;
        const I0 = pol(hiA, STAIR.r0), O0 = pol(hiA, STAIR.r1), I1 = pol(loA, STAIR.r0), O1 = pol(loA, STAIR.r1);
        const rad = [O0[0] - I0[0], O0[1] - I0[1], 0], tan = [O1[0] - O0[0], O1[1] - O0[1], 0], itan = [I0[0] - I1[0], I0[1] - I1[1], 0];
        q([I0[0], I0[1], h], tan, rad, 'FLAT23', { gain: 1.45 });
        q([I0[0], I0[1], h], rad, [0, 0, -(Math.min(h, RISE + 0.12))], 'SUPPORT2', { gain: 1.5 });
        q([I0[0], I0[1], h - 0.3], rad, tan, 'METAL2', { gain: 1.25 });
        q([I1[0], I1[1], h], itan, [0, 0, -0.11], 'HAZARD', { gain: 1.45 });                           // פס אזהרה לאורך השפה: רואים את הספירלה מכל התא (לא בוהק מדי, אחרת הוא מרצד בריצה)
        q([I1[0], I1[1], h - 0.11], itan, [0, 0, -0.19], 'SUPPORT2', { gain: 1.35 });
        if (i % 4 === 2) q([I1[0], I1[1], h - 0.17], itan, [0, 0, -0.06], 'ELLIGHT', { full: true });
        q([I1[0], I1[1], h + 0.44], itan, [0, 0, -0.045], 'METAL2', { gain: 1.9 });                    // מעקה, משני הצדדים
        q([I0[0], I0[1], h + 0.44], [-itan[0], -itan[1], 0], [0, 0, -0.045], 'METAL2', { gain: 1.9 });
        if (i % 3 === 1) { const m = pol(hiA - STEP / 2, STAIR.r0 + 0.03); K.slab(m[0] - 0.025, m[1] - 0.025, 0.05, 0.05, h, h + 0.42, 'METAL2', 'METAL2'); }
        if (i % 9 === 5 && h > 1.6) { const m = pol(hiA - STEP / 2, STAIR.r1 - 0.2); K.slab(m[0] - 0.06, m[1] - 0.06, 0.12, 0.12, h - 1.5, h - 0.3, 'METAL2', 'SUPPORT2'); }
      }
      /* שער בתחתית: נסגר עד שמבינים את המטרה */
      const a = STAIR.a0 - 0.5, I = pol(a, STAIR.r0), O = pol(a, STAIR.r1), rad = [O[0] - I[0], O[1] - I[1], 0];
      GATEQ.length = 0;
      GATEQ.push(K.makeQuad([I[0], I[1], 1.15], rad, [0, 0, -1.15], 'HAZARD', { gain: 1.5 }), K.makeQuad([O[0], O[1], 1.15], [-rad[0], -rad[1], 0], [0, 0, -1.15], 'HAZARD', { gain: 1.5 }));
      wreck();
    }
    /* השער אחרי שהאולם חטף: נתלש ונזרק על הרצפה לרגלי המדרגות. חלק גדול שקצהו נשען על המדרגה הראשונה, חתיכה שעפה אל האולם, פס מסגרת עקום, ושני גדמים שנשארו עומדים */
    function wreck() {
      WRECKQ.length = 0;
      const lay = function (a, r, turn, w, d, zFar, zNear, tex, edges, u0, u1) {      // פח ששוכב: a ו-r המרכז, turn סיבוב מהכיוון הרדיאלי, zFar הקצה שלצד המדרגות. edges: הצלעות השלמות, בשברים מהרוחב והעומק
        const c = pol(a, r), t = (a + turn) * RAD, ux = Math.cos(t), uy = Math.sin(t), vx = -uy, vy = ux;
        const o = [c[0] - ux * w / 2 - vx * d / 2, c[1] - uy * w / 2 - vy * d / 2, zFar], u = [ux * w, uy * w, 0], v = [vx * d, vy * d, zNear - zFar];
        WRECKQ.push(K.makeQuad(o, u, v, tex, { gain: 1.75, u0: u0 || 0, u1: u1 === undefined ? 1 : u1 }));
        const at = function (a, b) { return [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + v[2] * b]; };
        (edges || []).forEach(function (e) {                                   // עובי: שפה כהה, נראית משני הצדדים
          const p = at(e[0], e[1]), s = at(e[2], e[3]), l = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
          WRECKQ.push(K.makeQuad(p, l, [0, 0, -0.045], 'GATEEDGE', { gain: 1.15 }), K.makeQuad(s, [-l[0], -l[1], -l[2]], [0, 0, -0.045], 'GATEEDGE', { gain: 1.15 }));
        });
      };
      lay(236.1, 11.65, 20, 0.86, 1.0, 0.05, 0.22, 'GATEA', [[0, 0, 0, 1], [0, 0, 0.72, 0], [0.22, 1, 0.8, 1]], 0, 0.7);       // הדלת נשברה לשניים: החצי הגדול נשען על המדרגה
      lay(235.0, 12.52, 44, 0.54, 1.0, 0.1, 0.028, 'GATEB', [[1, 0, 1, 1], [0.35, 0, 1, 0], [0.5, 1, 1, 1]], 0.56, 1);          // והחצי השני נפל לידו, מסובב
      lay(241.4, 10.7, -38, 0.66, 0.46, 0.085, 0.03, 'GATEBIT', [[0, 1, 0.7, 1], [0, 0.45, 0, 1]]);
      lay(238.4, 10.9, 71, 1.0, 0.075, 0.06, 0.06, 'GATEEDGE', null);
      lay(239.3, 12.15, -12, 0.62, 0.065, 0.045, 0.045, 'GATEEDGE', null);
      lay(243.4, 11.55, 15, 0.2, 0.17, 0.025, 0.025, 'GATEBIT', null);
      lay(233.6, 10.55, 63, 0.17, 0.13, 0.025, 0.025, 'GATEBIT', null);
      const a = STAIR.a0 - 0.5, I = pol(a, STAIR.r0), O = pol(a, STAIR.r1), rl = STAIR.r1 - STAIR.r0, ux = (O[0] - I[0]) / rl, uy = (O[1] - I[1]) / rl, fx = -uy, fy = ux;
      [[0.02, 0.3, 0.5, 0.14], [rl - 0.4, 0.38, 0.72, -0.1]].forEach(function (s) {          // הגדמים: עומדים עקומים, הקצה העליון קרוע
        const x = I[0] + ux * s[0], y = I[1] + uy * s[0], w = s[1], h = s[2], lean = s[3];
        const top = [x + fx * lean, y + fy * lean, h];
        WRECKQ.push(K.makeQuad(top, [ux * w, uy * w, 0], [-fx * lean, -fy * lean, -h], 'GATESTUB', { gain: 1.6 }), K.makeQuad([top[0] + ux * w, top[1] + uy * w, h], [-ux * w, -uy * w, 0], [-fx * lean, -fy * lean, -h], 'GATESTUB', { gain: 1.6 }));
      });
    }
    function gateTextures(make) {
      const stripes = function (g, w, h) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const on = ((x + y) >> 3) & 1, n = hash(x, y) * 26, wear = hash(x >> 2, y >> 2) > 0.86 ? 0.66 : 1; g.fillStyle = on ? 'rgb(' + ((184 + n) * wear | 0) + ',' + ((146 + n) * wear | 0) + ',30)' : 'rgb(' + (30 + n | 0) + ',' + (28 + n | 0) + ',22)'; g.fillRect(x, y, 1, 1); } };
      const scorch = function (g, x, y, r, a) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j * 1.25) / r + (hash(x + i, y + j) - 0.5) * 0.55; if (d < 1) { g.fillStyle = 'rgba(8,6,4,' + (a * Math.min(1, (1 - d) * 1.8)).toFixed(2) + ')'; g.fillRect(x + i, y + j, 1, 1); } } };
      const dent = function (g, x, y, r) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j) / r; if (d < 1) { g.fillStyle = (i + j > 0 ? 'rgba(255,240,200,' : 'rgba(0,0,0,') + (0.5 * (1 - d) * Math.min(1, Math.abs(i + j) / r * 1.4)).toFixed(2) + ')'; g.fillRect(x + i, y + j, 1, 1); } } };
      const scratch = function (g, x, y, dx, dy, n) { for (let k = 0; k < n; k++) { const px = Math.round(x + dx * k), py = Math.round(y + dy * k + (hash(k, x) - 0.5) * 1.4); g.fillStyle = hash(px, py) > 0.3 ? '#9aa0a8' : '#d8dce0'; g.fillRect(px, py, 1, 1); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(px, py + 1, 1, 1); } };
      /* קרע: מוחקים מצד אחד של קו משונן, ומשאירים שפת מתכת */
      const tear = function (g, w, h, edge, down) { const n = down ? w : h; for (let k = 0; k < n; k++) { const e = Math.round(edge(k) + (hash(k, 91) - 0.5) * 3 + ((k >> 2) & 1 ? 2 : -1)); if (down) { g.clearRect(k, 0, 1, Math.max(0, e)); g.fillStyle = hash(k, 2) > 0.55 ? '#7d818a' : '#34363c'; g.fillRect(k, e, 1, 1); g.fillStyle = '#15120e'; g.fillRect(k, e + 1, 1, 2); } else { g.clearRect(e, k, w - e, 1); g.fillStyle = hash(k, 4) > 0.55 ? '#7d818a' : '#34363c'; g.fillRect(e - 1, k, 1, 1); g.fillStyle = '#15120e'; g.fillRect(e - 3, k, 2, 1); } } };
      const frame = function (g, x, y, w, h) { g.fillStyle = '#4a4e56'; g.fillRect(x, y, w, h); g.fillStyle = '#767b85'; g.fillRect(x, y, w, 1); g.fillStyle = '#26282e'; g.fillRect(x, y + h - 1, w, 1); for (let i = x + 3; i < x + w - 2; i += 9) { g.fillStyle = '#c0c4cc'; g.fillRect(i, y + (h >> 1), 2, 1); } };
      /* שני חצאים מאותו ציור, ונקודת השבירה משוננת */
      const door = function (g) {
        stripes(g, 80, 62); frame(g, 0, 0, 80, 5); frame(g, 0, 57, 80, 5); g.fillStyle = '#565a63'; g.fillRect(0, 0, 4, 62); g.fillRect(76, 0, 4, 62);
        dent(g, 24, 22, 12); dent(g, 63, 38, 10); dent(g, 35, 47, 7);
        scorch(g, 49, 30, 19, 0.92); scorch(g, 12, 52, 12, 0.8); scorch(g, 70, 9, 11, 0.75); scorch(g, 30, 9, 8, 0.55);
        scratch(g, 9, 33, 1, -0.45, 17); scratch(g, 61, 50, 1, -0.3, 11);
        g.fillStyle = '#17140e'; [[44, 20, -1, -0.35, 15], [42, 44, -1, 0.45, 11], [58, 27, 1, -0.5, 12], [60, 47, 1, 0.35, 10]].forEach(function (c) { for (let k = 0; k < c[4]; k++) g.fillRect(Math.round(c[0] + c[2] * k), Math.round(c[1] + c[3] * k + (hash(k, c[0]) - 0.5) * 2.4), 1, 2); });          // סדקים שיוצאים מהשבר
        [[19, 14, 2], [68, 24, 2]].forEach(function (b) { g.fillStyle = '#6a6e77'; g.fillRect(b[0] - b[2] - 1, b[1] - b[2], b[2] * 2 + 2, b[2] * 2); g.clearRect(b[0] - b[2], b[1] - b[2] + 1, b[2] * 2, b[2] * 2 - 2); });
      };
      const crackAt = function (y) { const P = [[0, 46], [9, 52], [15, 44], [27, 50], [33, 41], [42, 48], [50, 43], [61, 53]]; let i = 0; while (i < P.length - 2 && y > P[i + 1][0]) i++; return Math.round(P[i][1] + (P[i + 1][1] - P[i][1]) * (y - P[i][0]) / (P[i + 1][0] - P[i][0]) + (hash(y, 7) - 0.5) * 2.5); };
      make('GATEA', 80, 62, function (g) {
        door(g);
        for (let y = 0; y < 62; y++) { const e = crackAt(y); g.clearRect(e, y, 80 - e, 1); g.fillStyle = hash(y, 3) > 0.55 ? '#7d818a' : '#34363c'; g.fillRect(e - 1, y, 1, 1); g.fillStyle = '#15120e'; g.fillRect(e - 3, y, 2, 1); }
        for (let x = 0; x < 15; x++) g.clearRect(x, 62 - (15 - x) * 0.8, 1, 20);          // פינה קרועה
      });
      make('GATEB', 80, 62, function (g) {
        door(g);
        for (let y = 0; y < 62; y++) { const e = crackAt(y) + 1; g.clearRect(0, y, e, 1); g.fillStyle = hash(y, 5) > 0.55 ? '#7d818a' : '#34363c'; g.fillRect(e, y, 1, 1); g.fillStyle = '#15120e'; g.fillRect(e + 1, y, 2, 1); }
        for (let x = 66; x < 80; x++) g.clearRect(x, 0, 1, Math.max(0, (x - 66) * 0.9));
      });
      make('GATEBIT', 40, 30, function (g) {
        stripes(g, 40, 30); frame(g, 0, 26, 40, 4); dent(g, 21, 15, 8); scorch(g, 9, 9, 9, 0.85); scratch(g, 14, 21, 1, -0.3, 16);
        tear(g, 40, 30, function (x) { return 3 + Math.abs(x - 13) * 0.28; }, true);
        tear(g, 40, 30, function (y) { return 39 - Math.max(0, y - 8) * 0.55; }, false);
      });
      make('GATESTUB', 24, 40, function (g) {
        stripes(g, 24, 40); g.fillStyle = '#565a63'; g.fillRect(0, 0, 4, 40); frame(g, 0, 36, 24, 4); scorch(g, 14, 12, 10, 0.9);
        tear(g, 24, 40, function (x) { return 2 + x * 0.62 + (x % 7 < 3 ? 3 : 0); }, true);
      });
      make('GATEEDGE', 32, 8, function (g) { for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) { const n = hash(x, y + 40) * 22, k = y < 2 ? 1.35 : y > 5 ? 0.6 : 1; g.fillStyle = 'rgb(' + ((66 + n) * k | 0) + ',' + ((68 + n) * k | 0) + ',' + ((76 + n) * k | 0) + ')'; g.fillRect(x, y, 1, 1); } });
    }

    function upper() {
      const xs = [ROOM.x0, 37, 38, 39, 40, 41, 42, 43, 44, 45], ys = [20.5, 21.5, 22.5, 23.5, 24.5, 25.5, 26.5, 27.5];
      for (let i = 0; i < xs.length - 1; i++) {
        const x = xs[i], w = xs[i + 1] - x;
        for (let j = 0; j < ys.length - 1; j++) { top(x, ys[j], w, ys[j + 1] - ys[j], H, 'FLAT23', { gain: 1.15 }); under(x, ys[j], w, ys[j + 1] - ys[j], UC, 'CEIL3_5', { gain: 1.1 }); }
        facePY(ROOM.y0, x, x + w, UC, H, i % 3 === 1 ? 'SILVER2' : 'SHAWN2'); faceNY(ROOM.y1, x, x + w, UC, H, i % 3 === 1 ? 'SILVER2' : 'SHAWN2');
      }
      for (let j = 0; j < ys.length - 1; j++) faceNX(ROOM.x1, ys[j], ys[j + 1], UC, H, j % 2 ? 'SHAWN2' : 'METAL2');
      UPPER.length = 0; UPPER.push({ q: faceNX(44.96, 21.4, 23.2, H + 2.4, H + 1.4, 'screen', { full: true, u0: 0, u1: 1 }), err: 2 }, { q: faceNX(44.96, 24.8, 26.6, H + 2.4, H + 1.4, 'screen', { full: true }), err: 1 });
      [[38.2, 20.55], [40.2, 20.55], [42.2, 20.55], [38.2, 26.95], [40.2, 26.95], [42.2, 26.95]].forEach(function (c) { K.slab(c[0], c[1], 1.5, 0.5, H, H + 0.5, 'FLAT23', 'METAL2'); K.slab(c[0], c[1], 1.5, 0.5, H + 1.25, H + 1.33, 'FLAT23', 'METAL2'); });
      [[37.5, 21.2], [37.5, 26.8], [44.5, 21.2], [44.5, 26.8]].forEach(function (c) { [H, H + 1.6].forEach(function (z) { K.slab(c[0] - 0.12, c[1] - 0.12, 0.24, 0.24, z, z + 1.6, 'METAL2', 'SUPPORT2'); }); });
      /* המשטח שבסוף המדרגות */
      [[LAND.x0, 35.5], [35.5, LAND.x1]].forEach(function (s) {
        for (let y = LAND.y0; y < LAND.y1 - 0.01; y += 1.22) { const d = Math.min(1.22, LAND.y1 - y); top(s[0], y, s[1] - s[0], d, H, 'FLAT23', { gain: 1.45 }); under(s[0], y, s[1] - s[0], d, H - 0.25, 'METAL2', { gain: 0.9 }); }
      });
      faceNX(LAND.x0, LAND.y0, LAND.y1, H, H - 0.25, 'SUPPORT2', { gain: 1.6 }); faceNY(LAND.y0, LAND.x0, LAND.x1, H, H - 0.25, 'SUPPORT2', { gain: 1.4 }); facePY(LAND.y1, LAND.x0, LAND.x1, H, H - 0.25, 'SUPPORT2', { gain: 1.4 });
      const post = function (x, y) { K.slab(x - 0.025, y - 0.025, 0.05, 0.05, H, H + 0.44, 'METAL2', 'METAL2'); };
      [21.25, 21.9, 22.6, 23.4, 24.6, 25.4, 26.2].forEach(function (y) { post(LAND.x0 + 0.04, y); });
      K.slab(LAND.x0 + 0.02, LAND.y0, 0.04, 2.3, H + 0.4, H + 0.445, 'METAL2', 'METAL2'); K.slab(LAND.x0 + 0.02, 24.6, 0.04, 1.7, H + 0.4, H + 0.445, 'METAL2', 'METAL2');
      [35.3, 36].forEach(function (x) { post(x, LAND.y0 + 0.04); }); K.slab(LAND.x0, LAND.y0 + 0.02, 1.7, 0.04, H + 0.4, H + 0.445, 'METAL2', 'METAL2');
      [21.5, 23, 25, 27].forEach(function (y) { K.slab(35.9, y - 0.06, 0.12, 0.12, H - 1.7, H - 0.25, 'METAL2', 'SUPPORT2'); });
      /* הקרש: ברזל דק שתלוי באוויר */
      const pw = PLANK.y1 - PLANK.y0;
      for (let x = PLANK.x0; x < PLANK.x1 - 0.01; x += 1.025) { const w = Math.min(1.025, PLANK.x1 - x); top(x, PLANK.y0, w, pw, H, 'PLANK', { gain: 1.45 }); under(x, PLANK.y0, w, pw, H - 0.09, 'PLANK', { gain: 0.8 }); faceNY(PLANK.y0, x, x + w, H, H - 0.09, 'METAL2', { gain: 1.7 }); facePY(PLANK.y1, x, x + w, H, H - 0.09, 'METAL2', { gain: 1.7 }); }
      faceNX(PLANK.x0, PLANK.y0, PLANK.y1, H, H - 0.09, 'HAZARD', { gain: 1.7 });
      /* מסגרת החלון מצד התא */
      faceNX(36.44, 20.3, 27.7, UC + 0.22, UC, 'SUPPORT2', { gain: 1.9 }); faceNX(36.44, 20.3, 20.52, UC, H, 'SUPPORT2', { gain: 1.9 }); faceNX(36.44, 27.48, 27.7, UC, H, 'SUPPORT2', { gain: 1.9 });
      glass(); endWall();
    }

    function glass() {                                                                // זכוכית כפולה: שתי שכבות, וכל אחת נראית משני הצדדים
      GLASS.length = 0; REMAINS.length = 0;
      const sheet = function (list, x, y0, y1, z1, z0, tex, extra, gap, kind) {
        list.push({ q: K.makeQuad([x - 0.012, y0, z1], [0, y1 - y0, 0], [0, 0, z0 - z1], tex, Object.assign({}, extra)), gap: gap, kind: kind });
        list.push({ q: K.makeQuad([x + 0.012, y1, z1], [0, y0 - y1, 0], [0, 0, z0 - z1], tex, Object.assign({}, extra)), gap: gap, kind: kind });
      };
      const ys = [20.5, 21.5, 22.5, 23.5, 24.5, 25.5];
      [GLASSX - 0.1, GLASSX + 0.1].forEach(function (x, layer) {
        for (let j = 0; j < ys.length - 1; j++) {
          const gap = ys[j] >= GAP[0] && ys[j + 1] <= GAP[1];
          sheet(GLASS, x, ys[j], ys[j + 1], UC - 0.15, H + 0.15, 'BGLASS', { gain: 1.25, blend: true }, gap, 'pane' + ((j + layer) % 3));
          sheet(GLASS, x, ys[j], ys[j + 1], UC, UC - 0.15, 'METAL2', { gain: 1.6 }, false);
          sheet(GLASS, x, ys[j], ys[j + 1], H + 0.15, H, 'METAL2', { gain: 1.6 }, gap);
        }
        [20.54, 21.5, 23.5, 25.5].forEach(function (y) { sheet(GLASS, x + (layer ? 0.02 : -0.02), y - 0.04, y + 0.04, UC, H, 'SUPPORT2', { gain: 1.8 }, y > GAP[0] && y < GAP[1]); });
        for (let j = 1; j < 5; j++) { sheet(REMAINS, x, ys[j], ys[j + 1], UC - 0.15, UC - 0.9, 'BSHTOP', { gain: 1.4, blend: true }, false); }                  // רק שאריות תלויות מלמעלה: ברצפה לא נשארות זכוכיות, ונכנסים בהליכה
        sheet(REMAINS, x, GAP[0], GAP[0] + 0.45, UC - 0.9, H + 0.55, 'BSHSIDE', { gain: 1.4, blend: true }, false); sheet(REMAINS, x, GAP[1], GAP[1] - 0.45, UC - 0.9, H + 0.55, 'BSHSIDE', { gain: 1.4, blend: true }, false);
      });
    }
    function endWall() {                                                              // מקצה הזגוגית ועד פינת החדר: קיר מתכת. נכנסים רק דרך השבר
      const x0 = GLASSX - 0.14, x1 = GLASSX + 0.14, y0 = 25.46;
      faceNX(x0, y0, ROOM.y1, UC, H, 'SUPPORT2', { gain: 1.55 }); facePX(x1, y0, ROOM.y1, UC, H, 'SUPPORT2', { gain: 1.35 });
      facePY(ROOM.y1, x0, x1, UC, H, 'SUPPORT2', { gain: 1.2 }); faceNY(y0, x0, x1, UC, H, 'METAL2', { gain: 1.5 });
    }
    function crack(stage) {
      S.crack = stage;
      GLASS.forEach(function (p) { if (!p.kind) return; const n = +p.kind.slice(4); p.q.tex = !stage ? 'BGLASS' : stage >= 2 || n !== 1 ? 'BGLASS' + Math.min(2, stage) + (n % 2) : 'BGLASS'; });
    }

    function elevator() {
      const h = EL.h, len = EL.x1 - EL.x0, w = EL.y1 - EL.y0;
      top(EL.x0, EL.y0, len, w, 0.004, 'FCGRATE2', { gain: 1.1 });
      facePY(EL.y0 + 0.06, EL.x0, EL.x1, h, 0, 'SHAWN2', { gain: 1.2 }); faceNY(EL.y1 - 0.06, EL.x0, EL.x1, h, 0, 'SHAWN2', { gain: 1.2 }); facePX(EL.x0 + 0.05, EL.y0, EL.y1, h, 0, 'METAL2', { gain: 1.4 });
      faceNY(EL.y0 - 0.06, EL.x0, EL.x1, h + 0.15, 0, 'METAL2', { gain: 1.4 }); facePY(EL.y1 + 0.06, EL.x0, EL.x1, h + 0.15, 0, 'METAL2', { gain: 1.4 });
      under(EL.x0, EL.y0, len, w, h, 'CEIL3_5', { gain: 1.2 }); top(EL.x0, EL.y0 - 0.06, len, w + 0.12, h + 0.15, 'FLAT23', { gain: 1.2 });
      under(12, 23.8, 0.9, 0.4, h - 0.006, 'ELLIGHT', { full: true });
      /* חזית: קורה עם מספר הקומה, ועמודים בצדדים */
      facePX(EL.x1 + 0.07, EL.y0 - 0.06, EL.y1 + 0.06, h + 0.15, h - 0.27, 'SUPPORT2', { gain: 1.7 }); faceNX(EL.x1 - 0.07, EL.y0, EL.y1, h, h - 0.27, 'METAL2', { gain: 1.5 });
      faceNX(EL.x1 - 0.09, 23.68, 24.32, h - 0.03, h - 0.24, 'ELIND', { full: true }); facePX(EL.x1 + 0.09, 23.68, 24.32, h + 0.09, h - 0.14, 'ELIND', { full: true });
      [[EL.y0 - 0.06, EL.y0 + 0.16], [EL.y1 - 0.16, EL.y1 + 0.06]].forEach(function (s) { facePX(EL.x1 + 0.08, s[0], s[1], h - 0.27, 0, 'SUPPORT2', { gain: 1.8 }); faceNX(EL.x1 - 0.08, s[0], s[1], h - 0.27, 0, 'SUPPORT2', { gain: 1.6 }); });
      /* סוגרים את פתח הדלת מכל צדדיו, אחרת מהצד ומלמטה רואים דרך החריץ החוצה */
      facePY(EL.y0 + 0.16, EL.x1 - 0.08, EL.x1 + 0.08, h - 0.27, 0, 'METAL2', { gain: 1.3 }); faceNY(EL.y1 - 0.16, EL.x1 - 0.08, EL.x1 + 0.08, h - 0.27, 0, 'METAL2', { gain: 1.3 });
      under(EL.x1 - 0.08, EL.y0 + 0.16, 0.16, w - 0.32, h - 0.27, 'METAL2', { gain: 1.1 });
      faceNY(EL.y0 - 0.06, EL.x1 - 0.01, EL.x1 + 0.08, h + 0.15, 0, 'SUPPORT2', { gain: 1.4 }); facePY(EL.y1 + 0.06, EL.x1 - 0.01, EL.x1 + 0.08, h + 0.15, 0, 'SUPPORT2', { gain: 1.4 });
      [EL.y0 - 0.1, EL.y1 + 0.02].forEach(function (y) { for (let z = h + 0.15; z < TALL - 0.1; z += 1.7) K.slab(11.3, y, 0.09, 0.09, z, Math.min(TALL, z + 1.7), 'METAL2', 'SUPPORT2'); });
    }
    function elevatorQuads(list) {
      const k = S.door, half = 0.79, y0 = EL.y0 + 0.16, y1 = EL.y1 - 0.16, z = EL.h - 0.27, w = (y1 - y0) / 2;
      if (k < 0.995) {
        const left = w * (1 - k);
        [[EL.x1 - 0.025, false], [EL.x1 + 0.025, true]].forEach(function (f) {
          const x = f[0], out = f[1];
          const door = function (ya, yb, u0, u1) { list.push(out ? K.makeQuad([x, yb, z], [0, ya - yb, 0], [0, 0, -z], 'SPCDOOR3', { gain: 1.5, u0: 1 - u1, u1: 1 - u0 }) : K.makeQuad([x, ya, z], [0, yb - ya, 0], [0, 0, -z], 'SPCDOOR3', { gain: 1.35, u0: u0, u1: u1 })); };
          door(y0, y0 + left, 0.5 * k, 0.5); door(y1 - left, y1, 0.5, 1 - 0.5 * k);
        });
      }
      if (S.riding) {                                                                // בזמן הנסיעה: פסי אור בחריץ שבין הדלתות ועל הקירות. יורדים = הפסים עולים, ובדרך חזרה למעלה (S.up) להפך
        for (let i = 0; i < 3; i++) {
          const m = (S.ride * 1.7 + i * 0.62) % 1.9, zz = S.up ? 1.55 - m : m - 0.35;
          if (zz > 0.06 && zz < z) {
            list.push(K.makeQuad([EL.x1 - 0.035, 23.978, zz + 0.16], [0, 0.044, 0], [0, 0, -0.16], 'ELLIGHT', { full: true }));
            list.push(K.makeQuad([13.1, EL.y0 + 0.07, zz + 0.05], [0.34, 0, 0], [0, 0, -0.05], 'ELLIGHT', { full: true }), K.makeQuad([13.44, EL.y1 - 0.07, zz + 0.05], [-0.34, 0, 0], [0, 0, -0.05], 'ELLIGHT', { full: true }));
          }
        }
      }
    }

    function station() {                                                             // עמדת הבקרה: שולחנות בקשת, ומעליהם קיר של מסכים
      SCREENS.length = 0;
      const rf = R - 1.9, rb = R - 1.25;
      for (let a = CONSOLE - 18; a < CONSOLE + 18; a += 6) {
        const F0 = pol(a, rf), F1 = pol(a + 6, rf), B0 = pol(a, rb), t = [F1[0] - F0[0], F1[1] - F0[1], 0];
        q([F0[0], F0[1], 0.34], t, [0, 0, -0.34], a % 12 ? 'COMPTILE' : 'AQPANL05', { gain: 1.45 });
        q([F0[0], F0[1], 0.34], [B0[0] - F0[0], B0[1] - F0[1], 0.1], t, 'CONS1_5', { gain: 1.7 });
        q([F0[0], F0[1], 0.365], t, [0, 0, -0.025], 'ELLIGHT', { full: true });
        const W0 = pol(a, R - 0.04);                            // מגב השולחן עד הקיר: מכסה, שלא יראו רצפה מעבר למחשב
        q([B0[0], B0[1], 0.44], [W0[0] - B0[0], W0[1] - B0[1], 0], t, a % 12 ? 'METAL2' : 'SUPPORT2', { gain: 1.45 });
        q([B0[0], B0[1], 0.455], t, [0, 0, -0.03], 'METAL2', { gain: 2 });
      }
      [CONSOLE - 18, CONSOLE + 18].forEach(function (a) {          // צדי העמדה: סגורים מהחזית עד הקיר, ונראים משני הכיוונים
        [[rf, rb, 0.46], [rb, R - 0.04, 0.455]].forEach(function (s) {
          const F = pol(a, s[0]), B = pol(a, s[1]), u = [B[0] - F[0], B[1] - F[1], 0];
          q([F[0], F[1], s[2]], u, [0, 0, -s[2]], 'METAL2', { gain: 1.5 }); q([B[0], B[1], s[2]], [-u[0], -u[1], 0], [0, 0, -s[2]], 'METAL2', { gain: 1.5 });
        });
      });
      const screen = function (a, r, w, h, z1, cam, kind, crop) {
        wallPanel(a, r + 0.025, w + 0.16, z1 + 0.08, z1 - h - 0.08, 'METAL2', { gain: 1.7 });
        SCREENS.push({ q: wallPanel(a, r, w, z1, z1 - h, 'screen', { full: true, u0: crop[0], u1: crop[1] }), cam: cam, kind: kind, crop: crop });
      };
      screen(CONSOLE, R - 0.38, 4.6, 2.4, 3.9, 3, 'big', [0, 1]);
      screen(CONSOLE - 16.5, R - 0.34, 1.9, 1.1, 2.45, 0, 'mid', [0, 1]); screen(CONSOLE - 16.5, R - 0.34, 1.9, 1.1, 3.75, 1, 'mid', [0.1, 0.9]);
      screen(CONSOLE + 16.5, R - 0.34, 1.9, 1.1, 2.45, 2, 'mid', [0.1, 0.9]); screen(CONSOLE + 16.5, R - 0.34, 1.9, 1.1, 3.75, 4, 'mid', [0, 1]);
      [[-14, 1.25, 0.75, 4.95, 5], [-6, 1.35, 0.8, 5.0, 4], [6, 1.35, 0.8, 5.0, 1], [14, 1.25, 0.75, 4.95, 2], [-8, 1.1, 0.65, 5.9, 2], [0, 1.3, 0.75, 6.05, 0], [8, 1.1, 0.65, 5.9, 5]].forEach(function (c, i) { screen(CONSOLE + c[0], R - 0.34, c[1], c[2], c[3], c[4], 'small', [(i % 3) * 0.2, (i % 3) * 0.2 + 0.6]); });
      [[-15, 5], [-9, 0], [9, 3], [15, 1]].forEach(function (c) { screen(CONSOLE + c[0], R - 1.42, 0.55, 0.34, 0.96, c[1], 'desk', [0.2, 0.8]); });
      highScreens();
      /* כבלים שעולים מהעמדה אל התקרה */
      [-21, -11.5, 11.5, 21].forEach(function (d) { for (let z = 0; z < 12; z += 2) wallPanel(CONSOLE + d, R - 0.2, 0.28, z + 2, z, 'SUPPORT2', { gain: 1.25 }); });
    }
    /* מסכים גדולים גבוה על הקיר, סביב כל האולם. הגדול ביניהם מול הקרש: אליו מסתכלים לפני הקפיצה. [זווית, רוחב, גובה, ראש, מרחק מהקיר, צורת התקלה] */
    const BIGS = [[180, 8.4, 4.5, 13.35, 0.95, 1], [148, 4.4, 2.5, 12.4, 0.45, 0], [212, 4.4, 2.5, 12.4, 0.45, 2], [120, 3.6, 2, 11.8, 0.4, 3], [238, 3.6, 2, 11.4, 0.4, 1], [258, 4.2, 2.4, 11, 0.4, 0], [300, 5.4, 3, 11.6, 0.55, 2], [100, 3.6, 2, 12, 0.4, 0], [74, 3.2, 1.8, 12.2, 0.4, 2], [48, 3, 1.7, 12, 0.4, 1], [336, 3.4, 1.9, 11.4, 0.4, 3]];
    /* ביניהם, ברווחים: מסכים נוספים בגדלים שונים, חלקם עומדים (המילה בהם לאורך). אותו מבנה, ובסוף 1: מסך עומד */
    const EXTRA = [[133.6, 1.2, 2.5, 12.9, 0.3, 3, 1], [226, 1.3, 2.6, 12.7, 0.3, 3, 1], [153, 2.6, 1.45, 9.05, 0.3, 1], [137.5, 1.5, 0.85, 8.15, 0.3, 2], [207, 2, 1.15, 9.15, 0.3, 0], [221, 1.4, 2.5, 9.25, 0.3, 3, 1], [190.5, 2.3, 1.3, 8.35, 0.35, 3], [143, 1.7, 0.95, 13.45, 0.3, 1], [217.5, 1.35, 0.75, 13.4, 0.3, 0], [110, 2.6, 1.5, 9.2, 0.3, 2], [62, 1.6, 3, 10, 0.3, 3, 1], [284.5, 1.5, 2.8, 10.6, 0.3, 3, 1], [22, 2.4, 1.35, 10.2, 0.3, 1]];
    function highScreens() {
      HIGH.length = 0;
      BIGS.concat(EXTRA).forEach(function (c) {
        wallPanel(c[0], R - c[4] + 0.03, c[1] + 0.18, c[3] + 0.09, c[3] - c[2] - 0.09, 'METAL2', { gain: 1.8 });
        HIGH.push({ q: wallPanel(c[0], R - c[4], c[1], c[3], c[3] - c[2], c[6] ? 'screenv' : 'screen', { full: true, u0: 0, u1: 1 }), err: c[5], tall: !!c[6] });
      });
    }
    /* האור שהמסכים הגבוהים זורקים (בסוף: המילים, ה-NOW והתקלה) */
    function glowHigh(add, col, k) { [180, 148, 212, 258, 100, 300].forEach(function (a, i) { const p = pol(a, R - 2.2); add(p[0], p[1], 10.8, i ? 5 : 7.5, col[0] * k, col[1] * k, col[2] * k); }); }
    const ERRS = { big: 1, mid: 0, small: 2, desk: 3 };
    let shown = 0;
    function screens(mode, now) {                                                    // lyrics: כמו בסצנת השירים במעבדה. cams: מצלמות אבטחה. words: שיר הסוף, כל מסך את כל השורה. error: אחרי הפיצוץ
      S.screens = mode;
      const broken = function (s, i, err) { const v = err === 3 && i % 2 ? 2 : err, t = now * (v === 2 ? 3.1 : 1.5) + (v > 1 ? i * 0.37 : 0), on = v === 3 ? t % 5 < 0.35 : v === 2 ? t % 1 < 0.6 && (t * 3.7) % 1 > 0.12 : t % 1 < 0.6; s.q.tex = 'ERR' + v + (on ? 'A' : 'B'); s.q.u0 = 0; s.q.u1 = 1; };
      HIGH.concat(UPPER).forEach(function (s, i) { if (mode === 'error') broken(s, i, s.err); else { s.q.tex = s.tall ? 'screenv' : 'screen'; s.q.u0 = 0; s.q.u1 = 1; } });
      SCREENS.forEach(function (s, i) {
        if (mode === 'error') { broken(s, i, s.kind === 'small' ? [2, 0, 3, 1, 2, 0, 3][i % 7] : ERRS[s.kind]); return; }
        if (mode === 'words') { s.q.tex = 'screen'; s.q.u0 = 0; s.q.u1 = 1; return; }
        if (mode === 'lyrics') { s.q.tex = 'screen'; s.q.u0 = s.crop[0]; s.q.u1 = s.crop[1]; return; }
        const cycle = s.kind === 'big' ? [3, 0, 2, 4][Math.floor(now / 3.4) % 4] : s.cam;
        s.q.tex = 'CAM' + (shown === 1 && s.kind === 'big' ? 3 : cycle); s.q.u0 = 0; s.q.u1 = 1;
      });
    }
    const focus = function (cam3) { shown = cam3 ? 1 : 0; };                          // המסך הגדול ננעל על הבקבוק

    function portals() {
      PQ.length = 0;
      PORTALS.forEach(function (p) {
        wallPanel(p.a, R - 0.24, 2.15, 2.1, 0, 'SUPPORT2', { gain: 1.9 });
        PQ.push(wallPanel(p.a, R - 0.28, 1.7, 1.9, 0.02, 'METAL2', { full: true, u1: 0.8 }));
        const c = pol(p.a, R - 1.9), core = pol(p.a, R - 1.05); p.x = c[0]; p.y = c[1]; p.cx = core[0]; p.cy = core[1];
      });
    }
    function portal(i, open, now) {
      const p = PQ[i]; if (!p) return;
      p.open = open;
      if (!open) { p.tex = 'METAL2'; p.u0 = 0; p.u1 = 0.8; return; }
      p.tex = 'FIREBLU' + (1 + (Math.floor(now * 12) % 2)); p.u0 = (now * 0.5) % 0.2; p.u1 = p.u0 + 0.8;
    }

    function textures() {
      const make = function (name, w, h, draw) { const c = E.canvasOf(w, h); draw(c.getContext('2d'), w, h); K.TEX.walls[name] = E.dataOf(c); return c; };
      make('HAZARD', 64, 64, function (g) { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const on = ((x + y) >> 3) & 1, n = hash(x, y) * 26; g.fillStyle = on ? 'rgb(' + (196 + n | 0) + ',' + (158 + n | 0) + ',30)' : 'rgb(' + (24 + n | 0) + ',' + (22 + n | 0) + ',18)'; g.fillRect(x, y, 1, 1); } });
      make('PLANK', 64, 64, function (g) {
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const n = hash(x >> 1, y >> 1) * 22 + hash(x >> 4, y >> 3) * 18, rust = hash((x + 7) >> 3, (y + 3) >> 3) > 0.82; g.fillStyle = rust ? 'rgb(' + (92 + n | 0) + ',' + (58 + n * 0.6 | 0) + ',34)' : 'rgb(' + (74 + n | 0) + ',' + (78 + n | 0) + ',' + (84 + n | 0) + ')'; g.fillRect(x, y, 1, 1); }
        for (let x = 4; x < 64; x += 12) for (let y = 12; y < 54; y += 8) { g.fillStyle = '#33363c'; g.fillRect(x, y, 6, 2); g.fillStyle = '#a8aeb6'; g.fillRect(x, y - 1, 6, 1); }       // פסים נגד החלקה
        g.fillStyle = '#26282c'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 2, 64);
        for (let x = 6; x < 64; x += 16) [1, 62].forEach(function (y) { g.fillStyle = '#c4cad2'; g.fillRect(x, y, 2, 1); });
      });
      make('ELLIGHT', 8, 8, function (g) { g.fillStyle = '#e8ffc8'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#b8e890'; g.fillRect(0, 6, 8, 2); });
      floorNo('B3'); gateTextures(make);
      [[44, 44, 50], [150, 34, 28], [176, 140, 30], [34, 72, 140]].forEach(function (c, i) {            // הכבלים: צינור עם פס אור וצלעות
        make('CAB' + i, 16, 16, function (g) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const round = 0.45 + Math.sin((y + 0.5) / 16 * Math.PI) * 0.75 + (y === 5 ? 0.45 : 0) - (x % 5 === 0 ? 0.18 : 0); g.fillStyle = 'rgb(' + Math.min(255, c[0] * round | 0) + ',' + Math.min(255, c[1] * round | 0) + ',' + Math.min(255, c[2] * round | 0) + ')'; g.fillRect(x, y, 1, 1); } });
      });
      make('SOCKET', 16, 16, function (g) { g.fillStyle = '#9aa0aa'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#4a4e56'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#08080a'; g.fillRect(3, 3, 10, 10); g.fillStyle = '#c8a040'; g.fillRect(5, 6, 2, 4); g.fillRect(9, 6, 2, 4); });
      sign(); if (document.fonts) document.fonts.load('900 30px Rubik', 'הפרשות סחוג').then(sign, function () { /* בלי הגופן: נשאר גופן ברירת המחדל */ });
      const dark = function (g, w, h) { g.fillStyle = '#06100a'; g.fillRect(0, 0, w, h); };
      for (let i = 0; i < 6; i++) make('CAM' + i, CAMW, CAMH, dark);
      errorTextures(make);
    }
    /* אחרי הפיצוץ: 0 שלט תקלה, 1 שלט תקלה וזגוגית סדוקה, 2 מסך שבור עם פסים, 3 מסך מת וסדוק. A ו-B: שני מצבי ההבהוב */
    function errorTextures(make) {
      const cracks = function (g, w, h, cx, cy, n, len, seed) {
        const line = function (x, y, a, l, s) {
          for (let i = 0; i < l; i++) {
            a += (hash(i, s) - 0.5) * 0.55; x += Math.cos(a) * 1.4; y += Math.sin(a) * 1.4;
            g.fillStyle = '#000'; g.fillRect(Math.round(x) + 1, Math.round(y) + 1, 2, 2); g.fillStyle = i < l * 0.6 ? '#f2f8fa' : '#9fb4bc'; g.fillRect(Math.round(x), Math.round(y), i < l * 0.3 ? 2 : 1, 1);
            if (i % 17 === 9 && l > 20) line(x, y, a + (hash(s, i) > 0.5 ? 1.1 : -1.1), l / 3, s + i);
          }
        };
        for (let k = 0; k < n; k++) line(cx, cy, k / n * 6.283 + hash(k, seed) * 0.5, len * (0.55 + hash(seed, k) * 0.6), k * 31 + seed);
        for (let r = 1; r <= 2; r++) for (let k = 0; k < 46; k++) { if (hash(k, r + seed) > 0.62) continue; const a = k / 46 * 6.283, q = r * 8 + hash(k, seed + r) * 3; g.fillStyle = '#e4eef2'; g.fillRect(Math.round(cx + Math.cos(a) * q), Math.round(cy + Math.sin(a) * q), 2, 1); }
        g.fillStyle = '#000'; g.fillRect(cx - 2, cy - 2, 5, 5);
      };
      const bars = function (g, w, h, seed) { for (let i = 0; i < 9; i++) { g.fillStyle = ['rgba(0,230,255,0.75)', 'rgba(255,30,190,0.7)', 'rgba(255,255,255,0.55)', 'rgba(60,255,60,0.6)'][i % 4]; g.fillRect(hash(i, seed) * w * 0.5 | 0, hash(seed, i) * h | 0, 20 + hash(i, i + seed) * w * 0.7 | 0, 1 + (hash(i, seed + 2) * 3 | 0)); } };
      [0, 1, 2, 3].forEach(function (v) {
        ['A', 'B'].forEach(function (f) {
          const on = f === 'A';
          make('ERR' + v + f, 192, 108, function (g, w, h) {
            if (v === 3) { g.fillStyle = on ? '#101418' : '#030405'; g.fillRect(0, 0, w, h); if (on) bars(g, w, h, 5); cracks(g, w, h, 112, 46, 11, 70, 5); return; }
            window.LyricShow.warning(g, w, h, on);
            if (v === 1) cracks(g, w, h, 150, 30, 8, 52, 11);
            if (v === 2) { bars(g, w, h, on ? 3 : 8); g.fillStyle = '#020203'; g.beginPath(); g.moveTo(0, h * 0.3); g.lineTo(w * 0.34, 0); g.lineTo(0, 0); g.closePath(); g.fill(); g.fillRect(w * 0.7, h * 0.62, w * 0.3, h * 0.38); cracks(g, w, h, 46, 62, 10, 66, 23); }
          });
        });
      });
    }
    function sign() {                                                                // השלט שהמדענים תלו ליד הלבה: הכיתוב מ-js/content/doom/boss.js
      const w = 132, h = 84, c = E.canvasOf(w, h), g = c.getContext('2d'), text = function (id) { const e = window.CONTENT.get(id); return e ? e.show : ''; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const edge = x < 5 || y < 5 || x >= w - 5 || y >= h - 5, on = ((x + y) >> 3) & 1, n = hash(x, y) * 16; g.fillStyle = edge ? (on ? 'rgb(' + (214 + n | 0) + ',' + (170 + n | 0) + ',30)' : '#1c1a16') : 'rgb(' + (222 + n | 0) + ',' + (218 + n | 0) + ',' + (200 + n | 0) + ')'; g.fillRect(x, y, 1, 1); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      const line = function (s, x, y, px, col, tilt) { g.save(); g.translate(x, y); g.rotate(tilt || 0); g.font = '900 ' + px + 'px Rubik, Arial, sans-serif'; g.fillStyle = col; g.fillText(s, 0, 0, w - 18); g.restore(); };
      line(text('boss.sign.1'), w / 2, 27, 31, '#8c1a10'); g.fillStyle = '#8c1a10'; g.fillRect(16, 45, w - 32, 2);
      line(text('boss.sign.2'), w / 2 + 14, 57, 15, '#1c3a8c', -0.07); line(text('boss.sign.3'), w / 2 - 5, 71, 12, '#1c3a8c', -0.035);
      [[8, 8], [w - 11, 8], [8, h - 11], [w - 11, h - 11]].forEach(function (p) { g.fillStyle = '#55585e'; g.fillRect(p[0], p[1], 3, 3); g.fillStyle = '#d4d8de'; g.fillRect(p[0], p[1], 1, 1); });
      signArt = c; jolt = 0; K.TEX.walls.LAVASIGN = E.dataOf(c);
    }
    /* מה שעף מהפיצוץ ופוגע בשלט: עיסה שנמרחת ונוזלת, פירורים, או אבן שמשאירה שקע וסדקים. והשלט מזדעזע */
    let signArt = null, jolt = 0, splats = 0;
    const signSpot = function (u, v) { return [SIGN.x + SIGN.w * (0.5 - u), SIGN.y - 0.025, SIGN.z1 - (SIGN.z1 - SIGN.z0) * v]; };
    function signHit(u, v, kind) {
      if (!signArt) return;
      const g = signArt.getContext('2d'), x = u * signArt.width, y = v * signArt.height, s = ++splats * 7;
      const blob = function (r, col, dy) { g.fillStyle = col; for (let j = -r; j <= r; j++) for (let i = -r - 3; i <= r + 3; i++) { const a = Math.atan2(j, i), edge = r * (0.62 + 0.55 * hash(Math.round(a * 4) + s, s + (dy || 0))); if (Math.hypot(i, j * 1.2) < edge) g.fillRect(Math.round(x + i), Math.round(y + j + (dy || 0)), 1, 1); } };
      const fleck = function (cols, n, far) { for (let k = 0; k < n; k++) { const a = hash(k, s) * 6.283, d = 3 + hash(s, k) * far, w = hash(k, k + s) > 0.8 ? 2 : 1; g.fillStyle = cols[k % cols.length]; g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.8), w, w); } };
      if (kind === 'stone') {
        blob(5, 'rgba(20,16,10,0.75)'); blob(2, '#0c0a08'); fleck(['#2a241a', '#4a4030'], 30, 15);
        for (let k = 0; k < 5; k++) { let px = x, py = y, a = k * 1.26 + hash(k, s); for (let i = 0; i < 9 + hash(s, k) * 14; i++) { a += (hash(i, k + s) - 0.5) * 0.8; px += Math.cos(a); py += Math.sin(a); g.fillStyle = '#1a1610'; g.fillRect(Math.round(px), Math.round(py), 1, 1); } }
      } else {
        const crumbs = kind === 'crumb', r = crumbs ? 5 : 7 + (splats % 3), cols = crumbs ? ['#4c320c', '#82581a', '#b88c2c', '#a8d462'] : ['#3f6a1c', '#6a9a34', '#a8d462'];
        blob(r + 1, cols[0], 1); blob(r - 1, cols[crumbs ? 2 : 2]); blob(2, crumbs ? '#e0c060' : '#def59c', -1); fleck(cols, 34, 20);
        if (!crumbs) for (let k = 0; k < 3; k++) { const dx = Math.round(x + (k - 1) * r * 0.6), len = 7 + hash(k, s) * 17; g.fillStyle = cols[2]; g.fillRect(dx, Math.round(y + r * 0.5), 2, Math.round(len)); g.fillRect(dx, Math.round(y + r * 0.5 + len), 3, 2); }
      }
      jolt = 0.16; signShow(0);
    }
    function signShow(off) { const c = E.canvasOf(signArt.width, signArt.height), g = c.getContext('2d'); g.drawImage(signArt, 0, 0); if (off) g.drawImage(signArt, off, off > 0 ? -1 : 1); K.TEX.walls.LAVASIGN = E.dataOf(c); }
    function signTick(dt) { if (jolt <= 0 || !signArt) return; jolt -= dt; signShow(jolt > 0 ? (Math.floor(jolt * 60) % 2 ? 3 : -3) * (jolt > 0.08 ? 1 : 0.34) | 0 : 0); }
    function floorNo(s) {
      S.floorNo = s; const c = E.canvasOf(40, 14), g = c.getContext('2d'); g.fillStyle = '#0a0604'; g.fillRect(0, 0, 40, 14); g.fillStyle = '#3a1a08'; g.fillRect(1, 1, 38, 12);
      E.text3(g, s, 20 - (s.length * 4 - 1) / 2, 5, '#ffb030'); K.TEX.walls.ELIND = E.dataOf(c);
    }
    function glassTextures() {                                                       // הזכוכית עם סדקים: שני שלבים, ושתי צורות לכל שלב
      const base = K.TEX.walls.BGLASS; if (!base) return;
      [1, 2].forEach(function (stage) {
        [0, 1].forEach(function (v) {
          const data = new Uint32Array(base.data), w = base.w, h = base.h;
          const dot = function (x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) data[y * w + x] = c; };
          const line = function (x, y, a, len, seed) {
            for (let i = 0; i < len; i++) {
              a += (hash(i, seed) - 0.5) * 0.7; x += Math.cos(a); y += Math.sin(a) * 1.3;
              dot(Math.round(x), Math.round(y), 0xfffaf4e4); if (stage > 1 && i % 2) dot(Math.round(x) + 1, Math.round(y), 0x70f0e4c0);
              if (i % 11 === 7 && len > 14) line(x, y, a + (hash(seed, i) > 0.5 ? 1.2 : -1.2), len / 3, seed + i);
            }
          };
          const cx = v ? 18 : 44, cy = v ? 70 : 46, n = stage > 1 ? 9 : 4;
          for (let k = 0; k < n; k++) line(cx, cy, k / n * 6.283 + v, (stage > 1 ? 46 : 24) + hash(k, v) * 20, k * 31 + v * 7 + stage);
          if (stage > 1) for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, r = 9 + hash(k, 3) * 4; dot(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 1.3), 0xfffaf4e4); }
          K.TEX.walls['BGLASS' + stage + v] = { w: w, h: h, data: data };
        });
      });
    }

    /* ---------- בריכת הלבה: על הרצפה (זוהרת ומבעבעת), אבן שפה מסביב וגדר ברזל ---------- */
    function pool() {
      const x0 = LAVA.x0, x1 = LAVA.x1, y0 = LAVA.y0, y1 = LAVA.y1, w = x1 - x0, d = y1 - y0, e = 0.22;
      const curb = function (x, y, cw, cd) { K.slab(x, y, cw, cd, 0, 0.13, 'FLAT23', 'SUPPORT2'); };
      const nx = Math.ceil(w / 1.4), ny = Math.ceil((d + 2 * e) / 1.4);
      for (let i = 0; i < nx; i++) { curb(x0 + i * w / nx, y0 - e, w / nx, e); curb(x0 + i * w / nx, y1, w / nx, e); }
      for (let i = 0; i < ny; i++) { const s = (d + 2 * e) / ny; curb(x0 - e, y0 - e + i * s, e, s); curb(x1, y0 - e + i * s, e, s); }
      const fx0 = x0 - e / 2, fx1 = x1 + e / 2, fy0 = y0 - e / 2, fy1 = y1 + e / 2;
      const sx = SIGN.x, sy = SIGN.y, half = SIGN.w / 2;
      [sx - half + 0.12, sx + half - 0.12].forEach(function (x) { K.slab(x - 0.025, sy + 0.01, 0.05, 0.05, 0, SIGN.z0 + 0.04, 'METAL2', 'METAL2'); });
      faceNY(sy, sx - half, sx + half, SIGN.z1, SIGN.z0, 'LAVASIGN', { full: true }); facePY(sy + 0.07, sx - half, sx + half, SIGN.z1, SIGN.z0, 'METAL2', { gain: 1.4 });
      const post = function (x, y) { K.slab(x - 0.035, y - 0.035, 0.07, 0.07, 0.13, 0.62, 'METAL2', 'METAL2'); K.slab(x - 0.05, y - 0.05, 0.1, 0.1, 0.6, 0.66, 'FLAT23', 'HAZARD'); };
      const px = Math.round((fx1 - fx0) / 0.95), py = Math.round((fy1 - fy0) / 0.95);
      for (let i = 0; i <= px; i++) { post(fx0 + (fx1 - fx0) * i / px, fy0); post(fx0 + (fx1 - fx0) * i / px, fy1); }
      for (let i = 1; i < py; i++) { post(fx0, fy0 + (fy1 - fy0) * i / py); post(fx1, fy0 + (fy1 - fy0) * i / py); }
      [[0.34, 0.37, 'METAL2'], [0.54, 0.59, 'HAZARD']].forEach(function (r) {
        for (let i = 0; i < px; i++) { const s = (fx1 - fx0) / px; K.slab(fx0 + i * s, fy0 - 0.022, s, 0.044, r[0], r[1], r[2], r[2]); K.slab(fx0 + i * s, fy1 - 0.022, s, 0.044, r[0], r[1], r[2], r[2]); }
        for (let i = 0; i < py; i++) { const s = (fy1 - fy0) / py; K.slab(fx0 - 0.022, fy0 + i * s, 0.044, s, r[0], r[1], r[2], r[2]); K.slab(fx1 - 0.022, fy0 + i * s, 0.044, s, r[0], r[1], r[2], r[2]); }
      });
    }
    const HOT = {};
    function hot(name) {                                                             // המרקם של Freedoom, מובהר: שיזהר
      if (HOT[name]) return HOT[name]; const t = K.TEX.flats[name]; if (!t) return null;
      const out = new Uint32Array(t.data.length);
      for (let i = 0; i < out.length; i++) { const c = t.data[i], r = Math.min(255, (c & 255) * 1.55 + 26), g = Math.min(255, ((c >>> 8) & 255) * 1.45 + 8), b = (c >>> 16) & 255; out[i] = (0xfe000000 | (b << 16) | (g << 8) | r) >>> 0; }
      return (HOT[name] = out);
    }
    function lavaFloor(now) {                                                        // צבע הלבה בנקודה על הרצפה (0: אין שם לבה). הזוהר לא מוצלל
      const t = hot('LAVA' + (1 + (Math.floor(now * 5) % 4))); if (!t) return null;
      const a = now * 1.1, b = now * 0.8;
      return function (x, y) {
        if (x < LAVA.x0 || x > LAVA.x1 || y < LAVA.y0 || y > LAVA.y1) return 0;
        const u = ((x * 44 + Math.sin(y * 2.7 + a) * 7) | 0) & 63, v = ((y * 44 + Math.cos(x * 2.2 + b) * 7) | 0) & 63;
        return t[v * 64 + u];
      };
    }

    /* ---------- לוח הכבלים ---------- */
    function panel() {
      wallPanel(CONSOLE, R - 0.42, 2.3, 1.46, 0.4, 'METAL2', { gain: 1.5 }); wallPanel(CONSOLE, R - 0.43, 2.12, 1.38, 0.48, 'COMPTILE', { gain: 1.15 });
      CABLES.forEach(function (k) { const o = spot(k[0] - 0.13, k[1] + 0.13, 0.015); q(o, [PANEL.t[0] * 0.26, PANEL.t[1] * 0.26, 0], [0, 0, -0.26], 'SOCKET', { gain: 1.8 }); });
    }
    /* מלבן שתמיד פונה אל המצלמה (לכבלים ולתקעים, שזזים) */
    function toward(list, view, o, u, v, tex, extra) {
      let p = K.makeQuad(o, u, v, tex, extra);
      if ((o[0] - view.x) * p.n[0] + (o[1] - view.y) * p.n[1] + (o[2] - view.z) * p.n[2] >= 0) p = K.makeQuad([o[0] + v[0], o[1] + v[1], o[2] + v[2]], u, [-v[0], -v[1], -v[2]], tex, extra);
      list.push(p);
    }
    function cables(list, view) {
      if (Math.hypot(view.x - PANEL.c[0], view.y - PANEL.c[1]) > 16 || view.z > 7) return;
      const n = PANEL.n, t = PANEL.t;
      CABLES.forEach(function (k, i) {
        const y = i === 1 ? S.cable.a : i === 2 ? S.cable.b : 0, e = 1 - (1 - y) * (1 - y), side = i === 1 ? -1 : 1;
        const sway = Math.sin(y * 20) * 0.05 * (1 - y);       // מתנדנד רק בזמן שהוא נתלש. אחרי זה הוא תלוי ולא זז
        const p = spot(k[0] + side * 0.2 * e + sway, k[1] - 0.52 * y * y, 0.05 + 0.46 * e), w = 0.085, h = 0.085;       // הגב של התקע
        const c = function (a, b, d) { return [p[0] + t[0] * a + n[0] * d, p[1] + t[1] * a + n[1] * d, p[2] + b]; };
        const u = [t[0] * w * 2, t[1] * w * 2, 0], deep = [n[0] * 0.13, n[1] * 0.13, 0], down = [0, 0, -h * 2];
        toward(list, view, c(-w, h, 0.13), u, down, 'HAZARD', { gain: 1.7 }); toward(list, view, c(-w, h, 0), u, deep, 'METAL2', { gain: 2.1 });
        toward(list, view, c(-w, h, 0), deep, down, 'HAZARD', { gain: 1.2 }); toward(list, view, c(w, h, 0), deep, down, 'HAZARD', { gain: 1.2 });
        if (y > 0) [-0.04, 0.04].forEach(function (a) { toward(list, view, c(a - 0.012, 0.012, -0.08), [n[0] * 0.09, n[1] * 0.09, 0], [0, 0, -0.024], 'ELLIGHT', { full: true }); });       // הפינים החשופים
        /* הכבל: מהתקע יוצא קדימה ונשפך למטה אל השולחן */
        const P0 = c(0, 0, 0.12), P1 = c(0, -0.08, 0.42), P2 = spot(k[0] * 1.45 + sway * 2, 0.78, 0.62), P3 = spot(k[0] * 1.6, 0.3, 0.7);
        let last = P0;
        for (let s = 1; s <= 11; s++) {
          const m = s / 11, a = (1 - m) * (1 - m) * (1 - m), b = 3 * (1 - m) * (1 - m) * m, d = 3 * (1 - m) * m * m, f = m * m * m;
          const nx = [0, 1, 2].map(function (j) { return a * P0[j] + b * P1[j] + d * P2[j] + f * P3[j]; });
          const along = [nx[0] - last[0], nx[1] - last[1], nx[2] - last[2]], look = [last[0] - view.x, last[1] - view.y, last[2] - view.z];
          let v = [along[1] * look[2] - along[2] * look[1], along[2] * look[0] - along[0] * look[2], along[0] * look[1] - along[1] * look[0]];
          const l = Math.hypot(v[0], v[1], v[2]) || 1; v = [v[0] / l * 0.082, v[1] / l * 0.082, v[2] / l * 0.082];
          toward(list, view, [last[0] - v[0] / 2, last[1] - v[1] / 2, last[2] - v[2] / 2], [along[0] * 1.12, along[1] * 1.12, along[2] * 1.12], v, k[2], { gain: 1.9 });
          last = nx;
        }
      });
    }

    /* ---------- חפצים בתא ---------- */
    function furnish(h, world) {
      stairs(); upper(); elevator(); station(); portals(); pool(); panel();
      for (let y = Math.floor(LAVA.y0); y <= Math.floor(LAVA.y1); y++) for (let x = Math.floor(LAVA.x0); x <= Math.floor(LAVA.x1); x++) world.ZBLOCK[y * MW + x] = 1;
      PILLARS.forEach(function (c, i) {
        world.GRID[c[1] * MW + c[0]] = 1;
        for (let k = 0; k < 8; k++) K.slab(c[0] + 0.04, c[1] + 0.04, 0.92, 0.92, k * 1.7, (k + 1) * 1.7, 'METAL2', k === 2 || k === 5 ? 'TEKWALL5' : i % 2 ? 'SUPPORT2' : 'SHAWN2');
        [1.72, 6.82].forEach(function (z) { K.slab(c[0] - 0.02, c[1] - 0.02, 1.04, 1.04, z, z + 0.14, 'METAL2', 'SUPPORT2'); });
      });
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (Math.hypot(x + 0.5 - CX, y + 0.5 - CY) > R - 1.0 && !(x >= 37)) world.ZBLOCK[y * MW + x] = 1;      // אויבים לא נתקעים על הקיר העגול
      [[11, 22], [11, 25], [12, 22], [12, 25], [11, 23], [11, 24], [12, 23], [12, 24], [13, 23], [13, 24]].forEach(function (c) { world.ZBLOCK[c[1] * MW + c[0]] = 1; });
      const at = function (a, r) { return pol(a, r); };
      [['imp', 250, 12.2], ['brain', 262, 12.4], ['beast', 336, 12.3], ['octo', 22, 12.4], ['body', 63, 12.3]].forEach(function (c) { const p = at(c[1], c[2]); h.tank(c[0], p[0], p[1]); });
      [[193, 10.4], [167, 10.4], [278, 11.7], [322, 11.7]].forEach(function (c) { const p = at(c[0], c[1]); h.column(p[0], p[1]); });
      [[247, 11.4], [208, 10.2], [118, 10.4], [60, 10.4], [8, 10.2], [352, 9.8]].forEach(function (c) { const p = at(c[0], c[1]); h.barrel(p[0], p[1]); });
      [[105, 12.1], [90, 12.2], [158, 12.2]].forEach(function (c) { const p = at(c[0], c[1]); h.tube(p[0], p[1], c[0] === 90); });
      [[188.6, 10.2], [171.4, 10.2]].forEach(function (c) { const p = at(c[0], c[1]); h.lamp(p[0], p[1]); });       // משני צדי דלת המעלית, מבחוץ
      world.CIRCLES.forEach(function (c) { const s = stairH(c.x, c.y); if (s > 1) c.top = s - 0.9; });        // עצם שמתחת למדרגות לא חוסם את מי שהולך עליהן
      /* החדר שלמעלה */
      const up = function (name, x, y, extra) { h.thing(name, x, y, 0, Object.assign({ lift: H }, extra || {})); };
      up('ELECA0', 43.9, 22, { h: 1.55, glow: true }); up('ELECA0', 43.9, 26, { h: 1.55, glow: true }); up('SUITA0', 38, 26.4); up('KEENA0', 37.8, 21.4, { h: 1.25, glow: true }); up('KEEND0', 43.2, 27, { h: 1.25 });
    }

    /* ---------- הקיר העגול: חיתוך של כל עמודה עם הגליל, ורצועות של מרקמים לפי הגובה ---------- */
    const BANDS = [
      [1.7, 1.7, ['COMPSTA1', 'COMPUTE1', 'COMPSTA2', 'COMPUTE1'], 0.7, 2], [3.4, 1.7, ['SILVER1', 'SHAWN2', 'SILVER1', 'PIPEWAL1'], 0.62], [3.6, 0.2, ['HAZARD'], 0.78],
      [6.8, 1.7, ['SHAWN2', 'SILVER2', 'TEKGREN1', 'SHAWN2'], 0.56], [7.0, 0.2, ['SUPPORT2'], 0.95], [10.0, 1.7, ['TEKGREN1', 'TEKGREN3', 'SHAWN2', 'TEKGREN3'], 0.52],
      [10.2, 0.2, ['HAZARD'], 0.7], [13.4, 1.7, ['TEKWALL4', 'SILVER2', 'TEKWALL4'], 0.5], [TALL, 0.2, ['SUPPORT2'], 0.6],
    ];
    function walls(cam, qd, zbuf, ld, lm) {
      const W = E.W, VH = E.VH + E.EX, SCALE = E.SCALE, buf = E.buf, camXs = E.camXs, HZ = cam.hz, TX = K.TEX.walls;
      const ox = cam.x - CX, oy = cam.y - CY, c = ox * ox + oy * oy - R * R, flash = E.flash() * 0.25, af = K.AREAS[arenaArea].f;
      for (let x = 0; x < W; x++) {
        const rx = cam.dx + cam.px * camXs[x], ry = cam.dy + cam.py * camXs[x], a = rx * rx + ry * ry, b = 2 * (ox * rx + oy * ry), disc = b * b - 4 * a * c;
        const t = disc < 0 ? -1 : (-b + Math.sqrt(disc)) / (2 * a);
        if (t <= 0.02) { zbuf[x] = 1e9; for (let y = 0; y < VH; y++) qd[y * W + x] = 1e9; continue; }
        const hx = ox + rx * t, hy = oy + ry * t; zbuf[x] = t;
        let ang = Math.atan2(hy, hx); if (ang < 0) ang += Math.PI * 2;
        const uw = ang * R, bay = Math.floor(uw / BAY), bu = uw - bay * BAY, rib = bu < 0.42, round = rib ? (bu < 0.09 || bu > 0.33 ? 0.82 : 1.2) : 0.84 + 0.18 * Math.sin(Math.PI * (bu - 0.42) / (BAY - 0.42));
        const win = hx > 0 && hy > ROOM.y0 - CY && hy < ROOM.y1 - CY, far = Math.max(0.34, Math.min(1.12, 1.17 - t * 0.024)) * round;
        const top = HZ - SCALE * (TALL - cam.z) / t, bot = HZ + SCALE * cam.z / t;
        let cur = -1, tex = null, tx = 0, lf = 0, zTop = 0, per = 0;
        for (let y = 0; y < VH; y++) {
          const i = y * W + x; qd[i] = t;
          if (y + 0.5 < top || y + 0.5 > bot) continue;
          const z = cam.z - (y + 0.5 - HZ) * t / SCALE;
          if (win && z > H && z < UC) { qd[i] = 1e9; continue; }                        // החלון: דרכו רואים את החדר שלמעלה
          ld[i] = t; lm[i] = 0;
          let k = 0; while (k < BANDS.length - 1 && z > BANDS[k][0]) k++;
          if (k !== cur) {
            cur = k; const band = BANDS[k], list = band[2];
            const n = band[4] ? Math.floor(uw / band[4]) : bay + k;
            tex = TX[rib && band[1] > 0.5 ? 'SUPPORT2' : list[n % list.length]]; zTop = band[0]; per = band[1] > 0.5 ? 128 / 1.7 : 64;
            if (tex) tx = (Math.floor(uw * 64) % tex.w + tex.w) % tex.w;
            lf = Math.max(0.1, Math.min(1, Math.round(Math.min(1.2, band[3] * far * af + flash) * 24) / 24));
          }
          if ((z > 6.46 && z < 6.58) || (z > 12.86 && z < 12.98)) { if (!(bay & 1) && bu > 1.6 && bu < BAY - 1.2) { const v = Math.max(0.6, af) * Math.max(0.6, 1 - t * 0.012) * (S.lamps === undefined ? 1 : S.lamps * S.lamps); buf[i] = (0xff000000 | ((z > 10 ? 150 : 190) * v << 16) | (((z > 10 ? 220 : 255) * v) << 8) | ((z > 10 ? 255 : 205) * v)) >>> 0; lm[i] = 1; continue; } }
          if (!tex) { buf[i] = 0xff101010; continue; }
          const ty = ((Math.floor((zTop - z) * per) % tex.h) + tex.h) % tex.h;
          buf[i] = E.shade(tex.data[ty * tex.w + tx], lf);
        }
      }
    }

    /* ---------- האור של המבנה: מסכי העמדה (בצבע של מה שמוצג בהם), פסי התאורה, המעלית, החדר שלמעלה והפורטלים ---------- */
    const STRIPS = [];
    for (let i = 0; i < 6; i++) { const p = pol(i * 60 + 30, R - 0.9); STRIPS.push([p[0], p[1], 6.4, 4.6, 0.3, 0.55, 0.4]); }
    for (let i = 0; i < 4; i++) { const p = pol(i * 90 + 15, R - 0.9); STRIPS.push([p[0], p[1], 12.7, 4.6, 0.28, 0.45, 0.62]); }
    [0, 80, 150, 215].forEach(function (a, i) { const p = pol(a, R - 0.7); STRIPS.push([p[0], p[1], 1, 3, i & 1 ? 0.12 : 0.1, i & 1 ? 0.3 : 0.5, i & 1 ? 0.62 : 0.28]); });       // קירות המחשבים שלמטה
    [188.6, 171.4].forEach(function (a) { const p = pol(a, 10); STRIPS.push([p[0], p[1], 0.9, 3, 0.85, 0.68, 0.4]); });                          // המנורות שליד המעלית
    function lights(add, now, scr) {
      STRIPS.forEach(function (s) { add(s[0], s[1], s[2], s[3], s[4], s[5], s[6]); });
      const t = scr.tint, cams = S.screens === 'cams';       // בתקלה: הצבע והעוצמה באים מהשלט המהבהב עצמו
      const tinted = function (c) { const m = 1.55 / Math.max(1.55, (c[0] + c[1] + c[2]) / 255); return [c[0] / 255 * m, c[1] / 255 * m, c[2] / 255 * m]; };       // מסך לבן לא שורף את הקיר
      const col = cams ? [0.32, 1, 0.55] : tinted(t);
      const k = (cams ? 1.15 + 0.12 * Math.sin(now * 23) + (Math.random() < 0.06 ? 0.35 : 0) : 0.75 + scr.power * 3.4) * S.dim;
      const panel = function (a, r, z, rad, m) { const p = pol(a, r); add(p[0], p[1], z, rad, col[0] * k * m, col[1] * k * m, col[2] * k * m); };
      panel(CONSOLE, R - 2.2, 2.4, 7, 1.05); panel(CONSOLE - 15, R - 2, 1.5, 5, 0.65); panel(CONSOLE + 15, R - 2, 1.5, 5, 0.65);
      panel(CONSOLE, R - 2.1, 5.6, 7.5, 0.7); panel(CONSOLE, R - 6.5, 4.4, 15, 0.42);                    // והשפך הרחב: כל התא נצבע
      const u = tinted(t), uk = 0.55 + scr.power * 2.2;
      [22.3, 25.7].forEach(function (y) { add(44, y, H + 1.9, 4.6, u[0] * uk, u[1] * uk, u[2] * uk); });                         // המסכים בחדר שלמעלה
      if (S.broken) add(35.6, CY, H + 1.8, 7, u[0] * uk * 0.55, u[1] * uk * 0.55, u[2] * uk * 0.55);
      add(37.8, 21.4, H + 0.8, 3.6, 0.35, 1.6, 0.4); add(43.6, 22, H + 1, 3, 0.4, 0.65, 1.5); add(43.6, 26, H + 1, 3, 0.4, 0.65, 1.5);
      add(36.1, 26.3, H + 2.5, 3, 1.05, 0.55, 0.18);                                     // מנורה כתומה בקצה המשטח
      add(12.3, 24, 1.62, 2.8, 0.85, 1, 0.65);                                                    // התקרה של המעלית
      [22.4, 24, 25.6].forEach(function (x) { const v = 1 + 0.14 * Math.sin(now * 3.1 + x * 2.3) + 0.07 * Math.sin(now * 11 + x); add(x, 32.6, 0.2, 5.2, 1.4 * v, 0.46 * v, 0.07 * v); });      // הלבה: מלמטה
      add(24, 32.2, 3.2, 11, 0.8, 0.24, 0.05);
      if (S.cable.spark > 0.02) [[1, S.cable.a], [2, S.cable.b]].forEach(function (c) { if (c[1] <= 0) return; const p = socket(c[0]), s = S.cable.spark * (0.7 + Math.random() * 0.6); add(p[0] + PANEL.n[0] * 0.3, p[1] + PANEL.n[1] * 0.3, p[2], 2.7, 1.2 * s, 1.45 * s, 2.1 * s); });     // הניצוצות מהשקעים
      PORTALS.forEach(function (p, i) { if (!PQ[i] || !PQ[i].open) return; const c = pol(p.a, R - 1.1), v = 1 + 0.25 * Math.sin(now * 9 + i * 2) + (Math.random() < 0.08 ? 0.5 : 0); add(c[0], c[1], 1.1, 6.5, 1.8 * v, 0.28 * v, 2.1 * v); });
    }

    /* ---------- מה שמשתנה: דלתות, שער, זכוכית ---------- */
    function quads(list, view) {
      elevatorQuads(list); if (view) cables(list, view);
      if (S.wreck || S.broken) WRECKQ.forEach(function (g) { list.push(g); }); else if (S.gate < 0.99) GATEQ.forEach(function (g) { list.push(g); });       // השער לא שוקע לרצפה: שלם ועומד, או שבור וזרוק
      GLASS.forEach(function (p) { if (!S.broken || !p.gap) list.push(p.q); });
      if (S.broken) REMAINS.forEach(function (p) { list.push(p.q); });
      return list;
    }

    /* ---------- מצלמות האבטחה: תמונה אמיתית של החדר שלמעלה, מוקטנת ועם רעש של מסך ---------- */
    const aim = function (x, y, z, tx, ty, tz) { const d = Math.max(0.6, Math.hypot(tx - x, ty - y)); return { x: x, y: y, z: z, a: Math.atan2(ty - y, tx - x), hz: Math.max(-330, Math.min(420, E.HORIZON + (tz - z) * E.SCALE / d)) }; };
    const CAMW = 160, CAMH = 90;
    let queue = [], bases = [], camT = 0;
    function shoot() {
      queue = [[44.4, 20.9, 13.15, 41, 24.2, 11.3], [44.4, 27.1, 13.15, 41, 23.8, 11.2], [44.6, 25.2, 11.75, 35, 23.6, 10.5], [37.05, 24.35, 11.55, 41, 24, 11.38], [31.2, 23.8, 11.25, 41, 24, 11.15], [19, 31, 12.7, 37, 23.6, 11.2]].map(function (c, i) { return { n: i, cam: aim(c[0], c[1], c[2], c[3], c[4], c[5]) }; });
    }
    function prerender(render) {
      if (!queue.length) return;
      const s = queue.shift(); render(s.cam);
      const full = E.canvasOf(E.W, E.VH + E.EX), fg = full.getContext('2d'), im = fg.createImageData(E.W, E.VH + E.EX);
      new Uint32Array(im.data.buffer).set(E.buf.subarray(0, E.W * (E.VH + E.EX))); fg.putImageData(im, 0, 0);
      const small = E.canvasOf(CAMW + 20, CAMH + 10), g = small.getContext('2d');
      if (s.n === 3) g.drawImage(full, 70, E.HORIZON + E.EX - 50, 180, 100, 0, 0, CAMW + 20, CAMH + 10); else g.drawImage(full, 11, E.EX, 298, E.VH, 0, 0, CAMW + 20, CAMH + 10);       // מצלמה 4 היא תקריב על הבקבוק: כמעט פיקסל על פיקסל, שהתווית תיקרא
      const d = g.getImageData(0, 0, CAMW + 20, CAMH + 10), p = d.data;
      for (let i = 0; i < p.length; i += 4) { const l = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; p[i] = p[i] * 0.42 + l * 0.22; p[i + 1] = p[i + 1] * 0.48 + l * 0.46; p[i + 2] = p[i + 2] * 0.42 + l * 0.24; }       // גוון ירקרק של מצלמה
      g.putImageData(d, 0, 0); bases[s.n] = small; camT = 0;
    }
    function feed(now, clock) {
      if (S.screens !== 'cams' || now - camT < 0.12) return;
      camT = now;
      for (let n = 0; n < 6; n++) {
        const b = bases[n]; if (!b) continue;
        const c = E.canvasOf(CAMW, CAMH), g = c.getContext('2d'), still = n === 3 ? 0.35 : 1, px = 10 + Math.round(Math.sin(clock * 0.45 + n * 2) * 8 * still), py = 5 + Math.round(Math.sin(clock * 0.31 + n) * 4 * still);
        g.drawImage(b, px, py, CAMW, CAMH, 0, 0, CAMW, CAMH);
        g.fillStyle = 'rgba(0,0,0,0.13)'; for (let y = 0; y < CAMH; y += 3) g.fillRect(0, y, CAMW, 1);
        const band = Math.floor(clock * 34 + n * 23) % 130 - 20; g.fillStyle = 'rgba(190,255,200,0.07)'; g.fillRect(0, band, CAMW, 9);
        for (let k = 0; k < 70; k++) { g.fillStyle = k % 2 ? 'rgba(220,255,220,0.4)' : 'rgba(0,0,0,0.4)'; g.fillRect(Math.random() * CAMW | 0, Math.random() * CAMH | 0, 1, 1); }
        if (Math.random() < 0.05) { const y = Math.random() * (CAMH - 6) | 0; g.drawImage(c, 0, y, CAMW, 5, (Math.random() * 12 | 0) - 6, y, CAMW, 5); }
        g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(2, 2, 25, 9); E.text3(g, 'CAM ' + (n + 1), 4, 4, '#d8ffd8');
        if (Math.floor(clock * 2) % 2) { g.fillStyle = '#ff3020'; g.fillRect(CAMW - 11, 4, 5, 5); }
        E.text3(g, '0' + (n + 2) + ':' + String((n * 7 + 14) % 60 + 100).slice(1), CAMW - 24, CAMH - 9, '#d8ffd8');       // השעה במצלמה עומדת: זה לא פרט שצריך למשוך את העין
        K.TEX.walls['CAM' + n] = E.dataOf(c);
      }
    }
    const camsReady = function () { return !queue.length && !!bases[5]; };

    return {
      S: S, glowHigh: glowHigh, signSpot: signSpot, signHit: signHit, signTick: signTick, signClean: sign, layout: layout, furnish: furnish, walls: walls, quads: quads, ground: ground, barred: barred, crack: crack, screens: screens, focus: focus, portal: portal, floorNo: floorNo,
      shoot: shoot, prerender: prerender, feed: feed, camsReady: camsReady, aim: aim, lights: lights, lavaFloor: lavaFloor, socket: socket, panel: PANEL,
      init: function (engine) { E = engine; textures(); }, glassTextures: glassTextures,
      get arena() { return arenaArea; }, get upper() { return upperArea; },
    };
  }

  window.DOOM_CHAMBER = { MW: MW, MH: MH, TALL: TALL, CX: CX, CY: CY, R: R, H: H, UC: UC, ROOM: ROOM, LAND: LAND, PLANK: PLANK, GLASSX: GLASSX, GAP: GAP, LAVA: LAVA, STAIR: STAIR, EL: EL, CONSOLE: CONSOLE, PORTALS: PORTALS, PILLARS: PILLARS, pol: pol, angOf: angOf, stairH: stairH, setup: setup };
})();
