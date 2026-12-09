/* קרב הבוס: הפלאפל הגדול (doom.html?level=boss). הציור והמנוע הם של js/doom.js ו-js/doom-lab.js; האולם: js/doom-chamber.js;
   כאן: הבוס, השלבים והסצנות, בקבוק הטחינה, מסמך המחקר, הקפיצה עם הסכין והמסך של הניצחון. הקובץ נטען גם בשלב המעבדה, בשביל מסמך המחקר.
   הציורים מורכבים ממה שכבר יש: הבוס מ-assets/falafel.png, הבקבוק מ-assets/upgrades/tahini.png, מאור מגוף שלישי מהחייל של Freedoom עם הפרצוף מ-assets/doom/faces.png,
   הסכין מ-js/doom-art.js, והצלילים של Freedoom. זכוכית, סדקים ועשן הם אפקטים שמחושבים בקוד.
   הכניסה (ELEVATOR, INTRO: סיור המצלמות, LOOK: מהעיניים, READY: מאור מגוף שלישי) ותחילת PHASE_1 נעולות על שיר הקרב: CFG.road.
   המצבים (STATES), לפי הסדר: ELEVATOR, INTRO, LOOK, READY, PHASE_1, LAVA_DIVE, PHASE_2, GLASS_DESTRUCTION, CABLE_SHORT, WINDOW_BREAK, BREACH, CONSOLE, DOCUMENT, AFTER_READ, CLIMB, SQUEEZE_BOTTLE_LIFT,
   PLANK_WALK, PLANK_SQUEEZE, STEP_BACK, RUNUP, FINAL_JUMP, CINEMATIC_ORBIT, CINEMATIC_FALL, KNIFE_IMPACT, STAB_FREEZE, EXPLOSION, RETURN_TO_FPS,
   CREDITS, VICTORY, DONE. (BACK_TO_LIFT ו-LIFT_OUT, ההליכה אל המעלית, כרגע לא בתוך הרצף.)
   מ-SQUEEZE_BOTTLE_LIFT ועד CREDITS הסצנות נעולות על השיר: הזמנים ב-CFG.CUE.
   בזמן משחק אין מבט למעלה ולמטה. המבט נוטה רק כשהמצלמה בסצנה (cam.hz), ובסצנות אפשר להסיט את הראש קצת לצדדים. */
(function () {
  'use strict';

  const CH = window.DOOM_CHAMBER, MW = CH.MW, MH = CH.MH, TALL = CH.TALL, H = CH.H, UC = CH.UC, CX = CH.CX, CY = CH.CY;
  /* ---------- כוונון ---------- */
  const CFG = {
    hp: 9000, phase2At: 0.65, glassAt: 0.35, afterTahini: 0.1,
    slow: 0.11,                                               // מהירות הזמן בהילוך האיטי, בקפיצה ובסיבוב
    air: 1.45,                                                // כמה זמן עולם לוקחת הקפיצה
    /* ציר הזמן של הרצף האוטומטי, מרגע שרואים את הבקבוק במצלמות ועד הדקירה, בשניות. כל רגע בנפרד, כדי שאפשר יהיה
       להאריך אחד ולקצר אחר ולהתאים לשיר. הוא לעולם לא מחכה לשחקן ולא משתנה בגלל לחיצות: זה תמיד קורה, והשאלה היא
       רק אם השחקן משתתף. שום לחיצה לא מזיזה את הזמן: מהרגע שמרימים את הבקבוק הכול נעול על השיר (CUE). */
    BEATS: { console: 7.6, doc: 12, still: 1, raise: 1.2, look: 1.4, climb: 13, lift: 6.4, walk: 11.4, aim: 1.4, squeeze: 6, fall: 2.2, back: 3, jump: 1.6, dive: 0.52 },
    /* הפסקול של הסוף. הזמנים בשניות בתוך הקובץ: הסימונים של בני (בעורך: שניות:פריימים, 25 בשנייה) ועוד 0.06 שבהן המכות באמת יושבות.
       בייצוא הארוך יש 17.56 שניות נוספות בהתחלה. מרימים את הבקבוק ב-32.3, כדי שב-"Harder, Closer" (65.45) כבר עומדים עם הסכין ומביטים למעלה (RUNUP מתחיל ב-64), וה-NOW לא זז.
       מה שלפני זה מתחיל לעלות לאט מעמדת הבקרה (fadeIn); אם יוצא שהשיר צריך להתחיל לפני השנייה 0, הוא פשוט נכנס כמה שניות אחרי העמדה.
       start: מרימים את הבקבוק. run: "NOW", רצים. fall..fall6: מכות התוף, כל מכה זווית. hush: שקט קצר, הזמן כמעט עוצר. pov: הדקירה מהעיניים.
       boom: הפיצוץ, ומ-side עד smoke הזוויות שלו. land: מאור נוחת. phone: חוזרים לעיניים. rage: אחרי המילה thing מתחילים לרעוד. ring / up: בנימין מתקשר, מרימים את הטלפון.
       hang: ניתוק. drop: מסך שחור, לוגו וקרדיטים. finale: המכה הגדולה שבסוף, הלוגו חוזר בבום. fade: דועכים. over: נגמר */
    song: 'assets/doom/songs/falafel-last-scene.m4a',
    words: 'assets/doom/songs/falafel-last-scene.sync.json',          // המילים שהמסכים קוראים בסוף, והזמן של ה-NOW
    fadeIn: 9,                                                // כמה זמן לוקח לשיר לעלות מאפס, מעמדת הבקרה
    CUE: { start: 32.3, run: 70.11, fall: 75.7, fall2: 76.1, fall3: 76.5, hush: 76.88, back: 77.94, fall5: 78.34, fall6: 78.74, pov: 79.02, freeze: 79.68, boom: 80.14,
      side: 82.4, high: 84.82, lava: 87.96, bottle: 90.6, knife: 93.52, floor: 95.94, land: 98.14, smoke: 103.02,
      phone: 111.46, ring: 113.96, up: 114.86, rage: 118.7, hang: 121.48, drop: 122.48, finale: 184.9, fade: 194.4, over: 196.6 },
    /* הפיצוץ הוא אירוע אחד רצוף, והזוויות רק מצלמות אותו (הזמנים שלהן ב-CUE). knife כמה לפני זווית הרצפה הסכין מגיעה לאוויר שלה, fall כמה היא נופלת, drop כמה זמן הצניחה של מאור */
    BLAST: { knife: 0.2, fall: 0.6, drop: 0.52 },
    /* שיר הקרב ("The Iron Horde Awakens"): מתחיל כשהמעלית נעצרת, ומלווה את הכניסה ואת כל הקרב. הזמנים בשניות בתוך הקובץ.
       at: כמה שניות אחרי תחילת הנסיעה במעלית הוא מתחיל. look: מכת התוף (02:01), מבט ראשון עליו. pov: (45:01) מהעיניים של מאור.
       ready: מאור מגוף שלישי. play: (55:00) השליטה חוזרת. drop: הגיטרות, והוא מתעורר. אם הקרב ארוך מהשיר: ב-end קופצים אל again, 143 פעימות אחורה (על הפעימה).
       out: כמה זמן לוקח לו לדעוך כששיר הסוף מתחיל לעלות, בעמדת הבקרה */
    road: { src: 'assets/doom/songs/the-iron-horde-awakens.m4a', at: 5.1, look: 2.04, pov: 45.04, ready: 51.86, play: 55, drop: 58.9, end: 235.01, again: 109.7, out: 3.5 },
    vol: { road: 0.8, end: 0.85 },                           // העוצמה של כל שיר, לפני הסליידרים
    /* הנמכת המוזיקה: במסמך (העוצמה בסליידר "המוזיקה בזמן המסמך", וגם עמומה, כמו שהתמונה מטושטשת), ובזמן דיבור.
       down / up: כמה מהר יורדים, וכמה לאט חוזרים (מהנמוך חזרה למעלה, לא מאפס) */
    duck: { voice: 0.45, down: 6, up: 1.3, muffle: 2200 },
    /* דיבובים: קובץ לכל שורת דיבור. כשיגיעו, מוסיפים כאן שורה:  'boss.say.wait': 'assets/doom/voice/wait.mp3'
       השורה תתנגן יחד עם הכתובית שלה, והמוזיקה תרד בזמן הדיבור */
    voice: {},
    subtitles: false,                                         // הכתוביות באנגלית של מאור (boss.say) לא מוצגות. הדיבובים, כשיהיו, ינוגנו בלי כתובית
    push: 0,                                                 // לחיצות לא מזרזות כלום (0). הן מורגשות ביד: רעידה, מאמץ, התזה חזקה יותר
    floor: 0.42,                                              // המהירות הנמוכה ביותר, כחלק מהמהירות הממוצעת: הוא אף פעם לא עומד ומחכה
    maxFoes: [2, 5],                                          // כמה אויבים מהפורטלים יכולים להיות ערים יחד: [שלב 1, שלב 2]
    dmg: { roll: [15, 23], ball: [8, 11], ring: [11, 16], rain: [10, 14], land: [14, 22], fire: [6, 8] },      // [שלב 1, שלב 2]
    /* קצב הקרב. resist: כמה מכל פגיעה מגיע אליו. dps: כמה חיים לכל היותר אפשר להוריד לו בשנייה (burst: רזרבה לנשק כבד), כדי שאף נשק לא ימחק פאזה.
       grace: אחרי מכה ממנו מאור מוגן רגע, כדי שלא ימות מרצף מכות באותה שנייה */
    resist: [0.55, 0.45], dps: [115, 85], burst: 230, grace: 0.75,
    lava: { jump: 1.5, sink: 0.8, wait: 1.7, out: 1.3, land: 1.1, roar: 1.8 },       // הקאט בין הפאזה הראשונה לשנייה: כל רגע בנפרד (בשביל השיר)
  };
  CFG.lead = ['console', 'doc', 'still', 'raise', 'look', 'climb'].reduce(function (s, k) { return s + CFG.BEATS[k]; }, 0);       // כל הרצף שרץ לבד מעמדת הבקרה עד הרמת הבקבוק: השיר מתחיל כך שיגיע לשם בדיוק
  CFG.splash = CFG.CUE.freeze - CFG.CUE.pov - CFG.BEATS.dive;   // כמה זמן רואים את הלהב בפנים, מהעיניים, עד הקאט החוצה
  const SHOTS = ['wide', 'side', 'high', 'lava', 'bottle', 'knife', 'floor', 'smoke'], FLOORSHOT = 6;       // זוויות הפיצוץ, לפי הסדר
  const R = 1.25;                                            // רדיוס הבסיס של הבוס. כמה הוא גדול בפועל: R * B.swell
  const FIGHT = 1.5, SHOW = 2, BR = R * FIGHT;               // בקרב הוא גדול פי 1.5 מהבסיס (BR: הרדיוס שבו נלחמים), ובסצנות הסינמטיות פי 2
  const HOME = [27, 24], FALL = [19.5, 24], BOTTLE = [41, 24];
  const SPOT = CH.pol(CH.CONSOLE, CH.R - 3.4);               // איפה עומדים מול עמדת הבקרה
  const ITEMS = [['medkit', 150, 9.5, 28], ['medkit', 255, 10.4, 28], ['medkit', 30, 10.2, 28], ['medkit', 330, 10.4, 35], ['health', 200, 8, 20], ['health', 60, 8.5, 20], ['health', 275, 6, 25],
    ['stim', 140, 6, 14], ['stim', 220, 6, 14], ['stim', 40, 6, 14], ['stim', 320, 6, 14], ['soul', 109, 10.6, 75], ['megaarmor', 350, 11, 70], ['armor', 230, 10.2, 45],
    ['bullbox', 170, 9, 18], ['bullbox', 10, 8, 18], ['bull', 90, 5, 12], ['bull', 270, 9, 12], ['shelbox', 120, 8.5, 20], ['shel', 300, 6.5, 14], ['shel', 190, 6, 14],
    ['cellpack', 70, 10.4, 22], ['cell', 250, 7, 16], ['rocketbox', 130, 10.8, 30], ['rocket', 345, 7, 14], ['rocket', 110, 6.5, 14], ['rocket', 215, 9.6, 16], ['gren', 52, 8.2, 25], ['gren', 310, 9.8, 25]];
  /* מה יוצא מכל פורטל (לפי הסדר ב-CH.PORTALS), כמה בסך הכול, ואחרי כמה שניות הוא נפתח. השלישי נפתח רק בשלב 2 */
  const POOLS = [{ pool: ['zombie', 'imp', 'zombie', 'guard'], left: 5, after: 6 }, { pool: ['imp', 'guard', 'skull', 'zombie'], left: 4, after: 16 }, { pool: ['beast', 'imp', 'skull', 'beast'], left: 6, after: 4, phase2: true }];
  const T = function (id) { const e = window.CONTENT.get(id); return e ? e.show : id; };
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  const lerp = function (a, b, k) { return a + (b - a) * k; };
  const ease = function (k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const angDiff = function (a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); };
  const lerpAng = function (a, b, k) { return a + angDiff(b, a) * k; };
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const hash3 = function (x, y, z) { let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (z | 0) * 1442695041; n = (n ^ (n >>> 13)) * 1274126177; return (((n ^ (n >>> 16)) >>> 0) % 100000) / 100000; };
  function noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const n = function (a, b, c) { return hash3(xi + a, yi + b, zi + c); };
    return lerp(lerp(lerp(n(0, 0, 0), n(1, 0, 0), u), lerp(n(0, 1, 0), n(1, 1, 0), u), v), lerp(lerp(n(0, 0, 1), n(1, 0, 1), u), lerp(n(0, 1, 1), n(1, 1, 1), u), v), w);
  }
  const canvasOf = function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dataOf = function (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, data: new Uint32Array(d.data.buffer), canvas: c }; };
  const image = function (src, then) { const im = new Image(); im.onload = function () { if (then) then(im); }; im.src = src; return im; };

  /* ---------- מסמך המחקר (גם במעבדה): המסמך של משרד הבריאות בעברית, מ-js/content/clicker/documents.js ---------- */
  const SEEN = 'doom.doc8821';
  const MARKS = [['doc.research.10', 'doc.research.10a', 'doc.research.11'], ['doc.research.12', 'doc.research.12a', 'doc.research.13']];       // כל קטע גזור מהדף: השורה שמעל, השורה המסומנת (הדגל {mark} בקובץ הטקסט), והשורה שמתחת
  const standName = function () { try { const s = JSON.parse(localStorage.getItem('falafelClicker.save.v1') || 'null'); if (s && s.name) return String(s.name); } catch (e) { /* ignore */ } return (window.GAME && window.GAME.DEFAULT_NAME) || ''; };
  const docData = function () {
    const body = window.CONTENT.pool('doc.research').filter(function (e) { return !/\.title$/.test(e.id); });
    return { icon: 'form', body: body };
  };
  let closeDoc = null;
  const seenDoc = function () { try { return sessionStorage.getItem(SEEN) === '1'; } catch (e) { return false; } };
  function readDoc(E) {                                       // במעבדה: פותח את המסמך ועוצר את המשחק עד שסוגרים
    if (closeDoc) return;
    try { sessionStorage.setItem(SEEN, '1'); } catch (e) { /* ignore */ }
    E.hold(true); E.sfx('itemback', 0.6);
    closeDoc = PAPER.view(docData(), standName(), { label: 'MH-8821-B', onClose: function () { closeDoc = null; E.hold(false); } });
  }
  function docModal(e) {                                      // כשהמסמך פתוח, המקשים שייכים לו
    if (!closeDoc) return false;
    if (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) closeDoc(); }
    return true;
  }
  function paperTexture() {                                   // דף קטן שמונח על שולחן
    const c = canvasOf(32, 40), g = c.getContext('2d');
    g.fillStyle = '#e8e2cc'; g.fillRect(0, 0, 32, 40); g.fillStyle = '#4a5a6a'; g.fillRect(11, 3, 10, 5);
    g.fillStyle = '#5a5448'; for (let y = 12; y < 36; y += 3) g.fillRect(4, y, 18 + ((y * 7) % 7), 1);
    g.fillStyle = '#ffe23a'; g.fillRect(3, 23, 27, 3); g.fillStyle = '#3a3428'; g.fillRect(4, 24, 22, 1);
    return dataOf(c);
  }

  /* ============================================================ השלב ============================================================ */
  function setup(K) {
    let E = null;
    const C = CH.setup(K);
    let bottleCircle = null, anthem = null;

    function layout() { C.layout(); }
    function furnish(h) {
      C.furnish(h, K.W3());
      bottleCircle = { x: BOTTLE[0], y: BOTTLE[1], r: 0.62 }; K.W3().CIRCLES.push(bottleCircle);
    }

    function glassTextures() {
      const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const make = function (w, h, fn) { const c = canvasOf(w, h), g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = fn(x, y, B4[(y & 3) * 4 + (x & 3)] / 16); if (!k) continue; const i = (y * w + x) * 4; im.data[i] = k[0]; im.data[i + 1] = k[1]; im.data[i + 2] = k[2]; im.data[i + 3] = k[3] || 255; } g.putImageData(im, 0, 0); return dataOf(c); };
      /* שקיפות: ערך רביעי מתחת ל-128 הוא כמה הזכוכית מכסה (128 = הכול) */
      K.TEX.walls.BGLASS = make(64, 128, function (x, y) {
        if (y >= 63 && y < 68) return ((x + y) >> 2) & 1 ? [214, 180, 40] : [30, 28, 20];
        if (x < 1 || x > 62) return [120, 140, 150];
        const streak = (x + (y >> 1)) % 61; if (streak < 4) return [214, 238, 244, 62]; if (streak > 8 && streak < 11) return [214, 238, 244, 40];
        return y > 66 ? [112, 142, 150, 66] : [128, 168, 184, 28];
      });
      const edge = function (x, h, s) { return h * (0.2 + 0.75 * Math.abs(((x + s) % 19) - 9.5) / 9.5 * (0.5 + hash3((x + s) / 19 | 0, s, 3))); };
      const glass = function (x, y, b, near) { return near ? [226, 244, 250] : [136, 180, 196, 56]; };
      K.TEX.walls.BSHTOP = make(64, 64, function (x, y, b) { const e = edge(x, 62, 4); return y < e ? glass(x, y, b, e - y < 2) : null; });
      K.TEX.walls.BSHBOT = make(64, 32, function (x, y, b) { const e = 31 - edge(x, 30, 11); return y > e ? glass(x, y, b, y - e < 2) : null; });
      K.TEX.walls.BSHSIDE = make(32, 128, function (x, y, b) { const e = edge(y, 30, 7); return x < e ? glass(x, y, b, e - x < 2) : null; });
      /* שברים בודדים: מצולע לא סדור, רובו שקוף, ובשתיים מהצלעות שפה לבנה שתופסת את האור. GSH עפים, GSF שוכבים על הרצפה (מעט פחות שקופים) */
      K.TEX.walls.BSHADE = make(48, 48, function (x, y, b) { const d = Math.hypot(x - 23.5, y - 23.5) / 23.5; if (d >= 1) return null; const a = Math.round((d < 0.55 ? 104 : 104 * (1 - (d - 0.55) / 0.45)) + (b - 0.5) * 10); return a < 8 ? null : [2, 6, 2, a]; });       // הצל שמתחת לבקבוק
      for (let n = 0; n < 8; n++) {
        const corners = 3 + (n % 3), P = []; for (let i = 0; i < corners; i++) { const a = (i + hash3(n, i, 41) * 0.7) / corners * 6.283, r = (i === n % corners ? 15.5 : 6 + hash3(i, n, 43) * 8.5); P.push([16 + Math.cos(a) * r, 16 + Math.sin(a) * r * (n % 3 === 1 ? 0.55 : 1)]); }
        const shard = function (inner, mid) {
          return make(32, 32, function (x, y) {
            let inside = false, near = 99, side = 0;
            for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
              const a = P[i], b = P[j]; if ((a[1] > y + 0.5) !== (b[1] > y + 0.5) && x + 0.5 < (b[0] - a[0]) * (y + 0.5 - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
              const ex = b[0] - a[0], ey = b[1] - a[1], k = clamp(((x + 0.5 - a[0]) * ex + (y + 0.5 - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1), d = Math.hypot(x + 0.5 - a[0] - ex * k, y + 0.5 - a[1] - ey * k);
              if (d < near) { near = d; side = i; }
            }
            if (!inside) return null;
            if (near < 1.7 && side % corners < 2) return side % corners === 0 ? [244, 253, 255] : [178, 216, 228];
            if (near < 1) return [150, 196, 210, mid + 30];
            const streak = (x * 2 + y + n * 7) % 29;
            return streak < 3 ? [226, 246, 250, mid + 18] : [140, 188, 204, inner];
          });
        };
        K.TEX.walls['GSH' + n] = shard(34, 46); K.TEX.walls['GSF' + n] = shard(72, 86);
      }
      K.TEX.walls.PAPER044 = paperTexture();
    }
    /* ---------- שברי הזגוגית: מלבנים קטנים בעולם עצמו, שמסתובבים באוויר, ונשארים שוכבים בחדר העליון ---------- */
    const SHARDS = []; let LITTER = null;
    const onDeck = function (x, y) { return (x > CH.LAND.x0 && x < CH.ROOM.x1 && y > CH.ROOM.y0 && y < CH.ROOM.y1) || (x > CH.PLANK.x0 && x <= CH.LAND.x0 && y > CH.PLANK.y0 && y < CH.PLANK.y1); };
    function shatter() {
      SHARDS.length = 0;
      for (let i = 0; i < 340; i++) {
        const inward = i % 6 === 0, y = rand(20.7, 25.5), z = rand(CH.H + 0.25, CH.UC - 0.25), big = i % 7 === 0, mid = (y - 23.5) * rand(0.2, 1.5), atUs = i % 3 === 0 ? rand(0.8, 3.4) : 0;       // שליש עפים אל המצלמה
        SHARDS.push({ x: CH.GLASSX + (inward ? 0.15 : -0.15), y: y, z: z, vx: (inward ? 1 : -1) * rand(0.7, big ? 4.6 : 7.2), vy: mid + rand(-2.4, 2.4) + (inward ? 0 : atUs), vz: rand(-0.9, 3.4) + (z - 11.7) * 1.1, a: rand(0, 6.283), b: rand(-1.4, 1.4), c: rand(0, 6.283), wa: rand(-9, 9), wb: rand(-11, 11), wc: rand(-8, 8),
          s: big ? rand(0.36, 0.66) : i % 3 === 1 ? rand(0.07, 0.17) : rand(0.17, 0.34), n: i % 8, wait: i % 4 === 3 ? rand(0.05, 0.55) : 0, still: false, bounced: false });       // רבע מהם ניתקים רגע אחרי, מהמסגרת
      }
    }
    function shardTick(dt) {
      for (let i = SHARDS.length - 1; i >= 0; i--) {
        const o = SHARDS[i]; if (o.still) continue; if (o.wait > 0) { o.wait -= dt; continue; }
        const was = o.z; o.vz -= 6.2 * dt; o.vx *= 1 - dt * 0.35; o.vy *= 1 - dt * 0.35; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.wa * dt; o.b += o.wb * dt; o.c += o.wc * dt;
        if (o.x > CH.ROOM.x1 - 0.15) { o.x = CH.ROOM.x1 - 0.15; o.vx *= -0.2; }
        if (onDeck(o.x, o.y) && was >= CH.H && o.z <= CH.H + 0.012) {
          o.z = CH.H + 0.008 + (i % 40) * 0.0001;
          if (!o.bounced && o.vz < -2) { o.bounced = true; o.vz *= -0.22; o.vx *= 0.5; o.vy *= 0.5; o.wa *= 0.4; o.wb *= 0.4; }
          else { o.still = true; o.b = 1.5708; }
        } else if (o.z < 0.02) SHARDS.splice(i, 1);                    // מה שנפל אל האולם נעלם למטה
      }
    }
    function litter() {                                       // מה שנשאר על רצפת החדר העליון והמשטח: צפוף ליד הזגוגית, ומתפזר ממנה
      LITTER = [];
      for (let i = 0; i < 230; i++) {
        const far = Math.pow(hash3(i, 1, 51), 1.5), deck = i % 6 === 0, x = deck ? CH.GLASSX - 0.2 - far * 2 : CH.GLASSX + 0.2 + far * 7.2, y = 23.5 + (hash3(i, 2, 53) - 0.5) * (3.4 + far * 3.6);
        if (!onDeck(x, y)) continue;
        const s = i % 9 === 0 ? 0.32 + hash3(i, 3, 5) * 0.22 : 0.07 + hash3(i, 4, 7) * hash3(i, 4, 7) * 0.24, a = hash3(i, 5, 9) * 6.283, u = [Math.cos(a) * s, Math.sin(a) * s, 0], v = [-Math.sin(a) * s, Math.cos(a) * s, 0], z = CH.H + 0.006 + (i % 40) * 0.0001;
        let q = K.makeQuad([x - (u[0] + v[0]) / 2, y - (u[1] + v[1]) / 2, z], u, v, 'GSF' + (i % 8), { gain: 1.9, blend: true });
        if (q.n[2] < 0) q = K.makeQuad([x - (u[0] + v[0]) / 2, y - (u[1] + v[1]) / 2, z], v, u, 'GSF' + (i % 8), { gain: 1.9, blend: true });
        LITTER.push(q);
      }
    }
    function shardQuads(list, view) {
      if (!carried && !spent) { const r = 1.02, x = BOTTLE[0], y = BOTTLE[1]; let q = K.makeQuad([x - r, y - r, CH.H + 0.004], [r * 2, 0, 0], [0, r * 2, 0], 'BSHADE', { blend: true }); if (q.n[2] < 0) q = K.makeQuad([x - r, y - r, CH.H + 0.004], [0, r * 2, 0], [r * 2, 0, 0], 'BSHADE', { blend: true }); list.push(q); }       // צל מגע: הבקבוק יושב על הרצפה ולא מודבק עליה
      if (C.S.broken) { if (!LITTER) litter(); if (!view || view.z > CH.H - 3) Array.prototype.push.apply(list, LITTER); }
      if (!view) return;
      SHARDS.forEach(function (o) {
        if (o.wait > 0 || Math.hypot(o.x - view.x, o.y - view.y, o.z - view.z) < 0.4 + o.s) return;       // מה שעובר ממש ליד העין לא מכסה את המסך
        const ca = Math.cos(o.a), sa = Math.sin(o.a), cb = Math.cos(o.b), sb = Math.sin(o.b), n = [ca * cb, sa * cb, sb], t = [-sa, ca, 0], w = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], cc = Math.cos(o.c), sc = Math.sin(o.c);
        const u = [(t[0] * cc + w[0] * sc) * o.s, (t[1] * cc + w[1] * sc) * o.s, (t[2] * cc + w[2] * sc) * o.s], v = [(w[0] * cc - t[0] * sc) * o.s, (w[1] * cc - t[1] * sc) * o.s, (w[2] * cc - t[2] * sc) * o.s];
        const at = [o.x - (u[0] + v[0]) / 2, o.y - (u[1] + v[1]) / 2, o.z - (u[2] + v[2]) / 2], glint = !o.still && Math.abs(Math.sin(o.a * 1.3 + o.b)) > 0.985;
        const extra = { gain: glint ? 3.4 : 2, blend: true, full: glint };
        let q = K.makeQuad(at, u, v, (o.still ? 'GSF' : 'GSH') + o.n, extra);
        if ((at[0] - view.x) * q.n[0] + (at[1] - view.y) * q.n[1] + (at[2] - view.z) * q.n[2] >= 0) q = K.makeQuad([at[0] + v[0], at[1] + v[1], at[2] + v[2]], u, [-v[0], -v[1], -v[2]], (o.still ? 'GSF' : 'GSH') + o.n, extra);
        list.push(q);
      });
    }

    /* ---------- ציורים שמורכבים מהקבצים הקיימים ---------- */
    let falafel = null, bottle = null, bottleSpent = null, faces = null, maorCache = null, healthLogo = null, benny = null;
    const CUBE = { ready: false, col: new Uint32Array(6 * 4096), crack: new Uint8Array(6 * 4096), tier: new Uint8Array(6 * 4096), bump: new Float32Array(6 * 4096), wet: new Float32Array(6 * 4096),
      mass: new Float32Array(6 * 4096), crease: new Float32Array(6 * 4096), phase: new Float32Array(6 * 4096), split: new Uint8Array(6 * 4096), sid: new Uint8Array(6 * 4096), strand: new Uint8Array(6 * 4096) };
    /* הבקעים: שבעה קרעים בעיסה. לכל אחד כיוון בכדור, ציר לאורך וציר לרוחב */
    const SPLITS = [[0.1, -0.2, 0.97], [0.95, 0.25, 0.18], [-0.9, -0.15, 0.4], [0.25, 0.92, -0.3], [-0.3, -0.93, -0.2], [0.35, 0.1, -0.93], [-0.5, 0.65, 0.57]].map(function (c, i) {
      const n = Math.hypot(c[0], c[1], c[2]); c = [c[0] / n, c[1] / n, c[2] / n];
      const r = i % 2 ? [0, 0, 1] : [0.6, 0.8, 0]; let t = [c[1] * r[2] - c[2] * r[1], c[2] * r[0] - c[0] * r[2], c[0] * r[1] - c[1] * r[0]]; const m = Math.hypot(t[0], t[1], t[2]) || 1; t = [t[0] / m, t[1] / m, t[2] / m];
      return { c: c, t: t, s: [c[1] * t[2] - c[2] * t[1], c[2] * t[0] - c[0] * t[2], c[0] * t[1] - c[1] * t[0]], open: 0 };
    });
    const BN = 144, PAD = 1.34, BALLSPR = { w: BN, h: BN, data: new Uint32Array(BN * BN) };
    const BALLHI = { w: BN * 2, h: BN * 2, data: new Uint32Array(BN * BN * 4) };       // בצלילה של הדקירה הוא ממלא את כל המסך: שם מציירים אותו בפי שניים
    const ballSpr = function () { return st.name === 'KNIFE_IMPACT' ? BALLHI : BALLSPR; };
    let weakSpr = null, smokeBlobs = [], rimBlobs = [], frags = [];

    function loadImages() {
      image('assets/falafel.png', function (im) { falafel = im; falafelSprites(im); buildCube(im); });
      image('assets/upgrades/tahini.png', function (im) { bottle = buildBottle(im); const up = window.DOOM_GRIP ? window.DOOM_GRIP.stand(bottle) : bottle; K.TEX.things.BOTTLE0 = dataOf(up); if (window.DOOM_GRIP) window.DOOM_GRIP.build(bottle); bottleSpent = turned(up, 1); K.TEX.things.BOTTLE1 = dataOf(bottleSpent); });       // העומד והריק: אותו סקוויזר שבידיים
      faces = image('assets/doom/faces.png');
      healthLogo = image('assets/documents/health.png');
      benny = image('assets/doom/benny.png');
      effectSprites();
    }
    function turned(c, dir) { const o = canvasOf(c.height, c.width), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(o.width / 2, o.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(c, -c.width / 2, -c.height / 2); return o; }
    function falafelSprites(im) {
      const put = function (name, w, h, draw) { const c = canvasOf(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g); K.TEX.things[name] = dataOf(c); };
      put('FALAF0', 36, 36, function (g) { g.drawImage(im, 0, 0); });
      put('FALAF1', 36, 36, function (g) { g.translate(18, 18); g.rotate(Math.PI / 2); g.drawImage(im, -18, -18); });
      [[8, 8], [18, 9], [11, 19], [19, 19]].forEach(function (c, i) { put('FCHUNK' + i, 10, 10, function (g) { g.beginPath(); g.moveTo(1, 3); g.lineTo(6, 0); g.lineTo(10, 6); g.lineTo(4, 10); g.closePath(); g.clip(); g.drawImage(im, c[0], c[1], 10, 10, 0, 0, 10, 10); }); });
      ['FHITA0', 'FHITB0', 'FHITC0'].forEach(function (n, f) { put(n, 40, 40, function (g) { for (let i = 0; i < 12; i++) { const a = i * 0.53 + f * 0.2, r = 4 + f * 6 + (i % 3) * 2, s = 9 - f * 2.4; g.drawImage(im, 6 + (i * 5) % 18, 6 + (i * 7) % 18, 8, 8, 20 + Math.cos(a) * r - s / 2, 20 + Math.sin(a) * r - s / 2, s, s); } }); });
      K.BALLS.falafel = [['FALAF0', 'FALAF1'], ['FHITA0', 'FHITB0', 'FHITC0'], 6.4, 0.85];
      pasteSprites(im);
    }
    function effectSprites() {
      const put = function (name, w, h, draw) { const c = canvasOf(w, h); draw(c.getContext('2d')); K.TEX.things[name] = dataOf(c); };
      [0, 1, 2].forEach(function (f) { put('BSMOKE' + f, 32, 32, function (g) { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5) / 15.5, n = noise3(x / 4.2, y / 4.2, f * 9), m = noise3(x / 2.2, y / 2.2, f * 4 + 1), e = d + (n - 0.5) * 1.5 + (m - 0.5) * 0.45; if (e > 0.76 || d > 0.97 || (e > 0.34 && ((x + y + f) & 1)) || (e > 0.62 && (y & 1))) continue; const v = 22 + n * 20 + m * 14; g.fillStyle = 'rgb(' + (v * 1.16 | 0) + ',' + (v | 0) + ',' + (v * 0.82 | 0) + ')'; g.fillRect(x, y, 1, 1); } }); });
      [['#3f5416', '#7e9c30', '#c4e266'], ['#4e0a08', '#a42414', '#ff7a2c']].forEach(function (col, f) { put('FGOOP' + f, 12, 12, function (g) { for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const d = Math.hypot(x - 5.5, y - 5.5) / 5.5, n = noise3(x / 2.6, y / 2.6, f * 7 + 3); if (d + (n - 0.5) * 0.9 > 0.88) continue; g.fillStyle = col[n > 0.58 || x + y < 8 ? (x + y < 7 && n > 0.5 ? 2 : 1) : 0]; g.fillRect(x, y, 1, 1); } }); });
      const weak = canvasOf(24, 24), wg = weak.getContext('2d');
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = Math.hypot(x - 11.5, y - 11.5) / 11.5; if (d > 1 || (d > 0.7 && ((x + y) & 1))) continue; wg.fillStyle = d < 0.35 ? '#f4ffd0' : d < 0.65 ? '#9bff4a' : '#2f9a24'; wg.fillRect(x, y, 1, 1); }
      weakSpr = dataOf(weak);
      /* ענני העשן של הפיצוץ: ארבע צורות מחוספסות, ולכל אחת צל ירוק לאור שמאחוריה */
      smokeBlobs = []; rimBlobs = [];
      for (let f = 0; f < 4; f++) {
        const dk = canvasOf(48, 48), rm = canvasOf(48, 48), a = dk.getContext('2d'), b = rm.getContext('2d');
        for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
          const d = Math.hypot(x - 23.5, y - 23.5) / 23.5, n = noise3(x / 7.5, y / 7.5, f * 13), m = noise3(x / 3.2, y / 3.2, f * 5 + 2), e = d + (n - 0.5) * 0.95 + (m - 0.5) * 0.3;
          if (e > 0.9 || (e > 0.78 && ((x + y) & 1))) continue;
          const v = clamp(4 + n * 20 + (m - 0.4) * 26 + (23.5 - y) * 0.35, 3, 52);
          a.fillStyle = 'rgb(' + (v | 0) + ',' + ((v + 1) | 0) + ',' + ((v + 2) | 0) + ')'; a.fillRect(x, y, 1, 1);
          b.fillStyle = m > 0.52 ? '#7ee838' : '#2f8a1e'; b.fillRect(x, y, 1, 1);
        }
        smokeBlobs.push(dk); rimBlobs.push(rm);
      }
    }

    /* בקבוק הטחינה: הבקבוק של בני, צבוע בירוק של טחינת פטרוזיליה, מוגדל פי ארבעה, עם תווית בעברית (המילים: boss.label) */
    function buildBottle(im) {
      const s = canvasOf(48, 48), g = s.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, 48, 48), p = d.data;
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
        const i = (y * 48 + x) * 4; if (p[i + 3] < 128) continue;
        const l = (p[i] * 3 + p[i + 1] * 6 + p[i + 2]) / 10; if (l < 42) continue;
        const k = clamp((l - 40) / 200, 0, 1), air = y >= 8 && y < 15;
        const c = y < 6 ? [lerp(120, 240, k), lerp(116, 238, k), lerp(100, 220, k)] : air ? [lerp(110, 228, k), lerp(130, 240, k), lerp(100, 208, k)] : [lerp(52, 206, k), lerp(96, 236, k), lerp(30, 128, k)];
        if (!air && y > 8 && hash3(x, y, 5) > 0.86) { c[0] *= 0.6; c[1] *= 0.75; c[2] *= 0.5; }                  // עלי פטרוזיליה קצוצים בפנים
        p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2];
      }
      g.putImageData(d, 0, 0);
      const c = canvasOf(192, 192), b = c.getContext('2d'); b.imageSmoothingEnabled = false; b.drawImage(s, 0, 0, 192, 192);
      b.fillStyle = '#15130e'; b.fillRect(47, 73, 90, 72); b.fillStyle = '#f4f0de'; b.fillRect(48, 74, 88, 70); b.fillStyle = '#1b4a8c'; b.fillRect(48, 74, 88, 3); b.fillRect(48, 141, 88, 3);
      b.textAlign = 'center'; b.textBaseline = 'middle';
      const line = function (id, y, px, col, ltr) { b.direction = ltr ? 'ltr' : 'rtl'; b.font = 'bold ' + px + 'px Arial, sans-serif'; b.fillStyle = col; b.fillText(T(id), 92, y, 84); };
      line('boss.label.1', 85, 12, '#123a70'); b.fillStyle = '#2e7a22'; b.fillRect(50, 93, 84, 18); line('boss.label.2', 102.5, 15, '#f4ffe0'); line('boss.label.3', 119, 10, '#15130e'); line('boss.label.4', 132, 10, '#a01810', true);
      b.fillStyle = '#f2c21a'; b.beginPath(); b.moveTo(92, 148); b.lineTo(103, 166); b.lineTo(81, 166); b.closePath(); b.fill(); b.strokeStyle = '#15130e'; b.stroke(); b.fillStyle = '#15130e'; b.fillRect(91, 153, 2, 7); b.fillRect(91, 162, 2, 2);
      return c;
    }

    /* ---------- הפלאפל הגדול: כדור שמחושב בכל פריים. הפנים שלו: מפת קובייה שנבנית פעם אחת מהפלאפל של בני, עם סדקים ובליטות ---------- */
    function buildCube(im) {
      const c = canvasOf(36, 36), g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const src = g.getImageData(0, 0, 36, 36).data;
      const sample = function (u, v) { const m = function (t) { t = ((t % 2) + 2) % 2; return t > 1 ? 2 - t : t; }, x = 8 + Math.round(m(u) * 19), y = 8 + Math.round(m(v) * 19), i = (y * 36 + x) * 4; return [src[i], src[i + 1], src[i + 2]]; };
      for (let f = 0; f < 6; f++) for (let iv = 0; iv < 64; iv++) for (let iu = 0; iu < 64; iu++) {
        const u = (iu + 0.5) / 32 - 1, v = (iv + 0.5) / 32 - 1;
        let d = f === 0 ? [1, u, v] : f === 1 ? [-1, u, v] : f === 2 ? [u, 1, v] : f === 3 ? [u, -1, v] : f === 4 ? [u, v, 1] : [u, v, -1];
        const n = Math.hypot(d[0], d[1], d[2]); d = [d[0] / n, d[1] / n, d[2] / n];
        const x = d[0], y = d[1], z = d[2], wx = x * x * x * x, wy = y * y * y * y, wz = z * z * z * z, ws = wx + wy + wz;
        const a = sample(y * 1.7 + 0.3, z * 1.7), b = sample(x * 1.7, z * 1.7 + 0.6), cc = sample(x * 1.7 + 0.8, y * 1.7 + 0.4);
        const col = [0, 1, 2].map(function (k) { return (a[k] * wx + b[k] * wy + cc[k] * wz) / ws; });
        const crisp = 0.62 + 0.8 * noise3(x * 8 + 3, y * 8, z * 8), spot = noise3(x * 19, y * 19 + 5, z * 19), moss = noise3(x * 2.4 + 7, y * 2.4, z * 2.4 + 2), ooze = noise3(x * 5 + 3, y * 5 + 8, z * 5);
        let r = col[0] * crisp, gg = col[1] * crisp, bb = col[2] * crisp;
        if (spot > 0.68) { r *= 0.55; gg *= 0.55; bb *= 0.55; } else if (spot < 0.22) { r *= 1.3; gg *= 1.25; }
        if (moss > 0.56) { const k = clamp((moss - 0.56) * 5, 0, 0.7); r = lerp(r, 62, k); gg = lerp(gg, 88, k); bb = lerp(bb, 24, k); }
        if (ooze > 0.76) { r = lerp(r, 168, 0.65); gg = lerp(gg, 150, 0.65); bb = lerp(bb, 70, 0.65); }
        /* סדקים: גבולות בין תאים (וורונוי), עם עיוות כדי שלא ייראו ישרים */
        const px = x * 2.5 + noise3(x * 4, y * 4, z * 4) * 0.55, py = y * 2.5 + noise3(x * 4 + 9, y * 4, z * 4) * 0.55, pz = z * 2.5 + noise3(x * 4, y * 4 + 9, z * 4) * 0.55;
        let f1 = 9, f2 = 9, i1 = 0, i2 = 0;
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
          const cx = Math.floor(px) + ox, cy = Math.floor(py) + oy, cz = Math.floor(pz) + oz, dd = Math.hypot(cx + hash3(cx, cy, cz) - px, cy + hash3(cy, cz, cx) - py, cz + hash3(cz, cx, cy) - pz), id = (cx * 73) ^ (cy * 151) ^ (cz * 283);
          if (dd < f1) { f2 = f1; i2 = i1; f1 = dd; i1 = id; } else if (dd < f2) { f2 = dd; i2 = id; }
        }
        const i = f * 4096 + iv * 64 + iu;
        CUBE.col[i] = (0xff000000 | (clamp(bb, 0, 255) << 16) | (clamp(gg, 0, 255) << 8) | clamp(r, 0, 255)) >>> 0;
        CUBE.crack[i] = clamp(1 - (f2 - f1) / 0.13, 0, 1) * 255;
        CUBE.tier[i] = hash3(i1 + i2, Math.abs(i1 - i2), 4) * 254;
        CUBE.bump[i] = (noise3(x * 3.6, y * 3.6, z * 3.6) - 0.5) * 0.15 + (noise3(x * 10, y * 10 + 4, z * 10) - 0.5) * 0.09;
        CUBE.wet[i] = noise3(x * 3 + 11, y * 3, z * 3) * 0.65 + noise3(x * 9, y * 9, z * 9 + 5) * 0.35;
        /* העיסה: גושים של תערובת שנדבקו אחד לשני (וורונוי), בולטים באמצע ועם חריץ ביניהם */
        const qx = x * 2.9 + noise3(x * 5 + 2, y * 5, z * 5) * 0.5, qy = y * 2.9 + noise3(x * 5, y * 5 + 2, z * 5) * 0.5, qz = z * 2.9 + noise3(x * 5, y * 5, z * 5 + 2) * 0.5;
        let g1 = 9, g2 = 9, gid = 0;
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
          const cx = Math.floor(qx) + ox, cy = Math.floor(qy) + oy, cz = Math.floor(qz) + oz, dd = Math.hypot(cx + hash3(cz, cx, cy + 7) - qx, cy + hash3(cx + 3, cy, cz) - qy, cz + hash3(cy, cz + 5, cx) - qz);
          if (dd < g1) { g2 = g1; g1 = dd; gid = (cx * 31) ^ (cy * 57) ^ (cz * 91); } else if (dd < g2) g2 = dd;
        }
        const big = hash3(gid, 2, 6), dome = Math.max(0, 1 - (g1 / 0.82) * (g1 / 0.82));
        CUBE.mass[i] = dome * (0.07 + 0.13 * big); CUBE.crease[i] = clamp(1 - (g2 - g1) / 0.2, 0, 1); CUBE.phase[i] = hash3(gid, 9, 1) * 6.283;
        let best = 0, sid = 0, along = 0;
        for (let k = 0; k < SPLITS.length; k++) {
          const sp = SPLITS[k]; if (x * sp.c[0] + y * sp.c[1] + z * sp.c[2] < 0.6) continue;
          const u = x * sp.t[0] + y * sp.t[1] + z * sp.t[2], v = x * sp.s[0] + y * sp.s[1] + z * sp.s[2], len = 1 - (u / 0.66) * (u / 0.66); if (len <= 0) continue;
          const wob = (noise3(x * 6 + k, y * 6, z * 6) - 0.5) * 0.19 + (noise3(x * 15, y * 15, z * 15 + k) - 0.5) * 0.1, cl = 1 - Math.abs(v + wob * len) / (0.36 * len);
          if (cl > best) { best = cl; sid = k; along = u; }
        }
        CUBE.split[i] = clamp(best, 0, 1) * 255; CUBE.sid[i] = sid;
        const thr = along * 11 + noise3(x * 7, y * 7, z * 7) * 2.2; CUBE.strand[i] = Math.abs(thr - Math.floor(thr) - 0.5) < 0.09 ? 1 : 0;       // חוטי עיסה שעוד מחוברים מעל הקרע
      }
      CUBE.ready = true;
    }
    function drawBall(cam) {                                  // מצייר את הכדור כפי שהוא נראה מהמצלמה: הסיבוב, הסדקים, הטחינה
      if (!CUBE.ready) return false;
      let fx = B.x - cam.x, fy = B.y - cam.y; const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
      const el = clamp(Math.atan2(cam.z - (B.z + R * B.sy * (SWELL[st.name] ? 1 : B.swell)), fl), -0.7, 1.2), ce = Math.cos(el), se = Math.sin(el);       // מלמעלה רואים את ראשו, מלמטה את תחתיתו
      const M = B.M, mul = function (v) { return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]]; };
      const a = mul([-fy, fx, 0]), b = mul([fx * se, fy * se, ce]), c = mul([-fx * ce, -fy * ce, se]), spr = ballSpr(), N = spr.w, fine = spr === BALLHI, out = spr.data, r0 = N / 2 / PAD;
      const t = performance.now() / 1000, pulse = (0.72 + 0.28 * Math.sin(t * (4 + B.level * 7))) * B.glow, level = B.level * 255, coat = B.coat, burn = B.burn * (1 - Math.min(1, B.coat * 1.4)), hurt = B.hurtT > 0 ? 0.35 : 0;       // הטחינה גם מכבה אותו
      let ci = 0;
      const rage = rageNow(), beat = clock * 3.1, flick = t * 3.2;
      SPLITS.forEach(function (s, i) { s.open = clamp(rage * (0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(clock * 1.4 + i * 2.13)), 3)), 0, 0.98); });
      const cell = function (x, y, z) {
        const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); let f, u, v;
        if (ax >= ay && ax >= az) { f = x > 0 ? 0 : 1; u = y / ax; v = z / ax; } else if (ay >= az) { f = y > 0 ? 2 : 3; u = x / ay; v = z / ay; } else { f = z > 0 ? 4 : 5; u = x / az; v = y / az; }
        return f * 4096 + (((v + 1) * 31.999) | 0) * 64 + (((u + 1) * 31.999) | 0);
      };
      for (let py = 0; py < N; py++) {
        let ny = (N / 2 - py - 0.5) / r0;
        for (let px = 0; px < N; px++) {
          const i = py * N + px; let nx = (px + 0.5 - N / 2) / r0, y = ny; const rr = nx * nx + y * y;
          if (rr > PAD * PAD) { out[i] = 0; continue; }
          if (rr > 0.7) {
            const d = Math.sqrt(rr), ex = nx / d, ey = y / d, e = cell(ex * a[0] + ey * b[0], ex * a[1] + ey * b[1], ex * a[2] + ey * b[2]), lim = 1 + CUBE.bump[e] + CUBE.mass[e] * (0.9 + 0.28 * Math.sin(beat + CUBE.phase[e]));
            if (d > lim) {                                    // מחוץ לעיסה: להבות של אנרגיה סביבו, ירוקות בפנים ואדומות בקצה
              const q = d - lim, ang = Math.atan2(ey, ex);
              if (q > 0.25) { out[i] = 0; continue; }
              const fl = noise3(ang * 5.5, d * 8 - flick * (1 + burn), 1.7) - q * (1.8 - burn * 0.9) + (rage - 0.7) * 0.22 + burn * 0.05;
              if (fl < 0.4 || (q > 0.05 && ((px + py) & 1))) { out[i] = 0; continue; }
              const k = q + (0.6 - fl) * 0.25, col = burn > 0.4 ? (k < 0.07 ? [255, 244, 150] : k < 0.15 ? [255, 146, 24] : [214, 44, 12]) : k < 0.045 ? [214, 255, 112] : k < 0.1 ? [255, 132, 28] : [196, 30, 18];
              out[i] = (0xff000000 | ((col[2] & 0xf8) << 16) | ((col[1] & 0xf8) << 8) | (col[0] & 0xf8)) >>> 0; continue;
            }
            nx /= lim; y /= lim;
          }
          const nz = Math.sqrt(Math.max(0.001, 1 - nx * nx - y * y));
          ci = cell(nx * a[0] + y * b[0] + nz * c[0], nx * a[1] + y * b[1] + nz * c[1], nx * a[2] + y * b[2] + nz * c[2]);
          const col = CUBE.col[ci]; let r = col & 255, g = (col >> 8) & 255, bl = (col >> 16) & 255;
          const dif = Math.max(0, -0.46 * nx + 0.6 * y + 0.65 * nz); let light = 0.52 + 0.98 * dif + CUBE.bump[ci] * 2.4;
          /* הגושים: מה שבולט לכיוון האור מואר, הצד שמאחור מוצל, ובחריצים כהה. על הבליטות תערובת ירוקה חיה */
          const mass = CUBE.mass[ci], nb = cell((nx - 0.05) * a[0] + (y + 0.065) * b[0] + nz * c[0], (nx - 0.05) * a[1] + (y + 0.065) * b[1] + nz * c[1], (nx - 0.05) * a[2] + (y + 0.065) * b[2] + nz * c[2]), relief = clamp((mass - CUBE.mass[nb]) * 7, -0.45, 0.4), crease = CUBE.crease[ci];
          light += relief * 1.15 + (mass - 0.075) * 1.5; if (crease > 0.45) light *= 1 - (crease - 0.45) * 0.95;
          const raw = clamp((mass - 0.075) * 7, 0, 0.6) * (CUBE.wet[ci] > 0.46 ? 1 : 0.25); if (raw > 0) { r = lerp(r, 112, raw); g = lerp(g, 134, raw); bl = lerp(bl, 44, raw); }
          if (nz < 0.34) light *= 0.45 + nz * 1.6;
          const crack = CUBE.crack[ci]; let glow = 0;
          if (crack > 20) { if (CUBE.tier[ci] < level) glow = (crack / 255) * pulse; else if (crack > 120) light *= 0.52; }
          r *= light; g *= light; bl *= light;
          if (burn > 0) {                                    // מכוסה חריף: אדום, ופסי אש שזזים על פניו
            r = lerp(r, r * 1.2 + 96, burn * 0.72); g *= 1 - burn * 0.42; bl *= 1 - burn * 0.66;
            const lick = noise3(nx * 4.2, y * 4.2 - flick * 0.9, CUBE.wet[ci] * 3); if (lick > 0.62 || crease > 0.72) { const k = burn * clamp((lick - 0.5) * 3.4, 0.15, 1); r = lerp(r, 255, k); g = lerp(g, 96 + 140 * clamp((lick - 0.66) * 5, 0, 1), k); bl = lerp(bl, 18, k); }
          }
          if (coat > 0) {
            const cover = coat * 1.65 - (1 - (y * 0.5 + 0.5)) * 0.85 - CUBE.wet[ci] * 0.75;
            if (cover > 0.06) { const s = 0.5 + 0.62 * dif + relief * 0.7 - (crease > 0.6 ? (crease - 0.6) * 0.8 : 0) + (cover < 0.12 ? -0.2 : 0) + (dif > 0.86 ? 0.25 : 0); r = 176 * s; g = 214 * s; bl = 98 * s; glow *= 0.12; if (CUBE.wet[ci] > 0.6 && CUBE.crack[ci] > 90) { r *= 0.7; g *= 0.8; bl *= 0.6; } }
          }
          if (glow > 0.04) { const k = Math.min(1, glow * 1.35); r = lerp(r, 70 + 175 * k * k, k); g = lerp(g, 255, k); bl = lerp(bl, 40 + 120 * k * k, k); }
          /* הבקעים: שפה קרועה, ומתחתיה הפנים. אדום עמוק, ובאמצע ליבה ירוקה בוערת, עם חוטי עיסה מעליה. גם הטחינה לא מכסה את זה */
          const sp = CUBE.split[ci] / 255;
          if (sp > 0) {
            const o = SPLITS[CUBE.sid[ci]].open, edge = 1 - o;
            if (sp > edge) {
              const deep = (sp - edge) / Math.max(0.05, o), n = CUBE.wet[ci], s = 0.82 + 0.3 * dif;
              if (CUBE.strand[ci] && deep < 0.75) { r = 124 * s; g = 142 * s; bl = 50 * s; }
              else if (deep < 0.2) { r = 92; g = 12; bl = 8; }
              else if (deep > 0.46 && n > 0.34) { const w = clamp((deep - 0.46) * 2.3, 0, 1) * (0.75 + 0.25 * pulse); r = 150 + 100 * w; g = 250; bl = 60 + 120 * w * w; }
              else { r = 168 + 80 * deep; g = 26 + 120 * deep * n; bl = 12 + 14 * n; }
            } else if (sp > edge - 0.2) { const s = 0.7 + 0.7 * dif; r = 208 * s; g = 164 * s; bl = 86 * s; }
          }
          if (fine && sp <= 0) {                             // מקרוב מאוד (גם מעל הטחינה): פירורים, חריצים ועלים קצוצים, שלא ייראה מרוח
            const qx = nx * a[0] + y * b[0] + nz * c[0], qy = nx * a[1] + y * b[1] + nz * c[1], qz = nx * a[2] + y * b[2] + nz * c[2];
            const crumbs = noise3(qx * 21, qy * 21, qz * 21), tiny = hash3((qx * 58) | 0, (qy * 58) | 0, (qz * 58) | 0), herb = noise3(qx * 13 + 3, qy * 13, qz * 13 + 5);
            const near = 0.15 + 0.7 * clamp(st.t / CFG.BEATS.dive, 0, 1), k = 1 + ((crumbs - 0.5) * 0.7 + (tiny > 0.87 ? 0.12 : tiny < 0.13 ? -0.16 : 0) - 0.03) * near;       // ככל שמתקרבים רואים יותר
            r *= k; g *= k; bl *= k * 0.96;
            if (herb > 0.7 && tiny > 0.3) { r *= 1 - 0.46 * near; g *= 1 - 0.26 * near; bl *= 1 - 0.48 * near; } else if (tiny > 0.988) { r = lerp(r, 238, near); g = lerp(g, 224, near); bl = lerp(bl, 146, near); }
          }
          if (hurt) { r = lerp(r, 255, hurt); g = lerp(g, 236, hurt); bl = lerp(bl, 200, hurt); }
          out[i] = (0xff000000 | ((clamp(bl, 0, 255) & 0xf8) << 16) | ((clamp(g, 0, 255) & 0xf8) << 8) | (clamp(r, 0, 255) & 0xf8)) >>> 0;
        }
      }
      return true;
    }
    function rageNow() {                                      // כמה העיסה מתבקעת: לפי שלב הקרב, ויותר כשהוא נפגע
      const n = st.name, base = { ELEVATOR: 0.4, INTRO: 0.7, PHASE_1: 0.55, LAVA_DIVE: 1, PHASE_2: 0.9, GLASS_DESTRUCTION: 0.9, BREACH: 0.8, PLANK_SQUEEZE: 1, STAB_FREEZE: 0.85, EXPLOSION: 1 }[n];
      return clamp((base === undefined ? 0.7 : base) + (B.hurtT > 0 ? 0.12 : 0) + (B.level - 0.5) * 0.25, 0.2, 1);
    }
    const BIG = 2.9;                                          // כמה הוא ענק כשצוללים אליו
    const GIANT = 2.3, inShowdown = function (s) { return s >= TOUR[4][0] && s < TOUR[5][0]; };       // השוט הגבוה בסיור: העימות
    const swellNow = function () {                             // כמה הוא גדול ברגע הזה
    const n = st.name;
    if (n === 'INTRO') return inShowdown(songNow()) ? GIANT : SHOW;
    if (n === 'READY') return lerp(SHOW, FIGHT, ease((songNow() - CFG.road.play + 2.4) / 2.4));       // כשהמצלמה נכנסת אליו לעיניים הוא כבר בגודל של הקרב
    return SWELL[n] || (STATES[n] && STATES[n].combat ? FIGHT : SHOW);
  };
  const SWELL = { CLIMB: 2.4, SQUEEZE_BOTTLE_LIFT: 2.8, PLANK_WALK: 3, PLANK_SQUEEZE: 3.4, STEP_BACK: 3, RUNUP: 3, FINAL_JUMP: BIG, CINEMATIC_ORBIT: BIG, CINEMATIC_FALL: BIG, KNIFE_IMPACT: BIG, STAB_FREEZE: BIG };       // מהרגע שעולים אליו הוא מתנפח לענק (שאר הרגעים: swellNow)
    const topZ = function () { return B.z + 2 * R * B.sy * B.swell; };       // גובה הראש שלו
    function erupt() {                                        // אחד הבקעים יורק את מה שבפנים לכל עבר
      const open = SPLITS.map(function (s, i) { return { i: i, k: s.open + Math.random() * 0.5 }; }).sort(function (p, q) { return q.k - p.k; }), M = B.M;
      for (let k = 0; k < 3; k++) {
        const s = SPLITS[open[k].i].c, w = [M[0] * s[0] + M[3] * s[1] + M[6] * s[2], M[1] * s[0] + M[4] * s[1] + M[7] * s[2], M[2] * s[0] + M[5] * s[1] + M[8] * s[2]];
        if (w[2] < -0.35 && k < 2) continue;                  // קרע שפונה לרצפה: מחפשים אחר
        const rx = R * B.sx * B.swell, ry = R * B.sy * B.swell, x = B.x + w[0] * rx, y = B.y + w[1] * rx, z = Math.max(0.15, B.z + ry + w[2] * ry);
        for (let j = 0; j < 7; j++) DB.push({ x: x, y: y, z: z, vx: w[0] * rand(1.2, 4) + rand(-0.9, 0.9), vy: w[1] * rand(1.2, 4) + rand(-0.9, 0.9), vz: w[2] * 2 + rand(0.6, 3.2), g: 7, t: rand(2, 4.5), spr: 'FGOOP' + (j % 3 ? 0 : 1), h: rand(0.1, 0.26) });
        bits(x, y, z, [168, 214, 74], 10, 2, 2.2); bits(x, y, z, [196, 34, 18], 8, 1.8, 1.8);
        K.fx(x + w[0] * 0.25, y + w[1] * 0.25, z - 0.4, ['FHITA0', 'FHITB0', 'FHITC0'], 0.34, 0.55 + 0.4 * B.swell, true); chunk(x, y, z, 2.6, 2.4, 3);
        sfx('splat', Math.max(0.05, 0.55 - dist(x, y) * 0.03), rand(0.45, 0.7));
        if (DB.length > 260) DB.splice(0, DB.length - 260);
        return;
      }
    }
    function boil(dt) {                                       // כל רגע: הגודל לפי הסצנה, ומדי פעם מתפרץ
      const to = swellNow(); B.swell = SWELL[st.name] ? lerp(B.swell, to, Math.min(1, dt * 1.5)) : to;       // רק בטיפוס אליו רואים אותו מתנפח. שאר השינויים בקאט
      if (B.gone || B.sunk || st.name === 'ELEVATOR' || !CUBE.ready) return;
      B.eruptT -= dt; if (B.eruptT <= 0) { B.eruptT = st.name === 'PLANK_SQUEEZE' ? rand(0.22, 0.45) : st.name === 'PHASE_1' ? rand(1.6, 3) : rand(0.8, 1.9); erupt(); }
    }
    function spin(dx, dy) {                                   // גלגול על הרצפה: סיבוב המטריצה לפי המרחק
      const d = Math.hypot(dx, dy); if (d < 1e-5) return;
      const kx = -dy / d, ky = dx / d, t = -d / (R * Math.max(1, B.swell)), s = Math.sin(t), c = Math.cos(t), v = 1 - c;
      const Q = [c + kx * kx * v, kx * ky * v, ky * s, kx * ky * v, c + ky * ky * v, -kx * s, -ky * s, kx * s, c];
      const M = B.M, N = new Array(9);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) N[i * 3 + j] = M[i * 3] * Q[j] + M[i * 3 + 1] * Q[3 + j] + M[i * 3 + 2] * Q[6 + j];
      const norm = function (o) { const l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] /= l; N[o + 1] /= l; N[o + 2] /= l; };
      norm(0); const dot = N[0] * N[3] + N[1] * N[4] + N[2] * N[5]; N[3] -= dot * N[0]; N[4] -= dot * N[1]; N[5] -= dot * N[2]; norm(3);
      N[6] = N[1] * N[5] - N[2] * N[4]; N[7] = N[2] * N[3] - N[0] * N[5]; N[8] = N[0] * N[4] - N[1] * N[3];
      B.M = N;
    }

    /* ---------- מאור מגוף שלישי: הדגם מ-js/maor-model.js (ילד בטי-שירט, ג'ינס רחב, כובע ונעליים לבנות) ---------- */
    function maorSprites() {
      if (maorCache) return maorCache;
      if (!window.MAOR_MODEL || !faces || !faces.complete || !faces.naturalWidth) return null;
      const raw = window.MAOR_MODEL.build(faces), set = {};
      Object.keys(raw).forEach(function (pose) { set[pose] = {}; for (let rot = 1; rot <= 8; rot++) set[pose][rot] = dataOf(raw[pose][rot]); });
      return (maorCache = set);
    }
    const EDGE = [214, 122, 48];                              // אור הפלאפל שתופס את הקצה של מאור כשהוא בצל
    const freshCache = {};
    const pixels = function (f) { return freshCache[f.key] || (freshCache[f.key] = dataOf(f.canvas)); };       // הציורים החדשים של מאור (js/doom-maor.js)
    let bladeCache = null;
    /* הסכין לבדה: הציור של DOOM_ART בלי היד, חתוך סביבה, כמרקם למלבנים בעולם */
    function blade() {
      if (bladeCache || !window.DOOM_ART || !window.DOOM_ART.blade) return bladeCache;
      const c = canvasOf(44, 184), g = c.getContext('2d'); g.drawImage(window.DOOM_ART.blade(), -80, 0);
      const side = canvasOf(44, 184), d = side.getContext('2d'); d.drawImage(c, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(0,0,0,0.5)'; d.fillRect(0, 0, 44, 184);
      K.TEX.walls.BKNIFE = dataOf(c); K.TEX.walls.BKNIFEDK = dataOf(side);
      return (bladeCache = c);
    }
    const KN = { len: 0.72, wide: 0.172, tip: 0.336, roll: 0.62, z: 0.062, bounce: 0.2, hop: 0.13 };
    function knifeTick(dt) {                                  // הזמן של הסכין, והרעש שלה כשהיא פוגשת את הרצפה
      if (!knife) return;
      const F = CFG.BLAST.fall, was = knife.age; knife.age += dt;
      const hits = [[F, 1], [F + KN.bounce, 0.6], [F + KN.bounce + KN.hop, 0.35]];
      hits.forEach(function (h, i) {
        if (was >= h[0] || knife.age < h[0]) return;
        sfx('metal', 0.95 * h[1], 1.55 + i * 0.35); sfx('tink', h[1], 0.75 + i * 0.3);
        if (!i) { quake(0.14); bits(knife.x + Math.cos(knife.yaw) * 0.2, knife.y + Math.sin(knife.yaw) * 0.2, 0.04, [255, 200, 120], 7, 0.45, 0.6, 0.009); dust(knife.x, knife.y, 2, 0.12, 0.09, -0.12); }
      });
    }
    function knifeQuads(out) {
      if (!bladeCache) return;
      if (st.name === 'EXPLOSION' && SHOTS[st.shot] === 'knife') { const a = airKnife(shotU()); knifeMesh(out, a.c, a.yaw, a.pitch, a.roll); return; }
      if (!knife || knife.age < 0) return;
      const F = CFG.BLAST.fall, a = knife.age, touch = Math.sin(0.72) * KN.tip + 0.012;
      let pitch = 0, z = KN.z, roll = KN.roll, yaw = knife.yaw, slide = 0;
      if (a < F) { const k = a / F; pitch = lerp(2.5, 0.72, k); z = lerp(2.1, touch, k * k); roll = lerp(1.25, 0.75, k); yaw += 0.2 + 0.4 * (1 - k); slide = -0.15; }       // נופלת עם סיבוב קל, והחוד פוגע ראשון
      else if (a < F + KN.bounce) { const k = (a - F) / KN.bounce; pitch = lerp(0.72, 0, k); z = lerp(touch, KN.z, k) + Math.sin(Math.PI * k) * 0.1; roll = lerp(0.75, KN.roll, k); yaw += 0.2 * (1 - k); slide = -0.15 * (1 - k); }
      else if (a < F + KN.bounce + KN.hop) { const k = (a - F - KN.bounce) / KN.hop; pitch = -0.09 * Math.sin(Math.PI * k); z = KN.z + 0.028 * Math.sin(Math.PI * k); roll = KN.roll + 0.25 * Math.sin(Math.PI * k); }
      else { const w = a - F - KN.bounce - KN.hop; roll = KN.roll + 0.2 * Math.exp(-w * 7) * Math.sin(w * 36); }       // מתנדנדת ונשכבת
      knifeMesh(out, [knife.x + Math.cos(knife.yaw) * slide, knife.y + Math.sin(knife.yaw) * slide, z], yaw, pitch, roll);
    }
    function knifeMesh(out, c, yaw, pitch, roll) {            // הלהב כשלושה מלבנים בעולם
      const cp = Math.cos(pitch), sp = Math.sin(pitch), d = [Math.cos(yaw) * cp, Math.sin(yaw) * cp, -sp], w0 = [-Math.sin(yaw), Math.cos(yaw), 0];
      const n0 = [d[1] * w0[2] - d[2] * w0[1], d[2] * w0[0] - d[0] * w0[2], d[0] * w0[1] - d[1] * w0[0]], cr = Math.cos(roll), sr = Math.sin(roll);
      const w = [0, 1, 2].map(function (i) { return w0[i] * cr + n0[i] * sr; }), n = [0, 1, 2].map(function (i) { return n0[i] * cr - w0[i] * sr; });
      [-0.012, 0, 0.012].forEach(function (off, layer) {
        const o = [0, 1, 2].map(function (i) { return c[i] + d[i] * KN.len / 2 - w[i] * KN.wide / 2 + n[i] * off; });
        const u = [w[0] * KN.wide, w[1] * KN.wide, w[2] * KN.wide], v = [-d[0] * KN.len, -d[1] * KN.len, -d[2] * KN.len], tex = layer === 2 ? 'BKNIFE' : 'BKNIFEDK';
        out.push(K.makeQuad(o, u, v, tex, { gain: 2.4 }));                              // פלדה: מחזירה את אור הפיצוץ קצת יותר מהרצפה
        out.push(K.makeQuad([o[0] + u[0], o[1] + u[1], o[2] + u[2]], [-u[0], -u[1], -u[2]], v, layer === 0 ? 'BKNIFE' : 'BKNIFEDK', { u0: 1, u1: 0, gain: 2.4 }));
      });
    }

    /* מאור כשכל האור מאחוריו: כמעט צללית, עם קו אור ירוק בקצוות. נגזר מהדגם עצמו */
    const backCache = {};
    function backlit(key, src) {
      if (backCache[key]) return backCache[key];
      const c = canvasOf(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0);
      const img = g.getImageData(0, 0, c.width, c.height), p = img.data, from = new Uint8ClampedArray(p), W = c.width, H2 = c.height;
      const solid = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H2 && from[(y * W + x) * 4 + 3] > 127; };
      for (let y = 0; y < H2; y++) for (let x = 0; x < W; x++) {
        if (!solid(x, y)) continue; const i = (y * W + x) * 4;
        const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1), near = !edge && (!solid(x - 2, y) || !solid(x + 2, y) || !solid(x, y - 2));
        const lit = edge ? 0.85 : near ? 0.35 : 0;
        p[i] = from[i] * 0.3 + 105 * lit; p[i + 1] = from[i + 1] * 0.35 + 190 * lit; p[i + 2] = from[i + 2] * 0.38 + 70 * lit;
      }
      g.putImageData(img, 0, 0);
      return (backCache[key] = dataOf(c));
    }

    const GBOOM = ['GFEA0', 'GFEB0', 'GFEC0', 'GFED0', 'GFEE0', 'GFEF0'];
    function greenBoom() {                                    // כדורי האנרגיה של הפיצוץ: הפריימים של Freedoom, צבועים מכחול לירוק
      if (K.TEX.things.GFEA0) return;
      GBOOM.forEach(function (name) {
        const src = K.TEX.things['BFE1' + name.slice(3)]; if (!src || !src.canvas) return;
        const c = canvasOf(src.w, src.h), g = c.getContext('2d'); g.drawImage(src.canvas, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 128) continue; const hi = Math.max(p[i], p[i + 1], p[i + 2]), lo = Math.min(p[i], p[i + 1], p[i + 2]), l = (hi + lo) / 510; p[i] = l < 0.55 ? l * 90 : 50 + (l - 0.55) * 450; p[i + 1] = Math.min(255, hi * 0.5 + l * 190); p[i + 2] = l < 0.55 ? l * 40 : (l - 0.55) * 380; }
        g.putImageData(d, 0, 0); K.TEX.things[name] = dataOf(c);
      });
    }

    /* ---------- מצב הקרב ---------- */
    let st = { name: 'ELEVATOR', t: 0 }, B = null, BE = null, cam = null, maor = null, look = 0, lookIdle = 9;
    let FUMES = [], JET = [];                                // עשן הפיצוצים, וסילון הטחינה (נבנה מחדש בכל פריים)
    let DB = [], RINGS = [], DROPS = [], PUDDLES = [], PORTS = [], clock = 0, broken = false, checkpoint = false, died = false, carried = false, spent = null;
    let white = 0, dark = 0, smoke = [], noteT = 0, barOn = false, lift = null, docShow = null, startTime = 0, portalT = 0, jump = null, drop = null;
    let BURNS = [], reached2 = false;                        // שלוליות אש על הרצפה; וכבר הגענו לפאזה השנייה (ממשיכים ממנה אחרי פסילה)
    let knife = null;                                        // הסכין שנפלה ונשארה על הרצפה
    let ending = 0;                                           // 0, או מתי (בשעון של הדפדפן) דילגו על הקרדיטים
    let veil = { hold: 0.9, t: 0 };                          // רק בטעינה הראשונה: מסך שחור בזמן שהכול נבנה, ואז כניסה הדרגתית. אחרי פסילה כבר לא

    const P = function () { return E.P(); };
    const dist = function (x, y) { return Math.hypot(P().x - x, P().y - y); };
    const ground = function (x, y, z) { return C.ground(x, y, z); };
    const sfx = function (n, v, r) { E.sfx(n, v, r); };
    const later = [];                                        // צלילים מדורגים (שכבות) בלי setTimeout: נעצרים כשהמשחק נעצר
    const at = function (secs, fn) { later.push({ t: secs, fn: fn }); };
    const sub = function (id, secs) { const spoken = voicePlay(id); if (CFG.subtitles) E.note(T(id), Math.max(secs || 2.2, spoken + 0.3), { ltr: true, low: true, top: STATES[st.name].cine ? '85%' : '' }); };       // הרגע שבו מאור מדבר. כתובית (כשמדליקים): בסצנה בתוך הפס השחור למטה, ונשארת עד סוף הדיבוב
    const tip = function (id, secs) { E.note(T(id), secs || 2.6); };
    const quake = function (v) { K.shake(v); };
    const hpf = function () { return BE ? BE.hp / CFG.hp : 1; };
    const pick2 = function (v) { return v[st.name === 'PHASE_1' ? 0 : 1]; };

    let camsDue = false;                                     // מצלמות האבטחה מצולמות בפריים הבא

    function chunk(x, y, z, speed, up, n) {                  // חתיכות פלאפל שנשברות מהכדור
      for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(0.3, 1) * speed; DB.push({ x: x, y: y, z: z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rand(0.2, 1) * up, g: 7, t: rand(3, 8), spr: 'FCHUNK' + (i & 3), h: rand(0.07, 0.17) }); }
      if (DB.length > 260) DB.splice(0, DB.length - 260);
    }
    /* התזות: רק ציורים מהמשחק (חתיכות פלאפל, עיסה, ניצוצות ודם של Freedoom), לפי הצבע שביקשו. זכוכית: בלי ציור, נשארים האבק והקול */
    function toss(spr, x, y, z, n, speed, up, h0, h1, g, life, more) {
      for (let i = Math.floor(n + Math.random()); i > 0; i--) DB.push(Object.assign({ x: x + rand(-0.15, 0.15), y: y + rand(-0.15, 0.15), z: z + rand(-0.15, 0.15), vx: rand(-1, 1) * speed, vy: rand(-1, 1) * speed, vz: rand(-0.2, 1) * up, g: g, t: rand(life * 0.4, life), spr: spr === 'FCHUNK' ? 'FCHUNK' + ((Math.random() * 4) | 0) : spr, h: rand(h0, h1) }, more));
      if (DB.length > 330) DB.splice(0, DB.length - 330);
    }
    function bits(x, y, z, col, n, speed, up, sz) {
      const r = col[0], g = col[1], b = col[2];
      if (col === DUST) return dust(x, y, Math.ceil(n * 0.08), 0.35, 0.5, z - 0.3);
      if (r > 200 && b > 200) return;                          // זכוכית
      if (r > 100 && g < 60) { for (let i = Math.floor(n * 0.12 + Math.random()); i > 0; i--) K.fx(x + rand(-0.3, 0.3), y + rand(-0.3, 0.3), z + rand(-0.4, 0.4), ['BLUDA0', 'BLUDB0', 'BLUDC0'], rand(0.35, 0.7), rand(1.8, 3.4), false); return; }
      if (col === CRUST) return toss('FCHUNK', x, y, z, n * 0.22, speed, up, 0.06, 0.14, 7, 2.6);
      if (col === TAHINI) return toss('FGOOP0', x, y, z, n * 0.5, speed, up, 0.1, 0.24, 6, 2);
      if (r === 255 && g < 140) return toss('FGOOP1', x, y, z, n * 0.2, speed, up, 0.09, 0.22, 6, 1.6, { full: true });       // לבה
      if (r === 255) return toss('PUFFA0', x, y, z, n * 0.22, speed, up, sz && sz < 0.02 ? sz * 2 : 0.025, sz && sz < 0.02 ? sz * 3 : 0.05, 5, 0.8, { full: true, die: true });       // ניצוצות
      toss('FGOOP0', x, y, z, n * 0.18, speed, up, 0.05, 0.13, 6, 1.5);                              // העיסה הירוקה
    }
    function sparks(x, y, z, n, vx, vy, spread, h0, h1) {      // ניצוצות חשמל: הניצוץ של Freedoom, נופל וכבה
      for (let i = 0; i < n; i++) DB.push({ x: x, y: y, z: z + rand(-0.05, 0.05), vx: vx * rand(0.2, 1.6) + rand(-spread, spread), vy: vy * rand(0.2, 1.6) + rand(-spread, spread), vz: rand(-0.4, 1.9) * spread, g: 5.5, t: rand(0.2, 0.8), spr: 'PUFFA0', h: rand(h0, h1), full: true, die: true, free: true });
      if (DB.length > 330) DB.splice(0, DB.length - 330);
    }
    function converge(x, y, z, tz) {                           // אוסף אנרגיה: כדוריות הפלזמה הירוקות של Freedoom נשאבות אליו
      DB.push({ x: x, y: y, z: z, vx: (B.x - x) * 2.4, vy: (B.y - y) * 2.4, vz: (tz - z) * 2.4, g: 0, t: 0.4, spr: Math.random() < 0.5 ? 'APLSA0' : 'APLSB0', h: rand(0.1, 0.17), full: true, free: true });
    }
    /* פיצוץ גדול: כדור אש של הרקטה (כתום) או של ה-BFG (ירוק), תופח ועולה לאט, והופך לעשן סמיך שנשאר */
    const FIRE = ['MISLB0', 'MISLB0', 'MISLC0', 'MISLC0', 'MISLC0', 'MISLD0', 'MISLD0', 'MISLD0', 'MISLD0', 'MISLD0'];
    const GFIRE = ['GFEA0', 'GFEB0', 'GFEB0', 'GFEC0', 'GFEC0', 'GFEC0', 'GFED0', 'GFED0', 'GFED0', 'GFED0'];
    function fume(x, y, z, h, life, green) {
      FUMES.push({ x: x, y: y, z: z, h: h, t: life, vx: rand(-0.12, 0.12), vy: rand(-0.12, 0.12), vz: rand(0.14, 0.38), spr: 'VPUFF' + ((green ? 0 : 2) + (Math.random() < 0.5 ? 1 : 0)) });
      if (FUMES.length > 70) FUMES.shift();
    }
    function fireball(x, y, z, size, dur, green, wait) {
      puffTextures(); if (green) greenBoom();
      const burst = function () {
        K.fx(x, y, z, green ? GFIRE : FIRE, dur, size / (green ? 1.45 : 0.83), true, { grow: 0.32, rise: 0.24, lum: 0.42 });
        [0.34, 0.5, 0.68].forEach(function (k, i) { at(dur * k, function () { fume(x + rand(-0.3, 0.3) * size, y + rand(-0.3, 0.3) * size, Math.max(0.1, z - size * 0.45 + dur * k * 0.24 + i * size * 0.14), size * rand(0.38, 0.6), rand(4, 8), green); }); });
      };
      if (wait) at(wait, burst); else burst();
    }
    const GREEN = [120, 255, 80], CRUST = [150, 94, 40], TAHINI = [186, 222, 110], DUST = [120, 112, 100];
    function dust(x, y, n, spread, sc, z) { for (let i = 0; i < n; i++) K.fx(x + rand(-spread, spread), y + rand(-spread, spread), (z || 0) + rand(0.15, 0.8), ['PUFFB0', 'PUFFC0', 'PUFFD0'], rand(0.4, 0.9), rand(1.6, 3) * (sc || 1), false); }

    /* ---------- האולם משתולל: אש, עשן, ניצוצות ודברים שעפים, כבר לפני שמגיעים ---------- */
    const FIRES = [[40, 10.6, 1.8], [74, 6.4, 1.2], [112, 9.4, 2], [150, 7.6, 1.5], [208, 7.4, 1.9], [254, 7.2, 1.1], [322, 6.2, 1.7], [356, 10.2, 1.6], [12, 5.2, 1.1]].map(function (f) { const p = CH.pol(f[0], f[1]); return { x: p[0], y: p[1], h: f[2] }; });
    const BLAZE = FIRES.concat([[56, 11, 2.2], [96, 10.7, 1.6], [132, 11.2, 2.4], [172, 10.8, 1.7], [232, 11.1, 2.1], [296, 10.8, 2.3], [338, 11, 1.5]].map(function (f) { const p = CH.pol(f[0], f[1]); return { x: p[0], y: p[1], h: f[2] }; }));
    const fires = function () { return B && B.burn > 0.5 ? BLAZE : FIRES; };       // אחרי הלבה כל האולם בוער
    const THROWN = ['BAR1A0', 'TLP2A0', 'CBRAA0'];
    /* גופות ומפלצות שעפות: פריימים של Freedoom (נפילה ופגיעה), מסובבים ברבעים כדי שיתהפכו באוויר; כשהן נוחתות נשארת גופה */
    const CORPSES = [['POSS', 'J', 'L'], ['SPOS', 'J', 'L'], ['TROO', 'K', 'M'], ['PLAY', 'K', 'N'], ['SARG', 'J', 'N']], BEASTS = [['TROO', 'G', 'M'], ['SARG', 'G', 'N'], ['POSS', 'G', 'L'], ['HEAD', 'A', 'L'], ['SKUL', 'A', 'K']];
    let flyers = null;
    function flying() {
      if (flyers) return flyers;
      const A = K.manifest(); if (!A) return null;
      const frame = function (mon, f) { const m = A.monsters[mon], set = m && m.frames[f], ref = set && (set['0'] || set['1']), s = ref && K.TEX.mon[ref[0]]; return s && s.canvas ? s.canvas : null; };
      const build = function (list) {
        return list.map(function (c) {
          const air = frame(c[0], c[1]), down = frame(c[0], c[2]); if (!air || !down) return null;
          const q = turned(air, 1), h = turned(q, 1), name = 'LAIN_' + c[0] + c[2]; K.TEX.things[name] = dataOf(down);
          return { anim: [dataOf(air), dataOf(q), dataOf(h), dataOf(turned(air, -1))], rest: name, h: down.height * 0.0142 };
        }).filter(Boolean);
      };
      const out = { dead: build(CORPSES), alive: build(BEASTS) }; if (!out.dead.length || !out.alive.length) return null;
      const wall = K.TEX.walls.AQCONC08;                       // אבנים: חתוכות ממרקם הבטון של המעבדה
      [[[2, 5], [8, 0], [15, 4], [13, 13], [5, 15], [0, 10]], [[0, 3], [11, 1], [15, 9], [9, 15], [1, 12]], [[4, 1], [12, 3], [14, 12], [3, 14], [1, 7]], [[1, 2], [9, 0], [15, 7], [11, 14], [4, 11]]].forEach(function (pts, i) {
        const c = canvasOf(16, 16), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.beginPath(); pts.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.save(); g.clip();
        if (wall && wall.canvas) g.drawImage(wall.canvas, 6 + i * 13, 12 + i * 21, 32, 32, 0, 0, 16, 16); else { g.fillStyle = '#6a6660'; g.fillRect(0, 0, 16, 16); }
        g.fillStyle = 'rgba(255,248,230,0.22)'; g.fillRect(0, 0, 16, 6); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 10, 16, 6); g.restore(); g.strokeStyle = 'rgba(20,16,12,0.85)'; g.stroke();
        K.TEX.things['STONE' + i] = dataOf(c);
      });
      return (flyers = out);
    }
    function stone(x, y, z, vx, vy, vz, big) { flying(); DB.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, g: 6.5, t: rand(3, 7), spr: 'STONE' + ((Math.random() * 4) | 0), h: big ? rand(0.28, 0.55) : rand(0.1, 0.24), once: big ? rubble : null }); if (DB.length > 300) DB.splice(0, DB.length - 300); }
    function rubble(o) { dust(o.x, o.y, 2, 0.3, 0.8); sfx('thump', Math.max(0.05, 0.4 - dist(o.x, o.y) * 0.03), rand(0.6, 0.9)); }
    function body(x, y, z, vx, vy, vz, alive) {
      const F = flying(); if (!F) return; const list = alive ? F.alive : F.dead, c = list[(Math.random() * list.length) | 0];
      DB.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, g: 6, t: 8, spr: c.rest, anim: c.anim, n: (Math.random() * 4) | 0, rate: rand(6, 11) * (Math.random() < 0.5 ? -1 : 1), h: c.h, once: splash });
      if (alive) sfx('monpain', Math.max(0.08, 0.55 - dist(x, y) * 0.03), rand(0.7, 1.25));
    }
    function splash(o) {                                      // נחיתה: כתם דם, והגופה נשארת שם
      o.anim = null; o.t = rand(6, 11); if (dist(o.x, o.y) < 1.8) { o.t = 0; return; }       // לא נשארת ממש מולנו: הייתה ממלאת את כל המסך
      for (let i = 0; i < 3; i++) K.fx(o.x + rand(-0.3, 0.3), o.y + rand(-0.3, 0.3), rand(0.1, 0.5), ['BLUDA0', 'BLUDB0', 'BLUDC0'], 0.45, 2, false);
      bits(o.x, o.y, 0.2, [150, 22, 18], 12, 1.6, 2, 0.04); sfx('slop', Math.max(0.05, 0.45 - dist(o.x, o.y) * 0.03), rand(0.6, 0.9));
    }
    function blast(x, y, stones, bodies) {                    // גל האנרגיה שלו מעיף מה שמסביב: אבנים, וגם גופות ומפלצות
      for (let i = 0; i < stones; i++) { const a = rand(0, 6.283), s = rand(2.4, 6.5), r = rand(1, 2.4); stone(x + Math.cos(a) * r, y + Math.sin(a) * r, rand(0.1, 0.6), Math.cos(a) * s, Math.sin(a) * s, rand(2.6, 5.8), Math.random() < 0.4); }
      for (let i = 0; i < bodies; i++) { const a = rand(0, 6.283), s = rand(2.6, 4.8), r = rand(1.6, 3); body(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.3, Math.cos(a) * s, Math.sin(a) * s, rand(4.2, 6), Math.random() < 0.45); }
      bits(x, y, 0.4, GREEN, 26, 5, 3, 0.05);
    }
    let flyT = 0, sparkT = 0;                                 // (rubble: לא thud, השם הזה תפוס בקפיצות שסודקות את הזכוכית)
    const calm = function () { return st.name === 'INTRO' || st.name === 'LOOK' || st.name === 'READY' || (st.name === 'PHASE_1' && !!st.asleep); };       // לפני שהוא מתעורר
    function chaos() { const n = st.name; if (n === 'LAVA_DIVE') return 0.5; if (n === 'ELEVATOR') return st.t > 4.9 ? 0.2 : 0; if (calm()) return songNow() < 39 ? 0.2 : 0.45; return n === 'PHASE_1' || n === 'PHASE_2' || n === 'BREACH' ? 0.45 : 0.2; }
    function puff(f, z) { DB.push({ x: f.x + rand(-0.25, 0.25), y: f.y + rand(-0.25, 0.25), z: z, vx: rand(-0.2, 0.2), vy: rand(-0.2, 0.2), vz: rand(0.55, 1.1), g: 0, t: rand(2.4, 4.6), spr: 'BSMOKE' + ((Math.random() * 3) | 0), h: rand(0.3, 0.75) }); }
    function crash(o) { if (o.spr === 'BAR1A0') K.fx(o.x, o.y, 0.4, ['BEXPB0', 'BEXPC0', 'BEXPD0', 'BEXPE0'], 0.65, 1.6, true); else fireball(o.x, o.y, 0.55, 1.2, 0.9, false); dust(o.x, o.y, 3, 0.4); sfx('barrel', Math.max(0.08, 0.6 - dist(o.x, o.y) * 0.04), rand(0.7, 1.1)); quake(Math.max(0, 0.35 - dist(o.x, o.y) * 0.03)); o.t = 0; }
    function fling() {                                        // משהו עף על פני האולם: לרוב אבן, לפעמים גופה או מפלצת, ומדי פעם חפץ שמתנפץ
      const a = rand(0, 360), from = CH.pol(a, rand(4, 10)), to = CH.pol(a + rand(120, 240), rand(3, 9)), s = rand(1.1, 1.8), z = rand(0.6, 2.4), vx = (to[0] - from[0]) / s, vy = (to[1] - from[1]) / s, vz = rand(2.8, 4.8), r = Math.random();
      if (r < 0.5) stone(from[0], from[1], z, vx, vy, vz, true);
      else if (r < 0.9) body(from[0], from[1], z, vx, vy, vz, r > 0.72);
      else DB.push({ x: from[0], y: from[1], z: z, vx: vx, vy: vy, vz: vz, g: 6, t: 5, spr: THROWN[(Math.random() * THROWN.length) | 0], h: rand(0.5, 0.85), once: crash });
    }
    function ambient(dt) {
      const k = chaos(); if (!k) return;
      const list = E.particles();
      fires().forEach(function (f) {
        if (Math.random() < dt * (0.35 + k * 0.9)) puff(f, f.h * 0.85);
        if (list.length < 540 && Math.random() < dt * (1 + 4 * k)) list.push({ x: f.x + rand(-0.2, 0.2), y: f.y + rand(-0.2, 0.2), z: rand(0.2, f.h), t: rand(0.6, 1.5), c: Math.random() < 0.7 ? [255, 140, 30] : [255, 214, 90], vx: rand(-0.5, 0.5) || 0.1, vy: rand(-0.5, 0.5), vz: rand(0.5, 1.6), sz: rand(0.016, 0.03) });
      });
      if (k < 0.4) return;                                    // בסצנות: רק האש והעשן
      sparkT -= dt;
      if (sparkT <= 0) {                                      // קצר בקיר: ניצוצות נשפכים
        sparkT = rand(0.35, 1.1) / k; const p = CH.pol(rand(0, 360), CH.R - 0.35), z = rand(2, 7.5);
        sparks(p[0], p[1], z, 8, (CX - p[0]) * 0.1, (CY - p[1]) * 0.1, 0.9, 0.018, 0.04);
        sfx('plasmahit', Math.max(0.06, 0.4 - dist(p[0], p[1]) * 0.02), rand(1.6, 2.6));
      }
      flyT -= dt; if (flyT <= 0) { flyT = k >= 1 ? rand(0.45, 0.85) : rand(2.6, 4.6); fling(); }
      if (Math.random() < dt * 8 * k) { const p = CH.pol(rand(0, 360), rand(1, 11)); stone(p[0], p[1], rand(7, 12), rand(-0.3, 0.3), rand(-0.3, 0.3), 0, Math.random() < 0.2); }       // אבנים נופלות מלמעלה
      const area = K.AREAS[C.arena]; area.f = Math.random() < dt * 4 * k ? rand(0.55, 0.85) : lerp(area.f, 1, Math.min(1, dt * 6));
    }
    function newBoss() {
      return { x: HOME[0], y: HOME[1], z: 0, sx: 1, sy: 1, M: [0.8, 0.6, 0, -0.6, 0.8, 0, 0, 0, 1], level: 0.16, coat: 0, glow: 0.45, hurtT: 0, act: 'still', t: 0, dur: 1, vx: 0, vy: 0, vz: 0, last: '', n: 0, hitOnce: false, rebound: 0, gone: false, fear: false, weak: false, crumbT: 1, swell: 1, eruptT: 1.5, burn: 0, sunk: false, pool: CFG.burst, hitMe: -9, burnT: -9, trail: 0 };
    }

    /* ---------- משחק חדש ---------- */
    function newGame() {
      const retry = died, resume = died && checkpoint, resume2 = died && !checkpoint && reached2; died = false; if (!resume) checkpoint = false; if (!resume && !resume2) reached2 = false;
      flyT = 0; sparkT = 0; songEnd(); ending = 0; document.body.classList.remove('boss-end'); puffs = []; credits = null; opening = false; hopped = 0; squash = 0; breathing = 0;
      if (retry || resume || resume2) songCue('road', CFG.road.drop);       // ניסיון נוסף: בלי הכניסה, ישר מהגיטרות
      st = { name: 'ELEVATOR', t: 0 }; B = newBoss(); cam = null; maor = null; look = 0; DB = []; FUMES = []; JET = []; RINGS = []; DROPS = []; PUDDLES = []; MESS = null; later.length = 0; broken = false; carried = false; spent = null;
      E.note('', 0.01);                                       // בלי שורה שנשארה מהחיים הקודמים
      knife = null; SHARDS.length = 0; C.signClean(); lamp = { a: LAMP.full.a.slice(), p: 1 }; C.S.lamps = 1; white = 0; dark = 0; smoke = []; frags = []; noteT = 0; barOn = false; lift = null; startTime = 0; portalT = 0;
      if (closeDoc) closeDoc();
      closeShow(); objective('');
      Object.assign(C.S, { door: 0, gate: 0, wreck: false, broken: false, riding: false, up: false, ride: 0, dim: 1, cable: { a: 0, b: 0, spark: 0 } }); C.crack(0); C.screens('lyrics', 0); C.focus(false); C.floorNo('B3');
      K.AREAS[C.upper].f = 0.3; K.AREAS[C.arena].f = 0.55;
      if (bottleCircle) bottleCircle.x = BOTTLE[0];
      const enemies = []; K.things(enemies);
      BE = K.make('lab_big', B.x, B.y, true); BE.hm *= FIGHT; enemies.push(BE);       // כדור גדול יותר, וגם קל יותר לפגוע בו
      PORTS = POOLS.map(function (d, i) { return { i: i, d: d, left: d.left, open: false, dead: false, t: 1.4, core: null }; });
      const pickups = ITEMS.map(function (c) { const p = CH.pol(c[1], c[2]); return { x: p[0], y: p[1], k: c[0], taken: false, shown: true, every: c[3], back: 0 }; });
      const player = { x: 12.25, y: 24, a: 0, hp: 100, armor: 100, ammo: { bull: 300, shel: 60, cell: 220, rocket: 40, ball: 0, gren: 5 }, max: { bull: 600, shel: 120, cell: 450, rocket: 80, ball: 0, gren: 8 }, owned: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true }, cur: 4, keys: {}, padLock: false, z: 0 };
      if (resume) {                                          // ממשיכים מהזכוכית השבורה
        broken = true; checkpoint = true; BE.hp = CFG.hp * CFG.glassAt; B.level = 0.62; B.glow = 1; B.x = 28; B.y = 24; barOn = true;
        Object.assign(C.S, { door: 1, broken: true, cable: { a: 1, b: 1, spark: 0 } }); C.floorNo('LAB'); C.screens('cams', 0); camsDue = true;
        K.AREAS[C.upper].f = 1; K.AREAS[C.arena].f = 1; player.x = 15.4; st = { name: 'BREACH', t: 0 }; B.act = 'still'; B.t = 0; PORTS.forEach(function (p) { p.dead = true; });
        B.burn = 1; objective('boss.obj.console');
      } else if (resume2) {                                   // פסילה בפאזה השנייה: ממשיכים ממנה, הוא כבר בוער
        C.S.door = 1; C.S.wreck = true; C.floorNo('LAB'); K.AREAS[C.arena].f = 1; B.level = 0.58; B.glow = 1; B.burn = 1; barOn = true; player.x = 15.2; st = { name: 'PHASE_2', t: 0 }; B.act = 'rest'; B.dur = 1.4; K.alarm(3);
        E.banner(T('boss.name'), '', 2); sfx('roar', 1, 0.6); quake(0.8);
      } else if (retry) {                                     // ניסיון נוסף: בלי מעלית, ישר לאמצע הבלגן
        C.S.door = 1; C.S.wreck = true; C.floorNo('LAB'); K.AREAS[C.arena].f = 1; B.level = 0.22; B.glow = 1; barOn = true; player.x = 15.2; st = { name: 'PHASE_1', t: 0 }; B.act = 'rest'; B.dur = 0.9; K.alarm(3);
        E.banner(T('boss.name'), '', 2); sfx('roar', 1, 0.7); quake(0.8);
      } else { C.S.riding = true; }
      if (resume2) { BE.hp = CFG.hp * CFG.phase2At; PORTS[0].left = 5; PORTS[1].left = 5; }
      FIRES.forEach(function (f) { for (let i = 0; i < 4; i++) puff(f, f.h + rand(0, 2.6)); });                    // העשן כבר באוויר כשמגיעים
      return { player: player, enemies: enemies, pickups: pickups };
    }

    /* ---------- תנועת הבוס והתקפות ---------- */
    function fits(x, y) {
      const r = 1.08 * FIGHT, out = Math.hypot(x - CX, y - CY);
      if (out > CH.R - 1.75 - BR && out > Math.hypot(B.x - CX, B.y - CY)) return false;     // לא על המדרגות ולא בעמדת הבקרה. אם הוא כבר בחוץ, מותר לו רק לחזור פנימה
      if (x - r < CH.EL.x1 + 0.15 && Math.abs(y - CY) < 1.2 + r) return false;
      const lv = CH.LAVA; if (x > lv.x0 - r - 0.2 && x < lv.x1 + r + 0.2 && y > lv.y0 - r - 0.2) return false;     // לא לתוך בריכת הלבה
      return !CH.PILLARS.some(function (c) { const nx = clamp(x, c[0], c[0] + 1), ny = clamp(y, c[1], c[1] + 1); return (x - nx) * (x - nx) + (y - ny) * (y - ny) < r * r; });
    }
    function move(dx, dy) {                                  // מחזיר אילו צירים נחסמו
      const x = B.x, y = B.y; let hx = false, hy = false;
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.2));
      for (let i = 0; i < n; i++) { if (fits(B.x + dx / n, B.y)) B.x += dx / n; else hx = true; if (fits(B.x, B.y + dy / n)) B.y += dy / n; else hy = true; }
      spin(B.x - x, B.y - y);
      return hx || hy ? { x: hx, y: hy } : null;
    }
    function smashNear(reach) {                              // מגלגל או נוחת על ציוד: חביות מתפוצצות ומיכלים נשברים
      E.enemies().forEach(function (e) { if (!e.type.prop || e.gone || e.state === 'die' || e.state === 'dead') return; if (Math.hypot(e.x - B.x, e.y - B.y) < reach) E.hit(e, 999, 0, 0); });
    }
    function strike(range, d, vz) {                          // פגיעה פיזית של הכדור במאור, עם הדיפה
      const p = P(), dx = p.x - B.x, dy = p.y - B.y, l = Math.hypot(dx, dy) || 1;
      if (l > range || p.z > B.z + BR * 1.7 || p.z + 0.8 < B.z) return false;
      if (!wound(d)) return false; p.vz = vz || 2.4; for (let i = 0; i < 6; i++) E.step(p, dx / l * 0.16, dy / l * 0.16, 0.25); quake(0.8); return true;
    }
    function wound(d) { if (clock - B.hitMe < CFG.grace) return false; B.hitMe = clock; E.hurt(d, BE); return true; }
    const phaseNo = function () { return st.name === 'PHASE_1' ? 0 : 1; };
    function burnAt(x, y, secs) {                             // שלולית אש על הרצפה: מי שעומד בה נכווה
      if (Math.hypot(x - CX, y - CY) > CH.R - 1 || ground(x, y, 0.2) > 0.3) return;
      BURNS.push({ x: x, y: y, t: secs, n: (Math.random() * 8) | 0 }); if (BURNS.length > 30) BURNS.shift();
    }
    function separate() {                                    // אי אפשר לעמוד בתוך הכדור
      const p = P(); if (B.gone || p.z > B.z + BR * 1.6 * B.sy) return;
      const dx = p.x - B.x, dy = p.y - B.y, d = Math.hypot(dx, dy) || 0.01, min = BR * B.sx * 0.92 + 0.26;
      if (d < min) { const k = Math.min(0.3, min - d); E.step(p, dx / d * k, dy / d * k, 0.25); }
    }
    const rest = function (calm) { B.act = 'rest'; B.t = 0; B.z = 0; B.dur = calm ? rand(2, 3) : st.name === 'PHASE_1' ? rand(1.8, 2.6) : rand(0.5, 0.95); };
    const wind = function (next, secs) { B.act = 'wind'; B.next = next; B.t = 0; B.dur = secs; sfx(next === 'roll' ? 'liftstart' : 'monpain', 0.6, next === 'roll' ? 0.7 : 0.55); };
    function choose(calm) {
      const far = dist(B.x, B.y) > 12, pool = st.name === 'PHASE_1' ? ['roll', 'roll', 'spit', 'slam', 'rain'] : calm ? ['roll', 'spit', 'slam'] : ['roll', 'spit', 'rain', 'bounce', 'leap', 'nova', 'nova', 'flame', 'flame'];       // שלב 2: גם טבעת אש לכל הכיוונים ומטח כדורי אש
      let a = pool[(Math.random() * pool.length) | 0];
      if (a === B.last) a = pool[(Math.random() * pool.length) | 0];
      if (far && a === 'slam') a = 'spit';
      B.last = a; wind(a, st.name === 'PHASE_1' ? (a === 'roll' ? 1 : 0.7) : a === 'roll' ? 0.55 : a === 'nova' ? 0.8 : 0.4);
    }
    function begin(a) {
      const p = P(), dx = p.x - B.x, dy = p.y - B.y, d = Math.hypot(dx, dy) || 1, two = st.name !== 'PHASE_1';
      B.act = a; B.t = 0; B.hitOnce = false; B.n = 0; B.sx = B.sy = 1;
      if (a === 'roll') { const sp = two ? 10.6 : 8.4; B.vx = dx / d * sp; B.vy = dy / d * sp; B.rebound = two && st.name !== 'BREACH' ? 3 : 0; sfx('roar', 0.5, 1.5); }
      else if (a === 'nova') { sfx('roar', 1, 0.75); K.alarm(1.6); }
      else if (a === 'flame') { sfx('monpain', 0.9, 0.6); }
      else if (a === 'slam') { B.vz = 5.4; B.vx = dx / d * 1.8; B.vy = dy / d * 1.8; sfx('stomp', 0.8, 0.5); }
      else if (a === 'rain') { sfx('roar', 0.8, 0.8); quake(0.5); }
      else if (a === 'bounce') { B.n = 4; hop(); }
      else if (a === 'leap') { B.vz = 7; sfx('liftstart', 0.8, 1.2); }
    }
    function hop() { const p = P(), dx = p.x - B.x, dy = p.y - B.y, d = Math.hypot(dx, dy) || 1, s = Math.min(4.6, d / 0.62); B.vx = dx / d * s; B.vy = dy / d * s; B.vz = 4.4; sfx('stomp', 0.6, 0.65); }
    const ring = function (delay, dmg) { RINGS.push({ x: B.x, y: B.y, r: 0.9, v: 6.6, max: 15, t: -delay, hit: false, dmg: dmg }); };
    function land(strength, rings) {
      B.z = 0; B.sy = 0.72; B.sx = 1.2; quake(strength); sfx('slam', 0.9, 0.55); sfx('barrel', 0.5, 0.6);
      dust(B.x, B.y, 10, 1.2); chunk(B.x, B.y, 0.3, 3, 2.6, 6); smashNear(BR + 0.5);
      for (let i = 0; i < rings; i++) ring(i * 0.42, pick2(CFG.dmg.ring));
      strike(BR + 0.45, pick2(CFG.dmg.land), 3.4);
    }
    function spitOne(a, big) {
      const p = P(), sp = K.BALLS.falafel ? K.BALLS.falafel[2] : 6.4, z = B.z + BR * 1.1, x = B.x + Math.cos(a) * BR * 0.9, y = B.y + Math.sin(a) * BR * 0.9, d = Math.max(1, Math.hypot(p.x - x, p.y - y));
      K.shootBall('falafel', x, y, z, a, 'enemy', pick2(CFG.dmg.ball), { from: BE, sc: big ? 1.6 : 1, vz: (E.EYE + p.z - 0.1 - z) / (d / sp), onEnd: function (s) { bits(s.x, s.y, s.z, CRUST, 7, 1.2, 1.4); sfx('spit', 0.12, 1.6); } });
    }
    function bossAI(dt) {
      const p = P(), dx = p.x - B.x, dy = p.y - B.y, d = Math.hypot(dx, dy) || 1, calm = st.name === 'BREACH', two = st.name !== 'PHASE_1';
      B.t += dt; B.sx = lerp(B.sx, 1, Math.min(1, dt * 7)); B.sy = lerp(B.sy, 1, Math.min(1, dt * 7));
      switch (B.act) {
        case 'destab':                                        // מתערער: סדקים נפתחים, אור ירוק, ואז שלב 2
          B.level = lerp(0.2, 0.58, ease(B.t / 2.2)); B.glow = 1; B.sx = 1 + Math.sin(clock * 38) * 0.08; B.sy = 1 - Math.sin(clock * 38) * 0.06; B.z = Math.abs(Math.sin(clock * 11)) * 0.15; quake(0.45);
          if (Math.random() < dt * 14) { bits(B.x, B.y, rand(0.5, 1.8), GREEN, 5, 2.6, 2.6); chunk(B.x, B.y, rand(0.8, 1.8), 3, 3, 1); }
          if (B.t > 2.3) go('LAVA_DIVE');
          break;
        case 'still': if (B.t > 0.4) rest(calm); break;
        case 'rest': {
          const sp = (calm ? 1.1 : two ? 2.2 : 1.35) * dt;
          if (d > 4.6 + BR - R) { const hit = move(dx / d * sp, dy / d * sp); if (hit) move(-dy / d * sp * (B.side || 1), dx / d * sp * (B.side || 1)); if (hit && Math.random() < dt) B.side = -(B.side || 1); }
          else if (d < 3.9 + BR - R) { const hit = move(-dx / d * sp * 2.2, -dy / d * sp * 2.2); if (hit) move(-dy / d * sp * 2 * (B.side || 1), dx / d * sp * 2 * (B.side || 1)); }       // לא נצמד לפנים: מתגלגל אחורה כדי שיראו אותו
          const phase = B.t * (two ? 8 : 5.5), z = Math.abs(Math.sin(phase)) * (two ? 0.3 : 0.16);
          if (z < 0.05 && B.z >= 0.05) { B.sy = 0.88; B.sx = 1.08; sfx('stomp', Math.max(0.08, 0.5 - d * 0.025), 0.5); quake(Math.max(0, 0.3 - d * 0.02)); }
          B.z = z; strike(BR + 0.28, 10, 2);
          if (B.t > B.dur) choose(calm);
          break;
        }
        case 'wind':                                          // האזהרה לפני התקפה: רעידה ומעיכה
          B.sx = 1 + Math.sin(clock * 46) * 0.05 + 0.08 * (B.t / B.dur); B.sy = 1 - 0.13 * (B.t / B.dur); B.z = lerp(B.z, 0, Math.min(1, dt * 14));
          if (B.next === 'roll') { spin(-dx / d * dt * 5, -dy / d * dt * 5); if (Math.random() < dt * 20) dust(B.x - dx / d, B.y - dy / d, 1, 0.5, 0.7); }
          if (B.t >= B.dur) begin(B.next);
          break;
        case 'roll': {
          const hit = move(B.vx * dt, B.vy * dt);
          if (Math.random() < dt * 22) { dust(B.x, B.y, 1, 0.8, 0.8); chunk(B.x, B.y, 0.3, 1.6, 1.4, 1); }
          if (two && !calm && B.burn > 0.5) { B.trail -= dt; if (B.trail <= 0) { B.trail = 0.13; burnAt(B.x, B.y, 4.2); } }       // משאיר אחריו שובל אש
          quake(Math.max(0, 0.45 - d * 0.03)); smashNear(BR + 0.35);
          if (!B.hitOnce && strike(BR + 0.32, pick2(CFG.dmg.roll), 3)) B.hitOnce = true;
          if (hit || B.t > 2.2) {
            if (hit) { quake(0.8); sfx('slam', 0.8, 0.6); dust(B.x, B.y, 8, 1); chunk(B.x, B.y, 0.8, 3.4, 2, 5); }
            if (B.rebound > 0) { B.rebound--; const sp = 10.4; B.vx = dx / d * sp; B.vy = dy / d * sp; B.t = 0; B.hitOnce = false; B.sx = 1.15; B.sy = 0.86; }
            else rest(calm);
          }
          break;
        }
        case 'spit': {
          const volleys = two ? 3 : 2;
          if (B.n < volleys && B.t > 0.12 + B.n * 0.5) {
            B.n++; const a = Math.atan2(dy, dx), count = two ? 5 : 3;
            for (let i = 0; i < count; i++) spitOne(a + (i - (count - 1) / 2) * 0.2 + rand(-0.04, 0.04), two && !calm);
            B.sx = 0.86; B.sy = 1.16; sfx('spit', 0.7, 0.8);
          }
          if (B.t > 0.3 + volleys * 0.5) rest(calm);
          break;
        }
        case 'slam':
          B.vz -= 13 * dt; B.z += B.vz * dt; move(B.vx * dt, B.vy * dt); B.sx = 0.94; B.sy = 1.08;
          if (B.z <= 0 && B.vz < 0) { land(1, two && !calm ? 3 : 1); rest(calm); }
          break;
        case 'bounce':
          B.vz -= 15 * dt; B.z += B.vz * dt; move(B.vx * dt, B.vy * dt);
          if (B.z <= 0 && B.vz < 0) { B.n--; land(0.7, B.n === 0 ? 2 : B.n === 2 ? 1 : 0); if (!calm) fireRing(1.7, 3, 3.2); if (B.n > 0) hop(); else rest(calm); }
          break;
        case 'leap':                                          // באוויר: עוקב אחרי מאור, ואז נופל
          if (B.t < 1.5) { B.vz = Math.max(0, B.vz - 9 * dt); B.z = Math.min(2.1, B.z + B.vz * dt); const s = Math.min(4.2, d * 2.4) * dt; move(dx / d * s, dy / d * s); if (B.t > 1.1) { B.sx = 1 + Math.sin(clock * 44) * 0.07; } B.vz = Math.max(B.vz, B.z < 2.05 ? 2 : 0); }
          else { B.vz = Math.min(B.vz, -2); B.vz -= 30 * dt; B.z += B.vz * dt; if (B.z <= 0) { land(1, 2); fireRing(2.2, 7, 5); rest(calm); } }
          break;
        case 'rain':
          B.sx = 1 + Math.sin(clock * 30) * 0.06; B.sy = 1 - Math.sin(clock * 30) * 0.05; quake(0.22);
          if (B.t > 0.1 + B.n * (two ? 0.13 : 0.2) && B.n < (two ? 18 : 11)) {
            const first = B.n % 5 === 0, x = p.x + (first ? rand(-0.2, 0.2) : rand(-4.5, 4.5)), y = p.y + (first ? rand(-0.2, 0.2) : rand(-4.5, 4.5));
            B.n++; if (Math.hypot(x - CX, y - CY) < CH.R - 0.6) DROPS.push({ x: x, y: y, t: 1.15, z: 7, dmg: pick2(CFG.dmg.rain) });
          }
          if (B.t > 2.8) rest(calm);
          break;
        case 'nova': {                                        // טבעת אש: מתנפח, ואז כדורי אש לכל הכיוונים, פעמיים (בגל השני בין הרווחים של הראשון)
          const k = clamp(B.t / 0.7, 0, 1); if (B.t < 0.7) { B.sx = 1 + 0.16 * k + Math.sin(clock * 50) * 0.04; B.sy = 1 - 0.1 * k; B.glow = 1 + k; quake(0.15 + k * 0.25); }
          for (let w = 0; w < 2; w++) if (B.n === w && B.t > 0.75 + w * 0.75) {
            B.n++; for (let i = 0; i < 16; i++) K.shootBall('imp', B.x + Math.cos(i / 16 * 6.283 + w * 0.196) * BR, B.y + Math.sin(i / 16 * 6.283 + w * 0.196) * BR, 0.55, i / 16 * 6.283 + w * 0.196, 'enemy', 10, { from: BE, sc: 0.95, vz: 0 });
            B.sx = 0.84; B.sy = 1.2; B.glow = 1; quake(0.6); sfx('barrel', 0.8, 0.8); sfx('plasma', 0.6, 0.6);
          }
          if (B.t > 2.1) rest(calm);
          break;
        }
        case 'flame': {                                       // מטחי אש אל מאור: איפה שהם נוחתים נשארת שלולית בוערת
          B.sx = 1 + Math.sin(clock * 34) * 0.05;
          if (B.n < 4 && B.t > 0.1 + B.n * 0.42) {
            B.n++; const a = Math.atan2(dy, dx), z = B.z + BR * 1.15, x = B.x + Math.cos(a) * BR, y = B.y + Math.sin(a) * BR, far = Math.max(1, Math.hypot(p.x - x, p.y - y));
            for (let i = 0; i < 3; i++) { const aim2 = a + (i - 1) * 0.24 + rand(-0.06, 0.06); K.shootBall('imp', x, y, z, aim2, 'enemy', 11, { from: BE, sc: 1.15, vz: (E.EYE + p.z - 0.25 - z) / (far / 6.2), onEnd: function (s) { burnAt(s.x, s.y, 3.6); } }); }
            B.sx = 0.86; B.sy = 1.16; sfx('barrel', 0.5, 1.2);
          }
          if (B.t > 2.2) rest(calm);
          break;
        }
        default: rest(calm);
      }
    }
    function fireRing(r, n, secs) { if (B.burn < 0.5) return; const off = rand(0, 6.283); for (let i = 0; i < n; i++) burnAt(B.x + Math.cos(off + i / n * 6.283) * r, B.y + Math.sin(off + i / n * 6.283) * r, secs); }

    function hazards(dt) {                                    // גלי הלם, גשם פלאפל ופסולת
      const p = P(), combat = isCombat();
      RINGS = RINGS.filter(function (r) {
        r.t += dt; if (r.t < 0) return true;
        r.r += r.v * dt; const d = dist(r.x, r.y);
        if (combat && !r.hit && Math.abs(d - r.r) < 0.38 && p.z < 0.2 && ground(p.x, p.y, p.z) < 0.3) { r.hit = true; if (wound(r.dmg)) p.vz = 2; }
        if (Math.random() < dt * 30) { const a = rand(0, 6.283), x = r.x + Math.cos(a) * r.r, y = r.y + Math.sin(a) * r.r; if (Math.hypot(x - CX, y - CY) < CH.R) bits(x, y, 0.08, GREEN, 2, 0.3, 1.2); }
        return r.r < r.max;
      });
      DROPS = DROPS.filter(function (o) {
        o.t -= dt; o.z = Math.max(0, 7 * clamp(o.t / 0.7, 0, 1));
        if (o.t > 0) return true;
        K.fx(o.x, o.y, 0.25, ['FHITA0', 'FHITB0', 'FHITC0'], 0.35, 2, false); chunk(o.x, o.y, 0.1, 2, 2, 3); sfx('spit', Math.max(0.05, 0.4 - dist(o.x, o.y) * 0.04), 0.7); quake(Math.max(0, 0.35 - dist(o.x, o.y) * 0.08));
        if (combat && dist(o.x, o.y) < 0.75 && p.z < 0.9) wound(o.dmg);
        if (B.burn > 0.5 && st.name === 'PHASE_2' && Math.random() < 0.4) burnAt(o.x, o.y, 4);
        return false;
      });
      DB = DB.filter(function (o) {
        o.t -= dt; if (o.g) { o.vz -= o.g * dt; }
        const nx = o.x + o.vx * dt, ny = o.y + o.vy * dt;
        if (!o.free && o.z < H && Math.hypot(nx - CX, ny - CY) > CH.R - 0.15) { o.vx = -o.vx * 0.3; o.vy = -o.vy * 0.3; } else { o.x = nx; o.y = ny; }
        o.z += o.vz * dt; const gz = ground(o.x, o.y, o.z + 0.1);
        if (o.g > 0 && o.z <= gz) { o.z = gz; if (o.die) o.t = 0; else if (o.vz < -2.4) { o.vz = -o.vz * 0.3; o.vx *= 0.5; o.vy *= 0.5; } else { o.vz = 0; o.vx = 0; o.vy = 0; if (o.once) { o.once(o); o.once = null; } } }
        return o.t > 0;
      });
      FUMES = FUMES.filter(function (o) { o.t -= dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vz *= 1 - dt * 0.15; o.h += dt * 0.09; return o.t > 0; });
      PUDDLES.forEach(function (u) { u.r = Math.min(u.max, u.r + dt * u.grow); });
      BURNS = BURNS.filter(function (o) {
        o.t -= dt; if (combat && dist(o.x, o.y) < 0.6 && p.z < 0.3 && clock - B.burnT > 0.6) { B.burnT = clock; E.hurt(CFG.dmg.fire[phaseNo()], BE); }
        return o.t > 0;
      });
    }

    /* ---------- פורטלים: אויבים באים רק מהם, מעט, ויורים בעין כדי לסגור ---------- */
    const foes = function () { return E.enemies().filter(function (e) { return !e.type.prop && !e.type.big && e.state !== 'die' && e.state !== 'dead'; }); };
    function portals(dt) {
      const phase = st.name === 'PHASE_1' ? 0 : 1; portalT += dt;
      const alive = foes(); let n = alive.length; alive.forEach(function (e) { e.lost = -6; e.asleep = false; });              // בזירה אף אחד לא מוותר
      PORTS.forEach(function (o) {
        const spot = CH.PORTALS[o.i];
        if (o.core && o.core.portal.dead) o.dead = true;
        if (o.dead) return;
        if (!o.open) {
          if (o.d.phase2 ? !(phase === 1 && st.t > o.d.after) : portalT < o.d.after) return;
          o.open = true; o.core = K.make('lab_core', spot.cx, spot.cy, true); o.core.portal = { dead: false, p: { q: {} } }; E.enemies().push(o.core);
          sfx('teleport', 0.8, 0.7); tip('boss.ui.portal', 2.8); return;
        }
        if (o.left <= 0) return;
        o.t -= dt; if (o.t > 0 || n >= CFG.maxFoes[phase] || dist(spot.x, spot.y) < 3) return;
        o.t = phase ? rand(4.2, 6) : rand(7, 9.5); o.left--; n++; K.spawn(o.d.pool[(Math.random() * o.d.pool.length) | 0], spot.x + rand(-0.3, 0.3), spot.y + rand(-0.3, 0.3));
      });
    }
    function closePortals() {                                 // גל ההלם של הזכוכית: הפורטלים קורסים והמפלצות נמחקות
      const list = E.enemies();
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i]; if (e.type.big || (e.type.prop && !e.portal)) continue;
        if (e.state !== 'dead') K.fx(e.x, e.y, 0.55, ['TFOGA0', 'TFOGB0', 'TFOGC0', 'TFOGD0', 'TFOGE0'], 0.6, 1.6, true);
        list.splice(i, 1);
      }
      PORTS.forEach(function (o) { o.dead = true; });
    }

    /* ---------- שבירת הזכוכית ---------- */
    function breakGlass() {
      broken = true; checkpoint = true; C.S.broken = true; K.AREAS[C.upper].f = 1; C.crack(2); shatter();
      for (let i = 0; i < 8; i++) sparks(CH.GLASSX - 0.2, i & 1 ? CH.GAP[0] : CH.GAP[1], rand(H + 0.4, UC - 0.3), 9, -1.8, 0, 1.3, 0.03, 0.08);       // קצרים במסגרת שנקרעה. בלי ענני אבק: הם נראו כמו בועות
      K.tflash(0.12); quake(1); white = 0.18;
      at(1.4, function () { camsDue = true; });                // מצלמים שוב אחרי שהבזק השבירה דועך: במצלמות רואים עכשיו חלון שבור
      sfx('barrel', 1, 0.7); sfx('rexplode', 0.9, 0.55); at(0.25, function () { sfx('metal', 0.7, 0.5); }); at(0.9, function () { sfx('slam', 0.6, 0.45); });
    }
    function thud(strength) {                                 // קפיצת עצבים במקום: הרצפה והמבנה רועדים. הזגוגית שלמה עד שהיא מתפוצצת
      B.z = 0; B.sy = 0.7; B.sx = 1.22; quake(strength); sfx('slam', 1, 0.45); sfx('barrel', 0.6, 0.5); dust(B.x, B.y, 14, 1.5, 1.2); chunk(B.x, B.y, 0.3, 3.4, 3, 9); smashNear(BR + 0.9);
      RINGS.push({ x: B.x, y: B.y, r: 0.9, v: 8, max: 15, t: 0, hit: true, dmg: 0 }, { x: B.x, y: B.y, r: 0.9, v: 8, max: 15, t: -0.22, hit: true, dmg: 0 });
      at(0.12, function () { sfx('creak', 0.7, 0.7); });
    }

    function tantrum(dt) {                                    // אחרי השבירה הוא כבר לא נלחם: רק קופץ מתחת לחלון, שוב ושוב
      B.t += dt; const dx = 30.6 - B.x, dy = CY - B.y, d = Math.hypot(dx, dy); if (d > 0.1) { const s = Math.min(d, 2.6 * dt); move(dx / d * s, dy / d * s); }
      const per = 1.3, k = (B.t % per) / per, air = clamp((k - 0.16) / 0.84, 0, 1), up = Math.sin(air * Math.PI), was = B.z;
      B.z = up * (2 + 0.7 * (Math.floor(B.t / per) % 2)); const s = Math.min(1, dt * 9);
      B.sy = lerp(B.sy, air > 0 ? 1 + up * 0.12 : 0.76, s); B.sx = lerp(B.sx, air > 0 ? 1 - up * 0.07 : 1.18, s); B.glow = lerp(B.glow, 1, s);
      if (was > 0.05 && B.z <= 0.05) { B.z = 0; quake(0.55); sfx('slam', 0.9, 0.45); sfx('barrel', 0.45, 0.5); dust(B.x, B.y, 10, 1.3); chunk(B.x, B.y, 0.3, 3, 2.8, 3); blast(B.x, B.y, 5, Math.random() < 0.5 ? 1 : 0); RINGS.push({ x: B.x, y: B.y, r: 0.9, v: 6, max: 6, t: 0, hit: true, dmg: 0 }); if (Math.random() < 0.5) sfx('roar', 0.7, rand(0.8, 1.2)); }
    }
    /* סימון אחד אל המטרה: כשרואים אותה, זוג חצים קטנים שיורדים אליה מלמעלה; כשהיא מחוץ למסך, שלושה חצים רצים בצד שאליו צריך להסתובב */
    function chevron(g, x, y, a, k, alpha) {
      g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.scale(k, k); g.globalAlpha = alpha; g.lineCap = 'butt'; g.lineJoin = 'miter';
      const path = function () { g.beginPath(); g.moveTo(-4, -8); g.lineTo(4, 0); g.lineTo(-4, 8); };
      path(); g.lineWidth = 6.5; g.strokeStyle = 'rgba(4,22,26,0.9)'; g.stroke(); path(); g.lineWidth = 3.2; g.strokeStyle = '#8ff4ff'; g.stroke(); path(); g.lineWidth = 1; g.strokeStyle = '#ffffff'; g.stroke(); g.restore();
    }
    function guideArrow(g, to, z) {
      const p = P(), c = camera() || eyes(), dx = to[0] - p.x, dy = to[1] - p.y, off = angDiff(Math.atan2(dy, dx), p.a);
      const depth = dx * Math.cos(c.a) + dy * Math.sin(c.a), side = -dx * Math.sin(c.a) + dy * Math.cos(c.a), x = depth > 0.6 ? E.W / 2 * (1 + side / (E.PLANE * depth)) : -999;
      if (x > 26 && x < E.W - 26) {                            // רואים את העמדה
        const y = clamp(c.hz - (z + 0.5 - c.z) * E.SCALE / depth, 62, 112) + Math.sin(clock * 6) * 3;
        chevron(g, x, y - 9, Math.PI / 2, 0.8, 0.55 + 0.45 * Math.max(0, Math.sin(clock * 6 + 1.6))); chevron(g, x, y, Math.PI / 2, 1, 1);
        return;
      }
      const dir = off >= 0 ? 1 : -1;
      for (let i = 0; i < 3; i++) chevron(g, 160 + dir * (108 + i * 14), 84, dir > 0 ? 0 : Math.PI, 1, 0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(clock * 7 - i * 1.3)), 2));
    }

    /* ---------- מקש E: כפתור של ממש. לחוץ כשלוחצים, וכשמחכים ללחיצה קופצים סביבו קווים ---------- */
    let keyAt = -9, keyHeld = false;
    const PRESSKEYS = { KeyE: 1, Space: 1, Enter: 1 };
    document.addEventListener('keyup', function (e) { if (PRESSKEYS[e.code]) keyHeld = false; });
    document.addEventListener('mouseup', function () { keyHeld = false; });
    window.addEventListener('blur', function () { keyHeld = false; });
    function keycap(g, x, y) {
      const since = clock - keyAt, down = keyHeld || since < 0.11, d = down ? 5 : 0;
      const block = function (bx, by, w, h, col) { g.fillStyle = col; g.fillRect(bx + 3, by, w - 6, h); g.fillRect(bx + 1, by + 1, w - 2, h - 2); g.fillRect(bx, by + 3, w, h - 6); };
      block(x - 19, y - 10, 38, 32, 'rgba(0,0,0,0.45)');                       // צל על המסך
      block(x - 18, y - 16 + d, 36, 36 - d, '#12100d');                        // קו מסביב
      block(x - 16, y - 14 + d, 32, 32 - d, down ? '#8a6a14' : '#6a665e');     // דפנות המקש
      block(x - 16, y - 14 + d, 32, 25, down ? '#ffd84a' : '#d8d4ca');         // פני המקש
      block(x - 13, y - 12 + d, 26, 20, down ? '#ffee9a' : '#f4f1ea');
      txt(g, 'E', x, y - 9 + d, 3, '#1c1812', null);
      if (since < 0.18) { g.strokeStyle = 'rgba(255,232,120,' + (1 - since / 0.18).toFixed(2) + ')'; g.lineWidth = 2; const r = 21 + since * 90; g.beginPath(); g.arc(x, y + 1, r, 0, 6.2832); g.stroke(); }
      if (down || since < 0.45) return;
      const pulse = (clock * 2.4) % 1;                                          // קווים שפורצים מהמקש: ללחוץ
      [-180, -148, -116, -64, -32, 0].forEach(function (deg) {
        const a = deg * Math.PI / 180, r = 23 + pulse * 6, len = 9 - pulse * 3;
        g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 1 - pulse * 0.6; g.fillStyle = '#12100d'; g.fillRect(r - 1, -2.5, len + 2, 5); g.fillStyle = '#fff6c8'; g.fillRect(r, -1.2, len, 2.4); g.restore();
      });
    }

    function wreckGate() {                                    // השער של המדרגות נתלש ונזרק: האולם חוטף
      if (C.S.wreck) return; C.S.wreck = true;
      const p = CH.pol(CH.STAIR.a0 + 3, CH.R - 1.1); dust(p[0], p[1], 14, 0.9, 1.1); sparks(p[0], p[1], 0.5, 14, 0, 0, 1.4, 0.03, 0.07); sfx('metal', 0.9, 0.45); at(0.22, function () { sfx('slam', 0.6, 0.7); sfx('metal', 0.5, 0.9); });
    }
    function bigSlam() {                                      // הנחיתה הענקית: כזה נזק שהפורטלים קורסים, החביות מתפוצצות והחשמל נופל
      wreckGate(); B.z = 0; B.sy = 0.55; B.sx = 1.38; B.level = 0.74; quake(1); K.tflash(0.16); white = 0.24; K.alarm(2.6); K.AREAS[C.arena].f = 0.4;
      sfx('barrel', 1, 0.45); sfx('rexplode', 1, 0.4); sfx('slam', 1, 0.35); at(0.25, function () { sfx('metal', 0.8, 0.4); }); at(0.55, function () { sfx('creak', 0.7, 0.45); });
      [0, -0.14, -0.3].forEach(function (d) { RINGS.push({ x: B.x, y: B.y, r: 0.9, v: 12.5, max: 19, t: d, hit: true, dmg: 0 }); });
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = rand(2, 3.8); dust(B.x + Math.cos(a) * r, B.y + Math.sin(a) * r, 1, 0.3, 0.85); } chunk(B.x, B.y, 0.4, 6.5, 4.8, 30); bits(B.x, B.y, 0.15, GREEN, 70, 6, 3.5, 0.05); smashNear(BR + 1.7);
      closePortals();
      E.enemies().filter(function (e) { return e.barrel && !e.gone; }).forEach(function (e, i) { at(0.14 + i * 0.1, function () { if (!e.gone) E.hit(e, 999, 0, 0); }); });
    }
    function zap(i, n, power) {                               // פרץ ניצוצות מהשקע, ובפרץ גדול גם הבזק פלזמה כחול
      const p = C.socket(i), nv = C.panel.n;
      sparks(p[0] + nv[0] * 0.08, p[1] + nv[1] * 0.08, p[2], Math.ceil(n * 0.3), nv[0] * power, nv[1] * power, 0.9 * power, 0.014, 0.042);
      if (n > 20) K.fx(p[0] + nv[0] * 0.12, p[1] + nv[1] * 0.12, p[2], ['PLSEA0', 'PLSEB0', 'PLSEC0'], 0.16, 0.42 * power, true);
      C.S.cable.spark = 1;
    }

    /* ---------- המטרה, בצד המסך למעלה ---------- */
    let goalEl = null;
    function objective(id) {
      if (!goalEl) { goalEl = document.createElement('div'); goalEl.id = 'objective'; goalEl.dir = 'rtl'; goalEl.appendChild(document.createElement('b')); goalEl.appendChild(document.createElement('span')); document.getElementById('stage').insertBefore(goalEl, document.getElementById('overlay')); }
      if (id) { goalEl.firstChild.textContent = T('boss.obj.label'); goalEl.lastChild.textContent = T(id); goalEl.classList.remove('on'); void goalEl.offsetWidth; }
      goalEl.classList.toggle('on', !!id);
    }

    /* ---------- המסמך: הדף המלא זז ומטושטש מצד אחד, ושני קטעים גזורים ממנו באים מוגדלים מהצד השני, השני נוחת על הראשון ---------- */
    /* המרקר עובר שורה אחרי שורה, כמו יד: מחלקים את החלק המסומן לשורות כפי שהן נשברות על המסך, וכל שורה מקבלת את הזמן שלה */
    const MARKTIME = [[1.35, 2.8], [6.5, 2]];                  // לכל קטע: מתי המרקר מתחיל, וכמה זמן הוא עובר (בשניות של התנועה ב-doom.html)
    function swipe(run, from, len) {
      const words = run.textContent.split(/(\s+)/).filter(Boolean); run.textContent = '';
      const spans = words.map(function (w) { const s = document.createElement('span'); s.textContent = w; run.appendChild(s); return s; }), rows = [];
      spans.forEach(function (s) { const row = rows[rows.length - 1]; if (!s.textContent.trim()) { if (row) row.words.push(s); return; } if (!row || s.offsetTop - row.top > s.offsetHeight / 2) rows.push({ top: s.offsetTop, words: [s], width: s.offsetWidth }); else { row.words.push(s); row.width += s.offsetWidth; } });
      const total = rows.reduce(function (n, r) { return n + r.width; }, 0) || 1; let t = from; run.textContent = '';
      rows.forEach(function (r) {
        const line = document.createElement('span'), all = r.words.map(function (s) { return s.textContent; }).join(''), d = len * r.width / total;
        line.className = 'pb-mark'; line.textContent = all.replace(/\s+$/, ''); line.style.animationDelay = t.toFixed(3) + 's'; line.style.animationDuration = Math.max(0.15, d - 0.08).toFixed(3) + 's';
        run.appendChild(line); run.appendChild(document.createTextNode(all.slice(line.textContent.length))); t += d;
      });
    }
    function openShow() {
      const el = function (tag, cls, rtl) { const n = document.createElement(tag); if (cls) n.className = cls; if (rtl) n.dir = 'rtl'; return n; };
      const root = el('div', 'docfly'), back = el('div', 'docfly-page'), front = el('div', 'docfly-front');
      const text = function (id) { const e = window.CONTENT.get(id); return e ? e.show.split('{name}').join(standName()) : ''; };
      const runs = MARKS.map(function (ids, i) {
        const card = el('div', 'docfly-line ' + (i ? 'two' : 'one'), true), p = el('p');
        const half = function (cls, id) { const n = el('div', 'docfly-ctx ' + cls), q = el('p'); q.textContent = text(id); n.appendChild(q); return n; };     // חצי שורה, מטושטשת: רואים שזה לקוח מתוך הדף
        const flow = el('span'); p.appendChild(flow); const run = PAPER.markText(flow, text(ids[1]), standName(), 'pb-run'); card.appendChild(half('above', ids[0])); card.appendChild(p); card.appendChild(half('below', ids[2])); front.appendChild(card);       // flow: המשפט כולו זורם כטקסט אחד (ה-p הוא flex, ובלעדיו כל חלק נשבר לטור משלו)
        return run;
      });
      root.appendChild(back); root.appendChild(front); document.body.appendChild(root);
      runs.forEach(function (run, i) { swipe(run, MARKTIME[i][0], MARKTIME[i][1]); });
      const fitPage = function () { back.style.setProperty('--k', (innerHeight * 0.94 / 792).toFixed(3)); };
      fitPage(); addEventListener('resize', fitPage);
      docShow = { el: root, off: function () { removeEventListener('resize', fitPage); root.remove(); } };
      PAPER.build(docData(), standName()).then(function (pages) { if (docShow && docShow.el === root) back.appendChild(pages[0]); });
      try { sessionStorage.setItem(SEEN, '1'); } catch (e) { /* ignore */ }
    }
    function closeShow() { if (docShow) { docShow.off(); docShow = null; } }
    function syncShow(secs) { if (docShow && docShow.el.getAnimations) docShow.el.getAnimations({ subtree: true }).forEach(function (a) { a.pause(); a.currentTime = secs * 1000; }); }

    /* ---------- הפסקול ----------
       שני שירים: road (הכניסה והקרב) ו-end (הסוף, מעמדת הבקרה). clock: איפה אנחנו בשיר שמתנגן, בשניות (null: אין שיר).
       בסצנות השעון של הסצנה הוא השעון של השיר, כך שגם אם המחשב מגמגם הקאטים נשארים על המכות.
       כשהמוזיקה כבויה (M או בהגדרות) או לא נטענה, השעון ממשיך לבד ושום דבר לא נתקע */
    const SONG = { track: 'end', clock: null, bufs: {}, ctx: null, muffle: null, node: null, gain: null, tail: null, from: 0, began: 0, fadeAt: 0, fade: 0, hold: false, mute: false, duck: 1, blur: 0, level: null };
    const VOICE = { bufs: {}, id: null, left: 0, node: null };
    const mix = function (k) { return window.DOOM_MIX ? window.DOOM_MIX.get(k) : 1; };
    /* השלבים של הווליום: [מזהה, שם בפאנל, מוזיקה, צלילי משחק, המצב שאליו קופצים]. הערכים כאן הם ברירות המחדל */
    const STAGES = [
      ['lift', 'הירידה במעלית', 1, 1, 'ELEVATOR'], ['tour', 'הסיור ומאור מביט', 1, 1, 'INTRO'], ['wait', 'השליטה, לפני הדרופ', 1, 1, 'PHASE_1'], ['p1', 'קרב: חלק ראשון', 1, 1, 'PHASE_1'],
      ['dive', 'המעבר לחלק השני (בריכת החריף)', 1, 1, 'LAVA_DIVE'], ['p2', 'קרב: חלק שני', 1, 1, 'PHASE_2'], ['glass', 'הזגוגית והכבלים', 1, 1, 'GLASS_DESTRUCTION'], ['breach', 'הדרך אל המסכים', 1, 1, 'BREACH'],
      ['console', 'מול המסכים (שיר הסוף עולה)', 1, 1, 'CONSOLE'], ['doc', 'המסמך', 0.35, 1, 'DOCUMENT'], ['after', 'קמים מהמסמך', 1, 1, 'AFTER_READ'], ['climb', 'המדרגות', 1, 1, 'CLIMB'],
      ['squeeze', 'הבקבוק והקרש', 1, 0, 'SQUEEZE_BOTTLE_LIFT'], ['jump', 'הזינוק והצלילה', 1, 0, 'RUNUP'], ['stab', 'הדקירה', 1, 0, 'KNIFE_IMPACT'], ['boom', 'הפיצוץ', 1, 0, 'EXPLOSION'],
      ['pov', 'אחרי הפיצוץ: חוזרים לעיניים שלו', 1, 0, 'RETURN_TO_FPS'], ['phone', 'הטלפון: מצלצל ועונים', 1, 0, 'RETURN_TO_FPS'], ['rage', 'הטלפון: רועדים ומנתקים', 1, 0, 'RETURN_TO_FPS'],
      ['credits', 'הקרדיטים והבום בסוף', 1, 0, 'CREDITS'],
    ].map(function (s) { return { id: s[0], name: s[1], music: s[2], sfx: s[3], state: s[4] }; });
    const STAGEOF = { ELEVATOR: 'lift', INTRO: 'tour', LOOK: 'tour', READY: 'tour', LAVA_DIVE: 'dive', PHASE_2: 'p2', GLASS_DESTRUCTION: 'glass', CABLE_SHORT: 'glass', WINDOW_BREAK: 'glass', BREACH: 'breach', CONSOLE: 'console', DOCUMENT: 'doc', AFTER_READ: 'after', CLIMB: 'climb', SQUEEZE_BOTTLE_LIFT: 'squeeze', PLANK_WALK: 'squeeze', PLANK_SQUEEZE: 'squeeze', STEP_BACK: 'squeeze', RUNUP: 'jump', FINAL_JUMP: 'jump', CINEMATIC_ORBIT: 'jump', CINEMATIC_FALL: 'jump', KNIFE_IMPACT: 'stab', STAB_FREEZE: 'stab', EXPLOSION: 'boom', CREDITS: 'credits', BACK_TO_LIFT: 'credits', LIFT_OUT: 'credits', VICTORY: 'credits', DONE: 'credits' };
    const stageNow = function () { if (st.name === 'RETURN_TO_FPS') { const s = songNow(); return s < CFG.CUE.ring ? 'pov' : s < shakeAt() ? 'phone' : 'rage'; } return st.name === 'PHASE_1' ? (st.asleep ? 'wait' : 'p1') : STAGEOF[st.name]; };
    const stageVol = function (kind) { const id = stageNow(); if (window.DOOM_MIX) return window.DOOM_MIX.stage(id, kind); const s = STAGES.filter(function (x) { return x.id === id; })[0]; return s ? s[kind] : 1; };
    function decode(src, done) {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Off) return;
      fetch(src).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Off(2, 1, 44100).decodeAudioData(b); }).then(done).catch(function () { /* בלי הקובץ: הסצנה רצה בשקט */ });
    }
    function loadSong() {
      decode(CFG.road.src, function (buf) { SONG.bufs.road = buf; });
      decode(CFG.song, function (buf) { SONG.bufs.end = buf; });
      Object.keys(CFG.voice).forEach(function (id) { decode(CFG.voice[id], function (buf) { VOICE.bufs[id] = buf; }); });
    }
    function audioOut() {                                     // נוצר רק אחרי לחיצה של השחקן, כמו שהדפדפן דורש
      if (SONG.ctx) return SONG.ctx;
      try { const c = new (window.AudioContext || window.webkitAudioContext)(); SONG.muffle = c.createBiquadFilter(); SONG.muffle.type = 'lowpass'; SONG.muffle.frequency.value = 20000; SONG.muffle.Q.value = 0.5; SONG.muffle.connect(c.destination); SONG.ctx = c; } catch (e) { SONG.ctx = null; }
      return SONG.ctx;
    }
    const halt = function (n) { if (n) { try { n.stop(); } catch (e) { /* ignore */ } } };
    function songStop() { halt(SONG.node); halt(SONG.tail); SONG.node = SONG.tail = null; }
    /* עוברים אל שיר track בשנייה t. fade: עולה מאפס במשך הזמן הזה. out: מה שמתנגן עכשיו דועך במשך הזמן הזה במקום להיקטע */
    function songCue(track, t, fade, out) {
      if (out && SONG.node && SONG.ctx && !SONG.mute) { halt(SONG.tail); const now = SONG.ctx.currentTime; SONG.gain.gain.cancelScheduledValues(now); SONG.gain.gain.setValueAtTime(SONG.gain.gain.value, now); SONG.gain.gain.linearRampToValueAtTime(0, now + out); SONG.node.stop(now + out); SONG.tail = SONG.node; SONG.node = null; }
      else songStop();
      SONG.track = track; SONG.clock = t; SONG.fadeAt = Math.max(0, t); SONG.fade = fade || 0;
    }
    function songJoin(t) { if (SONG.clock === null || SONG.track !== 'end' || Math.abs(SONG.clock - t) > 0.5) songCue('end', t); }       // כבר מנגנים והגענו בזמן: לא קוטעים
    function songLevel(t) {                                   // כמה חזק השיר ברגע הזה (0 עד 1), שהלוגו יפעם איתו
      const buf = SONG.bufs[SONG.track]; if (!buf) return 0; const d = buf.getChannelData(0), end = Math.min(d.length, Math.floor(t * buf.sampleRate)); let s = 0, n = 0;
      for (let i = Math.max(0, end - 3000); i < end; i += 6) { s += d[i] * d[i]; n++; }
      return n ? clamp((10 * Math.log10(s / n + 1e-9) + 15) / 11, 0, 1) : 0;
    }
    function songEnd() { songStop(); SONG.clock = null; SONG.duck = 1; SONG.blur = 0; SONG.level = null; voiceStop(true); }
    const songNow = function () { return SONG.clock === null ? -1 : SONG.clock; };
    function songTick(dt) {                                  // מחזיר כמה זמן עבר: בסצנות לפי השיר, ובזמן משחק לפי המשחק
      voiceTick(dt);
      const reading = st.name === 'DOCUMENT', low = VOICE.id ? CFG.duck.voice : 1, want0 = stageVol('music');
      SONG.level = SONG.level === null ? want0 : SONG.level + (want0 - SONG.level) * Math.min(1, dt * 3 / Math.max(0.15, window.DOOM_MIX ? mix('trans') : 2));       // עוצמת השלב: זזה בהדרגה, ומהנמוך עולים בחזרה (לא מאפס)
      SONG.duck += (low - SONG.duck) * Math.min(1, dt * (low < SONG.duck ? CFG.duck.down : CFG.duck.up));
      SONG.blur += ((reading ? 1 : 0) - SONG.blur) * Math.min(1, dt * (reading ? CFG.duck.down : CFG.duck.up));
      if (SONG.clock === null) return dt;
      if (SONG.track === 'road' && SONG.clock >= CFG.road.end) songCue('road', CFG.road.again, 0.12, 0.12);       // קרב ארוך מהשיר: חוזרים אחורה, על הפעימה
      if (SONG.clock < 0) { SONG.clock += dt; return dt; }       // השיר עוד לא נכנס: בינתיים מה שדועך (שיר הקרב) ממשיך לדעוך
      const scene = !!STATES[st.name].locked, buf = SONG.bufs[SONG.track], want = E.SET.song && !SONG.hold && !SONG.mute && buf && SONG.clock < buf.duration - 0.05;
      const alone = function () { songStop(); SONG.clock += dt; return dt; };
      if (!want || !audioOut()) return alone();
      if (SONG.ctx.state !== 'running') { SONG.ctx.resume(); return alone(); }
      if (!SONG.node) {
        const n = SONG.ctx.createBufferSource(), g = SONG.ctx.createGain(); n.buffer = buf; g.gain.value = 0; n.connect(g); g.connect(SONG.muffle); n.start(0, SONG.clock);
        SONG.node = n; SONG.gain = g; SONG.from = SONG.clock; SONG.began = SONG.ctx.currentTime;
      }
      SONG.gain.gain.value = CFG.vol[SONG.track] * E.SET.musicVol * SONG.level * SONG.duck * (SONG.fade ? Math.pow(clamp((SONG.clock - SONG.fadeAt) / SONG.fade, 0, 1), 1.6) : 1);
      SONG.muffle.frequency.value = 20000 * Math.pow(CFG.duck.muffle / 20000, SONG.blur);
      const d = clamp(SONG.from + SONG.ctx.currentTime - SONG.began - SONG.clock, 0.0001, 0.1); SONG.clock += d; return scene ? d : dt;
    }
    function voicePlay(id) {                                  // מחזיר כמה זמן נמשך הדיבוב של השורה (0: אין לה קובץ)
      voiceStop(true); const buf = VOICE.bufs[id]; if (!buf || SONG.mute) return 0;
      VOICE.id = id; VOICE.left = buf.duration; return buf.duration;
    }
    function voiceStop(done) { halt(VOICE.node); VOICE.node = null; if (done) { VOICE.id = null; VOICE.left = 0; } }
    function voiceTick(dt) {
      if (!VOICE.id) return; const buf = VOICE.bufs[VOICE.id];
      if (!VOICE.node && !SONG.hold && !SONG.mute && audioOut()) { const n = SONG.ctx.createBufferSource(), g = SONG.ctx.createGain(); n.buffer = buf; g.gain.value = mix('voice'); n.connect(g); g.connect(SONG.ctx.destination); n.start(0, buf.duration - VOICE.left); VOICE.node = n; }
      VOICE.left -= dt; if (VOICE.left <= 0) voiceStop(true);
    }
    /* צלילי המשחק: לפי השלב. בסוף (מהרמת הבקבוק) הם על אפס, ונשמעים רק השיר והדקירה, שיש לה סליידר משלה */
    const sfxGain = function (name) { return name === 'stab' ? mix('stab') : stageVol('sfx'); };
    const curve = function (pts, t) { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1]; return lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); };

    /* ---------- מצלמה ---------- */
    const aim = function (x, y, z, tx, ty, tz) { return C.aim(x, y, z, tx, ty, tz); };       // מצלמה ב-(x,y,z) שמביטה אל נקודה: כאן מותר להטות למעלה ולמטה
    const blend = function (a, b, k) { return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), a: lerpAng(a.a, b.a, k), hz: lerp(a.hz, b.hz, k) }; };
    const eyes = function (hz) { const p = P(); return { x: p.x, y: p.y, z: E.EYE + p.z, a: p.a, hz: hz === undefined ? E.HORIZON : hz }; };

    /* ---------- הכניסה: הבוס לפני שהוא מתעורר ----------
       בהתחלה הוא רק עומד: זו האימה. אחר כך נשימה, פעם אחת התנפחות, קפיצה ראשונה, ואחריה רק קפיצות גדולות ועוצמתיות
       (בלי קפיצות קטנות ומהירות: הן עשו אותו פשוט מדי), ולקראת הדרופ הוא אוסף כוח. HOPS: [מתי עוזב את הרצפה, מתי נוחת (על המכה), כמה גבוה]. הכול בשניות של השיר */
    const HOPS = [[26.62, 27.24, 0.8], [41.4, 42.2, 1.5], [46.66, 47.76, 1.9], [49.93, 50.98, 2.3], [57.5, 58.9, 4.4]];
    const GLOW = [[0, 0.2], [3, 0.2], [5.7, 0.55], [8, 0.4], [12, 0.42], [16.4, 0.45], [16.65, 1.25], [18.4, 0.6], [27.1, 0.6], [27.28, 1.2], [30, 0.75], [33.9, 0.8], [39.6, 1.15], [41.2, 0.95], [41.35, 1.6], [43.5, 1.05], [47.6, 1.05], [47.8, 1.65], [49.3, 1.15], [50.85, 1.15], [51.0, 1.75], [54.9, 1.2], [55.16, 1.75], [55.9, 1.3], [57.5, 1.5], [58.9, 2.1], [900, 2.1]];
    const LEVEL = [[0, 0.1], [3, 0.1], [5.7, 0.17], [16.4, 0.18], [16.65, 0.26], [27.24, 0.3], [39, 0.34], [42.2, 0.4], [51, 0.44], [57.5, 0.46], [58.9, 0.5], [900, 0.5]];
    const BREATH = [[0, 0], [12, 0], [17, 0.012], [34, 0.022], [51, 0.032], [55, 0.05], [900, 0.05]];
    let opening = false, hopped = 0, squash = 0, breathing = 0;
    function touchdown(h) {                                   // נחיתה שלו, לפי הגובה
      squash = Math.min(1, 0.35 + h * 0.4); quake(Math.min(0.95, 0.12 + h * 0.34)); sfx('slam', Math.min(0.9, 0.2 + h * 0.28), 0.45); dust(B.x, B.y, Math.round(3 + h * 6), 1.2);
      if (h < 0.3) return;
      chunk(B.x, B.y, 0.3, 2 + h, 2 + h, Math.round(h * 4)); RINGS.push({ x: B.x, y: B.y, r: 0.9, v: 7, max: 4 + h * 5, t: 0, hit: true, dmg: 0 });
      if (h >= 0.8) { sfx('stomp', 0.8, 0.5); for (let i = 0; i < Math.round(h * 5); i++) { const p = CH.pol(rand(0, 360), rand(2, 11)); if (Math.hypot(p[0] - MAORAT[0], p[1] - MAORAT[1]) < 4.5) continue; stone(p[0], p[1], rand(7, 11), rand(-0.3, 0.3), rand(-0.3, 0.3), 0, Math.random() < 0.3); } }
      if (h >= 1.5) { sfx('roar', Math.min(1, 0.3 + h * 0.25), 0.62); blast(B.x, B.y, 6, 0); }
    }
    function lull(dt) {
      const s = songNow(); let z = 0, crouch = 0;
      B.x = HOME[0]; B.y = HOME[1];
      HOPS.forEach(function (h, i) {
        const a = h[0], b = h[1], high = h[2];
        if (s >= a && s < b) { z = Math.sin(Math.pow((s - a) / (b - a), high > 1 ? 1.3 : 1) * Math.PI) * high; spin(dt * high * 0.9, dt * high * 0.35); }
        else if (high >= 0.8 && s >= a - 0.45 && s < a) crouch = Math.max(crouch, ease((s - a + 0.45) / 0.45));
        if (s >= b && !(hopped & (1 << i))) { hopped |= 1 << i; if (s - b < 0.3 && b < CFG.road.drop) touchdown(high); }
      });
      const gather = clamp((s - CFG.road.play) / (CFG.road.drop - CFG.road.play), 0, 1), swell = s >= 16.58 && s < 17.75 ? Math.sin((s - 16.58) / 1.17 * Math.PI) : 0;
      breathing += dt * (2 + 3.5 * clamp((s - 16) / 39, 0, 1)); squash *= Math.exp(-dt * 6);
      const br = Math.sin(breathing) * curve(BREATH, s) + swell * 0.09 + gather * Math.sin(clock * 43) * 0.024, up = Math.min(1, z * 2);
      B.z = z; B.sy = 1 + br - squash * 0.24 - crouch * 0.2 - gather * 0.1 + up * 0.08; B.sx = 1 - br * 0.7 + squash * 0.18 + crouch * 0.14 + gather * 0.08 - up * 0.05;
      B.glow = curve(GLOW, s) + swell * 0.2; B.level = curve(LEVEL, s);
      if (s > 16.58 && s < 17.05 && Math.random() < dt * 40) bits(B.x, B.y, rand(0.4, 2), GREEN, 3, 1.4, 1.2, 0.03);
      if (s > 41.3 && Math.random() < dt * (7 + 16 * gather)) bits(B.x + rand(-1, 1), B.y + rand(-1, 1), rand(0.4, 2.2), GREEN, 2, 0.8, 1.2, 0.03);
      if (gather > 0 && Math.random() < dt * 22 * gather) { const a = rand(0, 6.283), r = rand(1.5, 2.6); converge(B.x + Math.cos(a) * r, B.y + Math.sin(a) * r, rand(0.2, 2.2), 1.2); }
      if (s < 39) K.AREAS[C.arena].f = curve([[0, 0.3], [20, 0.34], [39, 0.55]], Math.max(0, s));
    }
    function wake() {                                         // הדרופ: הוא מתעורר, והקרב מתחיל
      st.asleep = false; B.z = 0; B.sy = 0.62; B.sx = 1.3; B.glow = 2.2; B.level = 0.5; K.AREAS[C.arena].f = 1; K.alarm(3.2); quake(1); white = 0.2; K.tflash(0.16);
      sfx('roar', 1, 0.55); sfx('slam', 1, 0.4); sfx('barrel', 0.8, 0.5); dust(B.x, B.y, 16, 1.6, 1.2); chunk(B.x, B.y, 0.4, 5, 4, 18); blast(B.x, B.y, 12, 3);
      RINGS.push({ x: B.x, y: B.y, r: 0.9, v: 6.6, max: 15, t: 0, hit: false, dmg: CFG.dmg.ring[0] });       // גל ההלם הראשון: לקפוץ מעליו
      wreckGate();
      barOn = true; E.banner(T('boss.name'), '', 2.6); startTime = E.S().time; portalT = 0; rest(false); B.dur = 1.1;
    }

    /* ---------- הכניסה: המצלמות ----------
       כל שורה: מאיזו שנייה בשיר, ואיך המצלמה זזה (u: 0 עד 1 לאורך השוט). את החלון שלמעלה רואים רק בסוף, ומרחוק */
    const MAORAT = [15.2, 24], SMALL = 0.75;                   // איפה מאור עומד (ומשם מקבלים את השליטה), וכמה גדול הציור שלו מגוף שלישי
    const BX = HOME[0], BY = HOME[1];
    const slide = function (a, b, k) { const v = a.map(function (n, i) { return lerp(n, b[i], k); }); return aim(v[0], v[1], v[2], v[3], v[4], v[5]); };       // [מצלמה x y z, נקודת מבט x y z]
    const TOUR = [
      [2.04, function (u) { return slide([16.8, 24.3, 0.4, BX, BY, 2.45], [19.4, 24.15, 0.55, BX, BY, 2.3], u); }],                        // מבט ראשון: עומד בחושך, והמצלמה מתקרבת לאט
      [7.8, function (u) { const a = (118 - u * 22) * Math.PI / 180; return aim(BX + Math.cos(a) * 5.7, BY + Math.sin(a) * 5.7, 3.1 - u * 0.45, BX, BY, 2.2); }],       // מקרוב, מהצד
      [12.28, function (u) { return slide([22.6, 21.4, 0.5, 19, 35, 0.8], [22.2, 21.6, 0.9, 18.2, 35, 9.4], ease(u)); }],                  // המבט מטפס על הקיר ועל המדרגות
      [16.62, function (u) { return slide([22.2, 20.6, 0.34, BX, BY, 2.8], [22.9, 21.3, 0.34, BX, BY, 2.65], u); }],                  // הוא מתנפח, פעם אחת
      [19.32, function (u) { const p = CH.pol(163 - u * 13, 10.8); return aim(p[0], p[1], 8.3 - u * 0.5, 25.6, 24, 3.2); }],               // מלמעלה: העימות, הוא ענק ומאור קטן מולו
      [23.72, function (u) { const p = CH.pol(306 - u * 11, 7.8 + u * 0.7), t = CH.pol(CH.CONSOLE, 12.6); return aim(p[0], p[1], 0.9 + u * 0.3, t[0], t[1], lerp(2.1, 4.1, ease(u))); }],      // המסכים
      [26.62, function (u) { return slide([20.0, 31.0, 0.42, BX, BY, 3.2], [20.6, 30.45, 0.42, BX, BY, 2.4], u); }],                     // הקפיצה הראשונה
      [30.1, function (u) { return slide([32.6, 28.9, 4.2, MAORAT[0], MAORAT[1], 1.0], [31.8, 28.5, 3.9, MAORAT[0], MAORAT[1], 0.95], u); }],       // מאחוריו: מאור קטן ליד המעלית
      [33.98, function (u) { return slide([28.4, 18.5, 1.3, BX, BY, 2.5], [28.2, 19.1, 1.3, BX, BY, 2.5], u); }],                      // מכות התוף: זווית לכל מכה
      [35.74, function (u) { return slide([22.9, 27.8, 0.18, BX, BY, 3.2], [23.4, 27.35, 0.18, BX, BY, 3.1], u); }],
      [37.5, function (u) { return slide([22.4, 20.6, 9.8, BX, BY, 1.4], [22.9, 21.0, 9.0, BX, BY, 1.4], u); }],
      [39.24, function (u) { return slide([24.1, 14.4, 0.9, BX, BY, 2.4], [24.5, 15.4, 0.8, BX, BY, 2.3], u); }],
      [40.44, function (u) { return slide([21.4, 35.2, 1.9, 26.6, 25, 2.0], [22.3, 35.2, 1.65, 26.8, 25, 2.05], u); }],                    // מעבר לבריכת הלבה
      [42.45, function (u) { return slide([13.4, 22.1, 2.35, 27, 26.2, 1.0], [12.2, 21.8, 3.5, 27, 26.8, 6.0], ease((u - 0.1) / 0.8)); }],  // המבט עולה: חלון קטן, רחוק, למעלה
    ];
    function tourCam(s) {
      let i = 0; while (i < TOUR.length - 1 && s >= TOUR[i + 1][0]) i++;
      const a = TOUR[i][0], b = i < TOUR.length - 1 ? TOUR[i + 1][0] : CFG.road.pov;
      return TOUR[i][1](clamp((s - a) / (b - a), 0, 1));
    }
    const glide = function (pts, t) { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1]; return lerp(a[1], b[1], ease((t - a[0]) / (b[0] - a[0]))); };
    /* מהעיניים: קדימה אליו, עוקבים אחרי הקפיצה, מרימים את הראש אל החלון, מציצים אל הלבה, וחוזרים אליו */
    const LOOKA = [[45.04, 0], [47.85, 0], [48.35, 0.62], [48.65, 0.65], [49.1, -0.03], [49.75, -0.03], [50.2, 0], [55, 0]];
    const LOOKH = [[45.04, 84], [46.6, 84], [47.25, 122], [47.8, 74], [48.35, 96], [48.65, 96], [49.15, 184], [49.75, 192], [50.45, 146], [51.0, 76], [51.6, 96]];
    function lookCam(s) { return { x: MAORAT[0], y: MAORAT[1], z: E.EYE + Math.sin(s * 2.3) * 0.006, a: glide(LOOKA, s) + Math.sin(s * 1.3) * 0.008, hz: glide(LOOKH, s) }; }
    function figure(s) {                                      // מאור מגוף שלישי: עומד, נושם, ולקראת הסוף מתייצב
      const air = steps(0.5 - 0.5 * Math.cos(s * 2.6), 3), spec = s < 52.4 ? { from: 'stand', breath: air } : s < 53.2 ? { from: 'stand', to: 'ready', k: steps(ease((s - 52.4) / 0.8), 6) } : { from: 'ready', breath: air };
      return { x: MAORAT[0], y: MAORAT[1], z: 0, face: 0, pose: 'stand', spec: spec, k: SMALL };
    }
    function showdown(s) {                                    // בשוט הגבוה של הסיור: למטה משמאל, בעמידת קרב מול הפלאפל. גדול מהרגיל, שייקרא כמו עימות
      const x = 23.36, y = 19.44;
      return { x: x, y: y, z: 0, face: Math.atan2(BY - y, BX - x), pose: 'stand', spec: { from: 'ready', back: Math.floor((s - TOUR[4][0]) / 1.15) % 2, breath: steps(0.5 - 0.5 * Math.cos(s * 2.6), 3) }, k: 1.45, shade: true };      // shade: בצל, לפי התאורה של המקום
    }
    function readyCam(s) {
      if (s < 53.62) return slide([17.15, 25.05, 0.28, MAORAT[0], MAORAT[1], 0.5], [16.75, 24.78, 0.34, MAORAT[0], MAORAT[1], 0.5], ease((s - CFG.road.ready) / 1.76));       // מלפנים ומלמטה: הפנים שלו
      return slide([13.55, 24.7, 0.98, 27, 24, 1.0], [14.15, 24.36, 0.7, 27, 24, 1.15], ease((s - 53.62) / (CFG.road.play - 53.62)));       // מאחורי הכתף, ומתקרבים אליו
    }

    /* ---------- המצבים ---------- */
    const clearAttacks = function () { RINGS = []; DROPS = []; BURNS = []; K.clearShots(); };
    function go(name) {
      const old = STATES[st.name]; if (old && old.exit) old.exit();
      st = { name: name, t: 0 }; const s = STATES[name]; if (s.cine) E.note('', 0.01); look = 0; if (B && !SWELL[name]) B.swell = swellNow(); if (s.enter) s.enter();       // כל שוט מתחיל מהמבט הנכון, גם אם העכבר הוסט בקודם       // סצנה מתחילה נקייה: רמז ישן לא נשאר על המסך
      if (s.locked && st.name === name && s.update) s.update(0);                                   // המצלמה של השוט החדש נקבעת מיד: בלי פריים אחד מהעיניים של מאור בין שני קאטים
    }
    const isCombat = function () { return !!STATES[st.name].combat; };
    function stand(x, y, z, a) { const p = P(); p.x = x; p.y = y; p.z = z; p.vz = 0; if (a !== undefined) p.a = a; }
    function idleBoss(dt, tx, ty) {                           // מחכה למטה, עצבני: מתקרב לנקודה שלו, קופץ ושואג
      const dx = tx - B.x, dy = ty - B.y, d = Math.hypot(dx, dy);
      if (d > 0.3) move(dx / d * 1.6 * dt, dy / d * 1.6 * dt);
      const z = Math.abs(Math.sin(clock * 3.1)) * 0.16; if (z < 0.03 && B.z >= 0.03) { B.sy = 0.9; B.sx = 1.07; sfx('stomp', Math.max(0.06, 0.3 - dist(B.x, B.y) * 0.012), 0.5); }
      B.z = z; B.sx = lerp(B.sx, 1, dt * 6); B.sy = lerp(B.sy, 1, dt * 6);
      if (Math.random() < dt * 0.12) { sfx('roar', 0.35, rand(0.7, 1)); chunk(B.x, B.y, 1.4, 2, 2, 2); }
    }
    const SQZ = -8;                                          // בסחיטה המבט חוזר כמעט ישר, כדי שהכדור יהיה מתחת לפיית הסקוויזר
    let gripAt = [0, 0];                                     // איפה הסקוויזר היה בצעד האחרון על הקרש: הסחיטה ממשיכה משם בלי קפיצה
    const DOWN = -62;                                        // כמה המבט מוטה כשעומדים על הקרש ומסתכלים אל הבוס
    const HAUL = 30;                                         // כשנושאים את הסקוויזר המבט כמעט קדימה, ורק קצת אל מטה; רוכנים אל DOWN / SQZ רק כשמתחילים לסחוט
    const UP = 104;                                          // לפני הזינוק מרימים את הראש: שורת האופק (אמצע המסך: 84), ומעליו כבר מביטים למעלה
    const READ = -14, GAZE = 142;                            // חוזרים מהמסמך: רכונים והראש מורכן אל השולחן של העמדה; מזדקפים עד מבט אל המסך הגדול שלמעלה
    const leaned = function (hz, k) { const to = CH.pol(CH.CONSOLE, CH.R - 2.25), e = eyes(hz); e.x = lerp(e.x, to[0], k); e.y = lerp(e.y, to[1], k); e.z += 0.02 * k; return e; };

    /* קצב אוטומטי: st.p מתקדם כך שיגיע ל-1 בדיוק אחרי total שניות. לחיצה (st.push) מקדימה אותו, ואז ההמשך מואט בעדינות,
       אבל אף פעם לא מתחת ל-CFG.floor מהמהירות הממוצעת: מאור לא עומד ומחכה, ולא מסיים לפני הזמן */
    function rail(dt, total, t) {
      const now = t === undefined ? st.t : t, left = Math.max(0, total - now), before = left + dt;
      const step = (1 - st.p) * Math.min(1, dt / Math.max(dt, before)) * (1 + (st.push || 0) * CFG.push);
      st.p = Math.max(st.p, Math.min(1 - CFG.floor / total * left, st.p + step));
      return st.p;
    }
    /* מסלול של נקודות. weight: קטעים איטיים יותר (הדלת) תופסים יותר זמן */
    function road(pts, weight) {
      const segs = []; let sum = 0, len = 0;
      for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), w = l * (weight ? weight(pts[i], pts[i + 1]) : 1); segs.push({ a: pts[i], b: pts[i + 1], w: w, from: sum }); sum += w; len += l; }
      return { len: len, point: function (k) { const s = clamp(k, 0, 1) * sum; let i = 0; while (i < segs.length - 1 && s > segs[i].from + segs[i].w) i++; const g = segs[i], q = clamp((s - g.from) / Math.max(1e-6, g.w), 0, 1); return [lerp(g.a[0], g.b[0], q), lerp(g.a[1], g.b[1], q)]; } };
    }
    function arc(u) { const k = clamp(u, 0, 1); return [lerp(jump.from[0], jump.to[0], k), lerp(jump.from[1], jump.to[1], k), H + 1.9 * (1 - (1 - k) * (1 - k))]; }      // המסלול של הקפיצה
    function ride(k) {                                        // מאור באוויר, והמצלמה מקיפה אותו מלמטה בקצב קבוע
      const a = arc(jump.u); maor = { x: a[0], y: a[1], z: a[2], face: Math.PI, pose: 'up' };
      const th = st.th + k * Math.PI * 2, r = lerp(2.95, 2.55, k), x = maor.x + Math.cos(th) * r, y = maor.y + Math.sin(th) * r;
      cam = aim(x, y, maor.z - lerp(0.8, 1.05, Math.sin(k * Math.PI)), maor.x, maor.y, maor.z + 0.62);
    }
    function worldRate() {                                    // כמה מהר זז העולם: 1 רגיל, 0 קפוא
      const n = st.name;
      if (n === 'FINAL_JUMP') return st.rate === undefined ? 1 : st.rate;
      if (n === 'CINEMATIC_ORBIT') return CFG.slow;
      if (n === 'CINEMATIC_FALL') { const s = songNow(); return s >= CFG.CUE.hush && s < CFG.CUE.back ? 0.02 : 0.24; }       // בשקט שבאמצע הזמן כמעט עוצר
      if (n === 'KNIFE_IMPACT') return st.hit ? 0.3 : lerp(0.3, 1, ease(clamp(st.t / 0.45, 0, 1)));
      if (n === 'STAB_FREEZE') return 0.27;
      if (n === 'EXPLOSION') return SHOTS[st.shot] === 'smoke' ? 0.17 : SHOTS[st.shot] === 'knife' ? 0.22 : lerp(1, 0.5, ease(clamp(st.t / 1.5, 0, 1)));
      return n === 'WINDOW_BREAK' && st.t < 2.1 ? 0.45 : 1;  // הזגוגית מתפוצצת בהילוך איטי
    }
    /* הליכה עם הבקבוק: כמה מהדרך עברנו לפי כמה מהזמן. באמצע, על הקרש, הוא מזנק מלמטה ומאור נעצר כדי לא ליפול */
    const WALKPACE = [[0, 0], [0.18, 0.15], [0.56, 0.6], [0.72, 0.625], [0.82, 0.71], [1, 1]], LURCHAT = 0.555;
    /* הסחיטה בגלים: ארבע לחיצות, כל אחת חזקה מקודמתה. [מתי מתחילת הזרם, כמה חזקה] */
    const PUMPS = [[0, 0.55], [1.55, 0.7], [3.1, 0.88], [4.55, 1.2]];
    const pumpAt = function (u) { return PUMPS.reduce(function (sum, q) { const d = u - q[0]; return d < 0 ? sum : sum + q[1] * (d < 0.14 ? d / 0.14 : Math.exp(-(d - 0.14) * 2.5)); }, 0); };
    const BREACHY = 24.45;                                    // איפה עוברים בשבר שבזגוגית
    let climbCache = null;
    function climbRoad() {                                    // מעמדת הבקרה, במדרגות, אל המשטח, דרך שבר הזכוכית ואל הבקבוק
      if (climbCache) return climbCache;
      const pts = [SPOT, CH.pol(246, 10), CH.pol(234, 11.9)];
      for (let a = 228; a > 17; a -= 6) pts.push(CH.pol(a, 12.1));
      pts.push(CH.pol(16.5, 12.05), [35.25, 25.6], [35.75, BREACHY + 0.15], [CH.GLASSX + 0.8, BREACHY], [38.2, 24.2], [38.7, BOTTLE[1]]);
      return (climbCache = road(pts, function (a, b) { return a[0] > 35.5 && b[0] > 36 && a[0] < 37 ? 1.5 : 1; }));        // בשבר עצמו קצת יותר לאט
    }
    function floorOnRoad(at, z) {                             // הגובה בדרך למעלה: שיפוע רציף לאורך הספירלה, ולא מדרגה-מדרגה (קופץ לעין)
      if (at[0] > 34.5 && at[1] < CH.LAND.y1 + 0.15 && z > H - 1.5) return H;
      const T = CH.STAIR, d = Math.hypot(at[0] - CX, at[1] - CY), a = CH.angOf(at[0], at[1]);
      if (d >= T.r0 - 0.05 && a > T.a1 - 4 && a < T.a0 + 4) return clamp(((T.a0 - a) / ((T.a0 - T.a1) / T.n) + 0.6) * H / T.n, 0, H);
      return z > H - 1.5 ? H : 0;
    }

    const STATES = {
      ELEVATOR: {                                             // יורדים במעלית, עוד קומות מתחת למעבדה. היא נעצרת, שיר הקרב מתחיל, והדלתות נפתחות אל אולם חשוך
        locked: true, cine: true, noBar: true, noWeapon: true,
        update: function (dt) {
          const t = st.t; stand(12.25, 24, 0, 0); C.S.ride = t;
          if (!st.started) { st.started = true; C.S.riding = true; sfx('liftstart', 0.9, 0.6); }
          const fl = t < 4.9 ? 'B' + (3 + Math.min(4, Math.floor(t / 0.98))) : 'LAB';       // יורדים: B3 עד B7, ושם המעבדה המסווגת
          if (C.S.floorNo !== fl) { C.floorNo(fl); sfx('tink', 0.35, 0.6); }
          if (t < 4.9 && Math.random() < dt * (1 + t)) { const list = E.particles(); for (let i = 0; i < 7; i++) list.push({ x: rand(12.7, 13.45), y: rand(23.1, 24.9), z: 1.8, t: rand(0.6, 1.2), c: DUST, vx: 0.001, vy: 0, vz: -rand(0.2, 0.8), g: 1.2, sz: rand(0.008, 0.016) }); }       // אבק נופל מהתקרה של המעלית
          if (t < 4.9) { quake(0.14); if (Math.random() < dt * 1.2) sfx(Math.random() < 0.5 ? 'creak' : 'metal', 0.28, rand(0.35, 0.6)); }
          else if (!st.stopped) { st.stopped = true; C.S.riding = false; quake(0.7); sfx('liftstop', 1, 0.7); sfx('slam', 0.6, 0.5); }
          if (!st.song && t >= CFG.road.at) { st.song = true; songCue('road', 0); }
          if (t > 5.7 && !st.opening) { st.opening = true; sfx('door', 1, 0.7); }
          C.S.door = ease((t - 5.7) / 1.35);
          lull(dt);
          cam = { x: 12.25, y: 24, z: E.EYE + (t < 4.9 ? Math.sin(t * 23) * 0.004 : 0), a: 0, hz: E.HORIZON };
          if (st.song && songNow() >= CFG.road.look) go('INTRO');
        },
        exit: function () { C.S.door = 1; C.S.riding = false; },
      },
      INTRO: {                                                // סיור המצלמות: קודם הוא, ואז האולם מכל הפינות, והוא מתעורר לאט
        locked: true, third: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { clearAttacks(); B.act = 'still'; },
        update: function (dt) {
          lull(dt); const s = songNow();
          cam = tourCam(s); maor = inShowdown(s) ? showdown(s) : figure(s);
          if (s >= CFG.road.pov) go('LOOK');
        },
        exit: function () { cam = null; maor = null; },
      },
      LOOK: {                                                 // 45:01: מהעיניים של מאור, מביט באולם
        locked: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { stand(MAORAT[0], MAORAT[1], 0, 0); maor = null; },
        update: function (dt) {
          lull(dt); const s = songNow(); cam = lookCam(s);
          if (s >= CFG.road.ready) go('READY');
        },
        exit: function () { cam = null; },
      },
      READY: {                                                // רואים את מאור מסתכל, מתקרבים מאחוריו, ומשם אל השליטה
        locked: true, third: true, cine: true, noBar: true, noWeapon: true,
        update: function (dt) {
          lull(dt); const s = songNow(); cam = readyCam(s); maor = figure(s);
          if (s >= CFG.road.play) { opening = true; go('PHASE_1'); }
        },
        exit: function () { cam = null; maor = null; },
      },
      PHASE_1: {
        combat: true,
        enter: function () {                                  // 55:00: השליטה בידיים, הסרגל והנשק עולים, והוא עוד לא תוקף. בדרופ הוא מתעורר
          if (!opening) { rest(false); return; }
          opening = false; st.asleep = true; st.opened = true; B.act = 'still'; stand(MAORAT[0], MAORAT[1], 0, 0); P().swap = 0.55; sfx('weapon', 0.4);
        },
        update: function (dt) {
          if (st.asleep) { lull(dt); separate(); if (songNow() < 0 || songNow() >= CFG.road.drop) wake(); return; }
          B.level = lerp(B.level, 0.22, Math.min(1, dt * 0.35)); B.glow = lerp(B.glow, 1, Math.min(1, dt * 1.2));
          bossAI(dt); portals(dt); separate();
        },
      },
      LAVA_DIVE: {                                            // בין הפאזות, לבד: קופץ אל בריכת הלבה (עם השלט "הפרשות"), שוקע, שקט, פורץ החוצה בוער, ונוחת בטבעת אש
        locked: true, third: true, cine: true, noWeapon: true, noBar: true,
        enter: function () {
          clearAttacks(); E.autoStop(); B.act = 'still'; B.sx = B.sy = 1; B.level = 0.62; B.glow = 1; st.from = [B.x, B.y]; sfx('roar', 1, 0.8);
          st.eye = [[33, 21], [15.5, 22], [24, 15.5]].sort(function (a, b) { return Math.hypot(b[0] - B.x, b[1] - B.y) - Math.hypot(a[0] - B.x, a[1] - B.y); })[0];       // המצלמה של הקפיצה: מהצד הרחוק ממנו
        },
        update: function (dt) {
          const L = CFG.lava, t = st.t, lv = CH.LAVA, pool = [(lv.x0 + lv.x1) / 2 + 0.2, (lv.y0 + lv.y1) / 2], home = [24.5, 25], t1 = L.jump, t2 = t1 + L.sink, t3 = t2 + L.wait, t4 = t3 + L.out, t5 = t4 + L.land, t6 = t5 + L.roar;
          const dip = t < t3 ? ease((t - t1 + 0.55) / 0.8) : 1 - ease((t - t3) / 0.6); B.swell = lerp(SHOW, FIGHT * 0.92, dip);       // הבריכה צרה: בדרך פנימה הוא מתכווץ מעט, ובדרך החוצה חוזר לגודלו
          const rise = R * (B.swell - 1);                      // אמצע הכדור גבוה יותר ככל שהוא גדול: המבט עולה איתו
          const lava = function (n, up, spread) { bits(pool[0], pool[1], 0.25, [255, 126, 24], n, spread, up, 0.045); bits(pool[0], pool[1], 0.25, [255, 214, 80], n >> 1, spread * 0.7, up * 1.2, 0.03); };
          if (t < t1) {                                       // הקפיצה אל הבריכה
            if (!st.hop) { if (t < 0.4) { B.sy = 1 - 0.3 * t / 0.4; B.sx = 1 + 0.2 * t / 0.4; quake(0.2); } else { st.hop = true; sfx('liftstart', 0.9, 1.1); sfx('stomp', 0.9, 0.5); dust(B.x, B.y, 12, 1.4); } }
            const k = clamp((t - 0.4) / (t1 - 0.4), 0, 1); B.x = lerp(st.from[0], pool[0], k); B.y = lerp(st.from[1], pool[1], k); if (st.hop) { B.z = Math.sin(k * Math.PI) * 3.4 + k * 0.1; B.sx = lerp(B.sx, 1, dt * 6); B.sy = lerp(B.sy, 1, dt * 6); spin(dt * 2.4, dt * 1.6); }
            cam = aim(st.eye[0], st.eye[1], 2.4, lerp(B.x, pool[0], 0.3), lerp(B.y, pool[1], 0.3), 1.4 + rise + B.z * 0.95);
          } else if (t < t2) {                                // נכנס ללבה ושוקע
            if (!st.in) { st.in = true; quake(1); white = 0.22; sfx('barrel', 1, 0.45); sfx('slam', 0.9, 0.4); lava(90, 5.5, 3.4); for (let i = 0; i < 7; i++) K.fx(pool[0] + (i < 4 ? -1 : 1) * rand(1.2, 2.4), pool[1] + rand(-1.4, 1.4), rand(0.1, 0.7), ['FIREA0', 'FIREB0', 'FIREC0', 'FIRED0', 'FIREE0', 'FIREF0'], rand(0.5, 0.9), rand(1.2, 2.2), true); }
            const k = (t - t1) / L.sink; B.x = pool[0]; B.y = pool[1]; B.z = -2.1 * B.swell * ease(k); B.sy = 1 - 0.55 * ease(k); B.sx = 1 + 0.1 * k; B.sunk = k > 0.82; if (Math.random() < dt * 30) lava(5, 3, 1.6);
            cam = aim(27.3, 28.3, 1.75, pool[0] - 0.3, pool[1], 0.55);
          } else if (t < t3) {                                // שקט. רק הלבה מבעבעת, והאור מתגבר. המצלמה מתקרבת
            B.sunk = true; const k = (t - t2) / L.wait; quake(0.05 + k * k * 0.55);
            if (Math.random() < dt * (4 + 22 * k)) { const x = pool[0] + rand(-1.8, 1.8), y = pool[1] + rand(-1.1, 1.1); K.fx(x, y, 0.05, ['FIREA0', 'FIREB0', 'FIREC0'], 0.32, rand(0.3, 0.7) + k * 0.6, true); bits(x, y, 0.2, [255, 150, 30], 4, 0.7, 1.2 + k * 2, 0.04); }
            if (!st.b1 && k > 0.25) { st.b1 = true; sfx('slop', 0.9, 0.4); } if (!st.b2 && k > 0.65) { st.b2 = true; sfx('monpain', 0.8, 0.35); sfx('creak', 0.7, 0.5); }
            const m = ease(k); cam = aim(lerp(27.3, 26.4, m), lerp(28.3, 29, m), lerp(1.75, 1.45, m), pool[0] - 0.2, pool[1], 0.55);
          } else if (t < t4) {                                // פורץ החוצה, בוער
            if (!st.out) { st.out = true; B.sunk = false; B.burn = 1; B.level = 0.8; B.glow = 1.7; white = 0.55; quake(1); K.tflash(0.2); K.alarm(4); sfx('roar', 1, 0.45); sfx('barrel', 1, 0.6); lava(120, 7.5, 4.5); for (let i = 0; i < 3; i++) fireball(pool[0] + (i & 1 ? -1 : 1) * rand(1.6, 2.5), pool[1] + rand(-1.2, 0.6), rand(0.5, 1.2), rand(1.2, 1.8), rand(1.1, 1.6), false, i * 0.1); for (let i = 0; i < 14; i++) DB.push({ x: pool[0], y: pool[1], z: 0.4, vx: rand(-3.5, 3.5), vy: rand(-4.5, 1), vz: rand(3, 7), g: 7, t: rand(2, 4), spr: 'FGOOP1', h: rand(0.2, 0.45) }); }
            const k = (t - t3) / L.out; B.x = pool[0]; B.y = lerp(pool[1], pool[1] - 1.6, k); B.z = lerp(-3.2, 4.2, 1 - (1 - k) * (1 - k)); B.sy = 1.18; B.sx = 0.9; spin(dt * 1.2, dt * 2.6); quake(0.4 * (1 - k));
            const m = ease(k * 2.2); cam = aim(lerp(26.4, 31.8, m), lerp(29, 24.4, m), 1.45, B.x, B.y, 0.9 + rise + B.z * 0.95);
          } else if (t < t5) {                                // צונח ונוחת באמצע האולם: טבעת אש
            const k = (t - t4) / L.land; B.x = lerp(pool[0], home[0], ease(k)); B.y = lerp(pool[1] - 1.6, home[1], ease(k)); B.z = 4.2 * (1 - k * k); B.sy = 1.1; B.sx = 0.93; spin(dt * 1.6, -dt * 2);
            cam = aim(16.2, 19.9, 0.9, lerp(B.x, home[0], 0.4), lerp(B.y, home[1], 0.4), 1.1 + rise + B.z * 0.75);
          } else {                                            // עומד ושואג: מכאן הוא אחר
            if (!st.slam) { st.slam = true; B.x = home[0]; B.y = home[1]; B.z = 0; bigSlam(); white = 0.2; fireRing(2.6, 11, 9); fireRing(4.4, 14, 9); sfx('roar', 1, 0.5); }
            const k = (t - t5) / L.roar; B.sx = lerp(B.sx, 1 + Math.sin(clock * 28) * 0.05 * (1 - k), dt * 8); B.sy = lerp(B.sy, 1 - Math.sin(clock * 28) * 0.05 * (1 - k), dt * 8); B.glow = lerp(B.glow, 1, dt); quake(0.4 * (1 - k));
            const m = ease(k); cam = aim(lerp(16.6, 17.9, m), lerp(20.3, 21.1, m), 0.55, B.x, B.y, rise + lerp(1.35, 1.65, m));
          }
          if (t >= t6) go('PHASE_2');
        },
        exit: function () {
          cam = null; B.z = 0; B.sunk = false; B.burn = 1; B.sx = B.sy = 1; BURNS = []; const p = P();
          if (dist(B.x, B.y) < 6.5 || dist(B.x, B.y) > 11) { const a = Math.atan2(p.y - B.y, p.x - B.x) || Math.PI; p.x = B.x + Math.cos(a) * 7; p.y = B.y + Math.sin(a) * 7; p.z = 0; }
          p.a = Math.atan2(B.y - p.y, B.x - p.x);
        },
      },
      PHASE_2: { combat: true, enter: function () { B.level = 0.58; B.burn = 1; reached2 = true; B.hitMe = clock + 0.6; rest(false); B.dur = 1.3; K.alarm(1.2); sfx('roar', 1, 1.15); fireRing(4.2, 9, 5); PORTS.forEach(function (o) { if (!o.dead) o.left = Math.max(o.left, 5); else if (o.i < 2) { o.dead = false; o.open = false; o.core = null; o.left = 3; } o.t = Math.min(o.t, 2.5); }); }, update: function (dt) { bossAI(dt); portals(dt); separate(); if (B.t > 0.2 && Math.random() < dt * 1.4) chunk(B.x, B.y, B.z + rand(0.4, 1.6), 1.4, 1.4, 1); } },
      GLASS_DESTRUCTION: {                                    // קופץ במקום מעצבים: הרצפה רועדת והזכוכית נסדקת. בקפיצה הענקית הוא עושה כזה נזק שהחשמל קורס
        locked: true, third: true, cine: true, noWeapon: true,
        enter: function () { clearAttacks(); B.x = 30.6; B.y = CY; B.z = 0; st.tz = 2; B.act = 'still'; B.sx = B.sy = 1; B.level = 0.62; B.glow = 1; white = 0.4; sfx('monpain', 1, 0.5); E.autoStop(); },       // קאט: כבר עומד בנקודה, ורואים רק את הקפיצות
        update: function (dt) {
          const t = st.t + 0.9, gx = 30.6, gy = CY;           // מתחילים מיד בכיווץ שלפני הקפיצה הראשונה
          const jump = function (a, b, peak) { const k = clamp((t - a) / (b - a), 0, 1); B.z = Math.sin(k * Math.PI) * peak; B.sy = 1 + Math.sin(k * Math.PI) * 0.1; B.sx = 1 / B.sy; };
          if (t < 1.35) { const k = clamp((t - 0.9) / 0.45, 0, 1); B.z = 0; B.sy = 1 - 0.24 * k; B.sx = 1 + 0.17 * k; quake(0.12 + k * 0.2); }
          else if (t < 2.45) { if (!st.j1) { st.j1 = true; sfx('roar', 1, 1.25); } jump(1.35, 2.45, 2.2); }
          else if (t < 2.75) { if (!st.l1) { st.l1 = true; thud(0.85); } B.sx = lerp(B.sx, 1, dt * 7); B.sy = lerp(B.sy, 1, dt * 7); }
          else if (t < 4.05) { if (!st.j2) { st.j2 = true; sfx('roar', 1, 1.45); sfx('stomp', 0.9, 0.45); } jump(2.75, 4.05, 3.6); }
          else if (t < 5.15) {                                 // אוסף את כל העצבים
            if (!st.l2) { st.l2 = true; thud(1); sfx('liftstart', 1, 0.5); at(0.5, function () { sfx('liftstart', 1, 0.8); }); }
            const k = clamp((t - 4.2) / 0.95, 0, 1); B.x = gx + rand(-1, 1) * 0.09 * k; B.y = gy + rand(-1, 1) * 0.09 * k; B.z = 0; B.sy = 1 - 0.3 * k; B.sx = 1 + 0.22 * k; B.level = 0.62 + 0.3 * k; B.glow = 1 + k * 0.6; quake(0.25 + k * 0.55);
            if (Math.random() < dt * 26) { const a = rand(0, 6.283), r = rand(1.5, 2.6); converge(B.x + Math.cos(a) * r, B.y + Math.sin(a) * r, rand(0.2, 2.2), 1); }
          }
          else if (t < 6.75) {                                 // הקפיצה הענקית, במקום: נתלה רגע למעלה, ואז צולל
            if (!st.j3) { st.j3 = true; sfx('roar', 1, 1.05); sfx('stomp', 1, 0.3); dust(gx, gy, 18, 1.5, 1.3); }
            const raw = (t - 5.15) / 1.6, k = raw < 0.34 ? raw / 0.34 * 0.44 : raw < 0.8 ? 0.44 + (raw - 0.34) / 0.46 * 0.13 : 0.57 + (raw - 0.8) / 0.2 * 0.43;
            B.x = gx; B.y = gy; B.z = Math.sin(clamp(k, 0, 1) * Math.PI) * 6.4; B.sy = 1 + Math.sin(k * Math.PI) * 0.08; B.sx = 1 / B.sy; B.glow = 1.5; spin(dt * 1.7, dt * 0.4);
          }
          else { if (!st.slam) { st.slam = st.t; bigSlam(); } B.x = gx; B.y = gy; B.z = 0; B.sy = lerp(B.sy, 1, dt * 3.2); B.sx = lerp(B.sx, 1, dt * 3.2); B.glow = lerp(B.glow, 1, dt * 2); quake(Math.max(0, 0.95 - (st.t - st.slam))); }
          /* המצלמה על הרצפה, מקרוב, ומרימה את העיניים אחריו */
          st.tz = lerp(st.tz, clamp(1.8 + B.z * 0.85, 2, 7.6), Math.min(1, dt * (st.slam ? 14 : 8)));
          cam = aim(21.5, 29.4, 0.55, gx, CY, st.tz);
          if (t > 7.75) go('CABLE_SHORT');                     // קאט
        },
        exit: function () { cam = null; },
      },
      CABLE_SHORT: {                                          // קאט אל העמדה: כבל נתלש מהשקע, ניצוצות במחשב, והמסכים עוברים למצלמות האבטחה
        locked: true, third: true, cine: true, noWeapon: true,
        enter: function () { C.S.cable = { a: 0, b: 0, spark: 0 }; C.S.dim = 0.16; camsDue = true; clearAttacks(); DB = DB.filter(function (o) { return o.spr.indexOf('FCHUNK') !== 0; }); sfx('creak', 0.8, 0.6); },
        update: function (dt) {
          const t = st.t, c = C.S.cable;
          c.spark = Math.max(0, c.spark - dt * 4.5);
          if (!st.wave && t > 0.35) { st.wave = true; sfx('slam', 0.9, 0.5); sfx('metal', 0.5, 0.8); }
          if (t > 0.35 && t < 0.8) quake(0.55);
          c.a = clamp((t - 0.85) / 0.3, 0, 1); c.b = clamp((t - 1.7) / 0.34, 0, 1);
          if (!st.y1 && t > 0.85) { st.y1 = true; zap(1, 70, 1.25); quake(0.75); white = 0.07; sfx('metal', 1, 1.7); sfx('plasma', 0.7, 1.9); sfx('barrel', 0.4, 1.8); }
          if (!st.y2 && t > 1.7) { st.y2 = true; zap(2, 48, 1.05); quake(0.55); sfx('metal', 0.8, 2.1); sfx('plasmahit', 0.7, 1.7); }
          if (t > 0.95 && t < 3.7 && Math.random() < dt * (t < 2.4 ? 11 : 5)) { zap(c.b > 0 && Math.random() < 0.5 ? 2 : 1, 8 + (Math.random() * 12 | 0), rand(0.5, 1)); if (Math.random() < 0.5) sfx('plasmahit', rand(0.2, 0.5), rand(1.8, 3.2)); }
          if (t > 0.95 && t < 2.35) { if (Math.random() < dt * 16) C.screens(Math.random() < 0.45 ? 'cams' : 'lyrics', clock); }       // המסכים מגמגמים
          else if (!st.cams && t >= 2.35) { st.cams = true; C.screens('cams', clock); sfx('reveal', 0.8, 0.75); sfx('itemback', 0.7, 0.5); }
          K.AREAS[C.arena].f = 0.34 + (Math.random() < 0.08 ? 0.4 : 0) + c.spark * 0.2;
          const n = CH.pol(CH.CONSOLE - 4.5, CH.R - 2.55), tg = CH.pol(CH.CONSOLE, CH.R - 0.6), w = CH.pol(CH.CONSOLE + 3, CH.R - 5.3), big = CH.pol(CH.CONSOLE, CH.R - 0.4);
          const close = aim(n[0] + (tg[0] - n[0]) * t * 0.035, n[1] + (tg[1] - n[1]) * t * 0.035, 1.18, tg[0], tg[1], 0.9), wide = aim(w[0], w[1], 1.45, big[0], big[1], 2.35);
          cam = t < 2.15 ? close : blend(close, wide, ease((t - 2.15) / 0.65));
          if (t > 4.1) go('WINDOW_BREAK');                     // קאט למעלה
        },
        exit: function () { cam = null; C.S.dim = 1; C.S.cable.a = C.S.cable.b = 1; C.S.cable.spark = 0; C.screens('cams', clock); },
      },
      WINDOW_BREAK: {                                         // למעלה: הזגוגית רועדת, ומתפוצצת
        locked: true, third: true, cine: true, noWeapon: true,
        enter: function () { clearAttacks(); K.AREAS[C.arena].f = 0.6; sfx('creak', 0.8, 0.9); at(0.36, function () { sfx('creak', 0.9, 1.5); }); },
        update: function (dt) {
          const t = st.t;
          if (t < 0.62) quake(0.25 + t * 0.5);
          else if (!st.broke) { st.broke = true; st.brokeAt = t; breakGlass(); }
          if (st.broke && t < 2.2 && Math.random() < dt * 5) sparks(CH.GLASSX - 0.25, Math.random() < 0.5 ? CH.GAP[0] : CH.GAP[1], rand(H + 0.8, UC - 0.3), 5, -1.2, 0, 0.8, 0.02, 0.06);
          cam = aim(31.9 + t * 0.14, 27.5 - t * 0.14, 11.2, CH.GLASSX, 23.8, 11.68);
          B.sx = lerp(B.sx, 1, dt * 5); B.sy = lerp(B.sy, 1, dt * 5);
          if (t > 3.2) {                                       // קאט בחזרה למטה, אל המשחק
            const p = P(); if (Math.hypot(p.x - B.x, p.y - B.y) < 2.4) stand(B.x - 3, B.y + 2.4, 0);
            p.a = Math.atan2(SPOT[1] - p.y, SPOT[0] - p.x); K.AREAS[C.arena].f = 1; go('BREACH');
          }
        },
        exit: function () { cam = null; white = 0.2; },
      },
      BREACH: {                                               // הוא ממשיך לקפוץ למטה ולא תוקף. המסכים בעמדת הבקרה השתנו, וחץ מוביל אליהם
        combat: true,
        enter: function () { B.level = 0.62; B.act = 'still'; B.t = 0; B.sx = B.sy = 1; const p = P(); p.a = Math.atan2(SPOT[1] - p.y, SPOT[0] - p.x); objective('boss.obj.console'); },       // חוזרים מהקאטים כשהמבט כבר אל העמדה
        update: function (dt) {
          tantrum(dt); separate();
          if (!st.said && st.t > 1.2) { st.said = true; tip('boss.ui.room', 3.4); }
          if (st.t > 2.2 && dist(SPOT[0], SPOT[1]) < 2.3 && P().z < 0.3 && C.camsReady()) go('CONSOLE');
        },
      },
      CONSOLE: {                                              // מול העמדה: קולטים את המצלמות, והמסך הגדול ננעל על הבקבוק. מכאן הכול רץ לבד
        locked: true, cine: true, noWeapon: true, noBar: true,
        enter: function () { clearAttacks(); st.from = eyes(); B.act = 'still'; E.autoStop(); objective(''); C.focus(false); sfx('reveal', 0.35, 0.6); songCue('end', CFG.CUE.start - CFG.lead, CFG.fadeIn, CFG.road.out); },       // מכאן הכול רץ לבד: שיר הקרב דועך, ושיר הסוף עולה לאט
        update: function (dt) {
          idleBoss(dt, 27.5, 24);
          const t = st.t, T0 = CFG.BEATS.console, m = T0 / 7.6, big = CH.pol(CH.CONSOLE, CH.R - 0.4), w = CH.pol(CH.CONSOLE, 7.5), n = CH.pol(CH.CONSOLE, 8.6), wide = aim(w[0], w[1], 0.8, big[0], big[1], 3.1), near = aim(n[0], n[1], 0.95, big[0], big[1], 2.7);
          if (t < 1.4 * m) cam = blend(st.from, wide, ease(t / (1.4 * m)));
          else if (t < 4.4 * m) cam = wide;
          else cam = blend(wide, near, ease((t - 4.4 * m) / (2 * m)));
          if (!st.l1 && t > 1.8 * m) { st.l1 = true; sub('boss.say.wait', 1.6); }
          if (!st.f && t > 4.2 * m) { st.f = true; C.focus(true); sfx('itemback', 0.8, 0.6); sfx('tink', 0.6, 0.7); }
          if (!st.l2 && t > 4.9 * m) { st.l2 = true; sub('boss.say.parsley', 2.2); sfx('creak', 0.4, 1.6); }
          if (t >= T0) go('DOCUMENT');
        },
      },
      DOCUMENT: {                                             // המסמך חולף מול העיניים, בקצב קבוע
        locked: true, cine: true, noWeapon: true, noBar: true,
        enter: function () { white = 0.4; openShow(); sfx('reveal', 0.8, 1.2); },
        update: function (dt) {
          idleBoss(dt, 27.5, 24);
          const big = CH.pol(CH.CONSOLE, CH.R - 0.4), n = CH.pol(CH.CONSOLE, 8.4); cam = aim(n[0], n[1], 0.95, big[0], big[1], 2.7);
          syncShow(st.t * 12 / CFG.BEATS.doc);               // התנועה של הדפים (12 שניות ב-doom.html) צמודה לשעון של המשחק, כך שהיא מסתיימת בדיוק בזמן (וגם נעצרת בהפסקה)
          if (st.t >= CFG.BEATS.doc) go('AFTER_READ');
        },
        exit: function () { closeShow(); cam = null; },
      },
      AFTER_READ: {                                           // חוזרים מהקריאה: שנייה בלי לזוז עם הראש מורכן, מרימים אותו, מסתכלים אל המסך ואז אל המדרגות, ורק אז רצים
        locked: true, cine: true, noWeapon: true, noBar: true,
        enter: function () {
          const big = CH.pol(CH.CONSOLE, CH.R - 0.4), foot = CH.pol(CH.STAIR.a0 + 6, CH.R - 1.1), A = CFG.BEATS.still, B1 = CFG.BEATS.raise;
          st.a0 = Math.atan2(big[1] - SPOT[1], big[0] - SPOT[0]); st.a1 = Math.atan2(foot[1] - SPOT[1], foot[0] - SPOT[0]); stand(SPOT[0], SPOT[1], 0, st.a0); dark = 0.55;
          cam = leaned(READ, 1);
          at(A + 0.15, function () { sfx('itemback', 0.35, 0.55); });
          at(A + B1 + 0.1, function () { sub('boss.say.serious', 2.2); });
          at(A + B1 + CFG.BEATS.look * 0.7, function () { objective('boss.obj.squeezer'); sfx('itemback', 0.9, 0.9); sfx('liftstart', 0.6, 0.8); }); at(A + B1 + 7, function () { objective(''); });
        },
        update: function (dt) {
          idleBoss(dt, 27.5, 24);
          const A = CFG.BEATS.still, B1 = CFG.BEATS.raise, L = CFG.BEATS.look, p = P(), up = ease(clamp((st.t - A) / B1, 0, 1)), turned = ease(clamp((st.t - A - B1 - L * 0.25) / (L * 0.75), 0, 1));
          p.a = lerpAng(st.a0, st.a1, turned); cam = leaned(lerp(lerp(READ, GAZE, up), E.HORIZON, turned), 1 - up);
          if (st.t >= A + B1 + L) go('CLIMB');
        },
        exit: function () { cam = null; },
      },
      CLIMB: {                                                // רצים לבד במדרגות הספירלה ועוברים דרך שבר הזכוכית אל החדר
        locked: true, noWeapon: true, noBar: true, goal: true,
        enter: function () { E.autoStop(); st.p = 0; st.push = 0; st.step = 0; st.at = [P().x, P().y]; B.act = 'still'; },
        update: function (dt) {
          const p = P(), T0 = CFG.BEATS.climb, road = climbRoad();
          st.push = Math.max(0, st.push - dt * 1.8);
          const k = rail(dt, T0), here = road.point(k);
          const moved = Math.hypot(here[0] - st.at[0], here[1] - st.at[1]); st.at = [here[0], here[1]];
          p.x = here[0]; p.y = here[1]; p.z = lerp(p.z, floorOnRoad(here, p.z), Math.min(1, dt * 22)); p.vz = 0; p.bob = (p.bob || 0) + moved * 1.7;
          C.S.gate = Math.min(1, C.S.gate + (st.t > 0.7 ? dt * 1.2 : 0));
          const up = p.z > H - 0.5;                           // השבר: ברצפה אין זכוכיות, ופשוט נכנסים בהליכה
          if (!st.inside && p.x > CH.GLASSX + 0.5 && p.z > H - 0.5) { st.inside = true; }
          /* לאן מסתכלים: קדימה במסלול. באמצע העלייה מציצים אל הפלאפל שלמטה */
          const ahead = road.point(Math.min(1, k + 1.9 / road.len)), nearGap = up && p.x > 34.7 && p.y < 26.9 && p.x < CH.GLASSX + 0.6;
          let yaw = Math.hypot(ahead[0] - p.x, ahead[1] - p.y) > 0.2 ? Math.atan2(ahead[1] - p.y, ahead[0] - p.x) : 0, hz = E.HORIZON + 7 * clamp(p.z / 0.8, 0, 1) * clamp((H - p.z) / 0.8, 0, 1);
          if (nearGap) yaw = Math.atan2(BREACHY - p.y, Math.max(0.9, CH.GLASSX + 0.9 - p.x));        // לקראת השבר מביטים אל תוכו, ולא אל הקיר שלידו
          if (k >= 1 || (p.x > 37.5 && p.z > H - 0.5)) yaw = Math.atan2(BOTTLE[1] - p.y, BOTTLE[0] - p.x);
          const g = Math.sin(Math.PI * clamp((k - 0.4) / 0.2, 0, 1));
          if (g > 0) { const to = aim(p.x, p.y, E.EYE + p.z, B.x, B.y, 1); yaw = lerpAng(yaw, to.a, g * 0.72); hz = lerp(hz, to.hz, g * 0.85); }
          if (g > 0.6 && !st.saw) { st.saw = true; sfx('roar', 0.55, 0.8); }
          const off = Math.atan2(Math.sin(yaw - p.a), Math.cos(yaw - p.a)); st.spin = lerp(st.spin || 0, off * 4.2, Math.min(1, dt * 7)); p.a += st.spin * dt; st.hz = lerp(st.hz === undefined ? E.HORIZON : st.hz, hz, Math.min(1, dt * 6));
          cam = eyes(st.hz); cam.z += Math.sin(p.bob) * 0.014 + 0.17 * clamp(p.z / 0.8, 0, 1) * clamp((H - p.z) / 0.8, 0, 1);       // נדנוד רך של ריצה. על המדרגות העין קצת גבוהה יותר, שהמדרגה הבאה לא תחסום
          st.step -= moved; if (st.step <= 0) { st.step = 1.35; sfx(p.x > CH.GLASSX ? 'stomp' : 'metal', 0.3, rand(0.75, 1.05)); }
          idleBoss(dt, 27.5, 24);
          if (st.t >= T0) go('SQUEEZE_BOTTLE_LIFT');
        },
        exit: function () { C.S.gate = 1; objective(''); },
      },
      SQUEEZE_BOTTLE_LIFT: {                                  // מרימים את הבקבוק. הוא עולה בקצב שלו; מי שלוחץ E משתתף במאמץ
        locked: true, noWeapon: true, noBar: true,
        enter: function () { lift = { p: 0, kick: 0, up: 0, pull: 0.25, said: 0 }; st.p = 0; st.push = 0; E.autoStop(); objective(''); songJoin(CFG.CUE.start); },
        update: function (dt) {
          const p = P(), k = Math.min(1, dt * 3.5); p.x = lerp(p.x, BOTTLE[0] - 2.3, k); p.y = lerp(p.y, BOTTLE[1], k); p.z = H; p.vz = 0; p.a = lerpAng(p.a, Math.atan2(BOTTLE[1] - p.y, BOTTLE[0] - p.x), Math.min(1, dt * 5));
          lift.kick = Math.max(0, lift.kick - dt * 4); cam = eyes(); idleBoss(dt, 22, 24); st.push = Math.max(0, st.push - dt * 1.8);
          if (st.t < CFG.BEATS.lift) {
            lift.p = rail(dt, CFG.BEATS.lift);
            lift.pull -= dt * (1 + st.push);
            if (lift.pull <= 0) { lift.pull = 0.66; lift.kick = Math.max(lift.kick, 1); quake(0.28 + lift.p * 0.3); sfx('creak', 0.35 + lift.p * 0.35, 0.8 + lift.p * 1.1); }
            const lines = [[0.14, 'ugh'], [0.38, 'heavy'], [0.63, 'comeon'], [0.86, 'benjamin']];
            if (lift.said < lines.length && lift.p >= lines[lift.said][0]) { const l = lines[lift.said++]; sub('boss.say.' + l[1], 1.2); }
          } else {
            if (!lift.up) { lift.p = 1; sfx('creak', 0.9, 0.6); quake(0.6); }
            lift.up += dt; quake(0.18);
            if (lift.up > 1.3) go('PLANK_WALK');
          }
        },
        exit: function () { carried = true; if (bottleCircle) bottleCircle.x = -100; },
      },
      PLANK_WALK: {                                           // נושאים את הבקבוק בחזרה: דרך החלון השבור, על המשטח ואל הקרש
        locked: true, cine: true, noWeapon: true, carry: true, noBar: true,
        enter: function () { const p = P(); st.road = road([[p.x, p.y], [37.4, 24], [35.2, 24], [31.0, 24]]); st.p = 0; st.push = 0; st.step = 0; st.thud = 0; st.lurch = -1; st.struck = false; st.base = null; B.act = 'still'; B.fear = false; },
        update: function (dt) {
          const p = P(); st.push = Math.max(0, st.push - dt * 1.8); st.thud = Math.max(0, st.thud - dt * 3.2);
          const raw = rail(dt, CFG.BEATS.walk), k = curve(WALKPACE, raw), here = st.road.point(k), moved = Math.hypot(here[0] - p.x, here[1] - p.y);
          p.x = here[0]; p.y = here[1]; p.z = H; p.vz = 0; p.a = lerpAng(p.a, Math.PI, Math.min(1, dt * 1.5)); p.bob = (p.bob || 0) + moved * 7;
          const out = p.x < CH.PLANK.x1;                      // על הקרש
          st.step -= moved; if (st.step <= 0) { st.step = 0.58; st.thud = 1; sfx(p.x < CH.LAND.x1 ? 'metal' : 'stomp', 0.3, out ? 0.52 : 0.8); if (out) { sfx('creak', 0.5, rand(0.4, 0.65)); quake(0.2 + st.push * 0.08); } }       // כל צעד נוחת בכבדות
          const down = clamp((CH.LAND.x1 + 0.5 - p.x) / 4, 0, 1);
          if (st.base) { B.x = st.base[0]; B.y = st.base[1]; }
          idleBoss(dt, FALL[0], FALL[1]); st.base = null;
          if (!B.fear && p.x < 35.4) { B.fear = true; sfx('squeal', 1, 0.55); at(0.35, function () { sfx('monpain', 0.9, 1.8); }); }
          if (B.fear) { B.sx = 1 + Math.sin(clock * 41) * 0.045; B.sy = 1 - Math.sin(clock * 41) * 0.045; B.level = 0.5 + Math.random() * 0.14; if (Math.random() < dt * 5) bits(B.x, B.y, 1.9, GREEN, 2, 0.8, 0.6, 0.035); }
          /* הוא מזנק אליו מלמטה: הקרש מקבל מכה, מאור כמעט נופל, ורואים את הפה של הדבר הזה מקרוב */
          if (st.lurch < 0 && raw >= LURCHAT) { st.lurch = st.t; sfx('roar', 1, 0.55); }
          const u = st.lurch < 0 ? -1 : st.t - st.lurch, leap = u < 0 || u > 1.25 ? 0 : Math.sin(Math.PI * Math.pow(u / 1.25, 0.8)), hit = u < 0.5 ? 0 : Math.exp(-(u - 0.5) * 2.4);
          if (leap > 0) { st.base = [B.x, B.y]; B.x += leap * 6.2; B.z = leap * 4.4; B.sx = 1 - leap * 0.13; B.sy = 1 + leap * 0.15; B.level = 0.55 + leap * 0.4; }
          if (!st.struck && u >= 0.5) {
            st.struck = true; quake(1); sfx('slam', 1, 0.45); sfx('creak', 1, 0.35); sfx('slop', 0.9, 0.5);
            const x = B.x + R * B.swell * 0.55, z = B.z + R * B.sy * B.swell * 1.6;
            erupt(); erupt(); chunk(x, B.y, z, 3.4, 4, 16); bits(x, B.y, z + 0.6, GREEN, 60, 3, 4.2, 0.05); bits(x, B.y, z, [196, 34, 18], 30, 2.6, 3, 0.05);
          }
          if (u > 1.25 && !st.fell) { st.fell = true; quake(0.65); sfx('stomp', 1, 0.35); dust(B.x, B.y, 14, 1.8); PUDDLES.push({ x: B.x + rand(-2, 2), y: B.y + rand(-2, 2), r: 0.3, max: 1.6, grow: 1.4 }); }
          const sway = out ? Math.sin(p.bob * 0.5) : 0, shudder = hit * Math.sin(u * 23);
          const eye = aim(p.x, p.y, E.EYE + p.z, B.x, B.y, B.z + R * B.sy * B.swell * 1.55), watch = ease(Math.min(1, leap * 1.7));       // כשהוא עולה, המבט נתפס בו
          cam = eyes(lerp(lerp(E.HORIZON, HAUL, ease(down)), eye.hz, watch) - st.thud * 3.5 + shudder * 13); cam.z += Math.abs(Math.sin(p.bob * 0.5)) * 0.03 - st.thud * 0.045 - hit * 0.17 + shudder * 0.05; cam.a += sway * 0.022 + shudder * 0.075;
          if (st.t >= CFG.BEATS.walk) go('PLANK_SQUEEZE');
        },
      },
      PLANK_SQUEEZE: {                                        // סוחטים מלמעלה. זה קורה לבד, וכל לחיצה מחזקת
        locked: true, cine: true, noWeapon: true, carry: true, noBar: true,
        enter: function () { st.hp = BE.hp; st.n = 0; st.k = 0; st.p = 0; st.push = 0; st.kick = 0; st.go = false; st.fall = 0; st.pump = 0; st.squirt = 0; st.splats = []; E.autoStop(); },
        update: function (dt) {
          const p = P(), A = CFG.BEATS.aim, S0 = CFG.BEATS.squeeze; p.a = lerpAng(p.a, Math.PI, Math.min(1, dt * 6)); st.kick = Math.max(0, st.kick - dt * 4); st.push = Math.max(0, st.push - dt * 1.8);
          B.x = lerp(B.x, FALL[0], Math.min(1, dt * 5)); B.y = lerp(B.y, FALL[1], Math.min(1, dt * 5));       // נגרר אל מתחת לקרש, בלי קפיצה במקום
          if (!st.go && st.t >= A) { st.go = true; sfx('slop', 1, 0.45); sfx('barrel', 0.7, 0.45); }
          const since = st.go ? st.t - A : -1, wave = st.go && st.k < 1 ? pumpAt(since) + st.push * 0.25 : 0; st.squirt = wave;
          cam = eyes(lerp(HAUL, SQZ, ease(st.t / 1.4)) + st.kick * 5 + wave * 3.5 + (wave ? Math.sin(clock * 31) * (0.7 + wave * 2.4) : 0)); cam.z -= wave * 0.035;
          if (st.go && st.k < 1) {
            st.k = rail(dt, S0, since); quake(0.18 + wave * 0.4); st.n -= dt * (1 + st.push);
            if (st.n <= 0) { st.n = 0.34 - Math.min(0.2, wave * 0.16); sfx('slop', 0.9, rand(0.5, 0.9)); if (Math.random() < 0.4) sfx('monpain', 0.7, rand(0.45, 0.7)); }
            if (st.pump < PUMPS.length && since >= PUMPS[st.pump][0] + 0.1) {          // לחיצה: הזרם מתעבה, והוא מתפוצץ מבפנים
              const s = PUMPS[st.pump][1], top = R * B.sy * B.swell * 1.75; st.pump++;
              quake(0.45 + s * 0.4); sfx('slop', 1, 0.4); sfx('splat', 1, 0.5); if (st.pump > 2) sfx('keenpain', 0.8, 0.5 + st.pump * 0.06);
              erupt(); if (st.pump > 1) erupt(); if (st.pump === PUMPS.length) { erupt(); gore(B.x, B.y, 14); }
              chunk(B.x, B.y, top, 2.4 + s, 3 + s, Math.round(7 * s)); bits(B.x, B.y, top, GREEN, Math.round(34 * s), 2.8, 3.6, 0.05); bits(B.x, B.y, top - 0.4, [196, 34, 18], Math.round(22 * s), 2.4, 2.6, 0.05);
              for (let i = 0; i < 2; i++) PUDDLES.push({ x: B.x + rand(-3.4, 3.4), y: B.y + rand(-3.4, 3.4), r: 0.15, max: rand(0.8, 1.7), grow: 1.1 });
              for (let i = 0; i < Math.round(3 * s); i++) st.splats.push(st.t + i * 0.07);
            }
            const jet = Math.round(5 + wave * 17);
            for (let i = 0; i < jet; i++) { const s = Math.random(), j = 0.05 + s * (0.17 + wave * 0.17); JET.push({ x: lerp(p.x - 0.8, B.x, s) + rand(-j, j), y: lerp(p.y, B.y, s) + rand(-j, j), z: lerp(H + 0.25, R * B.sy * B.swell * 1.8, s * s) + rand(-j, j), h: rand(0.1, 0.17 + wave * 0.08) }); }
            bits(B.x, B.y, R * B.sy * B.swell * 1.85, TAHINI, Math.round(2 + wave * 9), 2.6, 2.8, rand(0.06, 0.12));
            if (st.t >= A + S0) st.k = 1;
            if (st.k >= 1) squeezed();
          }
          const k = st.k; B.coat = k; BE.hp = lerp(st.hp, CFG.hp * CFG.afterTahini, k); B.level = lerp(0.62, 0.14, k); B.glow = lerp(1, 0.25, k) * (Math.random() < k * 0.2 ? 0.3 : 1);
          if (k < 1) { const amp = st.go ? 0.03 + wave * 0.1 : 0.028, tw = Math.sin(clock * (st.go ? 29 : 47)); B.sx = 1 + tw * amp + k * 0.1 + wave * 0.07; B.sy = 1 - tw * amp * 0.85 - k * 0.2 - wave * 0.085; B.z = Math.abs(Math.sin(clock * 11)) * 0.26 * wave; if (!st.go && Math.random() < dt * 4) erupt(); }       // לפני: רועד מפחד. בזמן: מתעוות בכל לחיצה ונמס
          else { st.fall += dt; B.z = 0; const spasm = Math.sin(st.fall * 17) * Math.max(0, 1 - st.fall / 1.7) * 0.05; B.sx = lerp(B.sx, 1.16 + spasm, Math.min(1, dt * 3)); B.sy = lerp(B.sy, 0.62 - spasm, Math.min(1, dt * 3)); if (Math.random() < dt * 4 * Math.max(0, 1 - st.fall / 2)) erupt(); if (!st.slam && st.fall > 0.55) { st.slam = true; quake(0.7); sfx('slam', 0.9, 0.4); dust(B.x, B.y, 10, 1.3); } if (st.fall > CFG.BEATS.fall) go('STEP_BACK'); }
        },
      },
      STEP_BACK: {                                            // הבקבוק ריק: נופל. צעד אחורה כדי לקחת תנופה, והסכין ביד
        locked: true, cine: true, noWeapon: true, noBar: true,
        enter: function () { carried = false; const p = P(); st.x = p.x; st.step = 0; DB = DB.filter(function (o) { return !(o.x < CH.LAND.x1 && o.z > H - 0.6 && Math.abs(o.y - CY) < 1); }); spent = { x: p.x - 2.1, y: p.y + 1.35, z: H + 0.15, vz: 0.4 }; B.weak = true; sfx('metal', 0.6, 1.3); E.knife(); },
        update: function (dt) {
          const t = st.t * 3 / CFG.BEATS.back, p = P(), k = ease((t - 0.35) / 2.5);
          p.x = lerp(st.x, 34.45, k); p.y = CY; p.z = H; p.vz = 0; p.a = lerpAng(p.a, Math.PI, Math.min(1, dt * 6)); p.bob = (p.bob || 0) + (t > 0.35 && t < 2.85 ? dt * 6 : 0);
          st.step -= dt; if (t > 0.5 && t < 2.8 && st.step <= 0) { st.step = 0.55; sfx('metal', 0.22, 0.6); sfx('creak', 0.35, rand(0.5, 0.8)); }
          if (!st.drew && t > 1.5) { st.drew = true; sfx('claw', 0.5, 1.6); sfx('tink', 0.6, 0.9); }
          cam = eyes(lerp(SQZ, DOWN + 22, ease((t - 0.3) / 1.8))); cam.z += Math.abs(Math.sin(p.bob * 0.5)) * 0.035;
          if (st.t >= CFG.BEATS.back) go('RUNUP');
        },
      },
      RUNUP: {                                                // עוצרים, נושמים, והמקש מחכה. הריצה יוצאת בדיוק על ה-"NOW" שבשיר; מי שלוחץ לפני כן משתתף, והזמן לא משתנה
        locked: true, cine: true, noWeapon: true, noBar: true,
        enter: function () { st.go = false; st.run = 0; st.step = 0; st.push = 0; sfx('strain', 0.6, 1.1); },
        update: function (dt) {
          const p = P(); st.push = Math.max(0, st.push - dt * 1.8);
          if (!st.go && songNow() >= CFG.CUE.run) run();
          const hz = lerp(DOWN + 22, UP, ease((st.t - 0.15) / 1.25)) + Math.sin(clock * 2.2) * 2;
          if (st.go) {
            st.run += dt; p.x = 34.45 - (1.1 * st.run + 3.1 * st.run * st.run); p.bob = (p.bob || 0) + dt * 17;
            st.step -= dt; if (st.step <= 0) { st.step = 0.19; sfx('metal', 0.4, rand(0.7, 0.95)); quake(0.28 + st.push * 0.2); }
          }
          p.y = CY; p.z = H; p.vz = 0; p.a = lerpAng(p.a, Math.PI, Math.min(1, dt * 6));
          const edge = CH.PLANK.x0 + 0.25, there = st.go && p.x <= edge; if (there) p.x = edge;
          cam = eyes(hz); cam.z += Math.abs(Math.sin((p.bob || 0) * 0.5)) * (st.go ? 0.07 : 0);
          if (there) go('FINAL_JUMP');
        },
      },
      FINAL_JUMP: {                                           // קופצים מקצה הקרש בגוף ראשון, ובאוויר הזמן נמתח להילוך איטי
        locked: true, cine: true, noBar: true, noWeapon: true,
        enter: function () {
          clearAttacks(); E.autoStop(); const p = P();
          st.from = eyes(UP); st.rate = 1; drop = null; jump = { from: [p.x, CY], to: [26.2, CY], u: 0 }; B.sx = 1.16; B.sy = 0.62; B.x = FALL[0]; B.y = FALL[1]; maor = null; maorSprites(); blade(); greenBoom();
          sfx('strain', 0.9, 1.15); sfx('liftstart', 0.8, 1.4); at(0.2, function () { sfx('skullatk', 0.7, 0.6); });
          for (let i = 0; i < 38; i++) { const a = arc(rand(0.45, 0.95)), side = i & 1 ? 1 : -1; DB.push({ x: a[0] + rand(-2.2, 2.2), y: a[1] + side * rand(0.7, 2.6), z: a[2] + rand(-1.2, 1.8), vx: rand(-0.5, 0.5), vy: side * rand(0, 0.4), vz: rand(0.2, 1.1), g: 1.1, t: 7, spr: i % 4 === 3 ? 'FGOOP0' : 'FCHUNK' + (i % 3), h: rand(0.06, 0.16) }); }       // חתיכות באוויר: בהילוך האיטי רואים שהכול עדיין זז
        },
        update: function (dt) {
          const t = st.t, T0 = CFG.BEATS.jump;
          st.rate = lerp(1, CFG.slow, ease(clamp((t - T0 * 0.22) / (T0 * 0.5), 0, 1)));
          jump.u = Math.min(1, jump.u + dt * st.rate / CFG.air);
          const at3 = arc(jump.u), look = aim(at3[0], at3[1], at3[2] + E.EYE, FALL[0], FALL[1], 1), k = ease(clamp(t / 0.45, 0, 1));
          cam = blend(st.from, { x: at3[0], y: at3[1], z: at3[2] + E.EYE, a: look.a, hz: UP - 24 * ease(clamp(t / T0, 0, 1)) }, k);       // המבט נשאר קדימה; למטה יורדים רק אחרי הסיבוב
          if (!st.slow && t > T0 * 0.32) { st.slow = true; sfx('reveal', 0.9, 0.3); sfx('liftstart', 0.6, 0.35); }
          if (t >= T0) go('CINEMATIC_ORBIT');                  // קאט
        },
      },
      CINEMATIC_ORBIT: {                                      // קאט ישר אל סיבוב שכבר בתנועה: מצלמים אותו מלמטה, והוא ממשיך לנוע לאט
        locked: true, third: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { st.th = Math.PI * 0.62; st.s0 = songNow(); ride(0); sfx('claw', 0.5, 0.35); at(1.4, function () { sfx('liftstart', 0.5, 0.28); }); },       // נמשך עד מכת התוף הראשונה: שורת המחץ נופלת באמצע הסיבוב
        update: function (dt) {
          jump.u = Math.min(1, jump.u + dt * CFG.slow / CFG.air);
          ride(clamp((songNow() - st.s0) / Math.max(0.5, CFG.CUE.fall - st.s0), 0, 1));
          if (songNow() >= CFG.CUE.fall) go('CINEMATIC_FALL');
        },
      },
      CINEMATIC_FALL: {                                       // הצלילה אל הכדור הענק לפי מכות התוף: בכל מכה זווית אחרת, והצלילה עצמה רצופה
        locked: true, third: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { B.swell = BIG; st.top = topZ(); st.shot = -1; sfx('liftstart', 0.8, 0.55); sfx('skullatk', 0.8, 0.5); this.update(0); },
        update: function () {
          const Q = CFG.CUE, s = songNow(), cuts = [Q.fall, Q.fall2, Q.fall3, Q.back, Q.fall5, Q.fall6];
          let n = 0; while (n < cuts.length - 1 && s >= cuts[n + 1]) n++;
          if (n !== st.shot) { st.shot = n; quake(0.35); }          // קאטים נקיים, בלי הבזק לבן
          const k = curve([[Q.fall, 0], [Q.hush, 0.46], [Q.back, 0.54], [Q.pov, 1]], s), e = k * (0.45 + 0.55 * k);
          const x = lerp(25.4, FALL[0] + 4.9, e), y = FALL[1], z = lerp(8.2, st.top + 0.9, e);
          maor = { x: x, y: y, z: z, face: Math.PI, pose: k < 0.4 ? 'up' : 'down' }; drop = [x, y, z];
          if (n === 0) cam = aim(24.3 - e * 0.2, 31.9 - e * 0.35, 4, 22.9, 24, lerp(6.55, 5.35, ease(k)));       // מהצד, כמה הוא קטן מול הכדור
          else if (n === 1) cam = aim(x - 1.7, 25.9, 6.2, x + 0.1, y, z + 0.25);                               // מלמטה ומקדימה: הפנים שלו מול אורות התקרה
          else if (n === 2) { const u = clamp((s - Q.fall3) / (Q.back - Q.fall3), 0, 1); cam = aim(x + 0.4 - u * 0.2, y + 2.15 - u * 0.5, z + 0.3, x - 0.12, y, z + 0.46); }       // מקרוב, ובשקט המצלמה מתקרבת
          else if (n === 3) cam = aim(28.9, 32.2, 4.6, 21.6, 24, 5.1);                                          // מרחוק: הכדור הענק, והוא נקודה קטנה מעליו
          else if (n === 4) cam = aim(x + 1.75, y + 0.95, z + 2.15, 20.8, 23.8, 3.6);                           // מעליו, אל הכדור שמתחת
          else cam = aim(x - 1.9, 25.35, st.top + 0.45, x, y, z + 0.32);                                        // מראש הכדור: הוא בא ישר
          if (s >= Q.pov) go('KNIFE_IMPACT');                 // קאט אל העיניים שלו
        },
      },
      KNIFE_IMPACT: {                                         // חוזרים אל העיניים שלו, הזמן חוזר, וצוללים עם הסכין אל תוך הפלאפל
        locked: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { B.swell = BIG; st.top = topZ(); const a = drop || arc(jump.u); st.from = [a[0], a[1], a[2] + E.EYE + 0.3]; st.hit = false; maor = null; sfx('skullatk', 0.9, 0.9); sfx('liftstart', 0.8, 1.7); },
        update: function () {
          const t = st.t, down = CFG.BEATS.dive, k = clamp(t / down, 0, 1), e = Math.pow(k, 1.85), top = st.top;
          const mid = top - R * B.sy * B.swell;                                // אמצע הפלאפל: אליו מסתכלים, כדי שכולו יהיה באמצע המסך
          const in2 = ease(clamp((t - down) / CFG.splash, 0, 1));              // אחרי הפגיעה: עוד קצת פנימה, ורואים את הלהב שוקע
          const x = lerp(FALL[0] + 12.6, FALL[0] + 4.55, e) - in2 * 0.3, y = lerp(st.from[1], FALL[1], ease(k)), z = lerp(mid + 10.4, mid + 3.35, e) - in2 * 0.22;       // מתחילים רחוק וגבוה, כל כולו מתחתינו, ומסיימים כשכל המסך הוא פלאפל: כמה גבוהה הקפיצה וכמה הוא ענק
          cam = aim(x, y, z, FALL[0], FALL[1], mid);
          if (!st.hit && t >= down) {
            st.hit = true; white = 0.18; quake(1); sfx('stab', 1, 0.6); sfx('claw', 1, 0.5); sfx('slam', 1, 0.6);
            bits(B.x + 1.1, B.y, top, GREEN, 120, 3, 3.6, 0.03); bits(B.x + 1.1, B.y, top - 0.1, CRUST, 50, 2.4, 2.6, 0.036); chunk(B.x + 0.9, B.y, top, 5, 2.8, 6);
            B.glow = 2; B.level = 0.5;
          }
          if (st.hit) { B.sx = 1.14; B.sy = 0.6; }
          if (songNow() >= CFG.CUE.freeze) go('STAB_FREEZE');
        },
      },
      STAB_FREEZE: {                                          // אותה דקירה מבחוץ, בהילוך איטי: הסכין ממשיכה לשקוע, העיסה פורצת, הכדור מתנפח עד שהוא לא מחזיק
        locked: true, third: true, cine: true, noBar: true, noWeapon: true,
        enter: function () {
          white = 0; B.weak = false; B.x = FALL[0]; B.y = FALL[1]; B.z = 0; B.sx = 1.14; B.sy = 0.6; B.swell = BIG;
          st.top = topZ(); st.n = 0; sfx('strain', 0.9, 0.55); sfx('slop', 1, 0.4); at(0.18, function () { sfx('creak', 0.9, 0.4); sfx('monpain', 0.8, 0.4); });
          this.update(0);
        },
        update: function (dt) {
          const k = clamp(st.t / (CFG.CUE.boom - CFG.CUE.freeze), 0, 1), push = ease(k), top = st.top, shake = Math.sin(clock * 43) * push;
          B.sx = 1.14 + 0.05 * push + shake * 0.012; B.sy = 0.6 - 0.035 * push - shake * 0.01; B.swell = BIG * (1 + 0.04 * push * push); B.glow = 1.4 + 1.5 * push; B.level = 0.5 + 0.35 * push;
          const mx = FALL[0] + 0.68, my = FALL[1] + 1.42, z = top - 0.28 - 0.3 * push + Math.sin(clock * 37) * 0.012 * push;
          const cx = FALL[0] + 2.95 - 0.55 * k, cy = FALL[1] + 5.9 + 0.22 * k;
          maor = { x: mx, y: my, z: z, face: Math.atan2(cy - my, cx - mx) + 0.95, pose: 'down' };
          cam = aim(cx, cy, top + 0.62 - 0.18 * k, FALL[0] + 0.32, FALL[1] + 0.2, top + 0.1);
          const tx = mx + Math.cos(maor.face) * 0.27, ty = my + Math.sin(maor.face) * 0.27;
          st.n -= dt; while (st.n <= 0 && dt > 0) { st.n += 0.045; bits(tx, ty, z + 0.12, Math.random() < 0.7 ? GREEN : CRUST, 4, 1.2 + 2 * push, 2 + 2 * push, 0.034); if (Math.random() < 0.12 + 0.2 * push) chunk(tx, ty, z + 0.1, 2.2, 2.4, 1); }
          quake(0.1 + 0.32 * push);
          if (songNow() >= CFG.CUE.boom) go('EXPLOSION');
        },
      },
      EXPLOSION: {
        locked: true, third: true, cine: true, noBar: true, noWeapon: true,
        enter: function () {
          B.gone = true; maor = null; barOn = false; white = 0.38; quake(1); K.tflash(0.18);
          const x = FALL[0], y = FALL[1];
          RINGS.push({ x: x, y: y, r: 0.5, v: 11, max: 18, t: 0, hit: true, dmg: 0 });
          FUMES = []; fireball(x, y, 2.1, 5, 3, true);                                                  // הלב: כדור ירוק ענק
          for (let i = 0; i < 5; i++) { const a = i * 1.2566 + rand(-0.3, 0.3), r = rand(1.5, 2.4); fireball(x + Math.cos(a) * r, y + Math.sin(a) * r, rand(0.9, 3.2), rand(3, 3.9), rand(2.1, 2.9), i === 1 || i === 3, 0.06 + i * 0.15); }
          fireball(x, y, 4, 3.8, 2.7, false, 0.85); fireball(x, y, 1.3, 4.2, 3.2, true, 1.3);
          chunk(x, y, 2.2, 8.5, 7, 120); gore(x, y, 40); bits(x, y, 2.4, GREEN, 120, 6.5, 6, 0.07); bits(x, y, 2, CRUST, 80, 5, 5, 0.09);
          for (let i = 0; i < 12; i++) fume(x + rand(-2.4, 2.4), y + rand(-2.4, 2.4), rand(0, 2.6), rand(1, 1.9), rand(5, 10), i % 3 > 0);
          smoke = []; for (let i = 0; i < 34; i++) smoke.push({ ang: rand(0, 6.283), d: rand(34, 110), v: rand(30, 120), r: rand(14, 32), grow: rand(5, 15), up: 0, rise: rand(2, 20), a: rand(0.55, 0.8), k: i & 3 });          // עשן סביב, שלא יסתיר את כדורי האש
          frags = []; for (let i = 0; i < 5; i++) { const an = rand(0, 6.283), sp = rand(90, 330), big = true; frags.push({ x: 160 + Math.cos(an) * 8, y: 98 + Math.sin(an) * 6, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp * 0.75 - 40, s: big ? rand(18, 26) : rand(4, 10), rot: rand(0, 6.283), vr: rand(-11, 11), i: i & 3 }); }
          mess();                                                                                      // והעיסה שלו בכל מקום
          st.shot = 0; st.from = 0; st.zapN = 0; st.zapT = -9; knife = null; maorSprites(); blade(); greenBoom();       // בלי צלילי פיצוץ: הבום הוא של השיר
          blastCam(0, 0); maorShow(0);
        },
        update: function (dt) {
          const t = Math.max(0, songNow() - CFG.CUE.boom);
          let n = 0; while (n < SHOTS.length - 1 && t >= shotAt(n + 1)) n++;
          if (n !== st.shot) { cut(n, shotAt(n)); if (SHOTS[n] === 'smoke') puffStart(); }
          const u = t - st.from, calm = n >= FLOORSHOT;
          blastCam(n, u); quake(Math.max(0, 0.7 - u * (n ? 0.9 : 0.3)) * (calm ? 0.45 : 1) * (SHOTS[n] === 'smoke' ? 0.4 : 1));
          fallout(dt * (SHOTS[n] === 'smoke' ? 0.3 : 0.85), t); zaps(t);
          if (!knife && t >= floorAt() - CFG.BLAST.knife) dropKnife(0);
          maorShow(t);
          if (songNow() >= CFG.CUE.phone) go('RETURN_TO_FPS');
        },
        exit: function () {
          DB = DB.filter(function (o) { return !/^F(GOOP|CHUNK|SHELL)/.test(o.spr); });       // מה שעוד באוויר מהפיצוץ לא נשאר: על הרצפה רק העיסה והקליפה, ושום דבר לא קופץ
          const m = maorSpot(); puffs = []; cam = null; maor = null; stand(m.x, m.y, 0, Math.atan2(FALL[1] - m.y, FALL[0] - m.x)); dropKnife(); BE.state = 'dead'; BE.hp = 0; E.S().kills++; E.S().score += 5000; dark = 0.94;
          smoke = []; for (let i = 0; i < 70; i++) smoke.push({ ang: rand(0, 6.283), d: rand(14, 130), v: rand(8, 40), r: rand(20, 44), grow: rand(4, 11), up: 0, rise: rand(2, 20), a: rand(0.8, 1), k: i & 3 });
        },
      },
      RETURN_TO_FPS: {                                        // חוזרים לעיניים שלו: שקט אחרי הפיצוץ, ואז בנימין בטלפון, רועדים מעצבים, ומנתקים. הכול לפי השיר
        locked: true, cine: true, noWeapon: true, noBar: true,
        update: function (dt) {
          const t = st.t, p = P(), Q = CFG.CUE, s = songNow();
          if (t < 3 && Math.random() < dt * 2.2) K.tflash(0.08);
          mess();
          if (!st.ring && s >= Q.ring) { st.ring = true; sfx('itemback', 0.35, 1.7); }
          if (s >= Q.ring && s < Q.up + 0.4 && Math.floor((s - Q.ring) / 0.62) !== st.buzz) { st.buzz = Math.floor((s - Q.ring) / 0.62); quake(0.17); }       // הרטט בכיס
          const mad = anger(s); if (mad > 0) quake(mad * 0.16);
          if (!st.hung && s >= Q.hang) { st.hung = true; sfx('tink', 0.9, 0.6); sfx('metal', 0.6, 1.9); }
          cam = eyes(E.HORIZON - 13 * ease((s - Q.ring) / 1.2) + Math.sin(clock * 1.9) * 1.3 + rand(-1, 1) * mad * 2.2); cam.a += rand(-1, 1) * mad * 0.006;
          if (s >= Q.drop) go('CREDITS');
        },
        exit: function () { cam = null; },
      },
      CREDITS: {                                              // הדרופ: מסך שחור, בום עם הלוגו, והקרדיטים עולים לאט
        locked: true, noWeapon: true, noBar: true,
        enter: function () { st.time = E.S().time - startTime; E.autoStop(); objective(''); E.note('', 0.01); creditsBuild(); quake(1); },
        update: function () {
          const s = songNow();
          if (!st.finale && s >= CFG.CUE.finale) { st.finale = true; quake(1); }
          if (st.skipAt !== undefined && st.t - st.skipAt > 0.16) endMenu(); else if (s >= CFG.CUE.over) go('VICTORY');       // 0.16: שיראו את המקש נלחץ
        },
      },
      BACK_TO_LIFT: {                                         // הולכים בחזרה אל המעלית. הדלתות פתוחות ומחכות
        noWeapon: true, noBar: true,
        enter: function () { C.S.door = 1; C.floorNo('LAB'); objective('boss.obj.elevator'); sfx('itemback', 0.7, 0.9); },
        update: function () { const p = P(), L = CH.EL; if (p.x < L.x1 - 0.55 && p.y > L.y0 + 0.2 && p.y < L.y1 - 0.2 && p.z < 1) go('LIFT_OUT'); },
        exit: function () { objective(''); },
      },
      LIFT_OUT: {                                             // בתוך המעלית: מסתובבים אל האולם, הדלתות נסגרות עליו, והמעלית עולה בחזרה
        locked: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { st.from = eyes(); E.autoStop(); sfx('door', 0.9, 0.7); },
        update: function () {
          const t = st.t, to = { x: 12.2, y: 24, z: E.EYE, a: 0, hz: E.HORIZON }, shut = ease((t - 1.2) / 1.35);
          stand(12.2, 24, 0, 0);
          cam = blend(st.from, to, ease(t / 1.1)); C.S.door = 1 - shut;
          if (!st.shut && t > 2.55) { st.shut = true; sfx('slam', 0.6, 0.5); quake(0.3); }
          if (!st.up && t > 3.4) { st.up = true; sfx('liftstart', 0.9, 0.6); C.S.riding = true; C.S.up = true; }
          if (st.up) { C.S.ride = t - 3.4; quake(0.1); }
          if (t > 5.8) go('VICTORY');
        },
        exit: function () { C.S.riding = false; },
      },
      VICTORY: {
        locked: true, cine: true, noBar: true, noWeapon: true,
        enter: function () { songEnd(); st.time = E.S().time - startTime; E.autoStop(); sfx('slam', 0.9, 0.7); at(0.5, function () { sfx('slam', 0.8, 0.7); }); at(1, function () { sfx('itemback', 0.9, 0.6); }); checkpoint = false; },
        update: function () {},
      },
      DONE: { update: function () {} },
    };
    /* ---------- הפיצוץ: הזוויות, מה שעף, הסכין והנחיתה ---------- */
    const floorSpot = function () { const ux = 23.4 - FALL[0], uy = 27.6 - FALL[1], l = Math.hypot(ux, uy); return { ux: ux / l, uy: uy / l, d: l }; };
    const shotAt = function (n) { return n ? CFG.CUE[SHOTS[n]] - CFG.CUE.boom : 0; };       // מתי מתחילה כל זווית, מתחילת הפיצוץ
    const shotU = function () { return Math.max(0, songNow() - CFG.CUE.boom - st.from); };   // כמה זמן אנחנו כבר בזווית הזאת
    function blastCam(n, u) {
      const x = FALL[0], y = FALL[1], s = SHOTS[n], f = floorSpot();
      if (s === 'wide') cam = aim(26.1 + u * 0.4, 31.4 + u * 0.4, 2.5, x, y, 3.9);                                    // מכוונים גבוה, שרואים את מאור עף מעל הפיצוץ
      else if (s === 'side') cam = aim(x + 9 - u * 0.6, y - 5 + u * 0.3, 1.2, x, y, 3.4 + u * 0.1);                    // מצד אחר ומלמטה: טבעות ההדף נראות כאן בזווית אחרת לגמרי
      else if (s === 'high') { const a = -0.75 + u * 0.2, r = 7.6 - u * 0.45; cam = aim(x + Math.cos(a) * r, y + Math.sin(a) * r, 7 - u * 0.35, x + f.ux * 1.7, y + f.uy * 1.7, 2.7 + u * 0.05); }       // מלמעלה: המבט אל הצד שאליו מאור נופל
      else if (s === 'lava') cam = aim(25.7 - u * 0.3, 27.3 + u * 0.22, 0.85, 22.4, 30.7, 0.75);                       // פינה: בריכת הלבה והשלט, מוארים בפיצוץ
      else if (s === 'bottle') { const b = spent || { x: 28.9, y: 25.35 }; cam = aim(b.x + 2.7 - u * 0.17, b.y + 1.5 - u * 0.09, 0.52 + u * 0.03, b.x - 1.3, b.y - 0.3, 0.5 + u * 0.14); }       // פינה: הבקבוק הריק על הרצפה, והפיצוץ מאחוריו
      else if (s === 'knife') { const a = airKnife(0), d = 1.42 - u * 0.07; cam = aim(a.c[0] + f.ux * d, a.c[1] + f.uy * d, 1.72 + u * 0.04, a.c[0], a.c[1], a.c[2] + 0.05 + u * 0.06); }       // הסכין עפה ומסתובבת לאט מולנו
      else if (s === 'floor') cam = floorCam(u);
      else cam = smokeCam(u);                                                                                            // מאחורי מאור: העשן מתגלגל אלינו לאט
    }
    function airKnife(u) {                                     // איפה הסכין באוויר בזווית שלה, ואיך היא מסתובבת
      const f = floorSpot(), d = 4.4, side = 1.75, x = FALL[0] + f.ux * d + f.uy * side - f.uy * u * 0.15, y = FALL[1] + f.uy * d - f.ux * side + f.ux * u * 0.15;
      return { c: [x, y, 1.9 + u * 0.17 - u * u * 0.05], yaw: Math.atan2(f.uy, f.ux) + 1.25 + u * 0.6, pitch: 0.55 + u * 1.45, roll: 0.35 + u * 1.15 };
    }
    function smokeCam(u) { const f = floorSpot(), m = maorSpot(), d = 2.55 - u * 0.04; return aim(m.x + f.ux * d + f.uy * 1.05, m.y + f.uy * d - f.ux * 1.05, 0.9 + u * 0.014, FALL[0] + f.uy * 0.5, FALL[1] - f.ux * 0.5, 1.5 + u * 0.02); }
    /* העשן של הזווית האחרונה: ענפים עגולים ומחוספסים שעומדים בעולם (יש להם עומק), גוף כהה ושוליים מוארים בירוק ובכתום. מתקרבים וגדלים לאט, ונשארים מאחורי מאור */
    let puffs = [];
    function puffTextures() {
      if (K.TEX.things.VPUFF0) return;
      for (let f = 0; f < 4; f++) {
        const S = 64, c = canvasOf(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data, balls = [[32, 35, 19]];
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + hash3(f, i, 1) * 0.9, r = 9 + hash3(f, i, 2) * 7; balls.push([32 + Math.cos(a) * (28 - r) * 0.95, 33 + Math.sin(a) * (27 - r) * 0.85, r]); }
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const w = (noise3(x / 9, y / 9, f * 3) - 0.5) * 7 + (noise3(x / 4, y / 4, f * 5 + 2) - 0.5) * 2; let best = 0, nx = 0, ny = 0;
          balls.forEach(function (b) { const dx = x - b[0], dy = y - b[1], rr = b[2] + w, q = rr * rr - dx * dx - dy * dy; if (rr > 0 && q > best) { best = q; nx = dx / rr; ny = dy / rr; } });
          const deep = Math.sqrt(best); if (best <= 0 || (deep < 4.2 && ((x + y) & 1)) || (deep < 2.2 && (x & 1))) continue;       // שוליים מתפוררים
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), dith = (((x & 1) * 2 + (y & 1) * 3) % 4) / 4 - 0.375;
          const body = clamp(0.44 - ny * 0.22 - nx * 0.06 + nz * 0.1 + (noise3(x / 11, y / 11, f * 11) - 0.5) * 0.65, 0, 1), lv = clamp(body * 6 + dith, 0, 6) | 0;
          const rim = Math.round(clamp((-ny * 0.7 + (f & 1 ? nx : -nx) * 0.35 - 0.02) * (1.2 - nz) * 1.5 + dith * 0.25, 0, 1) * 3) / 3, hot = f < 2 ? [100, 150, 70] : [172, 104, 48];
          const under = Math.round(clamp((ny - 0.35) * 1.5 + dith * 0.2, 0, 1) * 2) / 2;       // אור מהבעירה שמתחת
          const base = [17 + lv * 9, 20 + lv * 10, 17 + lv * 8], at = (y * S + x) * 4;
          for (let i = 0; i < 3; i++) d[at + i] = lerp(lerp(base[i], hot[i], rim * 0.62), [120, 74, 30][i], under * 0.45);
          d[at + 3] = 255;
        }
        g.putImageData(img, 0, 0); K.TEX.things['VPUFF' + f] = dataOf(c);
      }
    }
    function puffStart() {
      puffTextures(); puffs = [];
      for (let i = 0; i < 32; i++) { const h = function (a) { return hash3(i, a, 17); }; puffs.push({ s: 0.1 + h(1) * 1.35, l: (h(2) - 0.5) * 7.6, z: -0.45 + h(3) * h(3) * 2.1, h: 0.6 + h(4) * 0.62, vs: 0.08 + h(5) * 0.1, vl: (h(6) - 0.5) * 0.11, vz: 0.015 + h(7) * 0.08, born: i < 21 ? 0 : (i - 21) * 0.5, spr: i & 3 }); }
    }
    function puffItems(items) {
      if (!puffs.length) return; const u = shotU(), f = floorSpot(), put3 = function (s, l, o) { o.x = FALL[0] + f.ux * s + f.uy * l; o.y = FALL[1] + f.uy * s - f.ux * l; items.push(o); };
      puffs.forEach(function (o) {
        const a = u - o.born; if (a <= 0) return;
        const s = Math.min(2.7, o.s + o.vs * a), size = o.h * (1 + a * 0.045) * (o.born ? clamp(0.3 + a * 0.5, 0, 1) : 1);
        put3(s, o.l + o.vl * a, { spr: K.TEX.things['VPUFF' + o.spr], h: size, lift: o.z + o.vz * a - size * 0.2, dull: true });
      });
      for (let i = 0; i < 54; i++) {                           // גצים שנסחפים לאט לפני העשן ומתוכו
        const h = function (a) { return hash3(i, a, 41); }, s = 0.8 + h(1) * 3.1 + u * (0.05 + h(2) * 0.09), l = (h(3) - 0.5) * 7 + Math.sin(u * (0.5 + h(4)) + i) * 0.12, z = (h(5) * 2.6 + u * (0.03 + h(6) * 0.09)) % 2.8;
        if (Math.sin(u * (2 + h(7) * 5) + i * 1.7) > -0.55) put3(s, l, { spr: K.TEX.things.PUFFA0, h: 0.012 + h(8) * 0.022, lift: z, full: true });
      }
    }
    function floorCam(u) {                                    // מהרצפה: מתקרבת לאט מאוד
      const x = FALL[0], y = FALL[1], f = floorSpot(), r = f.d + 2.45 - Math.min(u, CFG.CUE.smoke - CFG.CUE.floor) * 0.022;
      return aim(x + f.ux * r, y + f.uy * r, 0.56, x + f.uy * 0.9, y - f.ux * 0.9, 0.5);       // קצת מעל הרצפה, שרואים את מה שנח עליה
    }
    function cut(n, from) {
      st.shot = n; st.from = from;                           // רק המצלמה מתחלפת: מה שקורה באולם ממשיך מאיפה שהוא
    }
    /* זווית השלט: ההדף מביא אל הפינה אבנים, עיסה ופירורים. חלקם נמרחים על השלט, חלקם עוברים לידו ונוחתים בלבה */
    const PELT = [], PELTS = [[0.02, 0.72, 0.34, 'goo'], [0.1, 0.22, 0.6, 'stone'], [0.19, 0.55, 0.78, 'goo'], [0.3, 0.88, 0.22, 'crumb'], [0.41, 0.36, 0.3, 'goo'], [0.53, 0.12, 0.82, 'stone'], [0.66, 0.66, 0.52, 'goo'], [0.8, 0.3, 0.16, 'crumb'], [0.93, 0.82, 0.74, 'stone'], [1.06, 0.48, 0.42, 'goo'], [1.18, 0.2, 0.34, 'goo']];       // [מתי עף, איפה פוגע בשלט (רוחב, גובה), מה]
    function pelt(dt) {
      C.signTick(dt);
      if (st.name !== 'EXPLOSION' || SHOTS[st.shot] !== 'lava') { PELT.length = 0; return; }
      if (st.pelt === undefined) { st.pelt = 0; st.hits = 0; st.spray = 0; st.splash = 0; }
      st.pelt += dt; st.spray -= dt; st.splash -= dt;
      while (st.hits < PELTS.length && st.pelt >= PELTS[st.hits][0]) {
        const h = PELTS[st.hits], k = st.hits++, to = C.signSpot(h[1], h[2]), d = rand(1.3, 2.4), x = to[0] + 0.72 * d + rand(-0.4, 0.4), y = to[1] - 0.45 * d - rand(0.5, 1.3), z = to[2] + rand(0.1, 1.3), T = rand(0.22, 0.32);
        DB.push({ x: x, y: y, z: z, vx: (to[0] - x) / T, vy: (to[1] - y) / T, vz: (to[2] - z) / T + 3.5 * T, g: 7, t: T, spr: h[3] === 'stone' ? 'STONE' + (k & 3) : h[3] === 'goo' ? 'FGOOP' + (k & 1) : 'FCHUNK' + (k & 3), h: h[3] === 'stone' ? rand(0.11, 0.15) : rand(0.12, 0.17), free: true });
        PELT.push({ t: T, at: to, u: h[1], v: h[2], kind: h[3] });
      }
      while (st.spray <= 0 && st.pelt < 1.6) {                 // המטר שסביב: מכיוון הפיצוץ אל הפינה
        st.spray += 0.014;
        const x = rand(21.4, 25), y = rand(26.6, 29.4), z = rand(0.15, 2.5), v = rand(2.4, 6.4), pick = Math.random(), big = pick > 0.94;
        DB.push({ x: x, y: y, z: z, vx: -v * rand(0.15, 0.75), vy: v * rand(0.45, 1), vz: rand(-0.6, 2.6), g: 6, t: rand(0.7, 1.7), spr: big || pick < 0.45 ? 'FCHUNK' + ((Math.random() * 4) | 0) : pick < 0.68 ? 'FGOOP' + (Math.random() < 0.5 ? 0 : 1) : 'STONE' + ((Math.random() * 4) | 0), h: big ? rand(0.15, 0.22) : rand(0.04, 0.09), free: true });       // הגדולים: רק פירורים עם מרקם של פלאפל; אבן חלקה מקרוב נראית כמו גוש
        if (Math.random() < 0.22) bits(x, y, z, [255, 150, 40], 3, 3, 1.6, 0.03);
      }
      if (st.splash <= 0) { st.splash = rand(0.07, 0.17); const x = rand(21.4, 24.6), y = rand(31, 33.2); bits(x, y, 0.08, [255, 126, 24], 26, 1.1, 3, 0.05); bits(x, y, 0.08, [255, 220, 90], 10, 0.7, 3.4, 0.032); }       // מה שפספס נוחת בלבה
      for (let i = PELT.length - 1; i >= 0; i--) {
        const p = PELT[i]; p.t -= dt; if (p.t > 0) continue;
        PELT.splice(i, 1); C.signHit(p.u, p.v, p.kind);
        bits(p.at[0], p.at[1] - 0.08, p.at[2], p.kind === 'stone' ? [226, 214, 180] : p.kind === 'goo' ? [180, 220, 104] : [190, 140, 50], 18, 1.7, 1.5, 0.036);
        toss('FCHUNK', p.at[0], p.at[1] - 0.22, p.at[2], 2, 1.2, 1.3, 0.04, 0.09, 7, 1.4, { free: true, vy: -rand(0.5, 1.6) });
        sfx(p.kind === 'stone' ? 'barrel' : 'slop', 0.24, rand(0.9, 1.4)); quake(0.18);
      }
    }
    function gore(x, y, n) {                                  // דם ועיסה שמשפריצים לכל עבר
      for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(1.4, 6.4); DB.push({ x: x, y: y, z: rand(0.8, 3.6), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rand(0.8, 5.4), g: 7, t: rand(1.6, 4), spr: 'FGOOP' + (i % 4 ? 1 : 0), h: rand(0.09, 0.3) }); }
      bits(x, y, 2.2, [186, 22, 14], n * 2, 5, 4.8, 0.058);
      if (DB.length > 300) DB.splice(0, DB.length - 300);
    }
    function fallout(dt, t) {                                 // אחרי הבום: מדי פעם עוד כדור אש גדול ואיטי, עשן סמיך שמיתמר, ודם
      const x = FALL[0], y = FALL[1], low = st.shot >= FLOORSHOT, calm = clamp(1 - (t - 9) / 15, 0.22, 1), f = floorSpot();       // הפיצוץ דועך עם הזמן
      st.next = (st.next === undefined ? 1.4 : st.next) - dt;
      if (st.next <= 0) {
        st.next = rand(0.6, 0.95) * (t < 6 ? 0.85 : 1.35) / calm;
        const back = low ? rand(0.5, 2.1) : rand(-1.4, 1.8), side = rand(-2.2, 2.2);          // בזוויות הנמוכות: מאחורי המרכז, שלא יכסה את המצלמה
        fireball(x - f.ux * back + f.uy * side, y - f.uy * back - f.ux * side, rand(0.7, low ? 2.2 : 3.4), rand(2.3, 3.6) * (low ? 0.82 : 1) * (0.72 + 0.28 * calm), rand(1.8, 2.7), Math.random() < 0.5);
      }
      if (Math.random() < dt * 2.2 * calm) fume(x + rand(-1.8, 1.8), y + rand(-1.8, 1.8), rand(0, 0.9), rand(0.8, 1.5), rand(3.5, 6.5), Math.random() < 0.6);
      if (Math.random() < dt * 5 * calm) gore(x, y, 5);
    }
    const ZAPS = [0.7, 1.35, 2.26, 3.78, 4.68, 5.6, 7.82, 8.52, 10.46, 13.38, 13.98, 18, 22.88, 24.5, 29.22], ZAPLEN = 0.08;       // ברקים: זץ של שמונה מאיות, ונעלם. רובם על מכות של השיר
    function zaps(t) {
      while (st.zapN < ZAPS.length && t >= ZAPS[st.zapN]) { st.zapN++; st.zapT = t; st.zapSide = st.zapN & 1 ? 1 : -1; sfx('plasmahit', st.shot >= FLOORSHOT ? 0.18 : 0.4, rand(1.7, 2.4)); }
    }
    const zapping = function () { return st.name === 'EXPLOSION' && st.t - st.zapT < ZAPLEN; };
    const floorAt = function () { return CFG.CUE.floor - CFG.CUE.boom; };
    const steps = function (v, n) { return Math.round(clamp(v, 0, 1) * n) / n; };
    function maorShow(t) {
      const land = CFG.CUE.land - CFG.CUE.boom, m = maorSpot(), view = floorCam(0), away = Math.atan2(m.y - view.y, m.x - view.x), stay = away - 0.8;       // באלכסון: רואים קצת מהלחי, והוא מביט למקום אחר
      const fs = floorSpot(), RX = fs.uy, RY = -fs.ux;                                       // ימינה על המסך בזווית הרצפה
      const into = [m.x + RX * 2.7 - fs.ux * 0.9, m.y + RY * 2.7 - fs.uy * 0.9], touch = [m.x + RX * 0.55, m.y + RY * 0.55];       // מאיפה הוא נכנס לפריים, ואיפה הוא פוגע לפני שהוא מחליק
      if (t < land) {                                         // עף גבוה מעל הפיצוץ (בזווית הרצפה: מעל הפריים ומימינו), ואז יורד באלכסון ובבת אחת
        const D = CFG.BLAST.drop, high = land - D, k = clamp(t / high, 0, 1), from = [FALL[0] + 0.68, FALL[1] + 1.42, R * 2 * 0.57 * BIG], TOP = 3;
        const d = clamp((t - high) / D, 0, 1), h = 1 - Math.pow(1 - k, 1.7), run = Math.pow(d, 1.15), z = d > 0 ? TOP * (1 - Math.pow(d, 1.3)) : lerp(from[2], TOP, k) + 4 * 2 * k * (1 - k);
        maor = { x: d > 0 ? lerp(into[0], touch[0], run) : lerp(from[0], into[0], h), y: d > 0 ? lerp(into[1], touch[1], run) : lerp(from[1], into[1], h), z: z, face: stay + Math.pow(1 - k, 1.6) * 7.5, pose: 'air', sq: 1.03 + d * 0.07, wk: 0.98 - d * 0.05 };
        if (d > 0 && !st.whoosh) { st.whoosh = true; sfx('skullatk', 0.35, 1.5); }
        return;
      }
      const w = t - land, SKID = 0.38, slide = 1 - Math.pow(1 - clamp(w / SKID, 0, 1), 2), at2 = [lerp(touch[0], m.x, slide), lerp(touch[1], m.y, slide)];       // התנופה מהאלכסון: מחליק עוד קצת באותו כיוון ונעצר
      if (!st.landed2) { st.landed2 = true; st.skid = 0; quake(0.8); sfx('stomp', 1, 0.6); sfx('slam', 0.7, 0.8); toss('FGOOP0', touch[0], touch[1], 0.05, 16, 1.7, 1.3, 0.022, 0.05, 7, 0.8, { free: true }); toss('FCHUNK', touch[0], touch[1], 0.06, 9, 1.4, 1.7, 0.025, 0.065, 7, 1.1, { free: true }); st.wake = { x: touch[0], y: touch[1], r: 0.2, v: 3.1, max: 1.15, t: 0, hit: true, dmg: 0, ax: -RX, ay: -RY }; RINGS.push(st.wake); }
      if (st.wake) { st.wake.x = at2[0]; st.wake.y = at2[1]; }                      // ההדף זז איתו כשהוא מחליק
      while (w < SKID && st.skid < w) { st.skid += 0.035; for (let q = 0; q < 3; q++) toss(q ? 'FGOOP0' : 'FCHUNK', at2[0] + RX * 0.1, at2[1] + RY * 0.1, 0.03, 1, 0.1, 0.9, 0.018, 0.045, 7, 0.55, { free: true, vx: RX * rand(0.4, 1.9) + rand(-0.5, 0.5), vy: RY * rand(0.4, 1.9) + rand(-0.5, 0.5) }); }       // פירורים ורסק שנזרקים מאחוריו (בלי עשן עגול: מקרוב הוא נראה כמו בועות)
      if (!st.rose && w > 1.9) { st.rose = true; sfx('strain', 0.35, 0.8); }
      const air = steps(0.5 - 0.5 * Math.cos(w * 3.4), 3);   // נשימה
      let spec;
      if (w < 1.8) spec = { from: 'crouch', breath: air };
      else if (w < 2.65) spec = { from: 'crouch', to: 'half', k: steps(ease((w - 1.8) / 0.85), 7) };
      else if (w < 3.5) spec = { from: 'half', to: 'ready', k: steps(ease((w - 2.65) / 0.85), 7) };
      else spec = { from: 'ready', breath: air, head: -0.6 * steps(ease((w - 3.7) / 1.1), 6) };       // ואז מפנה את הראש, לאט
      const punch = Math.max(0, 1 - w / 0.28);
      maor = { x: at2[0], y: at2[1], z: 0, face: stay, pose: 'stand', spec: spec, sq: 1 - punch * 0.13, wk: 1 + punch * 0.18 };
    }
    const frames = {};
    function maorFrame(spec, rot) {                           // תנוחות ביניים מצוירות כשצריך, ונשמרות
      const key = [spec.from, spec.to || '', spec.k || 0, spec.breath || 0, spec.head || 0, rot].join('|');
      return frames[key] || (frames[key] = Object.assign(dataOf(window.MAOR_MODEL.frame(spec, rot, faces)), { key: key }));       // בלי data הציור לא מצויר בעולם
    }
    function maorSpot() { const f = floorSpot(), d = 3.5, side = -0.25; return { x: FALL[0] + f.ux * d + f.uy * side, y: FALL[1] + f.uy * d - f.ux * side }; }       // רחוק מהמצלמה, קרוב לפיצוץ
    function dropKnife(age) {                                 // משחררים אותה ליד המצלמה של זווית הרצפה (גם אם דילגו על הזווית: כבר שוכבת)
      if (knife) return; blade();
      const c = floorCam(0), p = knifeSpot(c); knife = { x: p.x, y: p.y, yaw: c.a + Math.PI / 2 + 0.3, age: age === undefined ? 9 : age };
    }
    function knifeSpot(c) { const d = 1.9, s = 0.46; return { x: c.x + Math.cos(c.a) * d - Math.sin(c.a) * s, y: c.y + Math.sin(c.a) * d + Math.cos(c.a) * s }; }
    function project(x, y, z) { const c = camera(); if (!c) return null; const dx = x - c.x, dy = y - c.y, depth = dx * Math.cos(c.a) + dy * Math.sin(c.a); if (depth < 0.35) return null; const side = -dx * Math.sin(c.a) + dy * Math.cos(c.a); return { x: E.W / 2 * (1 + side / (E.PLANE * depth)), y: c.hz - (z - c.z) * E.SCALE / depth, d: depth }; }
    const BLOOD = ['#3c0604', '#8e120a', '#cc2c16', '#5c0a06'];
    function finish() {
      if (st.name !== 'VICTORY' || st.t < 2) return;
      go('DONE'); endScreen();
    }
    function squeezed() { sfx('keenpain', 1, 0.55); sfx('roardie', 0.6, 0.5); }
    function push(v) { st.push = Math.min(1, (st.push || 0) + v); }       // השחקן משתתף: הפעולה נראית ונשמעת חזקה יותר, והזמן לא משתנה
    function run() { if (st.go) return; st.go = true; E.note('', 0.01); sfx('liftstart', 0.8, 1.5); sfx('strain', 0.9, 1.25); }

    /* ---------- מה שהמנוע שואל ---------- */
    function update(dt) {
      if (veil) {
        if (veil.hold > 0) { flying(); veil.hold -= dt; return; }       // מחזיקים את הסצנה, ובינתיים מכינים את מה שעף באוויר
        veil.t += dt; if (veil.t >= 1.6) veil = null;
      }
      dt = songTick(dt);                                      // בסצנת הסוף השעון הוא של השיר
      clock += dt; st.t += dt; shardTick(dt); knifeTick(dt); lampTick(dt); noteT = Math.max(0, noteT - dt); white = Math.max(0, white - dt * 1.7); settle(dt);
      if (camsDue) { camsDue = false; C.shoot(); }
      for (let i = later.length - 1; i >= 0; i--) { later[i].t -= dt; if (later[i].t <= 0) { const f = later[i].fn; later.splice(i, 1); f(); } }
      if (st.name !== 'VICTORY') dark = Math.max(0, dark - dt * 0.3);
      const slow = worldRate();
      B.hurtT = Math.max(0, B.hurtT - dt);
      B.pool = Math.min(CFG.burst, B.pool + CFG.dps[phaseNo()] * dt);
      boil(dt * slow); hazards(dt * slow); ambient(dt * slow); pelt(dt * slow);
      if (Math.random() < dt * 14 * slow) { const lv = CH.LAVA, list = E.particles(); if (list.length < 560) list.push({ x: rand(lv.x0 + 0.2, lv.x1 - 0.2), y: rand(lv.y0 + 0.2, lv.y1 - 0.2), z: 0.05, t: rand(0.7, 1.9), c: Math.random() < 0.7 ? [255, 140, 30] : [255, 214, 90], vx: rand(-0.2, 0.2) || 0.1, vy: rand(-0.2, 0.2), vz: rand(0.35, 1.3), sz: rand(0.018, 0.034) }); }       // גיצים מהלבה
      if (spent && spent.z > 0) { spent.vz -= 7 * dt * slow; spent.z = Math.max(0, spent.z + spent.vz * dt * slow); if (!spent.z) { sfx('metal', 0.5, 0.7); sfx('slop', 0.5, 0.6); dust(spent.x, spent.y, 6, 0.6); } }
      smoke.forEach(function (s) { s.d += s.v * dt; s.v *= Math.max(0, 1 - dt * 0.8); s.r += s.grow * dt; s.up += s.rise * dt; if (st.name === 'EXPLOSION') s.a -= dt * 0.85; if (st.name === 'RETURN_TO_FPS' || st.name === 'BACK_TO_LIFT') s.a -= dt * rand(0.17, 0.3); else if (st.name === 'VICTORY' || st.name === 'DONE') s.a -= dt; });
      frags.forEach(function (f) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 190 * dt; f.rot += f.vr * dt; f.s *= 1 + dt * 0.35; });
      frags = frags.filter(function (f) { return f.x > -60 && f.x < 380 && f.y < 230; });
      smoke = smoke.filter(function (s) { return s.a > 0.02; });
      E.pickups().forEach(function (p) { if (!p.taken || !p.every) return; p.back += dt; if (p.back >= p.every) { p.back = 0; p.taken = false; if (dist(p.x, p.y) < 12) K.fx(p.x, p.y, 0.3, ['TFOGA0', 'TFOGB0', 'TFOGC0'], 0.4, 0.8, true); } });
      JET.length = 0;
      STATES[st.name].update(dt);
      PORTS.forEach(function (o) { C.portal(o.i, o.open && !o.dead && o.left > 0, clock); });
      const fin = finaleScreens(); if (fin) C.screens(fin, clock);
      C.feed(performance.now() / 1000, clock); if (C.S.screens === 'cams') C.screens('cams', clock);
      if (BE) { BE.x = B.x; BE.y = B.y; }
      if (!B.gone && !cam && st.name !== 'ELEVATOR') { B.crumbT -= dt; if (B.crumbT <= 0) { B.crumbT = rand(0.35, 1.1); chunk(B.x, B.y, B.z + rand(0.2, 1.2), 0.9, 0.8, 1); } }
    }
    function bossHit(e, dmg, dx, dy) {
      const n = st.name;
      if (n === 'PHASE_1' || n === 'PHASE_2') {
        if (B.act === 'destab') return;
        const ph = n === 'PHASE_1' ? 0 : 1, got = Math.min(dmg * CFG.resist[ph], B.pool); B.pool -= got; e.hp -= got; B.hurtT = 0.07; bits(B.x - dx * BR, B.y - dy * BR, B.z + rand(0.4, 1.3) * FIGHT, CRUST, 3, 1, 1.2); if (dmg > 45) chunk(B.x - dx * BR, B.y - dy * BR, B.z + 0.9 * FIGHT, 2, 2, 2);
        if (Math.random() < 0.04) sfx('monpain', 0.45, rand(0.6, 0.8));
        if (n === 'PHASE_1' && hpf() <= CFG.phase2At + 0.0005) { e.hp = CFG.hp * CFG.phase2At; clearAttacks(); B.act = 'destab'; B.t = 0; sfx('roar', 1, 0.5); K.alarm(2.4); }
        else if (n === 'PHASE_2' && hpf() <= CFG.glassAt + 0.0005) { e.hp = CFG.hp * CFG.glassAt; go('GLASS_DESTRUCTION'); }
      } else if (n === 'BREACH' || n === 'CLIMB') {
        bits(B.x - dx * BR, B.y - dy * BR, B.z + 1.4, [220, 255, 170], 2, 1, 1, 0.03);
        if (noteT <= 0) { noteT = 6; tip('boss.ui.hard'); sfx('tink', 0.5, 0.8); }
      }
    }
    const facing = function (x, y, slack) { const p = P(); return Math.abs(angDiff(Math.atan2(y - p.y, x - p.x), p.a)) < slack; };
    function target() { return null; }                        // בלי הנחיות בכתב בסצנות: כשהלחיצה עוזרת רואים את המקש עצמו (keycap)
    const hint = function () { return ''; };
    function press() {                                        // לחיצה אחת על E (או לחיצת עכבר) ברצף האוטומטי
      const n = st.name; keyAt = clock;
      if (n === 'SQUEEZE_BOTTLE_LIFT') { if (!lift || lift.up) return; push(0.4); lift.kick = 1; quake(0.3 + lift.p * 0.3); sfx('creak', 0.45 + lift.p * 0.4, 0.9 + lift.p); }
      else if (n === 'PLANK_SQUEEZE') { if (!st.go || st.k >= 1) return; push(0.4); st.kick = 1; quake(0.5); sfx('slop', 0.5, rand(0.9, 1.3)); }
      else if (n === 'RUNUP') { if (!st.go && st.t > 0.35) { push(0.4); quake(0.4); sfx('oof', 0.6, 1.2); } }        // אוספים כוח. הריצה עצמה יוצאת על ה-NOW
    }
    function act() {                                          // true: זו סצנה שהלחיצה עוזרת בה
      if (['SQUEEZE_BOTTLE_LIFT', 'PLANK_SQUEEZE', 'RUNUP'].indexOf(st.name) < 0) return false;
      press(); return true;
    }
    function use() { act(); }
    const SCREENVIEW = { CONSOLE: 1, DOCUMENT: 1, AFTER_READ: 1 };           // מול המסכים והדפים התמונה כמעט עומדת, כדי שלא צריך לתקן עם העכבר
    function turn(d) { const s = STATES[st.name]; if (!s.locked || s.third) return; const lim = SCREENVIEW[st.name] ? 0.07 : 0.4; look = clamp(look + d * (SCREENVIEW[st.name] ? 0.3 : 1), -lim, lim); lookIdle = 0; }       // להסיט את הראש בסצנה: רק קצת לצדדים, ומיד חוזרים למרכז
    function settle(dt) { lookIdle += dt; if (lookIdle > 0.35) look *= Math.exp(-dt * 2.4); if (Math.abs(look) < 0.003) look = 0; }
    /* דילוג בקרדיטים: השיר ממשיך מאיפה שהוא (בלי לקפוץ ובלי להתחיל מחדש). נשאר הלוגו, והתפריט עולה מתחתיו */
    const SKIPFROM = 3;                                       // מתי המקש מופיע ואפשר לדלג, בשניות מתחילת הקרדיטים
    function skipCredits() { if (st.t <= SKIPFROM || st.skipAt !== undefined) return; st.skipAt = st.t; keyAt = clock; }
    function endMenu() {
      const left = Math.max(2, CFG.CUE.over - songNow()), tail = Math.min(left, CFG.CUE.over - CFG.CUE.fade);
      checkpoint = false;
      if (SONG.node && SONG.ctx) { const g = SONG.gain.gain, now = SONG.ctx.currentTime, v = g.value; g.cancelScheduledValues(now); g.setValueAtTime(v, now); g.setValueAtTime(v, now + left - tail); g.linearRampToValueAtTime(0, now + left); SONG.node.stop(now + left + 0.05); }       // התפריט עוצר את המשחק, אבל השיר ממשיך לבד עד סופו ודועך שם
      go('DONE'); ending = performance.now(); document.body.classList.add('boss-end'); endScreen();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();       // רווח שעדיין לחוץ לא ילחץ על כפתור בתפריט
    }
    function endScreen() { const S = E.S(); E.openMenu('dead', T('boss.name'), 'BOSS DEFEATED', [['זמן', E.fmtTime(S.time)], ['ניקוד', S.score]]); }
    function key(e) {                                         // true: המקש טופל כאן
      if (st.name === 'VICTORY') { if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) finish(); return e.code !== 'Escape'; }
      if (st.name === 'CREDITS') { if (!e.repeat && PRESSKEYS[e.code]) skipCredits(); return e.code !== 'Escape'; }
      const s = STATES[st.name];
      if (s.locked && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { turn(e.code === 'ArrowLeft' ? -0.09 : 0.09); return true; }
      if (PRESSKEYS[e.code]) {
        keyHeld = true;
        if (!e.repeat && act()) return true;
        if (s.locked) return true;
      }
      return false;
    }
    function fire() {                                         // true: לא יורים עכשיו
      if (st.name === 'VICTORY') { finish(); return true; }
      if (st.name === 'CREDITS') { skipCredits(); return true; }
      if (act()) return true;
      return !!(STATES[st.name].locked || STATES[st.name].noWeapon);
    }

    /* ---------- ציור ---------- */
    function sprites(items, view) {
      if (!B) return;
      if (!B.gone && !B.sunk && drawBall(view)) {
        const sx = R * B.sx * B.swell, sy = R * B.sy * B.swell;
        items.push({ x: B.x, y: B.y, spr: ballSpr(), h: sy * 2 * PAD, wk: B.sx / B.sy, lift: B.z - (PAD - 1) * sy, full: true });
        const flame = B.burn > 0.5 && B.coat < 0.35 && K.TEX.things['FIRE' + 'ABCDEFGH'[Math.floor(clock * 15) % 8] + '0'];
        if (flame) { const dx = view.x - B.x, dy = view.y - B.y, d = Math.hypot(dx, dy) || 1; items.push({ x: B.x - dx / d * 0.1, y: B.y - dy / d * 0.1, spr: flame, h: sy * 1.15, lift: B.z + sy * 1.72, full: true }); [-1, 1].forEach(function (s) { items.push({ x: B.x - dy / d * s * sx * 0.82, y: B.y + dx / d * s * sx * 0.82, spr: flame, h: sy * 0.72, lift: B.z + sy * 1.05, full: true }); }); }
        if (B.weak && weakSpr && st.name !== 'CINEMATIC_FALL' && st.name !== 'KNIFE_IMPACT') { const dx = view.x - B.x, dy = view.y - B.y, d = Math.hypot(dx, dy) || 1, s = 0.5 + Math.sin(clock * 7) * 0.08; items.push({ x: B.x + dx / d * sx * 0.55, y: B.y + dy / d * sx * 0.55, spr: weakSpr, h: s, lift: B.z + sy * 1.75 - s / 2, full: true }); }
      }
      if (!carried && !spent && K.TEX.things.BOTTLE0) {
        const l = lift && st.name === 'SQUEEZE_BOTTLE_LIFT' ? lift : null, k = l ? l.p : 0, away = l && l.up ? ease(l.up / 0.32) : 0;       // כשהוא משתחרר הוא נמשך למעלה אל מחוץ לתמונה, ומשם הוא כבר זה שבידיים
        if (away < 1) items.push({ x: BOTTLE[0], y: BOTTLE[1], spr: K.TEX.things.BOTTLE0, h: 2.9, lift: H - 0.01 + away * 3.4 + (l ? k * 0.18 + l.kick * 0.06 + Math.sin(clock * 50) * 0.012 * l.kick : 0), wk: l ? 1 + Math.sin(clock * 37) * 0.03 * l.kick : 1 });
      }
      if (spent && K.TEX.things.BOTTLE1) items.push({ x: spent.x, y: spent.y, spr: K.TEX.things.BOTTLE1, h: 1.2, lift: spent.z - 0.26 });
      const quiet = hushed();
      if (!quiet) fires().forEach(function (f, i) { const s = K.TEX.things['FIRE' + 'ABCDEFGH'[Math.floor(clock * 13 + i * 3) % 8] + '0'], near = view ? clamp((Math.hypot(f.x - view.x, f.y - view.y) - 0.7) / 1.8, 0, 1) : 1; if (s && near > 0.12) items.push({ x: f.x, y: f.y, spr: s, h: f.h * near * (0.94 + 0.08 * Math.sin(clock * 9 + i)), lift: -0.04, full: true }); });       // להבה שעומדים לידה מתכווצת, שלא תכסה את כל המסך
      if (MESS) MESS.pieces.forEach(function (o) { const s = K.TEX.things[o.spr]; if (s && !(view && Math.hypot(o.x - view.x, o.y - view.y) < 0.9)) items.push({ x: o.x, y: o.y, spr: s, h: o.h, lift: -0.015, keep: true }); });
      DB.forEach(function (o) { if (view && o.h < 0.5 && Math.hypot(o.x - view.x, o.y - view.y) < 0.45) return; if (st.name === 'EXPLOSION' && view && Math.hypot(o.x - view.x, o.y - view.y) < 1.9) return; if ((o.anim || o.once || o.spr.charAt(0) === 'S' || o.spr.charAt(0) === 'L') && view && Math.hypot(o.x - view.x, o.y - view.y) < 1.1) return;       // מה שעף ממש אל העין נעלם לפני שהוא מכסה הכול
        const s = o.anim ? o.anim[((Math.floor(clock * o.rate) + o.n) % 4 + 4) % 4] : K.TEX.things[o.spr]; const flat = !o.anim && o.z < 0.03 && (o.spr.indexOf('FGOOP') === 0 || o.spr.indexOf('FCHUNK') === 0);       // מה שנחת על הרצפה נמרח עליה, ולא עומד כמו בובה קטנה
        if (s) items.push({ x: o.x, y: o.y, spr: s, h: o.anim ? s.h * 0.0142 : flat ? o.h * 0.5 : o.h, wk: flat ? 2 : undefined, lift: o.z, full: o.full, dull: o.spr.charAt(1) === 'S' && o.spr.charAt(0) === 'B' }); });
      JET.forEach(function (o) { const s = K.TEX.things.FGOOP0; if (s) items.push({ x: o.x, y: o.y, spr: s, h: o.h, lift: o.z - o.h / 2 }); });
      FUMES.forEach(function (o) { const s = K.TEX.things[o.spr], h = o.h * Math.min(1, o.t * 0.8); if (!s || (view && Math.hypot(o.x - view.x, o.y - view.y) < 1 + h * 0.85)) return; items.push({ x: o.x, y: o.y, spr: s, h: h, lift: o.z - h / 2, dull: true }); });       // עשן שקרוב למצלמה נעלם, שלא יכסה את הכול
      DROPS.forEach(function (o) { const s = K.TEX.things.FALAF0; if (s && o.t < 0.72) items.push({ x: o.x, y: o.y, spr: s, h: 0.32, lift: o.z }); });
      if (!quiet) BURNS.forEach(function (o) { const s = K.TEX.things['FIRE' + 'ABCDEFGH'[Math.floor(clock * 14 + o.n) % 8] + '0']; const near = view ? clamp((Math.hypot(o.x - view.x, o.y - view.y) - 0.45) / 1.4, 0, 1) : 1; if (s && near > 0.12) items.push({ x: o.x, y: o.y, spr: s, h: 0.62 * near * clamp(o.t * 1.6, 0.25, 1), lift: -0.03, full: true }); });
      if (st.name === 'EXPLOSION') puffItems(items);
      if (maor) {
        const set = maorSprites(), M = window.MAOR_MODEL, sq = maor.sq || 1;
        if (set) { const ang = Math.atan2(maor.y - view.y, maor.x - view.x), r = Math.floor((-(ang - maor.face) + Math.PI * 9 / 8) / (Math.PI / 4)), rot = ((r % 8) + 8) % 8 + 1; const own = maor.spec ? maorFrame(maor.spec, rot) : null; const k = sq * (maor.k || 1), fresh = window.DOOM_MAOR && window.DOOM_MAOR.pick({ state: st.name, maor: maor, view: view, t: st.t, song: songNow(), cue: CFG.CUE, shot: st.shot }); if (fresh) items.push({ x: maor.x, y: maor.y, spr: st.name === 'EXPLOSION' ? backlit(fresh.key, fresh.canvas) : pixels(fresh), h: fresh.h * sq, wk: (maor.wk || 1) / sq, lift: fresh.lift, full: !maor.shade, edge: maor.shade ? EDGE : undefined, aura: st.name === 'EXPLOSION' ? clock : undefined }); else if (!(window.DOOM_MAOR && window.DOOM_MAOR.on)) items.push({ x: maor.x, y: maor.y, spr: st.name === 'EXPLOSION' ? (own ? backlit(own.key, own.canvas) : backlit(maor.pose + rot, set[maor.pose][rot].canvas)) : own || set[maor.pose][rot], h: M.H * M.PX * k, wk: (maor.wk || 1) / sq, lift: maor.z - M.PX * k, full: !maor.shade, edge: maor.shade ? EDGE : undefined }); }
      }
    }
    const quads = function (view) { const out = []; knifeQuads(out); if (MESS) Array.prototype.push.apply(out, MESS.quads); const all = C.quads(out, view); shardQuads(all, view); return all; };       // השברים אחרונים: השקופים מתערבבים עם מה שכבר צויר
    const hushed = function () { return (st.name === 'EXPLOSION' && st.shot >= FLOORSHOT) || st.name === 'RETURN_TO_FPS' || st.name === 'CREDITS' || st.name === 'BACK_TO_LIFT' || st.name === 'LIFT_OUT' || st.name === 'VICTORY' || st.name === 'DONE'; };       // ההדף כיבה את אש האולם
    /* כמה האולם עצמו מואר: a אור הסביבה (והרביעי: כמה המסכים והפסים נשארים), p כמה המנורות של המבנה. הקרב מאיר, לא החדר */
    const LAMP = { hush: { a: [0.2, 0.21, 0.31, 0.5], p: 0.22 }, full: { a: [0.66, 0.68, 0.8, 1], p: 1 }, fight: { a: [0.38, 0.39, 0.5, 0.72], p: 0.55 }, jump: { a: [0.22, 0.23, 0.33, 0.45], p: 0.25 }, blast: { a: [0.1, 0.11, 0.15, 0.28], p: 0 } };
    let lamp = { a: LAMP.full.a.slice(), p: 1 };
    const FINALE = { FINAL_JUMP: 1, CINEMATIC_ORBIT: 1, CINEMATIC_FALL: 1, KNIFE_IMPACT: 1, STAB_FREEZE: 1 };
    function lampTick(dt) {
      const n = st.name, hush = calm() || (n === 'ELEVATOR' && st.stopped), q = ease((songNow() - 16) / 34);       // כשהמעלית נעצרת האולם כמעט חשוך, ומתבהר ככל שהוא מתעורר
      const want = hush ? { a: LAMP.hush.a.map(function (v, i) { return lerp(v, LAMP.fight.a[i], q); }), p: lerp(LAMP.hush.p, LAMP.fight.p, q) } : n === 'ELEVATOR' || n === 'LIFT_OUT' ? LAMP.full : n === 'EXPLOSION' || (n === 'RETURN_TO_FPS' && st.t < 1.5) ? LAMP.blast : FINALE[n] ? LAMP.jump : LAMP.fight;
      const k = Math.min(1, dt * (hush ? 2.5 : n === 'EXPLOSION' ? 5 : n === 'RETURN_TO_FPS' ? 0.5 : 0.9));
      for (let i = 0; i < 4; i++) lamp.a[i] += (want.a[i] - lamp.a[i]) * k;
      lamp.p += (want.p - lamp.p) * k; C.S.lamps = lamp.a[3];
    }
    /* בשיר הסוף האולם כולו עובד עם המסכים: האור שלו צבוע בצבע שלהם, בכל שורה חדשה מכת הבהוב, וב-NOW הוא נדלק וכבה איתם. "עדינים" בהגדרות: בלי הבהוב וחלש בהרבה */
    const PUNCH = { SQUEEZE_BOTTLE_LIFT: 0.55, PLANK_WALK: 0.6, PLANK_SQUEEZE: 0.7, STEP_BACK: 0.9, RUNUP: 1 };       // רק עד הזינוק. משם (הילוך איטי וזוויות) האולם שקט ורק המסכים עצמם מהבהבים
    const AIRBORNE = { FINAL_JUMP: 1, CINEMATIC_ORBIT: 1, CINEMATIC_FALL: 1, KNIFE_IMPACT: 1, STAB_FREEZE: 1 }, calmGlow = [0.7, 0.3, 0.25];
    let show = null, showLine = -1, showHit = -9, showBeat = -9, showAvg = 0.5; const mixed = [0, 0, 0, 0];
    function hallShow(scr) {
      if (finaleScreens() !== 'words' || !PUNCH[st.name]) { show = null; showLine = -1; return; }
      if (scr.line !== showLine) { showLine = scr.line; showHit = clock; }
      const soft = !!E.SET.softFlash, t = scr.tint, top = Math.max(t[0], t[1], t[2], 120), now = scr.mode === 'now', age = clock - showHit, hit = clamp(1 - age / 0.5, 0, 1);
      const level = songLevel(songNow()); if (level > showAvg + 0.07 && clock - showBeat > 0.2) showBeat = clock; showAvg += (level - showAvg) * 0.08;       // מכה בשיר: האולם קופץ איתה
      const kick = clamp(1 - (clock - showBeat) / 0.17, 0, 1);
      const on = !soft && (now ? t[0] > 128 : (hit > 0 && Math.floor(age / 0.075) % 2 === 0) || kick > 0.55), punch = PUNCH[st.name] * (soft ? 0.35 : 1);
      show = { col: [t[0] / top, t[1] / top, t[2] / top], on: on, k: punch * (0.35 + level * 0.65 + hit * 0.6 + kick * 0.4 + (on ? 0.8 : 0)), wash: punch * (soft ? hit * 0.1 : on ? (now ? 0.2 : 0.05 + 0.13 * Math.max(hit, kick * 0.7)) : 0) };
    }
    const mood = function () {
      if (!show) return lamp.a;
      for (let i = 0; i < 3; i++) mixed[i] = lamp.a[i] * (show.on ? 1 : 0.82) + show.col[i] * show.k * 0.4;       // בין ההבזקים האולם נופל לחושך, כדי שההבזק יורגש
      mixed[3] = Math.min(1.25, lamp.a[3] + show.k * 0.5); return mixed;
    };
    function showLights(add) {
      const c = show.col, k = show.k;
      add(24, 24, 8.5, 17, c[0] * k, c[1] * k, c[2] * k);
      for (let i = 0; i < 6; i++) { const p = CH.pol(i * 60 + 20, 10.6), q = k * (show.on ? 1.35 : 0.45); add(p[0], p[1], i & 1 ? 3.2 : 8.4, 7, c[0] * q, c[1] * q, c[2] * q); }       // וגם הקירות מסביב
      for (let i = 0; i < 4; i++) { const p = CH.pol(clock * (i & 1 ? -95 : 70) + i * 90, 8.2), red = i & 1, q = k * (show.on === !red ? 1.5 : 0.7); add(p[0], p[1], i & 1 ? 5.5 : 11.8, 6.5, (red ? 1.7 : c[0] * 1.5) * q, (red ? 0.16 : c[1] * 1.5) * q, (red ? 0.1 : c[2] * 1.5) * q); }       // זרקורים שמסתובבים באולם, לבן ואדום
      C.S.lamps = Math.min(1.5, lamp.a[3] * (show.on ? 2.3 : 0.7) + k * 0.25);
    }
    const fxPower = function () { return st.name === 'EXPLOSION' ? 0.28 : st.name === 'RETURN_TO_FPS' ? 0.45 : 1; };       // כדורי האש עצמם זוהרים; האור שהם זורקים מרוסן, שלא יהיה יום
    function blastLight(add, now, power) {                    // האור של הפיצוץ: מהבהב ירוק וכתום מנקודה אחת
      const f = power * (0.82 + 0.18 * Math.sin(now * 37) + (Math.random() < 0.12 ? 0.4 : 0)), x = FALL[0], y = FALL[1];
      add(x, y, 2.6, 9.5, 0.55 * f, 1.15 * f, 0.32 * f); add(x, y, 0.8, 6.8, 1.15 * f, 0.62 * f, 0.14 * f);
      if (zapping()) { const m = maorSpot(), side = st.zapSide, ux = m.x - x, uy = m.y - y, l = Math.hypot(ux, uy) || 1; add(x + uy / l * side * 3.2, y - ux / l * side * 3.2, 2.2, 11, 2.2, 4.2, 2.6); }
    }
    function lights(add, now, scr) {                          // האור של הקרב: המבנה, ואז הכדור, הגלים, הגשם, הבקבוק וההבזקים הגדולים
      const p = lamp.p; if (p > 0.02) C.lights(function (x, y, z, r, cr, cg, cb) { add(x, y, z, r, cr * p, cg * p, cb * p); }, now, scr);
      if (!B) return;
      hallShow(scr); if (show) showLights(add);
      if (finaleScreens()) {                                  // המסכים הגבוהים מאירים את האולם, גם כשהמנורות כבויות
        const t = scr.tint, m = Math.max(255, (t[0] + t[1] + t[2]) / 1.7), col = [t[0] / m, t[1] / m, t[2] / m], err = finaleScreens() === 'error';
        for (let i = 0; i < 3; i++) calmGlow[i] += (col[i] - calmGlow[i]) * 0.03;
        if (!err && AIRBORNE[st.name]) C.glowHigh(add, calmGlow, 0.5);          // באוויר: אור יציב ורך, שלא יהבהב על הכול
        else C.glowHigh(add, col, err ? 0.25 + scr.power * 1.6 : show ? (0.3 + scr.power * 2.1) * (1 + show.k) : 0.2 + scr.power * 1.5);
      }
      if (st.name === 'RETURN_TO_FPS' && st.t < 6) blastLight(add, now, 0.5 * (1 - st.t / 6));
      if (st.name === 'INTRO' && songNow() >= TOUR[2][0] && songNow() < TOUR[3][0]) { [[134, 10.3, 3.4, 0.75, 1.9, 1.05], [112, 10.4, 6.0, 2.0, 1.15, 0.45], [96, 10.2, 8.6, 0.65, 1.6, 1.25], [122, 9.6, 1.2, 1.5, 0.7, 0.2]].forEach(function (l) { const q = CH.pol(l[0], l[1]); add(q[0], q[1], l[2], 5.4, l[3], l[4], l[5]); }); }       // השוט שמטפס על המדרגות: בלי זה לא רואים אותן
      if (st.name === 'INTRO' && songNow() >= TOUR[7][0] && songNow() < TOUR[8][0]) add(MAORAT[0] + 0.7, MAORAT[1] + 0.2, 1.4, 3.6, 1.5, 1.75, 1.4);       // מאחורי הבוס: שיראו את מאור הקטן ליד המעלית
      if (calm() && songNow() >= TOUR[TOUR.length - 1][0] && songNow() < 50) add(CH.GLASSX + 1.4, CY, H + 1.9, 5, 0.45, 1.0, 0.65);       // כשהמבט עולה אל החלון: אור חלש מאחורי הזגוגית, שיימשך אליו העין
      if ((st.name === 'INTRO' || st.name === 'READY') && maor) { add(maor.x + 0.85, maor.y + 0.35, 0.75, 2.3, 0.45, 0.95, 0.5); add(maor.x - 0.9, maor.y - 0.4, 1.1, 2.3, 1.0, 0.62, 0.3); }       // מאור: ירוק ממנו מלפנים, חם מאחור
      if (!hushed()) BURNS.forEach(function (o, i) { if (i % 4 === 0) add(o.x, o.y, 0.35, 1.8, 0.7, 0.28, 0.04); });
      const blaze = B && B.burn > 0.5 ? 0.42 : 1;           // כשכל האולם בוער כל להבה מאירה פחות, אחרת הכול נשטף בכתום ולא רואים כלום
      if (!hushed()) fires().forEach(function (f, i) { const v = (0.85 + 0.2 * Math.sin(now * 13 + i * 2.1) + 0.12 * Math.sin(now * 31 + i)) * f.h * blaze; add(f.x, f.y, 0.6, 2.7 + f.h, 1.35 * v, 0.6 * v, 0.1 * v); });
      if (!B.gone) {
        const k = clamp((B.level - 0.1) * 1.4, 0, 1), g = B.coat > 0.4 ? Math.min(B.glow, 0.55) : B.glow, s = (0.7 + 0.85 * g) * (0.9 + 0.1 * Math.sin(now * (4 + B.level * 7)));       // מכוסה בטחינה: האור שלו חנוק
        const c = B.coat > 0.4 ? [0.36, 0.64, 0.26] : B.burn > 0.5 ? [0.95, 0.42, 0.1] : [lerp(1.35, 0.55, k), lerp(0.75, 1.75, k), lerp(0.22, 0.4, k)];
        const lampSwell = SWELL[st.name] ? B.swell : Math.min(B.swell, 1.25);        // גם כשהוא גדול האולם נשאר חשוך. רק בסוף האור שלו גדל איתו
        add(B.x, B.y, B.z + R * B.swell * 0.9, (5.4 + g * 1.8) * lampSwell, c[0] * s, c[1] * s, c[2] * s);
        add(B.x - 1.4, B.y + 0.6, B.z + R * B.swell * 1.6, 3.6 * lampSwell, 1.3 * s, 0.22 * s, 0.1 * s);       // והאדום של הבקעים
        if (B.hurtT > 0) add(B.x, B.y, B.z + R * B.swell, 4.6, 1.6, 1.4, 1);
        if (B.weak) add(B.x, B.y, B.z + R * B.swell * 2.1, 4.8, 1.9, 1.7, 0.55);
      }
      RINGS.forEach(function (r) { if (r.t < 0) return; const f = Math.max(0, 1 - r.r / r.max) * 1.5; for (let i = 0; i < 8; i++) { const a = i * 0.785; const q = f * fxPower(); add(r.x + Math.cos(a) * r.r, r.y + Math.sin(a) * r.r, 0.25, 2, 0.35 * q, 1.5 * q, 0.4 * q); } });
      DROPS.forEach(function (o, i) { if (i < 14 && o.t < 0.72) add(o.x, o.y, o.z, 2.2, 1.2, 1.35, 0.3); });
      if (!carried && !spent) add(BOTTLE[0] - 0.5, BOTTLE[1], H + 1.1, 3.2, 0.4, 0.95, 0.25);
      if (st.name === 'WINDOW_BREAK' && st.broke) { const f = Math.max(0, 1 - (st.t - st.brokeAt) / 1.5); add(CH.GLASSX - 1.6, CY + 1.6, H + 1.9, 13, 0.85 * f, 1.15 * f, 1.5 * f); }
      if (st.name === 'GLASS_DESTRUCTION' && st.slam) { const f = Math.max(0, 1 - (st.t - st.slam) / 0.95); add(B.x - 0.8, B.y + 1.2, 1.4, 17, 1.2 * f, 2.1 * f, 0.8 * f); }
      if ((st.name === 'CINEMATIC_ORBIT' || st.name === 'CINEMATIC_FALL') && maor) { const a = cam ? cam.a : 0; add(maor.x - Math.cos(a) * 1.2, maor.y - Math.sin(a) * 1.2, maor.z - 0.7, 3.6, 1.7, 1.25, 0.75); add(maor.x + Math.cos(a) * 0.9 - Math.sin(a), maor.y + Math.sin(a) * 0.9 + Math.cos(a), maor.z + 1, 3.4, 0.4, 0.8, 1.9); }
      if (st.name === 'STAB_FREEZE') { add(FALL[0] + 1.7, FALL[1] + 2.8, 5.4, 4.2, 1.6, 1.4, 1); add(FALL[0] - 0.5, FALL[1] - 1.4, 5.2, 4.4, 0.5, 1.8, 0.6); }
      if (st.name === 'EXPLOSION') {
        blastLight(add, now, clamp(1.5 - st.t * 0.055, 0.6, 1.5));
        const shot = SHOTS[st.shot];
        if (shot === 'lava') { add(24.4, 29, 1.7, 4.4, 0.35, 0.85, 0.3); add(22.7, 31.6, 0.7, 3.2, 1.1, 0.45, 0.08); }
        else if (shot === 'bottle') { const b = spent || { x: 28.9, y: 25.35 }; add(b.x + 0.7, b.y + 0.9, 1.3, 3.4, 0.85, 0.8, 0.5); add(b.x - 1.2, b.y - 0.5, 0.8, 3.6, 0.3, 0.8, 0.25); }
        else if (shot === 'knife') { const a = airKnife(shotU()), f = floorSpot(); add(a.c[0] + f.ux * 0.7, a.c[1] + f.uy * 0.7, a.c[2] + 0.55, 2.4, 1.25, 1.15, 0.95); add(a.c[0] - f.ux * 0.5 + f.uy * 0.5, a.c[1] - f.uy * 0.5 - f.ux * 0.5, a.c[2] - 0.3, 2.2, 0.35, 1.2, 0.3); }
      }
    }
    /* ---------- מה שנשאר מהכדור: עיסה ירוקה־צהובה מפוררת כמו בתוך פלאפל חצוי, וקליפה חומה. על הרצפה, על הקירות, וחתיכות ---------- */
    const PASTE = [[126, 114, 34], [168, 154, 50], [202, 188, 72], [228, 214, 96], [242, 232, 134], [252, 246, 186]], HERB = [[44, 70, 16], [70, 104, 28], [104, 132, 40]], CRUSTC = [[76, 50, 12], [130, 94, 24], [184, 140, 44]];
    function crumb(x, y, seed, lit) {                         // צבע של נקודה בעיסה: גרגרים, עלים ירוקים, ופה ושם פירור קליפה. lit: כמה האור עליה
      const n = noise3(x / 3.1, y / 3.1, seed), m = noise3(x / 1.35, y / 1.35, seed + 7), h = noise3(x / 4.3, y / 4.3, seed + 3), c = noise3(x / 2.2, y / 2.2, seed + 11);
      let col;
      if (h > 0.735 && m > 0.48) col = HERB[clamp((m - 0.46) * 11, 0, 2) | 0];
      else if (c > 0.81) col = CRUSTC[clamp(m * 4 - 0.7, 0, 2) | 0];
      else col = PASTE[clamp((n * 0.45 + m * 0.55 - 0.5) * 7.5 + 3.5 + (lit - 1) * 5.5, 0, 5) | 0];
      return [clamp(col[0] * lit, 0, 255) | 0, clamp(col[1] * lit, 0, 255) | 0, clamp(col[2] * lit, 0, 255) | 0];
    }
    function pasteArt(w, h, seed, inside) {                   // ציור: לכל פיקסל inside מחזיר null, או { crust, lit }
      const c = canvasOf(w, h), g = c.getContext('2d'), d = g.createImageData(w, h), p = d.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const q = inside(x, y); if (!q) continue;
        let col = q.crust ? q.crust : crumb(x, y, seed, q.lit);
        if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1)) col = [col[0] * 0.45, col[1] * 0.42, col[2] * 0.4];       // קו כהה בשוליים, שלא יתמזג ברצפה
        const i = (y * w + x) * 4; p[i] = col[0]; p[i + 1] = col[1]; p[i + 2] = col[2]; p[i + 3] = 255;
      }
      g.putImageData(d, 0, 0); return c;
    }
    function heap(seed, w, h) {                               // עיסה מרוחה: נמוכה ורחבה, כמה גבשושיות לא שוות, ופירורים שניתזו לידה
      const bumps = []; for (let i = 0; i < 5; i++) bumps.push([w * (0.22 + hash3(seed, i, 1) * 0.56), w * (0.15 + hash3(seed, i, 2) * 0.16), h * (0.34 + hash3(seed, i, 3) * 0.58)]);
      const top = function (x) { let t = 0; bumps.forEach(function (b) { const u = (x - b[0]) / b[1]; if (Math.abs(u) < 1) t = Math.max(t, b[2] * Math.sqrt(1 - u * u)); }); const side = clamp(Math.min(x, w - 1 - x) / (w * 0.2), 0, 1); return Math.max(t, 2.4 * side) * (0.84 + noise3(x / 4.6, seed, 5) * 0.34); };
      return pasteArt(w, h, seed, function (x, y) {
        if (x < 0 || x >= w || y < 0 || y >= h) return null;
        const t = top(x), up = h - y;
        if (up > t) return up < t + 4 && noise3(x / 1.7, y / 1.7, seed + 12) > 0.85 ? { lit: 1 } : null;
        const slope = clamp((top(x + 2) - top(x - 2)) * 0.06, -0.2, 0.2), grain = noise3(x / 2.1, y / 1.8, seed + 20) - 0.5;
        return { lit: clamp(0.86 + (up / h) * 0.26 + slope + grain * 0.34 + (t - up < 1.8 ? 0.14 : 0) - (up < 1.6 ? 0.2 : 0), 0.55, 1.22) };
      });
    }
    function shard(seed, skin, w, h) {                        // שבר של הקליפה המטוגנת: פס עקום עם קצוות שבורים, ובצד הפנימי נשארה עליו עיסה
      const bend = (hash3(seed, 1, 8) > 0.5 ? 1 : -1) * (0.25 + hash3(seed, 2, 8) * 0.3), tilt = (hash3(seed, 3, 8) - 0.5) * 0.4;
      return pasteArt(w, h, seed, function (x, y) {
        if (x < 0 || x >= w || y < 0 || y >= h) return null;
        const u = (x - w / 2) / (w / 2), end = 0.78 + (noise3(y / 1.8, seed, 3) - 0.5) * 0.5; if (Math.abs(u) > end) return null;
        const mid = h * (0.58 - bend * (u * u - 0.35)) + u * h * tilt * 0.5, thick = h * (0.3 - u * u * 0.14) + (noise3(x / 2.4, seed, 7) - 0.5) * h * 0.3, v = y - mid;
        if (v > thick || v < -thick) return v < -thick && v > -thick - h * 0.2 && noise3(x / 2.2, y / 2, seed + 14) > 0.56 ? { lit: 1.04 } : null;
        if (v < -thick * 0.45) return { lit: clamp(1 + (noise3(x / 2, y / 2, seed + 15) - 0.5) * 0.6, 0.6, 1.2) };
        const i = ((((y * skin.height / h) | 0) * skin.width) + ((x * skin.width / w) | 0)) * 4, s = skin.data, k = clamp(1.02 - (v / thick) * 0.34, 0.5, 1.25), n = noise3(x / 1.5, y / 1.5, seed + 4);
        if (hash3(x, y, seed + 31) < 0.05) return { crust: [236 * k, 208 * k, 142 * k] };       // שומשום
        return { crust: s[i + 3] > 60 && n > 0.4 ? [s[i] * k * 0.94, s[i + 1] * k * 1.12, s[i + 2] * k * 0.7] : CRUSTC[clamp(n * 4.5 - 0.9, 0, 2) | 0].map(function (c) { return c * k; }) };
      });
    }
    function wallPaste(seed) {                                // התזה על קיר: גוש קרוע, טיפות מסביב ונזילות
      const S = 56, drips = []; for (let i = 0; i < 6; i++) drips.push([14 + hash3(seed, i, 1) * 28, 1 + hash3(seed, i, 2) * 1.6, 28 + hash3(seed, i, 3) * 26]);
      return pasteArt(S, S, seed, function (x, y) {
        if (x < 0 || x >= S || y < 0 || y >= S) return null;
        const dx = x - 28, dy = (y - 22) * 1.15, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), edge = 7 + noise3(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 9, seed) * 17 + (noise3(Math.cos(a) * 7, Math.sin(a) * 7, seed + 2) - 0.5) * 9;
        const blob = d < edge || (d < edge + 11 && noise3(x / 2.3, y / 2.3, seed + 6) > 0.73);
        const drip = !blob && drips.some(function (o) { return y > 22 && y < o[2] && Math.abs(x - o[0] - Math.sin(y * 0.22 + o[0]) * 0.8) < o[1] * (y > o[2] - 4 ? 1.35 : 1 - (y - 22) / 80); });
        if (!blob && !drip) return null;
        return { lit: clamp(0.98 - dy * 0.012 + (noise3(x / 6, y / 6, seed + 8) - 0.5) * 0.5, 0.55, 1.18) };
      });
    }
    function pasteSprites(im) {
      const s = canvasOf(im.naturalWidth || im.width, im.naturalHeight || im.height), g = s.getContext('2d'); g.drawImage(im, 0, 0);
      const skin = g.getImageData(0, 0, s.width, s.height);
      for (let i = 0; i < 7; i++) K.TEX.things['FPASTE' + i] = dataOf(heap(31 + i * 17, 46 + (i % 3) * 13, 12 + (i % 4) * 2));
      for (let i = 0; i < 5; i++) K.TEX.things['FSHELL' + i] = dataOf(shard(53 + i * 23, skin, 30 + (i % 3) * 7, 15 - (i % 2) * 3));
      for (let i = 0; i < 4; i++) K.TEX.walls['PSPLAT' + i] = dataOf(wallPaste(71 + i * 13));
    }

    /* פיזור: ציור על הרצפה (רשת של נקודות), חתיכות ששוכבות, והתזות על הקירות והעמודים */
    const MRES = 24, MSIZE = 26 * MRES;
    let MESS = null;
    function mess() {
      if (MESS || !K.TEX.things.FPASTE0) return;
      let k = 0; const rnd = function (a, b) { k++; return a + hash3(k, 17, 41) * (b - a); };
      const floor = new Uint32Array(MSIZE * MSIZE), tall = new Float32Array(MSIZE * MSIZE), x0 = CX - 13, y0 = CY - 13;
      const inHall = function (x, y, gap) { const lv = CH.LAVA; return Math.hypot(x - CX, y - CY) < CH.R - gap && !(x > lv.x0 - 0.2 && x < lv.x1 + 0.2 && y > lv.y0 - 0.2) && !(x < CH.EL.x1 + 0.2 && Math.abs(y - CY) < 1.4) && !CH.PILLARS.some(function (c) { return x > c[0] - 0.15 && x < c[0] + 1.15 && y > c[1] - 0.15 && y < c[1] + 1.15; }); };
      const stamp = function (x, y, r, ang, long) {           // כתם אחד: שוליים קרועים, וגובה (גבוה באמצע, עם גרגרים). הצבע והאור נקבעים בסוף, לכל העיסה יחד
        const ca = Math.cos(ang), sa = Math.sin(ang), reach = r * long * 1.5, seed = 3 + (k % 29);
        for (let py = Math.max(1, ((y - reach - y0) * MRES) | 0); py <= Math.min(MSIZE - 2, ((y + reach - y0) * MRES) | 0); py++) for (let px = Math.max(1, ((x - reach - x0) * MRES) | 0); px <= Math.min(MSIZE - 2, ((x + reach - x0) * MRES) | 0); px++) {
          const dx = x0 + (px + 0.5) / MRES - x, dy = y0 + (py + 0.5) / MRES - y, u = (dx * ca + dy * sa) / long, v = -dx * sa + dy * ca;
          const d = Math.hypot(u, v) / r, e = 0.55 + noise3(px / 5.5, py / 5.5, seed) * 0.8 + (noise3(px / 2, py / 2, seed + 4) - 0.5) * 0.35;
          if (d >= e) continue;
          const h = Math.sqrt(1 - (d / e) * (d / e)) * (0.55 + Math.min(0.45, r)) + (noise3(px / 3.1, py / 3.1, 23) - 0.5) * 0.45 + 0.06, i = py * MSIZE + px;
          if (h > tall[i]) tall[i] = h;
        }
      };
      const clump = function (x, y, r) {                       // גוש: כתם גדול וכמה קטנים שנדבקו אליו, שלא יהיה עגול
        if (!inHall(x, y, 0.5)) return;
        stamp(x, y, r, rnd(0, 6.3), rnd(1, 1.5));
        for (let i = 0; i < 4; i++) { const a = rnd(0, 6.283), d = r * rnd(0.7, 1.5), qx = x + Math.cos(a) * d, qy = y + Math.sin(a) * d; if (inHall(qx, qy, 0.45)) stamp(qx, qy, r * rnd(0.3, 0.6), a, rnd(1, 2)); }
      };
      const around = function (far, pow) { const a = rnd(0, 6.283), r = Math.pow(rnd(0, 1), pow) * far; return [FALL[0] + Math.cos(a) * r, FALL[1] + Math.sin(a) * r, a, r]; };
      for (let i = 0; i < 30; i++) { const q = around(4.2, 0.8); clump(q[0], q[1], rnd(0.24, 0.62)); }                                              // הלב: איפה שהוא עמד
      for (let i = 0; i < 56; i++) { const q = around(11, 0.7); if (inHall(q[0], q[1], 0.5)) stamp(q[0], q[1], rnd(0.08, 0.18), q[2], rnd(3, 6.5)); }       // מריחות שנזרקו ממנו החוצה
      for (let i = 0; i < 112; i++) { const a = rnd(0, 6.283), r = Math.sqrt(rnd(0, 1)) * (CH.R - 0.6); clump(CX + Math.cos(a) * r, CY + Math.sin(a) * r, i % 6 ? rnd(0.09, 0.2) : rnd(0.28, 0.46)); }       // וגושים בכל האולם
      for (let py = 1; py < MSIZE - 1; py++) for (let px = 1; px < MSIZE - 1; px++) {       // צביעה: אור מצד אחד על הגובה, קו כהה בשוליים, וצל קטן לידם
        const i = py * MSIZE + px, h = tall[i];
        if (h <= 0.03) { if (px > 2 && py > 2 && tall[i - 2 * MSIZE - 2] > 0.3) floor[i] = 0xfd0e1612; continue; }
        const slope = clamp((tall[i + 1] - tall[i - 1] + tall[i + MSIZE] - tall[i - MSIZE]) * 0.75, -0.34, 0.34);
        const edge = tall[i - 1] <= 0.03 || tall[i + 1] <= 0.03 || tall[i - MSIZE] <= 0.03 || tall[i + MSIZE] <= 0.03;
        const c = crumb(px, py, 5, clamp(0.84 + h * 0.24 + slope, 0.56, 1.24)), q = edge ? 0.66 : 1;
        floor[i] = (0xfd000000 | ((c[2] * q) << 16) | ((c[1] * q) << 8) | (c[0] * q)) >>> 0;
      }
      const pieces = [], m = maorSpot(), kf = floorSpot();
      const lay = function (x, y, spr, h) { if (inHall(x, y, 0.45) && Math.hypot(x - m.x, y - m.y) > 0.8) pieces.push({ x: x, y: y, spr: spr, h: h }); };
      for (let i = 0; i < 120; i++) { const q = around(10.5, 0.75); lay(q[0], q[1], 'FPASTE' + (i % 7), rnd(0.07, i % 9 ? 0.17 : 0.3)); }       // בעיקר עיסה
      for (let i = 0; i < 70; i++) { const a = rnd(0, 6.283), r = Math.sqrt(rnd(0, 1)) * (CH.R - 0.8); lay(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 'FPASTE' + (i % 7), rnd(0.05, 0.12)); }
      for (let i = 0; i < 42; i++) { const q = around(9.5, 0.8); lay(q[0], q[1], 'FSHELL' + (i % 5), rnd(0.08, i % 8 ? 0.15 : 0.24)); }          // ושברים של הקליפה
      const to = Math.atan2(FALL[1] - m.y, FALL[0] - m.x);                          // ובדרך מהעיניים שלו אל המקום: שלא יהיה אפשר לא לראות
      [[1.5, -0.8, 'FPASTE1', 0.12], [1.9, 0.5, 'FPASTE0', 0.14], [2.1, -0.15, 'FSHELL1', 0.11], [2.8, 1.15, 'FPASTE5', 0.2], [3.1, -1.3, 'FPASTE2', 0.2], [3.4, 0.2, 'FSHELL3', 0.17], [4.3, -0.6, 'FPASTE3', 0.19], [4.6, 1.8, 'FPASTE6', 0.24]].forEach(function (o) { lay(m.x + Math.cos(to) * o[0] - Math.sin(to) * o[1], m.y + Math.sin(to) * o[0] + Math.cos(to) * o[1], o[2], o[3]); });
      const quads = [];
      const stick = function (x, y, ox, oy, w, top, i) { const rx = oy, ry = -ox; quads.push(K.makeQuad([x - rx * w / 2, y - ry * w / 2, top], [rx * w, ry * w, 0], [0, 0, -w], 'PSPLAT' + (i & 3), { gain: 1.4, keep: true })); };
      for (let i = 0; i < 64; i++) { const deg = i * 5.625 + rnd(-2.5, 2.5); if (Math.abs(deg - 180) < 11) continue; const q = CH.pol(deg, CH.R - 0.19 - (i % 7) * 0.003), w = rnd(0.55, i % 5 ? 1.3 : 2.1); stick(q[0], q[1], (CX - q[0]) / (CH.R), (CY - q[1]) / (CH.R), w, rnd(0.7, i % 3 ? 2.2 : 3.8), i); }
      CH.PILLARS.forEach(function (c, n) { [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (f, j) { const x = c[0] + 0.5 + f[0] * 0.513, y = c[1] + 0.5 + f[1] * 0.513; if ((FALL[0] - x) * f[0] + (FALL[1] - y) * f[1] <= 0) return; stick(x, y, f[0], f[1], rnd(0.55, 0.95), rnd(0.8, 2.4), n + j); }); });
      MESS = { floor: floor, pieces: pieces, quads: quads, at: function (x, y) { const px = ((x - x0) * MRES) | 0, py = ((y - y0) * MRES) | 0; return px < 0 || py < 0 || px >= MSIZE || py >= MSIZE ? 0 : floor[py * MSIZE + px]; } };
    }

    /* ההדף של נחיתה באלכסון: לא עיגול. נמתח קדימה לכיוון שאליו הוא מחליק, קצה משונן, חזק מלפנים, ומתפורר תוך כדי שהוא גדל */
    function wakeAt(r, dx, dy, x, y) {
      const u = dx * r.ax + dy * r.ay, v = dx * r.ay - dy * r.ax, su = u / (u > 0 ? 1.45 : 0.85), sv = v / 0.8, l = Math.sqrt(su * su + sv * sv);
      if (l > r.r + 0.4) return 0;
      const a = Math.atan2(sv, su), jag = 1 + 0.2 * Math.sin(a * 5 + 1.3) + 0.13 * Math.sin(a * 11 + 4), d = l - r.r * jag, gone = r.r / r.max, front = 0.5 + 0.5 * Math.cos(a);
      if (d > 0.09 + 0.07 * front || d < -0.14 - 0.16 * front) return 0;
      if (hash3(x * 14 | 0, y * 14 | 0, 9) < gone * gone * 1.1 + (1 - front) * 0.3 - 0.12) return 0;
      return d > -0.04 ? 0xfeb0ffd8 : 0xfe30c850;
    }
    function floorFx() {                                      // מה שמצויר על הרצפה: צללים, גלי הלם, סימוני נפילה, שלוליות ושברים
      if (!B) return null;
      const shadow = !B.gone, sr = R * B.sx * B.swell * Math.max(0.45, 1 - B.z * 0.07), sr2 = sr * sr, blink = 0.5 + 0.5 * Math.sin(clock * 22), guide = st.name === 'BREACH' && C.camsReady(), pulse = (clock * 0.9) % 1;
      const dim = function (v) { return (0xff000000 | ((v >>> 1) & 0x7f7f7f)) >>> 0; };
      const lava = C.lavaFloor(performance.now() / 1000);
      return function (x, y, c) {
        let out = lava ? lava(x, y) : 0; if (out) return out;
        const rx = x - CX, ry = y - CY;
        if (rx * rx + ry * ry > 127) { const h = CH.stairH(x, y); if (h && h < 4.5) out = h < 2.2 ? dim(dim(c)) : dim(c); }                            // צל מתחת למדרגות
        for (let i = 0; i < PUDDLES.length; i++) { const u = PUDDLES[i], dx = x - u.x, dy = y - u.y, d = dx * dx + dy * dy, edge = u.r * u.r * (0.72 + 0.5 * hash3(x * 7 | 0, y * 7 | 0, i)); if (d < edge) { if (u.dark) { const s = hash3(x * 9 | 0, y * 9 | 0, 5); if (d < edge * 0.7 || s > 0.45) out = s < 0.035 ? 0xff1f8c34 : s < 0.5 ? 0xff101412 : 0xff181c1a; } else { const s = hash3(x * 5 | 0, y * 5 | 0, 11); out = d > edge * 0.7 ? 0xff2c5a42 : s < 0.1 ? 0xff7cbc9a : s > 0.8 ? 0xff376f55 : 0xff478468; } } }
        if (MESS) { const v = MESS.at(x, y); if (v) out = v; }
        if (shadow) { const dx = x - B.x, dy = y - B.y; if (dx * dx + dy * dy < sr2) out = dim(out || c); }
        if (broken && x > 32.6 && x < 36.9 && y > 20.5 && y < 27.5 && hash3(x * 18 | 0, y * 18 | 0, 2) < 0.075 * (1 - Math.abs(x - 35) / 2.4)) out = 0xfff4e0b4;
        if (guide) { const dx = x - SPOT[0], dy = y - SPOT[1], d = Math.sqrt(dx * dx + dy * dy); if ((d > 1.05 && d < 1.2) || Math.abs(d - 1.2 * (1 - pulse)) < 0.05) return 0xfe30d8ff; }
        for (let i = 0; i < DROPS.length; i++) { const o = DROPS[i], dx = x - o.x, dy = y - o.y, d = dx * dx + dy * dy; if (d < 0.56) { if (d > 0.36) return blink > 0.4 ? 0xfe2040ff : 0xfe101880; out = dim(out || c); } }
        for (let i = 0; i < RINGS.length; i++) { const r = RINGS[i]; if (r.t < 0) continue; const dx = x - r.x, dy = y - r.y; if (r.ax !== undefined) { const v = wakeAt(r, dx, dy, x, y); if (v) return v; continue; } const d = Math.sqrt(dx * dx + dy * dy) - r.r; if (d < 0.2 && d > -0.34) return d > -0.06 ? 0xfeb0ffd8 : 0xfe30c850; }
        return out;
      };
    }
    /* המסכים: עד שהזכוכית נשברת מציגים את הקוד (boss.screen.code; כאן ייכנס אחר כך ה-Easter egg), והצבעים מתחלפים לפי שעון שקט */
    function loadLyrics() {
      fetch(CFG.words).then(function (r) { return r.ok ? r.json() : null; }).then(function (w) { anthem = w; }).catch(function () { /* בלי המילים של שיר הסוף: המסכים נשארים כמו שהם */ });
    }
    /* מה המסכים עושים בסוף: מהשבר השני הם קוראים את שיר הסוף, ב-NOW מהבהבים, ומהפיצוץ מקולקלים */
    const AFTERMATH = { EXPLOSION: 1, RETURN_TO_FPS: 1, CREDITS: 1, BACK_TO_LIFT: 1, LIFT_OUT: 1, VICTORY: 1, DONE: 1 };
    const READING = { SQUEEZE_BOTTLE_LIFT: 1, PLANK_WALK: 1, PLANK_SQUEEZE: 1, STEP_BACK: 1, RUNUP: 1, FINAL_JUMP: 1, CINEMATIC_ORBIT: 1, CINEMATIC_FALL: 1, KNIFE_IMPACT: 1, STAB_FREEZE: 1 };
    const finaleScreens = function () { return AFTERMATH[st.name] ? 'error' : READING[st.name] && anthem && SONG.track === 'end' && songNow() >= anthem.lines[0].t - 0.05 ? 'words' : null; };
    const waves = new Uint8Array(128);
    function finaleShow() {
      const s = songNow(), base = { chorus: false, solo: false, beat: 0, hit: false, playing: true, title: '', text: '', index: 902, clean: true };
      if (finaleScreens() === 'error') return Object.assign(base, { special: 'error' });
      const level = songLevel(s); base.beat = level * 0.7;
      if (s >= anthem.now) return Object.assign(base, { special: 'now', beat: level });
      let i = 0; while (i + 1 < anthem.lines.length && s >= anthem.lines[i + 1].t) i++;
      const l = anthem.lines[i];
      if (s < l.e || l.big) return Object.assign(base, { text: l.text, index: 910 + i, chorus: !!l.big });
      for (let k = 0; k < waves.length; k++) waves[k] = Math.min(255, level * 330 * (0.35 + 0.65 * Math.abs(Math.sin(k * 0.71 + clock * 9) * Math.sin(k * 0.19 - clock * 5))));       // בין השורות: גלי הקול
      return Object.assign(base, { solo: true, index: 940 + i, freq: waves, soft: true });
    }
    function screenState(now) {
      const n = st.name, combat = isCombat(), beat = Math.max(0, 1 - ((now * (broken ? 2.9 : 2)) % 1) * 3);
      if (finaleScreens()) return finaleShow();
      const text = T('boss.screen.code'); let index = 900;
      if ((n === 'ELEVATOR' || calm()) && songNow() < HOPS[0][1]) return { text: text, index: index, chorus: false, beat: 0, hit: false, playing: true, title: '', clean: true };       // כל עוד הוא רק עומד, גם המסכים שקטים. הם מתעוררים עם הנחיתה הראשונה שלו
      if (!broken && C.S.screens !== 'cams') index = 900 + Math.floor(clock / 2.3);
      return { text: text, index: index, chorus: combat, beat: combat ? beat : broken ? 0 : beat * 0.4, hit: false, playing: true, title: '', clean: true };
    }

    /* ---------- שכבה דו-ממדית מעל התמונה ---------- */
    const txt = function (g, s, cx, y, k, col, shadow) { g.save(); g.translate(Math.round(cx - (s.length * 4 - 1) * k / 2), y); g.scale(k, k); if (shadow !== null) E.text3(g, s, 1 / k, 1 / k, shadow || '#000'); E.text3(g, s, 0, 0, col); g.restore(); };
    const blot = function (g, x, y, r, col) { g.fillStyle = col; const R0 = Math.max(0.8, r); for (let k = -Math.floor(R0); k <= R0; k++) { const h = Math.round(Math.sqrt(Math.max(0, R0 * R0 - k * k))); g.fillRect(Math.round(x) - h, Math.round(y) + k, h * 2 + 1, 1); } };      // עיגול בפיקסלים שלמים
    function splat(g, x, y, r, seed, run, pal) {             // התזה: גוש קרוע עם זיזים, טיפות שניתזו סביבו ונזילות דקות. לא עיגול עם בליטות, שנראה כמו בובה
      const col = pal || ['#4f7a24', '#a8d462', '#def59c', '#3f6a1c'], N = 22, spoke = [];
      for (let k = 0; k < N; k++) spoke.push(r * (0.42 + hash3(seed, k, 1) * 0.55) * (hash3(seed, k, 2) > 0.76 ? 1.65 : 1));
      const R = Math.ceil(r * 1.6) + 1;
      [[1.2, col[0]], [0, col[1]]].forEach(function (layer) {
        g.fillStyle = layer[1];
        for (let py = -R; py <= R; py++) {
          let from = null;
          for (let px = -R; px <= R + 1; px++) {
            const u = (Math.atan2(py, px) / 6.2832 + 1) % 1 * N, i = Math.floor(u), f = u - i, inside = px <= R && Math.hypot(px, py / 0.82) < spoke[i % N] * (1 - f) + spoke[(i + 1) % N] * f + layer[0];
            if (inside) { if (from === null) from = px; } else if (from !== null) { g.fillRect(Math.round(x) + from, Math.round(y) + py, px - from, 1); from = null; }
          }
        }
      });
      for (let k = 0; k < 16; k++) { const a = hash3(seed, k, 3) * 6.283, d = r * (1.15 + hash3(seed, k, 4) * 1.5), s = 0.6 + hash3(seed, k, 5) * hash3(seed, k, 5) * 1.5; blot(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, s, col[1]); blot(g, x + Math.cos(a) * d * 1.2, y + Math.sin(a) * d * 0.96, 0.4, col[0]); }
      [[-0.34, 1], [0.3, 0.55], [0.62, 0.3]].forEach(function (o) {
        const len = run * o[1] * (0.6 + hash3(seed, o[1] * 9 | 0, 6) * 0.6), dx = Math.round(x + o[0] * r), top = Math.round(y + r * 0.2);
        if (len < 3) return;
        g.fillStyle = col[1]; g.fillRect(dx, top, 2, Math.round(len * 0.6)); g.fillRect(dx, top + Math.round(len * 0.6), 1, Math.round(len * 0.4)); blot(g, dx + 0.5, top + len + 1, 1.2, col[1]);
      });
      for (let k = 0; k < 5; k++) blot(g, x + (hash3(seed, k, 9) - 0.6) * r, y + (hash3(seed, k, 10) - 0.6) * r * 0.8, 0.7, col[2]);
      for (let k = 0; k < 6; k++) blot(g, x + (hash3(seed, k, 7) - 0.5) * r * 1.2, y + (hash3(seed, k, 8) - 0.5) * r, 0.6, col[3]);       // עלי פטרוזיליה
    }
    const page = function (g) { g.fillRect(0, -E.EX, E.W, E.H + E.EX * 2); };       // כל המסך, גם השורות שנוספו למעלה (וגם כשהציור ממורכז)
    function glow(g, x, y, r, a, rgb) { if (a <= 0.005) return; const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + Math.min(1, a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; page(g); g.globalCompositeOperation = 'source-over'; }
    function cloud(g, grown, rim) {                           // העשן השחור: מכסה כמעט הכול, ואז נפתח מהמרכז
      smoke.forEach(function (o) {
        if (!smokeBlobs.length) return;
        const x = 160 + Math.cos(o.ang) * o.d * 1.35, y = 92 + Math.sin(o.ang) * o.d * 0.8 - o.up, r = o.r * grown;
        if (rim > 0) { g.globalAlpha = clamp(o.a, 0, 1) * rim * 0.8; g.drawImage(rimBlobs[o.k], x - r - Math.cos(o.ang) * r * 0.16, y - r - Math.sin(o.ang) * r * 0.16, r * 2, r * 2); }
        g.globalAlpha = clamp(o.a, 0, 1); g.drawImage(smokeBlobs[o.k], x - r, y - r, r * 2, r * 2);
      });
      g.globalAlpha = 1;
    }
    /* טבעות ההדף של הפיצוץ, כמו הטבעות של שבתאי: דיסקה ירוקה נטויה סביב המרכז, עם פסים, רווחים ופסים דקים בתוכם, שמסתובבים ונפתחים.
       מצוירת מעל העשן, פיקסל־פיקסל: החלק האחורי נעלם מאחורי לב הפיצוץ, ולא עובר את הרצפה ואת קיר האולם.
       לכל פס: [עד איפה (0 בפנים, 1 בחוץ), אטימות, צבע] */
    const SATURN = { life: 3.9, tilt: 0.31, roll: -0.17, z: 2.4, from: [26.55, 31.85, 2.5], bands: [[0.07, 0, 0], [0.2, 0.34, 1], [0.34, 0.9, 2], [0.47, 1, 4], [0.58, 0.95, 3], [0.64, 0.06, 0], [0.76, 0.82, 2], [0.84, 0.66, 3], [0.9, 0.08, 0], [0.925, 0.45, 1], [0.965, 0.9, 3], [1, 0.25, 1]],
      cols: [[10, 40, 8], [32, 104, 22], [62, 190, 40], [128, 240, 80], [196, 255, 150]] };
    let satCanvas = null, satImg = null, satGroove = null, satDust = null;      // הפסים והגרגרים מחושבים פעם אחת, שלא יכביד באמצע הפיצוץ
    function satTables() {
      satGroove = new Float32Array(256); for (let i = 0; i < 256; i++) satGroove[i] = noise3(i / 256 * 34, 0.5, 3);
      satDust = new Float32Array(512 * 96); for (let j = 0; j < 96; j++) for (let i = 0; i < 512; i++) { const a = i / 512 * 6.2832; satDust[j * 512 + i] = noise3(Math.cos(a) * 7 + j / 96 * 19, Math.sin(a) * 7, 11); }
    }
    function saturn(g, t) {
      if (t < 0 || t >= SATURN.life || !cam) return;
      const W = E.W, VH = E.VH, EX = E.EX;
      if (!satCanvas) { satCanvas = canvasOf(W, VH + E.EXMAX); satImg = satCanvas.getContext('2d').createImageData(W, VH + E.EXMAX); satTables(); }
      const p = satImg.data; p.fill(0);
      const open = 1 - Math.exp(-t * 1.35), R1 = 1.7 + open * 7.4, inner = lerp(0.8, 0.4, ease(t / 0.75)), fade = clamp((SATURN.life - t) / 1.5, 0, 1) * clamp(0.35 + t / 0.12, 0, 1);       // נפתחות, מתעבות, ודועכות
      const Cx = FALL[0], Cy = FALL[1], Cz = SATURN.z, ox = cam.x - Cx, oy = cam.y - Cy, oz = cam.z - Cz;
      const unit = function (v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
      const cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
      const d = unit([SATURN.from[0] - Cx, SATURN.from[1] - Cy, SATURN.from[2] - Cz]), up = unit([-d[0] * d[2], -d[1] * d[2], 1 - d[2] * d[2]]), side = cross(up, d), cr = Math.cos(SATURN.roll), sr = Math.sin(SATURN.roll);
      const e1 = [side[0] * cr + up[0] * sr, side[1] * cr + up[1] * sr, side[2] * cr + up[2] * sr], u2 = [up[0] * cr - side[0] * sr, up[1] * cr - side[1] * sr, up[2] * cr - side[2] * sr];
      const n = [d[0] * Math.sin(SATURN.tilt) + u2[0] * Math.cos(SATURN.tilt), d[1] * Math.sin(SATURN.tilt) + u2[1] * Math.cos(SATURN.tilt), d[2] * Math.sin(SATURN.tilt) + u2[2] * Math.cos(SATURN.tilt)], e2 = cross(n, e1);       // עומדות במקום באולם, נטויות כפי שרואים אותן מהזווית הראשונה: אחרי הקאט רואים אותן מצד אחר
      const ca = Math.cos(cam.a), sa = Math.sin(cam.a), hz = Math.round(cam.hz), num = -(ox * n[0] + oy * n[1] + oz * n[2]);
      const core = 1.35 + clamp(t, 0, 1) * 0.75, oc = ox * ox + oy * oy + oz * oz - core * core;
      const wx = cam.x - CX, wy = cam.y - CY, wc = wx * wx + wy * wy - CH.R * CH.R;
      for (let x = 0; x < W; x++) {
        const dx = ca - sa * E.PLANE * E.camXs[x], dy = sa + ca * E.PLANE * E.camXs[x], a2 = dx * dx + dy * dy, b2 = wx * dx + wy * dy, q2 = b2 * b2 - a2 * wc, wall = q2 > 0 ? (-b2 + Math.sqrt(q2)) / a2 : 99;
        for (let y = -EX; y < VH; y++) {
          const dz = (hz - y - 0.5) / E.SCALE, den = dx * n[0] + dy * n[1] + dz * n[2]; if (den > -1e-6 && den < 1e-6) continue;
          const s = num / den; if (s < 0.2 || s > wall || cam.z + dz * s < 0.03) continue;
          const px = ox + dx * s, py = oy + dy * s, pz = oz + dz * s, a = px * e1[0] + py * e1[1] + pz * e1[2], b = px * e2[0] + py * e2[1] + pz * e2[2], rho = Math.sqrt(a * a + b * b) / R1;
          if (rho < inner || rho >= 1) continue;
          const v = (rho - inner) / (1 - inner); let i = 0; while (v > SATURN.bands[i][0]) i++;
          const band = SATURN.bands[i]; if (band[1] <= 0) continue;
          const turn = Math.atan2(b, a) + t * (2.6 - v * 1.5), groove = satGroove[(v * 255) | 0], dust = satDust[((v * 95) | 0) * 512 + ((turn * 81.4873) & 511)];       // פסים דקים, וגרגרים שמסתובבים (בפנים מהר יותר)
          let al = band[1] * fade * clamp(0.5 + groove * 0.75 + (dust - 0.5) * 0.7, 0.12, 1.15);
          const tone = clamp(band[2] + (groove - 0.5) * 2.2 + (dust - 0.5) * 1.6 + 0.5, 0, 4) | 0;
          const A = dx * dx + dy * dy + dz * dz, Bq = ox * dx + oy * dy + oz * dz, disc = Bq * Bq - A * oc;
          if (disc > 0) { const hit = (-Bq - Math.sqrt(disc)) / A; if (hit > 0 && hit < s) al *= 1 - 0.86 * clamp(disc / (A * core * core * 0.35), 0, 1); }       // מאחורי לב הפיצוץ
          al = Math.floor(clamp(al, 0, 1) * 6 + ((((x & 1) << 1) ^ (y & 1) * 3) + 0.5) / 4) / 6; if (al <= 0) continue;       // מדרגות ופיזור נקודות, כמו שאר הציור
          const c = SATURN.cols[tone], at = ((y + EX) * W + x) * 4; p[at] = c[0]; p[at + 1] = c[1]; p[at + 2] = c[2]; p[at + 3] = Math.min(255, al * 255);
        }
      }
      satCanvas.getContext('2d').putImageData(satImg, 0, 0);
      g.save(); g.drawImage(satCanvas, 0, -EX); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18; g.drawImage(satCanvas, 0, -EX); g.globalAlpha = 0.1; g.drawImage(satCanvas, -2, -EX - 1, W + 4, satCanvas.height + 2); g.restore();       // והאור שלהן
    }
    function debris2d(g, t) {                                 // טבעות ההדף, וחתיכות פלאפל שעפות אל המסך
      saturn(g, t);
      frags.forEach(function (f) { const s = K.TEX.things['FCHUNK' + f.i]; if (!s || !s.canvas) return; g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.drawImage(s.canvas, -f.s / 2, -f.s / 2, f.s, f.s); g.restore(); });
    }
    function hand(g, x, y, deg, mirror, k) {                  // יד של מאור (הדגם התלת־ממדי), והאמה באה מלמטה ומבחוץ
      if (!window.MAOR_MODEL || !window.MAOR_MODEL.fist) return;
      g.save(); g.translate(x, y); if (mirror) g.scale(-1, 1); g.rotate((deg - 20) * Math.PI / 180); g.scale(k * 0.66, k * 0.66);
      g.drawImage(window.MAOR_MODEL.fist(), -112, -140);
      g.restore();
    }
    /* הידיים והסכין (DOOM_ART.hands): פיקסל־ארט במבנה מהתמונה ומהסרטון של בני */
    function arms(g, name, i, o) { const A = window.DOOM_ART && window.DOOM_ART.hands; if (!A) return; o = o || {}; o.dx = (o.dx || 0) - look * 9; g.save(); g.imageSmoothingEnabled = false; A.draw(g, name, i, o); g.restore(); }
    function knifeHold(g, k, low) { arms(g, 'knife', 0, { dx: Math.sin(clock * 1.7) * 1.2 - (low || 0) * 0.5, dy: (1 - k) * 112 + 1.5 + (low || 0) + Math.sin(clock * 2.2) * 1.5 }); }        // אחיזת המנוחה: k 0 מתחת למסך, 1 מוחזקת. low: מונמכת, כשצריך לראות את המסכים
    function knifeRun(g, t) {                                 // יוצאים לריצה: האחיזה יורדת, ושתי הידיים נכנסות לקצב הריצה מהסרטון
      if (t < 0.12) { knifeHold(g, 1 - t / 0.12 * 0.8, 34 * (1 - t / 0.12)); return; }
      arms(g, 'run', Math.floor((t - 0.12) * 15) % 11, { dy: (1 - ease((t - 0.12) / 0.16)) * 62 });
    }
    function knifeJump(g, t) {                                // בקפיצה: היד עם הסכין מונפת, ובהילוך האיטי היד השנייה מגיעה ונסגרת עליה
      const wind = 0.72;
      if (t < wind) arms(g, 'raise', Math.round((1 - Math.pow(1 - t / wind, 1.7)) * 12));
      else arms(g, 'push', Math.round(clamp((t - wind) / (CFG.BEATS.jump - wind - 0.08), 0, 1) * 9));
    }
    const HIT = [160, 74];                                    // איפה הלהב ננעץ: אמצע המסך
    function stab(g, t) {                                     // הדקירה מהעיניים: שתי ידיים על הסכין, נמשכות קצת לאחור ודוחפות קדימה אל אמצע הפלאפל
      const down = CFG.BEATS.dive, wind = down * 0.42, push = Math.pow(clamp((t - wind) / (down - wind), 0, 1), 1.6), deeper = ease(clamp((t - down) / CFG.splash, 0, 1)), hit = t >= down;
      const frame = t < wind ? 9 + Math.round(t / wind * 3) : hit ? 17 + Math.round(deeper * 3) : 12 + Math.round(push * 5);        // עד הפגיעה הידיים כבר באמצע
      const back = Math.sin(clamp(t / wind, 0, 1) * Math.PI / 2) * (1 - push), x = HIT[0] - look * 9;
      const burst = 0.45 + deeper * 0.8, chunks = function (from, to) { for (let i = from; i < to; i++) { const a = hash3(i, 4, 9) * 6.283, r = (14 + hash3(i, 8, 3) * 58) * burst, s = K.TEX.things['FCHUNK' + (i & 3)], w = 4 + hash3(i, 2, 2) * 9; if (s && s.canvas) g.drawImage(s.canvas, x + Math.cos(a) * r - w / 2, HIT[1] + Math.sin(a) * r * 0.6 + deeper * deeper * 12 - w / 2, w, w); } };
      if (!hit) { const q = clamp(t / down, 0, 1); g.fillStyle = 'rgba(225,245,235,' + (0.12 + q * 0.3).toFixed(2) + ')'; for (let i = 0; i < 30; i++) { const a = i * 0.2094 + hash3(i, 5, 2) * 0.18, r = 118 + (hash3(i, 7, 4) * 90 + t * 430) % 100; g.save(); g.translate(160, 84); g.rotate(a); g.fillRect(r, 0, 10 + q * 34 * (0.4 + hash3(i, 2, 8)), 1); g.restore(); } }       // האוויר שעובר על פנינו בצלילה
      if (hit) { splat(g, x, HIT[1] - 8, 11 + deeper * 9, 41, 14); chunks(0, 14); }
      arms(g, 'push', frame, { dx: hit ? Math.sin(clock * 61) * 2 * (1 - deeper) : 0, dy: back * 11 + (1 - ease(clamp(t / (down * 0.8), 0, 1))) * 30 - deeper * 4 + (hit ? 2 + Math.cos(clock * 47) * 2 * (1 - deeper) : 0), tint: hit ? 'rgba(150,255,100,0.17)' : null });
      if (!hit) return;
      chunks(14, 24);
      g.fillStyle = 'rgba(255,255,240,0.7)'; for (let i = 0; i < 20; i++) { const a = i * 0.314 + hash3(i, 1, 1) * 0.2, r = 70 + hash3(i, 6, 6) * 46; g.save(); g.translate(x, HIT[1]); g.rotate(a); g.fillRect(r, 0, 26 + hash3(i, 3, 5) * 60, 1); g.restore(); }
      const gr = g.createRadialGradient(x, 90, 62, x, 90, 196); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,10,0,0.72)'); g.fillStyle = gr; page(g);
    }
    function impact(g) {                                      // רגע הדקירה מבחוץ: קווי מכה שדועכים. העיסה שפורצת היא בעולם עצמו (bits, chunk), לא ציור שטוח מעל התמונה
      const c = camera(); if (!c || !maor) return;
      const tip = project(maor.x + Math.cos(maor.face) * 0.27, maor.y + Math.sin(maor.face) * 0.27, maor.z + 0.12); if (!tip) return;
      const x = tip.x, y = tip.y;
      g.fillStyle = 'rgba(255,255,240,' + (0.6 * Math.max(0, 1 - st.t / 0.55)).toFixed(3) + ')'; for (let i = 0; i < 22; i++) { const a = i * 0.2856 + hash3(i, 1, 1) * 0.2, r = 64 + hash3(i, 6, 6) * 50; g.save(); g.translate(x, y); g.rotate(a); g.fillRect(r, 0, 28 + hash3(i, 3, 5) * 70, 1); g.restore(); }
      const gr = g.createRadialGradient(x, y, 60, x, y, 200); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,10,0,0.75)'); g.fillStyle = gr; page(g);
    }
    /* ---------- בנימין בטלפון ---------- המכשיר זמני (מצויר בקוד); הידיים מהסרטון של בני, והתמונה של בנימין היא הציור שלו */
    function shakeAt() { return CFG.CUE.rage + (window.DOOM_MIX ? window.DOOM_MIX.get('rage') : 0); }       // אפשר להזיז בלייב בפאנל הווליום
    const anger = function (s) { const Q = CFG.CUE, A = shakeAt(); return s < A ? 0 : s < Q.hang ? 0.3 + 0.7 * ease((s - A) / Math.max(0.3, Q.hang - A - 0.5)) : Math.max(0, 1 - (s - Q.hang) * 1.6); };
    const words = {};
    function heb(s, px, col) {                                // כיתוב בעברית בפיקסלים חדים, כקנבס קטן
      const key = [s, px, col].join('|'); if (words[key]) return words[key];
      const font = 'bold ' + px + 'px Arial, sans-serif', probe = canvasOf(4, 4).getContext('2d'); probe.font = font;
      const c = canvasOf(Math.max(4, Math.ceil(probe.measureText(s).width) + 6), Math.ceil(px * 1.5)), g = c.getContext('2d');
      g.font = font; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, c.width / 2, c.height / 2);
      const img = g.getImageData(0, 0, c.width, c.height), p = img.data; for (let i = 3; i < p.length; i += 4) p[i] = p[i] > 100 ? 255 : 0; g.putImageData(img, 0, 0);
      return (words[key] = c);
    }
    const put = function (g, c, cx, cy, maxW) { const k = maxW && c.width > maxW ? maxW / c.width : 1; g.drawImage(c, Math.round(cx - c.width * k / 2), Math.round(cy - c.height * k / 2), Math.round(c.width * k), Math.round(c.height * k)); };
    function phoneUI(g) {                                     // הציור עצמו ב-js/doom-phone.js
      const Q = CFG.CUE, s = songNow(); if (!window.DOOM_PHONE) return;
      window.DOOM_PHONE.draw(g, { s: s, ring: Q.ring, up: Q.up, hang: Q.hang, shake: shakeAt(), mad: anger(s), clock: clock, look: look, benny: benny, text: { name: T('boss.phone.name'), in: T('boss.phone.in'), end: T('boss.phone.end') } });
    }
    /* ---------- הדרופ: לוגו בבום, ואז הקרדיטים (השורות מ-js/content/doom/boss.js) ---------- */
    let credits = null;
    function creditsBuild() {
      const rows = []; let y = 0;
      for (let i = 1; i < 100; i++) { const e = window.CONTENT.get('boss.cred.' + (i < 10 ? '0' : '') + i); if (!e) break; const head = e.type === 'כותרת'; if (head && rows.length) y += 12; rows.push({ c: heb(e.show, head ? 10 : 14, head ? '#d8a84a' : '#f2f4e4'), y: y }); y += head ? 15 : 19; }
      credits = { rows: rows, h: y, logo: heb(T('boss.logo.1'), 34, '#ffd23a'), shade: heb(T('boss.logo.1'), 34, '#8a1c0a') };
    }
    const BOOMS = [0, 1.9, 2.4, 4.6, 5.9];                    // טבעות ההדף במכה האחרונה: על ההכאות החזקות של השיר
    function ringOut(g, t, big) {
      if (t <= 0 || t >= 0.85) return; const q = t / 0.85; g.strokeStyle = 'rgba(255,190,90,' + ((1 - q) * big).toFixed(2) + ')'; g.lineWidth = 6 * (1 - q) * big + 1; g.beginPath(); g.ellipse(160, 96, 20 + q * 230, 8 + q * 110, 0, 0, 7); g.stroke();
    }
    function embers(g, t, f) {                                // גצים שעולים ברקע, ובמכה האחרונה פרץ מהמרכז
      for (let i = 0; i < 60; i++) {
        const h = function (a) { return hash3(i, a, 57); }, y = 206 - ((h(1) * 212 + t * (5 + h(2) * (f > 0 ? 34 : 13))) % 212), x = h(3) * 320 + Math.sin(t * (0.4 + h(4)) + i) * 5;
        g.fillStyle = 'rgba(' + (i % 4 ? '255,150,50,' : '120,230,100,') + (clamp(t / 4, 0, 1) * (0.18 + h(5) * (f > 0 ? 0.7 : 0.4))).toFixed(2) + ')'; g.fillRect(Math.round(x), Math.round(y), h(6) > 0.8 ? 2 : 1, h(6) > 0.8 ? 2 : 1);
      }
      if (f <= 0 || f > 3.2) return;
      for (let i = 0; i < 110; i++) {
        const h = function (a) { return hash3(i, a, 71); }, a = h(1) * 6.2832, r = 22 + (40 + h(2) * 150) * (1 - Math.exp(-f * 1.7)), x = 160 + Math.cos(a) * r, y = 90 + Math.sin(a) * r * 0.65 + f * f * (4 + h(3) * 9);
        g.fillStyle = 'rgba(' + (i % 3 ? '255,175,70,' : '170,255,120,') + clamp(1 - f / (1.4 + h(4) * 1.8), 0, 1).toFixed(2) + ')'; g.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    }
    function logoBoom(g, t, scroll, pulse, rows) {            // t: כמה זמן מאז המכה. הלוגו נכנס בבום, והשורות (אם יש) עולות איתו
      const hit = clamp(t / 0.2, 0, 1), k = lerp(2.8, 1, hit * hit) * (1 + pulse * 0.08), shake = t > 0.2 ? Math.max(0, 1 - (t - 0.2) / 0.7) * 4 + pulse * 1.2 : 0;
      if (t > 0.2) glow(g, 160, 86 - scroll, 150 + pulse * 40, 0.16 + 0.5 * Math.max(0, 1 - (t - 0.2) * 1.2) + pulse * 0.2, '255,130,30');
      g.save(); g.translate(Math.round(rand(-shake, shake)), Math.round(rand(-shake, shake) - scroll));
      g.save(); g.translate(160, 90); g.scale(k, k);
      if (falafel) g.drawImage(falafel, -34, -76 - Math.round(pulse * 3), 68, 68);
      [[3, 3, credits.shade], [-1, 0, credits.shade], [1, 0, credits.shade], [0, -1, credits.shade], [0, 0, credits.logo]].forEach(function (o) { put(g, o[2], o[0], 14 + o[1], 270); });
      g.restore();
      if (t > 0.95) txt(g, 'THE BIG FALAFEL', 160, 128, 1, '#9fc8a8');
      if (rows) credits.rows.forEach(function (r) { const y = 222 + r.y; if (y - scroll > -16 - E.EX && y - scroll < E.H + E.EX + 16) put(g, r.c, 160, y, 300); });
      g.restore();
      ringOut(g, t - 0.2, 1);
      if (t > 0.17) { const a = Math.max(0, 0.92 - (t - 0.17) * 3); if (a > 0) { g.fillStyle = 'rgba(255,250,230,' + a.toFixed(3) + ')'; page(g); } }
    }
    function creditsDraw(g) {                                 // הכול לפי השיר: מהדרופ הקרדיטים עולים, ומגיעים לסופם רגע לפני המכה האחרונה
      const Q = CFG.CUE, s = songNow(), t = s - Q.drop, f = s - Q.finale; g.fillStyle = '#000'; page(g);
      if (t < 0.05 || !credits) return;
      embers(g, t, f);
      creditsRoll(g, t, f, s);
      if (st.t > SKIPFROM && s < Q.fade) spaceHint(g, Math.min(1, (st.t - SKIPFROM) / 0.6) * clamp((Q.fade - s) / 0.6, 0, 1));
    }
    /* למטה: ציור של מקש הרווח, ולידו המילה. פס כהה מתחתיו, שהשורות שעולות ייעלמו בתוכו */
    function spaceHint(g, alpha) {
      const down = st.skipAt !== undefined, d = down ? 2 : 0, y = E.H + Math.round(E.EX / 2) - 19,       // צמוד לתחתית האמיתית (המסך הזה ממורכז)
         word = heb(T('boss.ui.skip'), 12, '#f2f4e4'), kw = 66, x = Math.round(160 - (kw + 6 + word.width) / 2), kx = x + word.width + 6;
      g.save(); g.globalAlpha = alpha;
      const gr = g.createLinearGradient(0, y - 11, 0, y - 1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, y - 11, E.W, 10); g.fillStyle = '#000'; g.fillRect(0, y - 1, E.W, 20);
      const block = function (bx, by, w, h, col) { g.fillStyle = col; g.fillRect(bx + 2, by, w - 4, h); g.fillRect(bx + 1, by + 1, w - 2, h - 2); g.fillRect(bx, by + 2, w, h - 4); };
      block(kx - 1, y + d, kw + 2, 17 - d, '#4a453c');                           // קו מסביב
      block(kx, y + 1 + d, kw, 15 - d, down ? '#8a6a14' : '#6a665e');            // דפנות
      block(kx, y + 1 + d, kw, 12, down ? '#ffd84a' : '#d8d4ca');                // פני המקש
      block(kx + 2, y + 2 + d, kw - 4, 9, down ? '#ffee9a' : '#f4f1ea');
      g.fillStyle = '#1c1812'; g.fillRect(kx + 19, y + 8 + d, kw - 38, 2); g.fillRect(kx + 19, y + 5 + d, 2, 3); g.fillRect(kx + kw - 21, y + 5 + d, 2, 3);       // הסימן של רווח
      g.drawImage(word, x, Math.round(y + 8 - word.height / 2));
      g.restore();
    }
    /* אחרי דילוג: הלוגו עולה לראש המסך ונשאר שם, פועם עם השיר שממשיך לנגן, והתפריט תחתיו */
    function endLogo(g) {
      if (!credits) return;
      const t = (performance.now() - ending) / 1000, q = ease(t / 0.7), s = SONG.node && SONG.ctx ? SONG.from + SONG.ctx.currentTime - SONG.began : 0, pulse = s && s < CFG.CUE.over ? songLevel(s) : 0, k = lerp(1, 0.62, q), mid = lerp(90, 46, q);
      g.fillStyle = '#000'; page(g); embers(g, 20 + t, 0);
      glow(g, 160, mid, 120 + pulse * 30, 0.22 + pulse * 0.18, '255,130,30');
      g.save(); g.translate(160, mid); g.scale(k * (1 + pulse * 0.05), k * (1 + pulse * 0.05));
      if (falafel) g.drawImage(falafel, -34, -70 - Math.round(pulse * 3), 68, 68);
      [[3, 3, credits.shade], [-1, 0, credits.shade], [1, 0, credits.shade], [0, -1, credits.shade], [0, 0, credits.logo]].forEach(function (o) { put(g, o[2], o[0], 16 + o[1], 270); });
      g.restore();
      txt(g, 'THE BIG FALAFEL', 160, Math.round(mid + lerp(38, 24, q)), 1, '#9fc8a8');
    }
    function creditsRoll(g, t, f, s) {
      const Q = CFG.CUE;
      if (f < 0) {
        const speed = (240 + credits.h) / (Q.finale - Q.drop - 3.4 - 0.9);
        logoBoom(g, t - 0.05, Math.max(0, t - 3.4) * speed, 0, true);
      } else {
        logoBoom(g, f, 0, f > 0.3 ? songLevel(s) : 0, false);
        BOOMS.slice(1).forEach(function (b) { ringOut(g, f - b, 0.6); });
        const dim = clamp((s - Q.fade) / (Q.over - Q.fade - 0.2), 0, 1); if (dim > 0) { g.fillStyle = 'rgba(0,0,0,' + dim.toFixed(3) + ')'; page(g); }
      }
    }
    function overlay(g) {
      const W = E.W, VH = E.VH, n = st.name, s = STATES[n], p = P();
      g.save(); g.imageSmoothingEnabled = false;
      g.save(); g.beginPath(); g.rect(0, -E.EX, W, VH + E.EX); g.clip();
      if (n === 'SQUEEZE_BOTTLE_LIFT' && lift) {
        const k = lift.p, up = ease((lift.up - 0.24) / 0.78), shake = lift.kick * 3, jx = rand(-shake, shake), jy = rand(-shake, shake);
        if (lift.up > 0.24 && window.DOOM_GRIP) { window.DOOM_GRIP.look(g); window.DOOM_GRIP.draw(g, 0, jx, lerp(200, 0, up) + jy); }       // הוא מונף אל מעל הראש. בזמן המשיכה הידיים מתחת לתמונה: רואים רק אותו נע
        const edge = 0.15 + k * 0.3 + lift.kick * 0.15, gr = g.createRadialGradient(160, 84, 60, 160, 84, 190); gr.addColorStop(0, 'rgba(150,0,0,0)'); gr.addColorStop(1, 'rgba(150,0,0,' + edge.toFixed(2) + ')'); g.fillStyle = gr; page(g);
        if (!lift.up) keycap(g, 244, 124);                    // בצד: שלא יסתיר את תחתית הבקבוק
      }
      if (n === 'CLIMB' && st.opened) { const q = (st.t - st.opened) / 0.75; if (q < 1) { const s = Math.sin(Math.PI * q); hand(g, 212 - s * 30 - look * 40, 196 - s * 92, 24, false, 0.74 - s * 0.1); } }       // היד דוחפת את הדלת
      if (n === 'PLANK_WALK' && window.DOOM_GRIP) {           // הסקוויזר מעל הראש, באותה אחיזה שבה יסחטו
        const u = st.lurch < 0 ? -1 : st.t - st.lurch, jolt = u < 0.5 ? 0 : Math.exp(-(u - 0.5) * 2.2), thud = st.thud || 0;
        const bx = Math.cos(p.bob * 0.5) * 8 - look * 40 + jolt * Math.sin(u * 19) * 30, up = u < 0 || u > 1.5 ? 0 : Math.sin(Math.PI * u / 1.5), by = Math.abs(Math.sin(p.bob * 0.5)) * 7 + thud * 8 + Math.sin(clock * 2.4) * 1.5 + jolt * 26 - up * 74 + Math.sin(clock * 37) * (0.6 + jolt * 2);       // כשהוא מזנק, הידיים נזרקות למעלה ונפתח אליו מבט
        gripAt = [bx, by]; window.DOOM_GRIP.look(g);
        g.save(); g.translate(160 + bx, 20 + by); g.rotate(Math.sin(p.bob * 0.5) * 0.035 + jolt * Math.sin(u * 14) * 0.13); g.translate(-160 - bx, -20 - by);
        window.DOOM_GRIP.draw(g, 0, bx, by); g.restore();
        if (u >= 0.5) for (let i = 0; i < 6; i++) { const x = hash3(i, 12, 8) < 0.5 ? 8 + hash3(i, 2, 19) * 62 : W - 8 - hash3(i, 2, 19) * 62, age = u - 0.5 - i * 0.05, y = 22 + hash3(i, 14, 6) * 100 + Math.max(0, age) * 2.4, r = 4 + hash3(i, 16, 4) * 7; if (age > 0 && age < 4.2) splat(g, x, y, r * (age > 3 ? 1 - (age - 3) / 1.4 : 1), 40 + i, Math.min(1, age * 5) * r * 1.4 + age * 5); }       // מה שניתז ממנו על העיניים
      }
      if (n === 'PLANK_SQUEEZE' && window.DOOM_GRIP) {
        const G = window.DOOM_GRIP, on = st.go && st.k < 1, wave = on ? st.squirt || 0 : 0, settle = 1 - ease(st.t / 0.6);
        const bx = -look * 60 + Math.sin(clock * 41) * wave * 3 + gripAt[0] * settle, by = Math.sin(clock * 2.4) * 1.5 + Math.sin(clock * 33) * wave * 2.5 + wave * 4 + st.kick * 3 + gripAt[1] * settle + (st.k >= 1 ? ease((st.fall - 1.4) / 0.75) * 300 : 0);       // בסוף הוא נשמט למטה, והתחתית שלו חולפת מול העיניים
        const pose = on ? (wave > 0.3 || st.kick > 0.4 ? 2 : 1) : st.k >= 1 && st.fall < 0.35 ? 1 : 0;       // אוחזות, נסגרות, ובכל גל או לחיצה מועכות עד הסוף
        const nx = G.mouth[0] + bx, ny = G.mouth[1] + by, thick = 0.5 + wave * 0.62;
        G.look(g);
        if (on) {                                             // הזרם: מהפיה למטה אל הכדור, איפה שהוא מופיע על המסך
          const c = camera(), dx = B.x - c.x, dy = B.y - c.y, depth = Math.max(1, dx * Math.cos(c.a) + dy * Math.sin(c.a)), side = -dx * Math.sin(c.a) + dy * Math.cos(c.a);
          const tx = clamp(W / 2 * (1 + side / (E.PLANE * depth)), 40, 280) + Math.sin(clock * 9) * 4, ty = clamp(c.hz - (R * B.sy * B.swell * 1.7 - c.z) * E.SCALE / depth, 128, 164) + Math.cos(clock * 7) * 3;       // הזרם נשפך למטה מהפיה, ולא נבלע מאחוריה
          const sx = nx, sy = ny - 2;
          const pts = []; for (let i = 0; i <= 30; i++) { const q = i / 30; pts.push([lerp(sx, tx, q) + Math.sin(q * 11 - clock * 40) * 4 * q, lerp(sy, ty, q), (6.5 - q * 3 + Math.sin(i * 1.7 - clock * 30) * 1.2) * thick]); }
          [['#4f7a24', 1.5, 0], ['#a8d462', 0, 0], ['#def59c', -0.55, -0.3]].forEach(function (l) { pts.forEach(function (o) { blot(g, o[0] + o[2] * l[2], o[1] + o[2] * l[2], l[1] > -0.5 ? o[2] + l[1] : o[2] * 0.4, l[0]); }); });      // קו כהה מסביב, גוף, וברק: זרם אחד ולא ריבועים
          for (let i = 0; i < 14 + Math.round(wave * 30); i++) { const a = hash3(i, 1, 2) * 6.28 + clock * 2, f = (hash3(i, 5, 1) + clock * 1.9) % 1, r = f * (30 + wave * 34); blot(g, tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.6 + f * f * 18, (1 + hash3(i, 3, 3) * 2.4) * (1 - f * 0.6), i % 3 ? '#a8d462' : '#def59c'); }
        }
        G.draw(g, pose, bx, by);
        if (st.k >= 1 && st.fall < 1.5) for (let i = 0; i < 4; i++) { const q = (st.fall * 1.3 + i * 0.27) % 1; blot(g, nx + Math.sin(i * 2.4) * 3, ny + 3 + q * q * 70, 3.2 * (1 - q * 0.5) * (1 - st.fall / 1.5), '#a8d462'); }       // טפטופים אחרונים
        st.splats.forEach(function (t0, i) { const age = st.t - t0; if (age < 0) return; const x = hash3(i, 8, 8) < 0.5 ? 4 + hash3(i, 2, 9) * 66 : W - 4 - hash3(i, 2, 9) * 66, y = 12 + hash3(i, 4, 6) * 108 + age * 1.6, r = 3 + hash3(i, 6, 4) * 7; splat(g, x, y, r, i, Math.min(1, age * 4) * r * 1.8 + age * 3.4); });       // כתמים על המסך: לא עיגול, אלא נתז עם נזילה
        if (st.go && st.k < 1) keycap(g, 236, 140);            // לצד הזרם, לא עליו
      }
      if (n === 'STEP_BACK' && st.t > 1.6) knifeHold(g, ease((st.t - 1.6) / 0.7));
      if (n === 'RUNUP') {
        if (st.go) knifeRun(g, st.run); else knifeHold(g, 1, 34 * ease((st.t - 0.15) / 1.1));       // כשהמבט עולה אל המסכים הסכין יורדת, שלא תסתיר את המילים
        if (!st.go && st.t > 0.35) keycap(g, 236, 143);
        if (st.go) { g.fillStyle = 'rgba(230,240,255,0.35)'; for (let i = 0; i < 22; i++) { const a = hash3(i, 3, 3) * 6.283, r = 80 + ((hash3(i, 7, 1) * 90 + clock * 320) % 110); g.save(); g.translate(160 + Math.cos(a) * r, 70 + Math.sin(a) * r * 0.7); g.rotate(a); g.fillRect(0, 0, 10 + st.run * 20, 1); g.restore(); } }
      }
      if (n === 'FINAL_JUMP') {                               // הסכין עולה, קווי המהירות נמוגים כשהזמן נמתח
        knifeJump(g, st.t);
        const fast = clamp((st.rate - 0.25) / 0.75, 0, 1); if (fast > 0) { g.fillStyle = 'rgba(230,240,255,' + (fast * 0.4).toFixed(2) + ')'; for (let i = 0; i < 24; i++) { const a = hash3(i, 3, 3) * 6.283, r = 76 + ((hash3(i, 7, 1) * 90 + clock * 300) % 110); g.save(); g.translate(160 + Math.cos(a) * r, 84 + Math.sin(a) * r * 0.7); g.rotate(a); g.fillRect(0, 0, 12 + fast * 24, 1); g.restore(); } }
      }
      if (n === 'BREACH' && !p.map && C.camsReady()) guideArrow(g, SPOT, 1.5);
      if (n === 'BACK_TO_LIFT' && !p.map) guideArrow(g, [CH.EL.x1, CY], 1.2);
      if (n === 'KNIFE_IMPACT') stab(g, st.t);
      if (n === 'STAB_FREEZE') impact(g);
      if (n === 'CINEMATIC_FALL') { g.fillStyle = 'rgba(230,240,255,0.3)'; for (let i = 0; i < 26; i++) { const x = hash3(i, 3, 7) * W, span = 190 + E.EX, y = (hash3(i, 9, 2) * span + clock * -420) % span; g.fillRect(Math.round(x), Math.round((y < 0 ? y + span : y) - E.EX), 1, 9 + hash3(i, 1, 5) * 18); } }
      const boom = n === 'EXPLOSION' && !st.shot, after = n === 'RETURN_TO_FPS';
      if (after && dark > 0) { g.fillStyle = 'rgba(0,0,0,' + dark.toFixed(3) + ')'; page(g); }          // כמעט חושך, והעשן והאור מעליו
      const blasting = n === 'EXPLOSION';
      if (boom) glow(g, 160, 94, 50 + st.t * 90, Math.max(0, 0.46 - st.t * 0.24), '215,255,150');
      if (smoke.length) cloud(g, blasting ? clamp(0.45 + st.t / 0.28, 0, 1) : 1, blasting ? Math.max(0, 0.55 - st.t * 0.26) : 0);
      if (blasting || after) debris2d(g, blasting ? st.t : -1);
      if (boom) glow(g, 160, 86, 105, (0.06 + Math.random() * 0.05) * clamp(1.4 - st.t * 0.4, 0.35, 1), '170,255,120');
      if (!after && dark > 0) { g.fillStyle = 'rgba(0,0,0,' + dark.toFixed(3) + ')'; page(g); }
      if (after) { const mad = anger(songNow()); if (mad > 0) { const gr = g.createRadialGradient(160, 84, 55, 160, 84, 190); gr.addColorStop(0, 'rgba(160,0,0,0)'); gr.addColorStop(1, 'rgba(160,0,0,' + ((0.14 + 0.42 * mad) * (0.8 + 0.2 * Math.sin(clock * 10))).toFixed(3) + ')'); g.fillStyle = gr; page(g); } phoneUI(g); }
      if (show && show.wash > 0.005) { const c = show.col; g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + show.wash.toFixed(3) + ')'; page(g); g.globalCompositeOperation = 'source-over'; }       // ההבזק של המסכים על כל התמונה
      if (white > 0) { g.fillStyle = 'rgba(244,255,226,' + Math.min(1, white).toFixed(3) + ')'; page(g); }
      g.restore();
      document.body.classList.toggle('boss-cine', !!s.cine);                             // בסצנות ההודעות יורדות לפס השחור התחתון, ולא מכסות את מה שקורה
      /* בקולנוע כל התמונה, עד השורה התחתונה שלה, יושבת באמצע המסך עם פס שחור שווה למעלה ולמטה (במקום שבו בדרך כלל החיים והתחמושת) */
      const mid = Math.round((E.H - VH) / 2), off = s.cine ? mid : Math.round(mid * (1 - rising()));     // כשהשליטה חוזרת התמונה עולה חזרה למקומה, והסרגל עולה מתחתיה
      if (off > 0) { const rows = VH + E.EX; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(g.canvas, 0, 0, W, rows, 0, off, W, rows); g.fillStyle = '#000'; g.fillRect(0, 0, W, off); if (s.cine) g.fillRect(0, rows + off, W, E.H - VH - off); g.restore(); }       // בפיקסלים של הקנבס עצמו
      if (n === 'ELEVATOR' && st.t < 6.4) {                  // צג הקומה במעלית: מספר הקומה וחץ למטה מהבהב
        g.save(); g.translate(0, off - E.EX); g.globalAlpha = clamp((6.4 - st.t) / 0.5, 0, 1);
        g.fillStyle = '#6a6e76'; g.fillRect(133, 15, 54, 17); g.fillStyle = '#080604'; g.fillRect(135, 17, 50, 13);
        txt(g, String(C.S.floorNo), 170, 19, 2, st.t < 4.9 ? '#ffb020' : '#7cff60');
        if (st.t >= 4.9 || (clock * 3) % 1 < 0.65) { g.fillStyle = st.t < 4.9 ? '#ffb020' : '#7cff60'; for (let i = 0; i < 4; i++) g.fillRect(143 + i, 20 + i * 2, 7 - i * 2, 2); }       // חץ למטה
        g.restore();
      }
      const bar = barOn && !s.noBar && !p.map;
      document.body.classList.toggle('boss-bar', bar && !s.cine);          // הדיבורים יורדים מתחת לפס החיים
      if (goalEl) goalEl.classList.toggle('hide', !!(s.cine || (s.locked && !s.goal) || p.map || n === 'DONE'));
      if (bar) {
        const y = (s.cine ? 1 : 3) - E.EX, x = 84, w = 152, f = clamp(hpf(), 0, 1);
        txt(g, T('boss.name'), 160, y, 1, '#ffd890');
        g.fillStyle = '#000'; g.fillRect(x - 2, y + 7, w + 4, 8); g.fillStyle = '#3a1008'; g.fillRect(x, y + 9, w, 4); g.fillStyle = broken ? '#9aa04a' : '#e02818'; g.fillRect(x, y + 9, Math.round(w * f), 4); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, y + 9, Math.round(w * f), 1);
        g.fillStyle = '#000'; [CFG.phase2At, CFG.glassAt].forEach(function (m) { g.fillRect(x + Math.round(w * m), y + 9, 1, 4); });
      }
      const centred = function (draw) { g.save(); g.translate(0, -Math.round(E.EX / 2)); draw(g); g.restore(); };       // מסכים שלמים (קרדיטים, סיום): באמצע, גם כשהתמונה גבוהה יותר
      if (n === 'CREDITS') centred(creditsDraw);
      if (n === 'DONE' && ending) centred(endLogo);
      if (n === 'VICTORY') centred(victory);
      if (veil) { g.fillStyle = 'rgba(0,0,0,' + (veil.hold > 0 ? 1 : 1 - ease(veil.t / 1.6)).toFixed(3) + ')'; page(g); }       // הכניסה ההדרגתית של הטעינה הראשונה
      g.restore();
    }
    function victory(g) {                                     // מסך סיום משימה: ממשלתי ורציני
      const W = E.W, H = E.H, t = st.t, show = function (d) { return t > d; };
      g.fillStyle = 'rgba(4,10,8,' + Math.min(0.97, t * 1.4).toFixed(2) + ')'; page(g);
      if (t < 0.5) return;
      g.strokeStyle = '#5f8a6a'; g.strokeRect(7.5, 7.5, W - 15, H - 15); g.strokeRect(10.5, 10.5, W - 21, H - 21);
      g.fillStyle = '#5f8a6a'; for (let x = 16; x < W - 16; x += 6) { g.fillRect(x, 14, 3, 1); g.fillRect(x, H - 15, 3, 1); }
      if (healthLogo.complete && healthLogo.naturalWidth) { g.fillStyle = '#e9ecdf'; g.fillRect(145, 19, 30, 40); g.imageSmoothingEnabled = true; g.drawImage(healthLogo, 147, 20, 26, 38); g.imageSmoothingEnabled = false; }
      if (show(0.7)) txt(g, 'MINISTRY OF HEALTH', 160, 65, 1, '#9fc8a8');
      if (show(0.9)) { g.fillStyle = '#5f8a6a'; g.fillRect(60, 74, 200, 1); }
      if (show(1.1)) txt(g, 'BOSS DEFEATED', 160, 81, 3, '#f2f4e4', '#1a3a24');
      if (show(1.5)) txt(g, T('boss.name'), 160, 104, 2, '#ffd890');
      if (show(1.9)) { txt(g, 'MINISTRY OF HEALTH', 160, 121, 1, '#c8d8c8'); txt(g, 'MH-8821-B', 160, 129, 1, '#c8d8c8'); }
      if (show(2.5)) { const k = Math.max(1, 2.2 - (t - 2.5) * 8); g.save(); g.translate(160, 155); g.rotate(-0.09); g.scale(k, k); g.fillStyle = 'rgba(4,10,8,0.9)'; g.fillRect(-50, -11, 100, 22); g.strokeStyle = '#e8402c'; g.lineWidth = 2; g.strokeRect(-50, -11, 100, 22); txt(g, 'TERMINATED', 0, -5, 2, '#e8402c', null); g.restore(); }
      if (show(3.2)) { txt(g, 'TIME ' + E.fmtTime(st.time).replace(':', ' M ') + ' S', 160, 170, 1, '#7fa488'); if (Math.floor(t * 2) % 2) txt(g, 'PRESS E', 160, 177, 1, '#f2f4e4'); }
    }

    /* ---------- חיבור ---------- */
    function init(engine) { E = engine; C.init(E); glassTextures(); C.glassTextures(); loadImages(); loadLyrics(); loadSong(); if (window.DOOM_MIX) window.DOOM_MIX.init({ stages: STAGES, voice: Object.keys(CFG.voice).length > 0, now: stageNow, onJump: jumpStage, onRestart: replay, onToggle: function (open) { E.freeMouse(open); } }); }
    function deathRows() { died = true; objective(''); const S = E.S(); const rows = [['נהרגת על ידי', S.killer], ['זמן', E.fmtTime(S.time)]]; if (checkpoint) rows.push(['ממשיכים', 'מהזכוכית השבורה']); else if (reached2) rows.push(['ממשיכים', 'מהפאזה השנייה']); return rows; }
    /* ---------- אדמין: קפיצה לכל סצנה. מתחילים קרב חדש ומריצים אותו בשקט ובמהירות עד שמגיעים אליה, כך שהאולם נראה בדיוק כמו שהוא אמור ---------- */
    const SCENES = [['הירידה במעלית', 'ELEVATOR'], ['סיור באולם', 'INTRO'], ['מאור מביט', 'LOOK'], ['לפני הקרב', 'READY'], ['קרב: שלב ראשון', 'PHASE_1'], ['בריכת החריף', 'LAVA_DIVE'], ['קרב: שלב שני, בוער', 'PHASE_2'], ['הזגוגית נסדקת', 'GLASS_DESTRUCTION'], ['קצר בכבלים', 'CABLE_SHORT'], ['הזגוגית מתפוצצת', 'WINDOW_BREAK'],
      ['הדרך אל המסכים', 'BREACH'], ['מול המסכים', 'CONSOLE'], ['המסמך', 'DOCUMENT'], ['קמים מהמסמך', 'AFTER_READ'], ['המדרגות', 'CLIMB'], ['מרימים את הבקבוק', 'SQUEEZE_BOTTLE_LIFT'], ['הקרש', 'PLANK_WALK'], ['הסחיטה', 'PLANK_SQUEEZE'],
      ['לוקחים תנופה', 'STEP_BACK'], ['לפני הזינוק', 'RUNUP'], ['הקפיצה', 'FINAL_JUMP'], ['הסיבוב', 'CINEMATIC_ORBIT'], ['הצלילה', 'CINEMATIC_FALL'], ['הדקירה', 'KNIFE_IMPACT'], ['הפיצוץ', 'EXPLOSION'], ['הטלפון', 'RETURN_TO_FPS'], ['הקרדיטים', 'CREDITS'], ['הנחיתה', 'EXPLOSION', 'land']];       // השלישי (רשות): רגע בתוך הסצנה, שנייה לפניו
    /* מהפאנל של הווליום: קפיצה לשלב, או הרצה של הכל מההתחלה */
    function jumpStage(id) {
      const s = STAGES.filter(function (x) { return x.id === id; })[0]; if (!s) return;
      if (id === 'lift') { replay(); return; }
      jumpTo(s.state);
      if (id === 'p1') { SONG.mute = true; const vol = E.SET.sfx; E.SET.sfx = 0; for (let i = 0; i < 400 && st.asleep; i++) window.DOOM.update(0.05); E.SET.sfx = vol; SONG.mute = false; }
      const from = id === 'phone' ? CFG.CUE.ring - 0.4 : id === 'rage' ? shakeAt() - 1.4 : 0;          // שלבים שמתחילים באמצע הסצנה: ממשיכים בשקט עד אליהם
      if (from) { SONG.mute = true; const vol = E.SET.sfx; E.SET.sfx = 0; for (let i = 0; i < 600 && songNow() < from; i++) window.DOOM.update(0.05); E.SET.sfx = vol; SONG.mute = false; }
      SONG.level = null;
    }
    function replay() { checkpoint = false; reached2 = false; died = false; E.restart(); veil = null; }
    function jumpTo(target, cue) {
      const vol = E.SET.sfx; E.SET.sfx = 0; SONG.mute = true;                   // בלי כל הצלילים של מה שדילגנו עליו, והשיר יצא מהמקום הנכון כשנגיע
      try {
        checkpoint = false; reached2 = false; died = false; E.restart(); veil = null;
        for (let i = 0; i < 12000 && st.name !== target; i++) {
          if (st.name === 'PHASE_1' || st.name === 'PHASE_2') { const first = st.name === 'PHASE_1'; BE.hp = CFG.hp * (first ? CFG.phase2At : CFG.glassAt); barOn = true; go(first ? 'LAVA_DIVE' : 'GLASS_DESTRUCTION'); continue; }       // מדלגים על הקרב עצמו
          if (st.name === 'BREACH' && st.t > 2.4) { stand(SPOT[0], SPOT[1], 0); go('CONSOLE'); continue; }
          window.DOOM.update(0.05);
        }
        if (cue) for (let i = 0; i < 2000 && songNow() < CFG.CUE[cue] - 1; i++) window.DOOM.update(0.05);       // מריצים בשקט עד שנייה לפני הרגע
        E.note('', 0.01);
      } finally { E.SET.sfx = vol; SONG.mute = false; }
    }
    function sceneMenu(add, mode) {
      const get = function (id) { return document.getElementById(id); }, body = get('ovBody');
      get('ovTitle').textContent = 'אדמין: לאן לקפוץ?'; get('ovText').style.display = 'none'; body.textContent = ''; get('panel').classList.add('wide');
      const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;direction:rtl';
      SCENES.forEach(function (s, i) { const b = add((i + 1) + '. ' + s[0], function () { jumpTo(s[1], s[2]); }); b.style.cssText = 'margin:0;font-size:13px;padding:8px 4px'; grid.appendChild(b); });
      body.appendChild(grid);
      add('חזרה', function () { E.openMenu(mode, mode === 'pause' ? 'הפסקה' : hooks.title, mode === 'start' ? hooks.intro : ''); }, 'primary');
      get('panel').scrollTop = 0;
    }
    function menu(add, mode) {
      add('אדמין: קפיצה לסצנה', function () { sceneMenu(add, mode); });
      if ((checkpoint || reached2) && mode !== 'start') add('להתחיל את כל הקרב מחדש', function () { checkpoint = false; reached2 = false; died = false; E.restart(); });
      add('חזרה למעבדה', function () { location.href = 'doom.html?level=lab'; });
    }
    function hud(g) {
      const p = P();
      E.text3(g, 'MH-8821-B', 238, 3, '#d8c89a'); E.text3(g, 'GREN ' + p.ammo.gren, 238, 10, '#d8c89a');
      E.text3(g, 'BULL ' + p.ammo.bull + ' SHEL ' + p.ammo.shel, 238, 17, '#c8b888'); E.text3(g, 'CELL ' + p.ammo.cell + ' ROCK ' + p.ammo.rocket, 238, 24, '#c8b888');
    }
    const rising = function () { return st.name === 'PHASE_1' && st.opened && st.t < 0.6 ? ease(st.t / 0.6) : 1; };       // הרגע שבו השליטה חוזרת
    function view() { const s = STATES[st.name], up = rising(); return { noWeapon: !!(s.noWeapon || s.locked), cine: !!s.cine, noMap: !!(s.cine || s.noWeapon || up < 1), hudUp: up }; }
    function camera() { if (!cam) return null; return look && !STATES[st.name].third ? { x: cam.x, y: cam.y, z: cam.z, a: cam.a + look, hz: cam.hz } : cam; }
    const hooks = {
      boss: true, title: 'THE BIG FALAFEL', intro: 'המעבדה המסווגת של משרד הבריאות. משהו ענק מחכה בתחתית המעלית. אזהרה: יש הבהובים חזקים (אפשר לעדן בהגדרות).',
      help: 'להוריד לבוס את החיים עם כל הנשקים, להתחמק מהגלגול, מהירי, מגלי ההלם (קופצים מעליהם) ומהגשם. אויבים באים מפורטלים: יורים בעין שלידם כדי לסגור.',
      bossHit: bossHit, target: target, hint: hint, use: use, key: key, fire: fire, overlay: overlay, view: view, deathRows: deathRows, menu: menu, hud: hud,
      music: function () { return null; },                    // בלי הריף של המנוע: המוזיקה כאן היא השירים (הפסקול למעלה)
      sfxGain: sfxGain, freeMouse: function () { return !!(window.DOOM_MIX && window.DOOM_MIX.isOpen()); },
      look: turn,
      locked: function () { return !!STATES[st.name].locked; },
      noSwitch: function () { const s = STATES[st.name]; return !!(s.locked || s.carry); },
      safe: function () { return !isCombat(); },
      speed: function () { return 1; },
      ground: function (x, y, z) { return C.ground(x, y, z); },
      barred: function (b, x, y, r) { return C.barred(b, x, y, r); },
      modal: function (e) {
        if (st.name === 'DOCUMENT') { if (e.code === 'Escape') return false; e.preventDefault(); if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') turn(e.code === 'ArrowLeft' ? -0.09 : 0.09); return true; }       // המסמך רץ בקצב שלו. Escape להפסקה
        return docModal(e);
      },
    };
    return {
      layout: layout, furnish: furnish, newGame: newGame, update: update, init: init, hooks: hooks, sprites: sprites, quads: quads, mood: mood, fxPower: fxPower, floorFx: floorFx, camera: camera, screenState: screenState,
      walls: C.walls, prerender: C.prerender, chamber: C, lights: lights,
      timeScale: worldRate, frozen: function () { return false; },       // שום רגע לא קופא
      get song() { return SONG; }, paused: function (on) { SONG.hold = on; if (on) { if (!ending) songStop(); voiceStop(false); } if (docShow) { docShow.el.style.visibility = on ? 'hidden' : ''; } if (goalEl) goalEl.style.visibility = on ? 'hidden' : ''; },
      get state() { return st.name; }, get stateTime() { return st.t; }, get ball() { return B; }, get enemy() { return BE; }, get lift() { return lift; }, get portals() { return PORTS; }, go: function (n) { go(n); }, press: press, CFG: CFG, STATES: Object.keys(STATES), STAGES: STAGES, get stage() { return stageNow(); },
    };
  }

  window.DOOM_BOSS = { MW: MW, MH: MH, TALL: TALL, setup: setup, readDoc: readDoc, modal: docModal, seen: seenDoc, paperTexture: paperTexture, text: T };
})();
