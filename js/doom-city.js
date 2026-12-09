/* שלב 2: העיר (doom.html?level=city). הדרך מחנות הפלאפל אל משרד הבריאות. המנוע: js/doom.js ו-js/doom-lab.js, שמתחבר לכאן.
   הטקסטורות, השמיים, העצים, האש והאזרחים: Freedoom (רישיון BSD), ב-assets/doom/lab. הזומבים, המכוניות, הפנסים והארגזים: הציורים שכבר במשחק.
   הטקסטים: js/content/doom/city.js

   החוק של השלב: רחוב חשוך הוא רחוב חסום. בכל אזור מצילים את מי שתקוע, ואז מדליקים (ארון חשמל או גנרטור), והפנסים נדלקים אל האזור הבא.
   0 הרחוב של החנות → 1 הכביש הראשי → 2 הפארק → 3 הכיכר → 4 משרד הבריאות (לובי, מדרגות, מעלית) → המעבדה. */
(function () {
  'use strict';
  const MW = 96, MH = 56, TALL = 2.0;
  const DARK = 0.1, SPEED = 12;                                // כמה אור נשאר ברחוב כבוי, וכמה תאים בשנייה גל ההדלקה עובר
  const T = function (id) { const e = window.CONTENT.get(id); return e ? e.show : id; };
  const fill2 = function (id, n, m) { return T(id).replace('{n}', n).replace('{m}', m); };

  /* ---------- מה יש בכל אזור ---------- */
  const SURVIVORS = [[0, 18.5, 45.8], [1, 14.5, 25.2], [1, 40.5, 30.4], [2, 50.5, 11], [2, 63.5, 35.5], [3, 70, 42], [3, 79.2, 33.5]];
  const FOES = [
    { walker: [[14, 43.5], [17.5, 41.6], [21.5, 44.6], [23.5, 41]], runner: [[22.5, 46.6]] },
    { walker: [[23.5, 29], [20, 27], [26.5, 30], [33, 29], [42, 28], [13.5, 30], [24, 34.5]], runner: [[29, 25], [37, 25.4], [15, 28]], chef: [[39, 28]] },
    { walker: [[52, 15], [60, 14], [64, 24], [49, 22], [57, 33]], runner: [[51, 35], [62, 11]], beast: [[59.5, 28]], skull: [[55, 9.5]] },
    { walker: [[71, 35], [79, 37.5], [70.5, 39.5], [76, 44]], runner: [[73, 43], [79.5, 43]], imp: [[69, 44], [80, 36]], knight: [[75.5, 26.5]] },
    { walker: [[72, 12], [79.5, 19.5], [80, 11], [89, 10], [90, 20], [88.5, 17]], chef: [[78, 13]], beast: [[91, 11.5]], runner: [[71, 17]] },
  ];
  const KIND = { walker: 'city_walker', runner: 'city_runner', chef: 'city_chef', beast: 'lab_beast', skull: 'lab_skull', imp: 'lab_imp', knight: 'lab_knight' };
  const KNIGHTROOM = [70, 24, 80, 31];                          // השריונר ליד הכניסה: איתו נלחמים לבד
  const ITEMS = {
    bull: [[7, 46.5], [12, 40.6], [36, 24.7], [29, 31.4], [46.8, 21], [66, 20], [71, 26], [82, 15], [88, 21]],
    bullbox: [[24.6, 46.8], [43.5, 24.6], [47, 37.4], [68.6, 27], [80.4, 29.5], [80.6, 20.6], [92, 9]],
    shel: [[30.5, 31], [13, 25], [65, 8.8], [52, 37.4], [71, 20], [84.5, 13.6]],
    shelbox: [[44, 25.5], [46.8, 15], [71.2, 11.2], [80, 41.5], [87, 8.8]],
    health: [[14, 41], [19, 24.6], [48, 31], [66, 15], [78, 31.5], [86.5, 21.5]],
    medkit: [[34, 31.4], [56, 37.4], [74, 44.4], [70.6, 20.6], [92, 21.5]],
    stim: [[11, 46.8], [23.2, 37], [49, 9], [58, 37], [69, 33], [76, 19]],
    gren: [[2.6, 46.6], [25, 29.2], [65.4, 23], [76.5, 38], [81, 10.6], [89, 15]],
    bonus: [[24, 40.5], [23.8, 35.5], [23.8, 34.5], [46.8, 27.5], [47.8, 27.5], [75.5, 21], [75.5, 20], [82.5, 15], [83.5, 15], [84.5, 15], [85.5, 15]],
    shard: [[8.5, 41.8], [32, 24.6], [62, 30.5], [74, 33]],
    armor: [[43.6, 31.2], [68.6, 38]],
    shotgun: [[24.2, 25.4]],                          // הנשק היחיד שמוצאים בדרך. הכבדים מחכים במעבדה
    cell: [], backpack: [[64.6, 37.6]],
  };
  /* איפה חוזרים אחרי מוות (לפי האזור האחרון שנדלק) */
  const BACK = [[3.5, 43.5, 0], [23.9, 40.8, -Math.PI / 2], [43.4, 27.9, 0], [65.4, 31.9, 0], [75.9, 25.6, -Math.PI / 2]];
  const ALCOVES = [[50, 6, 51, 7, 51, 7], [60, 6, 61, 7, 61, 7], [44, 12, 45, 13, 45, 13], [44, 34, 45, 35, 45, 35], [50, 39, 51, 40, 51, 40], [62, 39, 63, 40, 63, 40], [67, 12, 68, 13, 68, 13], [67, 18, 68, 19, 68, 19]];
  const HOLD = 25, WAVE = ['walker', 'walker', 'runner', 'walker', 'runner', 'beast', 'walker', 'chef', 'runner', 'walker', 'runner', 'beast', 'walker', 'runner', 'chef', 'walker'];
  /* ריפים שכבר במשחק (התחנות של הרדיו ב-js/doom.js): איטי ומאיים בדרך, ומהיר כשהגנרטור עובד */
  const SLOW = { riff: [55, 55, 82.4, 55, 55, 98, 55, 92.5, 55, 55, 82.4, 55, 55, 110, 98, 92.5], bpm: 100, wave: 'square' };
  const FAST = { riff: [110, 110, 220, 110, 165, 110, 247, 110, 110, 110, 220, 110, 196, 110, 247, 165], bpm: 184, wave: 'sawtooth' };

  function setup(K) {
    const TEX = K.TEX, TYPES = K.TYPES;
    let E = null, W = null;
    const PW = new Float32Array(MW * MH);                       // כמה מהאור של התא דלוק
    const GATES = [], LAMPS = [], FIRES = [], CARS = [], THINGS = [], SWITCH = [], ZMAX = [1, 1, 1, 1, 1], CELLS = [[], [], [], [], []];
    let GEN = null, FOLK = [], clock = 0, litZone = 0, WAVES = [], seen = 0, bump = 0, retry = false, cp = { zone: 0 }, goalEl = null, goalText = '', flow = null, flowN = -1, leaving = null, rescued = 0, arriving = false;
    const LIFT = function () { return window.DOOM_LIFT; };
    let CAB = null;

    Object.assign(TYPES, {
      city_walker: { name: 'מלצר זומבי', wave: 'walker', hp: 34, speed: 1.5, dmg: 9, h: 0.68, blood: [150, 20, 20], score: 10, walk: 'A', attack: 'A', pain: 'A', die: 'A', dieT: 0.8, sight: 10 },
      city_runner: { name: 'שליח זומבי', wave: 'runner', hp: 22, speed: 2.9, dmg: 7, h: 0.64, blood: [120, 10, 10], score: 15, walk: 'A', attack: 'A', pain: 'A', die: 'A', dieT: 0.8, sight: 10, rate: 0.75 },
      city_chef: { name: 'שף זומבי', wave: 'tank', hp: 150, speed: 1.15, dmg: 22, h: 0.9, hm: 1.15, blood: [110, 18, 18], score: 40, painC: 0.3, walk: 'A', attack: 'A', pain: 'A', die: 'A', dieT: 0.9, sight: 10, rate: 1.1 },
    });

    /* ---------- המפה ---------- */
    const zoneArea = function (zone, rect, walls, floor, extra) { return K.area(rect, walls, floor, (extra && extra.ceil) || 'CEIL5_1', (extra && extra.light) || 0.56, Object.assign({ zone: zone, sky: true, map: 'road' }, extra || {})); };
    function layout() {
      const FRONT = ['BRICK7', 'BRWINDOW', 'BRICK1', 'BRWINDOW', 'STUCCO'], ROAD = ['STUCCO2', 'BRWINDOW', 'CEMENT7', 'BRWINDOW', 'BRICK5'], PARK = ['A-BRICK1', 'BRICK1', 'BRWINDOW', 'A-BRICK1'], SQUARE = ['STONE2', 'BRWINDOW', 'STONE2', 'CEMENT7'], HALL = ['GRAYBIG', 'GRAY1', 'MARBGRAY', 'GRAY1'];
      const walk = { map: 'walk' };
      /* 0: הרחוב של החנות */
      zoneArea(0, [2, 40, 25, 41], FRONT, 'FLAT5_4', walk); zoneArea(0, [2, 42, 25, 45], FRONT, 'FLAT1'); zoneArea(0, [2, 46, 25, 47], FRONT, 'FLAT5_4', walk);
      /* 1: החיבור והכביש הראשי. השורה הראשונה היא השער */
      zoneArea(1, [22, 39, 25, 39], ROAD, 'FLAT5_4', walk);
      zoneArea(1, [22, 32, 22, 38], ROAD, 'FLAT5_4', walk); zoneArea(1, [23, 32, 24, 38], ROAD, 'FLAT1'); zoneArea(1, [25, 32, 25, 38], ROAD, 'FLAT5_4', walk);
      zoneArea(1, [12, 24, 44, 25], ROAD, 'FLAT5_4', walk); zoneArea(1, [12, 26, 44, 29], ROAD, 'FLAT1'); zoneArea(1, [12, 30, 44, 31], ROAD, 'FLAT5_4', walk);
      /* 2: הפארק */
      zoneArea(2, [45, 26, 45, 29], PARK, 'RROCK09', { map: 'path' });
      zoneArea(2, [46, 8, 66, 38], PARK, 'GRASS1', { map: 'grass' });
      zoneArea(2, [46, 26, 57, 29], PARK, 'RROCK09', { map: 'path' }); zoneArea(2, [54, 20, 57, 33], PARK, 'RROCK09', { map: 'path' }); zoneArea(2, [58, 30, 66, 33], PARK, 'RROCK09', { map: 'path' });
      zoneArea(2, [47, 10, 52, 13], PARK, 'GRASS2', { map: 'grass' }); zoneArea(2, [59, 34, 65, 37], PARK, 'GRASS2', { map: 'grass' });
      ALCOVES.forEach(function (a) { K.area(a, ['BRICK1'], 'FLAT1', 'FLAT1', 0.16, { zone: 2, sky: false, map: 'dark', dim: true }); });
      /* 3: הכיכר שלפני משרד הבריאות */
      zoneArea(3, [67, 30, 67, 33], SQUARE, 'FLAT3', { map: 'walk' });
      zoneArea(3, [68, 24, 80, 44], SQUARE, 'FLAT3', { map: 'walk' }); zoneArea(3, [73, 24, 77, 44], SQUARE, 'FLAT20', { map: 'walk' });
      /* 4: משרד הבריאות: הכניסה, הלובי, המדרגות, האולם העליון והמעלית */
      const inside = { zone: 4, sky: false, map: 'in', lamp: 'AQF063' };
      K.area([74, 22, 77, 23], HALL, 'FLAT20', 'CEIL5_1', 0.55, inside);
      K.area([70, 10, 81, 21], HALL, 'FLAT20', 'CEIL5_1', 0.56, inside);
      K.area([82, 13, 85, 17], HALL, 'FLAT20', 'CEIL5_1', 0.6, inside);
      K.area([86, 8, 92, 22], HALL, 'FLAT3', 'CEIL5_1', 0.58, inside);
      K.area([93, 14, 94, 16], ['SHAWN2'], 'FCGRATE2', 'CEIL3_5', 0.85, { zone: 4, sky: false, map: 'in', lamp: 'AQF063' });
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const a = K.AREAS[K.AID[y * MW + x]]; if (a) CELLS[a.zone].push(y * MW + x); }
      GATES.push({ zone: 1, rect: [22, 39, 25, 39] }, { zone: 2, rect: [45, 26, 45, 29] }, { zone: 3, rect: [67, 30, 67, 33] }, { zone: 4, rect: [74, 22, 77, 23] });
      PW.fill(1); for (let z = 1; z < 5; z++) CELLS[z].forEach(function (i) { PW[i] = DARK; });
    }

    /* ---------- מה עומד ברחוב ---------- */
    function furnish(w, tools) {
      W = w; const P = K.PROPS;
      const circle = tools.circle;
      const thing = function (name, x, y, r, extra) { P.push(Object.assign({ kind: 'lab', thing: name, x: x, y: y }, extra || {})); if (r) circle(x, y, r); };
      const flat = function (name, x, y) { thing(name, x, y, 0); };
      const fire = function (x, y, h, lift) { thing('FIREA0', x, y, 0, { anim: ['FIREA0', 'FIREB0', 'FIREC0', 'FIRED0', 'FIREE0', 'FIREF0', 'FIREG0', 'FIREH0'], h: h || 0.6, lift: lift || 0, glow: true }); FIRES.push({ x: x, y: y, z: (lift || 0) + (h || 0.6) * 0.5, p: Math.random() * 9 }); };
      const can = function (x, y) { thing('FCANA0', x, y, 0.2, { anim: ['FCANA0', 'FCANB0', 'FCANC0'], glow: true }); FIRES.push({ x: x, y: y, z: 0.65, p: Math.random() * 9 }); };
      const lamp = function (zone, x, y) { LAMPS.push({ zone: zone, x: x, y: y, on: false }); circle(x, y, 0.13); };
      const car = function (kind, x, y, v) { CARS.push({ kind: kind, x: x, y: y, v: v || 0 }); circle(x, y, 0.6); if (kind === 'burnt') FIRES.push({ x: x, y: y, z: 0.5, p: Math.random() * 9 }); };
      const solid = function (name, x, y, h, r) { THINGS.push({ name: name, x: x, y: y, h: h }); circle(x, y, r); };
      const burnt = function (x, y) { car('burnt', x, y, 3); fire(x - 0.02, y + 0.02, 0.42, 0.22); };
      const tree = function (kind, x, y) {
        if (kind === 'half') { THINGS.push({ name: 'half', x: x, y: y, h: 0 }); circle(x, y, 0.26); }
        else thing(kind === 'dead' ? 'TRE2A0' : kind === 'stump' ? 'TRE1A0' : 'SMITA0', x, y, 0.26);
      };
      const burning = function (x, y) { tree('dead', x, y); fire(x + 0.03, y + 0.02, 0.75, 0.75); thing('FIREC0', x - 0.04, y - 0.01, 0, { anim: ['FIREE0', 'FIREF0', 'FIREG0', 'FIREH0', 'FIREA0', 'FIREB0'], h: 0.42, lift: 0.02, glow: true }); };

      /* 0: הרחוב של החנות. הרכב של מאור, ומאחוריו דלת החנות */
      CARS.push({ kind: 'maor', x: 5.2, y: 41.1, v: 0 }); circle(5.2, 41.1, 0.6);
      burnt(12.4, 44.7); car('over', 20.8, 41.4, 1); car('plain', 9.4, 47, 2);
      can(8.2, 47.4); can(15.6, 46.9);
      lamp(0, 6.5, 40.3); lamp(0, 12.5, 47.7); lamp(0, 18.4, 40.3); lamp(0, 23.8, 47.7);
      solid('crate', 10.2, 40.4, 0.4, 0.28); solid('crate', 10.9, 40.5, 0.4, 0.28); solid('trash', 16.4, 40.35, 0.3, 0.18); solid('bench', 14.4, 47.55, 0.32, 0.3); solid('barrier', 20.2, 46.2, 0.42, 0.34);
      flat('PLAYN0', 9.6, 45.4); flat('POSSL0', 17.2, 43.2); flat('POB1A0', 12.9, 43.4);
      /* 1: הכביש הראשי */
      lamp(1, 13.5, 24.4); lamp(1, 20.5, 31.6); lamp(1, 27.5, 24.4); lamp(1, 34.5, 31.6); lamp(1, 41.5, 24.4); lamp(1, 22.3, 35.5);
      car('over', 17.2, 28.3, 0); burnt(30.4, 26.3); burnt(36.2, 29.7); car('plain', 24.8, 30.9, 1); car('plain', 40.2, 24.9, 3); car('over', 25.4, 25.1, 2);
      solid('barrier', 28.3, 29.3, 0.42, 0.34); solid('barrier', 28.4, 28.4, 0.42, 0.34); solid('crate', 33.4, 24.5, 0.4, 0.28); solid('crate', 34.1, 24.5, 0.4, 0.28); solid('trash', 12.5, 25.6, 0.3, 0.18); solid('barrier', 22.4, 33, 0.42, 0.34);
      tools.barrel(31.4, 27.4); tools.barrel(38.5, 26.4); tools.barrel(16.5, 30.8);
      can(23.2, 36.4); can(43.4, 30.6); fire(17.8, 28.7, 0.32, 0);
      flat('PLAYW0', 21.4, 28); flat('POSSL0', 32, 30.4); flat('POL5A0', 27, 26.6); flat('PLAYN0', 37.6, 27.4);
      /* 2: הפארק הנטוש */
      [[49, 16], [61.4, 12], [48.4, 33.2], [63.2, 27], [58.4, 36], [52.2, 20.4], [65, 18.6]].forEach(function (c) { tree('dead', c[0], c[1]); });
      [[55.2, 10.4], [64.4, 22], [50.4, 29.8], [47.4, 19]].forEach(function (c) { tree('stump', c[0], c[1]); });
      [[57.4, 16.2], [47.3, 24], [62, 35.2], [53.4, 31.6]].forEach(function (c) { tree('half', c[0], c[1]); });
      [[65.4, 9.4], [47.2, 9.2], [65.6, 37.4], [53.2, 37.2]].forEach(function (c) { tree('green', c[0], c[1]); });
      burning(53.4, 13.2); burning(60.4, 24.2); burning(49.2, 36.2); burning(59.4, 18.6);
      solid('bench', 51.4, 25.5, 0.32, 0.3); solid('bench', 60.2, 29.4, 0.32, 0.3); solid('bench', 53.4, 33.8, 0.32, 0.3); solid('bench', 58.4, 25, 0.32, 0.3); solid('trash', 50.6, 25.4, 0.3, 0.18);
      lamp(2, 47, 25.4); lamp(2, 53.6, 30.4); lamp(2, 58.4, 20.6); lamp(2, 65, 34.4); lamp(2, 53.6, 12.4); lamp(2, 61.4, 17); lamp(2, 51, 36.6);
      tools.barrel(62.4, 21.2); tools.barrel(50.4, 19.2); can(58, 22.6);
      flat('PLAYN0', 55.6, 27.8); flat('POSSL0', 59, 31.6); flat('POB2A0', 52, 23); flat('PLAYW0', 62.6, 15.4);
      /* 3: הכיכר */
      solid('barrier', 71.6, 30.2, 0.42, 0.34); solid('barrier', 72.6, 30.2, 0.42, 0.34); solid('barrier', 78, 29.2, 0.42, 0.34); solid('barrier', 77, 36.4, 0.42, 0.34); solid('barrier', 71.4, 36.8, 0.42, 0.34);
      burnt(70.6, 36.2); burnt(78.4, 34.8); car('over', 74.4, 41.2, 3); car('plain', 69.4, 43.2, 0);
      solid('crate', 79.6, 40.2, 0.4, 0.28); solid('crate', 79.7, 39.4, 0.4, 0.28); solid('crate', 68.5, 25.2, 0.4, 0.28);
      lamp(3, 68.6, 29.4); lamp(3, 80.4, 27.6); lamp(3, 68.6, 44.4); lamp(3, 80.4, 44.4); lamp(3, 73.4, 25.4); lamp(3, 77.8, 25.4); lamp(3, 73.4, 36); lamp(3, 77.8, 36);
      can(71.4, 24.4); can(80.4, 24.4); tools.barrel(75.8, 33.6);
      flat('PLAYN0', 75, 30.6); flat('PLAYW0', 72.4, 39.4); flat('POSSL0', 76.6, 27.4); flat('POL5A0', 70.4, 28);
      /* 4: הלובי ולמעלה */
      deskBox(74.4, 14.6, 2.6, 0.6);
      flat('PLAYN0', 71.6, 19.4); flat('POSSL0', 78.4, 15.6); flat('POB1A0', 73, 12.6); flat('POL5A0', 76.4, 18); flat('PLAYW0', 90, 13); flat('POB2A0', 87.6, 18.6);
      thing('ELECA0', 70.5, 10.5, 0.28, { h: 1.7, glow: true }); thing('ELECA0', 81.5, 21.5, 0.28, { h: 1.7, glow: true }); thing('ELECA0', 86.5, 8.5, 0.28, { h: 1.35, glow: true }); thing('ELECA0', 86.5, 22.5, 0.28, { h: 1.35, glow: true });
      tools.barrel(80.4, 20.4); tools.barrel(72.4, 10.8);

      /* ---------- מלבנים: חזית החנות, שלטים, הדלתות השבורות, המדרגות, המעלית וארונות החשמל ---------- */
      const q = K.quad;
      const both = function (o, u, v, tex, extra) { q(o, u, v, tex, extra); q([o[0] + u[0], o[1] + u[1], o[2] + u[2]], [-u[0], -u[1], -u[2]], v, tex, extra); };
      q([2.012, 45.15, 1.3], [0, -1.15, 0], [0, 0, -1.3], 'DOOR1', { gain: 1.4 });
      q([2.02, 45.95, 1.93], [0, -2.75, 0], [0, 0, -0.6], 'SIGNSHOP', { full: true });
      /* הכניסה: קורה עם שלט, ושתי דלתות שבורות */
      q([74, 24.012, TALL], [4, 0, 0], [0, 0, -0.72], 'GRAYBIG', { gain: 1.2 });
      q([78, 21.988, TALL], [-4, 0, 0], [0, 0, -0.72], 'GRAYBIG', { gain: 1.2 });
      q([73.7, 24.03, 1.97], [4.6, 0, 0], [0, 0, -0.56], 'SIGNMOH', { gain: 1.5 });
      both([74.04, 22.9, 1.42], [0.62, 0.42, -0.16], [0.08, 0, -1.34], 'DOOR3', { gain: 1.2 });
      both([77.96, 23.55, 1.47], [-0.2, -0.58, -0.04], [0, 0, -1.45], 'DOOR3', { gain: 1.2 });
      q([74.9, 19.1, 0.015], [1.05, 0.35, 0], [-0.4, 1.2, 0], 'DOOR3', { gain: 0.9 });
      q([75.9, 24.5, 0.015], [0.95, -0.4, 0], [0.5, 1.15, 0], 'DOOR3', { gain: 0.9 });
      /* מדרגות: שש מדרגות נמוכות, ואחריהן רצפה גבוהה */
      for (let i = 0; i < 6; i++) {
        const x = 80 + i, z = (i + 1) * 0.1;
        for (let y = 13; y < 18; y++) q([x, y, z], [1, 0, 0], [0, 1, 0], 'FLAT3', { gain: 1.05 + (i & 1) * 0.12 });
        q([x, 13, z], [0, 5, 0], [0, 0, -0.1], 'METAL2', { gain: 1.7 });
        q([x, 13, z], [0, 0, -z], [1, 0, 0], 'GRAY1', {}); q([x + 1, 18, z], [0, 0, -z], [-1, 0, 0], 'GRAY1', {});
      }
      for (let y = 8; y < 23; y++) for (let x = 86; x < 93; x++) q([x, y, 0.6], [1, 0, 0], [0, 1, 0], 'FLAT3', { gain: 1 });
      /* המעלית: תא כמו בזירת הבוס (js/doom-lift.js) */
      CAB = K.cabin({ x: 93, back: 95, y0: 14, y1: 17, z: 0.6, h: TALL - 0.6 });

      /* ארונות החשמל: אחד לאזורים 0, 1 ו-3 (באזור 2 יש גנרטור) */
      const box = function (zone, x, y, o, u) { SWITCH.push({ zone: zone, x: x, y: y, q: [q(o, u, [0, 0, -0.66], 'SW1COMP', { gain: 1.7 })] }); };
      box(0, 20.05, 40.45, [19.8, 40.016, 0.96], [0.5, 0, 0]);
      box(1, 44.55, 24.5, [44.984, 24.25, 0.96], [0, 0.5, 0]);
      box(3, 72.5, 24.45, [72.25, 24.016, 0.96], [0.5, 0, 0]);
      const gx = 55.5, gy = 21.4, gw = 1, gd = 0.7, gh = 0.55;
      GEN = { zone: 2, x: gx + gw / 2, y: gy + gd / 2, state: 0, left: HOLD, t: 0, n: 0, q: [] };
      q([gx, gy, gh], [gw, 0, 0], [0, gd, 0], 'FLAT23', { gain: 1.3 });
      GEN.q.push(q([gx + gw, gy, gh], [-gw, 0, 0], [0, 0, -gh], 'SW1COMP', { gain: 1.5 }), q([gx, gy + gd, gh], [gw, 0, 0], [0, 0, -gh], 'SW1COMP', { gain: 1.5 }));
      q([gx, gy, gh], [0, gd, 0], [0, 0, -gh], 'METAL2', { gain: 1.6 }); q([gx + gw, gy + gd, gh], [0, -gd, 0], [0, 0, -gh], 'METAL2', { gain: 1.6 });
      circle(GEN.x, GEN.y, 0.6);
      SWITCH.push(GEN);
    }
    function deskBox(x, y, wd, dp) { K.box(x, y, wd, dp, 0.4, 'FLAT23', 'BROWN1'); for (let k = 0.3; k < wd; k += 0.55) W.CIRCLES.push({ x: x + k, y: y + dp / 2, r: 0.34 }); }

    /* אור: בריכות מתחת לפנסי הרחוב */
    function lights(LMAP) {
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const a = K.AREAS[K.AID[y * MW + x]]; if (!a || a.dim) continue;
        let l = LMAP[y * MW + x];
        LAMPS.forEach(function (p) { const d = Math.hypot(p.x - x - 0.5, p.y - y - 0.5); if (d < 4.5 && a.zone === p.zone) l += 0.52 * (1 - d / 4.5); });
        LMAP[y * MW + x] = Math.min(1.15, l);
      }
    }

    /* ---------- ציורים שמורכבים מציורים קיימים ---------- */
    const cache = {};
    function made(key, src, draw) {
      if (cache[key] && cache[key].src === src) return cache[key].s;
      const c = E.canvasOf(src.w, src.h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g, c, src);
      const s = E.dataOf(c); cache[key] = { src: src, s: s }; return s;
    }
    const pixels = function (g, c, fn) { const im = g.getImageData(0, 0, c.width, c.height), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3]) fn(p, i, (i / 4) % c.width, Math.floor(i / 4 / c.width)); g.putImageData(im, 0, 0); };
    function carSprite(c) {
      const src = c.kind === 'maor' ? E.CITY.maor() : E.CITY.CARS[c.v];
      if (c.kind === 'maor' || c.kind === 'plain') return src;
      if (c.kind === 'over') return made('over' + c.v, src, function (g) { g.translate(0, src.h); g.scale(1, -1); g.drawImage(src.canvas, 0, 0); });
      return made('burnt' + c.v, src, function (g, cv) {                // שרוף: פחם, אפר וחלונות שחורים
        g.drawImage(src.canvas, 0, 0);
        pixels(g, cv, function (p, i, x, y) { const l = (p[i] + p[i + 1] + p[i + 2]) / 3, glass = p[i + 2] > p[i] + 20 && p[i + 2] > 110; const n = ((x * 7 + y * 13) ^ (x * y)) % 11; const v = glass ? 8 : 16 + l * 0.2 + (n === 0 ? 26 : 0); p[i] = v + (n === 3 ? 40 : 6); p[i + 1] = v; p[i + 2] = v; });
      });
    }
    /* חצי עץ: העץ המת של Freedoom, שבור באמצע */
    function halfTree() {
      const src = TEX.things.TRE2A0; if (!src) return null;
      return made('half', src, function (g, cv) { g.drawImage(src.canvas, 0, 0); const cut = function (x) { return 58 + ((x * 37) % 11) - (x % 5 === 0 ? 9 : 0); }; pixels(g, cv, function (p, i, x, y) { if (y < cut(x) || x > 102) p[i + 3] = 0; }); });
    }
    function lampSprites(on) {
      const src = E.SPR.lamp;
      const dark = made('lampoff', src, function (g, cv) { g.drawImage(src.canvas, 0, 0); pixels(g, cv, function (p, i) { if (p[i] > 230 && p[i + 1] > 210) { p[i] = 46; p[i + 1] = 44; p[i + 2] = 40; } }); });
      if (!on) return { pole: dark };
      if (!cache.head || cache.head.src !== src) { const c = E.canvasOf(src.w, 11); c.getContext('2d').drawImage(src.canvas, 0, 0, src.w, 11, 0, 0, src.w, 11); cache.head = { src: src, s: E.dataOf(c) }; }
      return { pole: src, head: cache.head.s };
    }
    /* האזרח של Freedoom, כל אחד בחולצה בצבע אחר */
    const SHIRTS = [null, [96, 176, 82], [204, 84, 62], [214, 214, 204], [218, 176, 62], [168, 98, 176], [74, 176, 180]];
    function shirt(name, v) {
      const src = TEX.mon[name]; if (!src || !SHIRTS[v]) return src;
      return made(name + ':' + v, src, function (g, cv) { g.drawImage(src.canvas, 0, 0); const c = SHIRTS[v]; pixels(g, cv, function (p, i) { const r = p[i], gr = p[i + 1], b = p[i + 2]; if (b > 55 && b > r * 1.3 && b > gr * 1.12) { const k = Math.min(1.15, b / 215); p[i] = Math.min(255, c[0] * k); p[i + 1] = Math.min(255, c[1] * k); p[i + 2] = Math.min(255, c[2] * k); } }); });
    }
    /* שלטים: כיתוב בעברית בפיקסלים חדים */
    function sign(w, h, text, px, back, ink, edge) {
      const c = E.canvasOf(w, h), g = c.getContext('2d');
      g.fillStyle = edge; g.fillRect(0, 0, w, h); g.fillStyle = back; g.fillRect(2, 2, w - 4, h - 4);
      const t = E.canvasOf(w, h), tg = t.getContext('2d'); tg.font = 'bold ' + px + 'px Arial, sans-serif'; tg.direction = 'rtl'; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillStyle = ink; tg.fillText(text, w / 2, h / 2 + 1, w - 10);
      const im = tg.getImageData(0, 0, w, h), p = im.data; for (let i = 3; i < p.length; i += 4) p[i] = p[i] > 105 ? 255 : 0; tg.putImageData(im, 0, 0); g.drawImage(t, 0, 0);
      return E.dataOf(c);
    }

    function init(engine) {
      E = engine;
      ['city_walker', 'city_runner', 'city_chef'].forEach(function (k) { Object.defineProperty(TYPES[k], 'spr', { configurable: true, get: function () { return E.CITY.ENEMIES[TYPES[k].wave].spr; } }); });
      TEX.walls.SIGNSHOP = sign(150, 34, T('city.sign.shop'), 24, '#6a1408', '#ffd23a', '#d8a030');
      TEX.walls.SIGNMOH = sign(190, 23, T('city.sign.moh'), 17, '#1c2c44', '#dfe8f4', '#8a98ac');
    }

    /* ---------- משחק חדש, או חזרה לנקודת הביקורת אחרי מוות ---------- */
    const make = function (kind, x, y, awake) { const e = K.make(KIND[kind], x, y, awake); if (kind === 'knight') e.arena = KNIGHTROOM; return e; };
    function foes(zone, list) { const f = FOES[zone]; Object.keys(f).forEach(function (k) { f[k].forEach(function (c) { list.push(make(k, c[0], c[1], false)); }); }); }
    function gate(g, open) { for (let y = g.rect[1]; y <= g.rect[3]; y++) for (let x = g.rect[0]; x <= g.rect[2]; x++) E.GRID[y * MW + x] = open ? 0 : 9; g.open = open; }
    const FROMSHOP = /[?&]from=shop\b/.test(location.search); let fade = 0, first = true;
    function newGame() {
      fade = FROMSHOP && first ? 1 : 0; first = false;
      const back = retry && cp.zone > 0 ? cp : null; retry = false; if (!back) cp = { zone: 0 };
      litZone = back ? back.zone : 0; clock = 0; WAVES = []; seen = back ? back.zone : 0; bump = 0; leaving = false; LIFT().stop(); flow = null; flowN = -1;
      PW.fill(1); for (let z = litZone + 1; z < 5; z++) CELLS[z].forEach(function (i) { PW[i] = DARK; });
      GATES.forEach(function (g) { gate(g, g.zone <= litZone); });
      LAMPS.forEach(function (p) { p.on = p.zone <= litZone; });
      SWITCH.forEach(function (s) { const done = s.zone < litZone; s.q.forEach(function (q) { q.tex = done ? 'SW2COMP' : 'SW1COMP'; }); });
      GEN.state = litZone > 2 ? 2 : 0; GEN.left = HOLD; GEN.t = 0; GEN.n = 0;
      FOLK = SURVIVORS.map(function (s, i) { return { zone: s[0], x: s[1], y: s[2], v: i % SHIRTS.length, state: s[0] < litZone ? 'gone' : 'wait', face: 0, anim: Math.random() * 4, t: 0 }; });
      rescued = FOLK.filter(function (f) { return f.state === 'gone'; }).length;
      const enemies = [];
      foes(litZone, enemies);
      K.things(enemies);
      const pickups = [];
      Object.keys(ITEMS).forEach(function (k) { ITEMS[k].forEach(function (c) { pickups.push({ x: c[0], y: c[1], k: k, taken: false, shown: true }); }); });
      const at = BACK[litZone];
      const player = { x: at[0], y: at[1], a: at[2], z: 0, armor: 25, ammo: { bull: 120, shel: 0, cell: 0, rocket: 0, ball: 0, gren: 3 }, max: { bull: 400, shel: 80, cell: 300, rocket: 50, ball: 0, gren: 8 }, owned: { 1: true, 2: true, 3: false, 4: false, 5: true, 6: false, 7: false, 8: false, 9: false }, cur: 2, keys: {}, padLock: false };
      if (back) { Object.keys(back.ammo).forEach(function (k) { player.ammo[k] = Math.max(player.ammo[k], back.ammo[k]); }); Object.assign(player.owned, back.owned); Object.assign(player.max, back.max); player.armor = Math.max(25, back.armor); player.hp = 100; }
      K.paint(9.6, 45.4, 0.7, 200); K.splatter(17, 43, 14, 1.2); K.splatter(12.6, 43.6, 8, 0.7);
      K.splatter(21.4, 28, 16, 1.3); K.splatter(32, 30.4, 12, 1); K.splatter(55.6, 27.8, 14, 1.1); K.splatter(75, 30.6, 18, 1.4); K.splatter(76, 21, 20, 1.5); K.splatter(78.4, 15.6, 12, 1);
      objective(''); goalText = ''; E.redrawMap();
      return { player: player, enemies: enemies, pickups: pickups };
    }

    /* ---------- הדלקה ---------- */
    function light(zone, ox, oy) {
      const P = E.P();
      litZone = zone; let max = 0; CELLS[zone].forEach(function (i) { max = Math.max(max, Math.hypot((i % MW) + 0.5 - ox, Math.floor(i / MW) + 0.5 - oy)); });
      WAVES.push({ zone: zone, x: ox, y: oy, t: 0, end: max / SPEED + 0.8 });
      ZMAX[zone] = max;
      cp = { zone: zone, ammo: Object.assign({}, P.ammo), owned: Object.assign({}, P.owned), max: Object.assign({}, P.max), armor: P.armor };
      foes(zone, E.enemies());
      E.banner(T('city.ui.lit'), T('city.area.' + zone), 2.8); E.sfx('metal', 0.7, 0.55); K.shake(0.35);
      /* שני אנשים שבורחים מהאזור שנפתח */
      const spots = LAMPS.filter(function (p) { return p.zone === zone && Math.hypot(p.x - P.x, p.y - P.y) > 7; });
      for (let i = 0; i < 2 && spots.length; i++) { const p = spots.splice((Math.random() * spots.length) | 0, 1)[0]; FOLK.push({ zone: zone, x: p.x + (p.x < 48 ? 0.6 : -0.6), y: p.y + (p.y < 30 ? 0.7 : -0.7), v: 1 + ((Math.random() * (SHIRTS.length - 1)) | 0), state: 'run', extra: true, face: 0, anim: 0, t: -0.9 - i * 0.4 }); }
    }
    function waves(dt) {
      if (!WAVES.length) return;
      WAVES = WAVES.filter(function (w) {
        w.t += dt;
        CELLS[w.zone].forEach(function (i) { const d = Math.hypot((i % MW) + 0.5 - w.x, Math.floor(i / MW) + 0.5 - w.y); let r = Math.max(0, Math.min(1, (w.t - d / SPEED) * 2.4)); if (r > 0 && r < 1 && Math.random() < 0.3) r *= 0.3; PW[i] = DARK + (1 - DARK) * r; });
        LAMPS.forEach(function (p) { if (p.zone !== w.zone || p.on || w.t < Math.hypot(p.x - w.x, p.y - w.y) / SPEED) return; p.on = true; E.sfx('tink', 0.45, 0.5 + Math.random() * 0.2); });
        GATES.forEach(function (g) { if (g.zone !== w.zone || g.open) return; if (w.t > Math.hypot((g.rect[0] + g.rect[2] + 1) / 2 - w.x, (g.rect[1] + g.rect[3] + 1) / 2 - w.y) / SPEED + 0.35) { gate(g, true); E.reflow(); flow = null; E.redrawMap(); } });
        if (w.t < w.end) return true;
        CELLS[w.zone].forEach(function (i) { PW[i] = 1; }); E.redrawMap(); return false;
      });
    }

    /* ---------- האנשים ---------- */
    const SAFE = [3, 43];
    function path() {                                                // מרחק מכל תא אל הרחוב של החנות: לפי זה הם בורחים
      const open = GATES.filter(function (g) { return g.open; }).length;
      if (flow && flowN === open) return flow;
      flow = new Int16Array(MW * MH).fill(-1); flowN = open;
      const queue = [SAFE[1] * MW + SAFE[0]]; flow[queue[0]] = 0;
      for (let h = 0; h < queue.length; h++) { const i = queue[h], x = i % MW, y = Math.floor(i / MW); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { const nx = x + d[0], ny = y + d[1], j = ny * MW + nx; if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || flow[j] >= 0 || E.GRID[j] !== 0 || W.ZBLOCK[j]) return; flow[j] = flow[i] + 1; queue.push(j); }); }
      return flow;
    }
    function folk(dt) {
      const P = E.P();
      FOLK.forEach(function (f) {
        if (f.state === 'wait') { f.face = Math.atan2(P.y - f.y, P.x - f.x); return; }
        if (f.state !== 'run') return;
        f.t += dt; if (f.t < 0) return;
        const F = path(), cx = Math.floor(f.x), cy = Math.floor(f.y); let best = F[cy * MW + cx] < 0 ? 9999 : F[cy * MW + cx], bx = cx, by = cy;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const nx = cx + ox, ny = cy + oy, v = F[ny * MW + nx]; if (v < 0 || v >= best) continue; if (ox && oy && (F[cy * MW + nx] < 0 || F[ny * MW + cx] < 0)) continue; best = v; bx = nx; by = ny; }
        const dx = bx + 0.5 - f.x, dy = by + 0.5 - f.y, d = Math.hypot(dx, dy);
        if (d > 0.02) { const sp = Math.min(d, 2.7 * dt); f.x += dx / d * sp; f.y += dy / d * sp; f.face = Math.atan2(dy, dx); f.anim += dt * 9; }
        const far = Math.hypot(P.x - f.x, P.y - f.y);
        if ((best <= 2) || f.t > 40 || (f.t > 6 && far > 22) || (best === 9999 && f.t > 3)) f.state = 'gone';
      });
    }
    const zoneFolk = function (zone) { return FOLK.filter(function (f) { return !f.extra && f.zone === zone; }); };
    const waiting = function (zone) { return zoneFolk(zone).filter(function (f) { return f.state === 'wait'; }).length; };
    const down = function (e) { return e.state === 'die' || e.state === 'dead'; };
    const crowded = function (f) { return E.enemies().some(function (e) { return !e.type.prop && !e.asleep && !down(e) && Math.hypot(e.x - f.x, e.y - f.y) < 4; }); };
    function save(f) {
      f.state = 'run'; f.t = -0.25; rescued++; E.S().score += 50; E.sfx('itemback', 0.7);
      E.note(fill2('city.ui.saved', rescued, SURVIVORS.length));
    }

    /* ---------- הגנרטור: מחזיקים עד שהוא עולה. הם יוצאים מהפתחים החשוכים שסביב הפארק ---------- */
    function startGen() {
      GEN.state = 1; GEN.left = HOLD; GEN.t = 1.6; GEN.n = 0; GEN.q.forEach(function (q) { q.tex = 'SW2COMP'; });
      E.banner(T('city.ui.hold'), '', 2.8); E.sfx('liftstart', 0.9, 0.5); K.shake(0.5);
    }
    function generator(dt) {
      if (GEN.state !== 1) return;
      const P = E.P(); GEN.left -= dt; GEN.t -= dt;
      if (Math.random() < dt * 1.6) E.sfx(Math.random() < 0.5 ? 'metal' : 'creak', 0.28, 0.4);
      if (GEN.t <= 0 && GEN.n < WAVE.length && GEN.left > 2) {
        const spots = ALCOVES.filter(function (a) { const d = Math.hypot(a[4] - P.x, a[5] - P.y); return d > 7 && d < 26; });
        const a = spots.length ? spots[(Math.random() * spots.length) | 0] : ALCOVES[(Math.random() * ALCOVES.length) | 0];
        const e = make(WAVE[GEN.n++], a[4] + E.rand(-0.35, 0.35), a[5] + E.rand(-0.35, 0.35), true); e.relentless = true; e.cd = E.rand(0.6, 1.4); E.enemies().push(e);
        if (Math.random() < 0.6) E.sfx('sight', 0.5, E.rand(0.8, 1.1));
        GEN.t = 1.35;
      }
      if (GEN.left <= 0) { GEN.state = 2; light(3, GEN.x, GEN.y); }
    }

    /* ---------- המטרה בצד המסך ---------- */
    function objective(text) {
      if (!goalEl) { goalEl = document.createElement('div'); goalEl.id = 'objective'; goalEl.dir = 'rtl'; goalEl.appendChild(document.createElement('b')); goalEl.appendChild(document.createElement('span')); document.getElementById('stage').insertBefore(goalEl, document.getElementById('overlay')); }
      if (text) { goalEl.firstChild.textContent = T('city.obj.label'); goalEl.lastChild.textContent = text; }
      goalEl.classList.toggle('on', !!text);
    }
    function goal() {
      const P = E.P();
      if (litZone === 4) return T(P.x >= 86 && P.y < 23 ? 'city.obj.lift' : P.y < 22 && P.x >= 70 ? 'city.obj.stairs' : 'city.obj.enter');
      const all = zoneFolk(litZone), left = waiting(litZone);
      if (litZone === 2 && GEN.state === 1) return fill2('city.obj.hold', Math.max(0, Math.ceil(GEN.left)));
      if (left) return fill2('city.obj.rescue', all.length - left, all.length);
      if (WAVES.length) return goalText;
      return T(litZone === 2 ? 'city.obj.generator' : 'city.obj.switch');
    }
    function showGoal() {
      const text = E.S().dead || leaving ? '' : goal();
      if (text === goalText) return;
      const counting = GEN.state === 1 && litZone === 2 && goalText;
      objective(text);
      if (text && !counting) { goalEl.classList.remove('on'); void goalEl.offsetWidth; goalEl.classList.add('on'); }
      goalText = text;
    }

    /* ---------- היציאה: נכנסים למעלית, והיא יורדת אל המעבדה ---------- */
    function leave() {
      leaving = true; objective(''); goalText = ''; K.clearShots();
      LIFT().start(CAB, 'leave', { floors: ['1', 'G'], shake: K.shake, done: function () { location.href = 'doom.html?level=lab&lift=1'; } });
    }

    function update(dt) {
      const P = E.P(); clock += dt; if (fade > 0) fade -= dt / 1.2;
      if (leaving) { LIFT().update(dt); return; }
      if (E.S().dead) { objective(''); goalText = ''; return; }
      K.duels(); waves(dt); folk(dt); generator(dt);
      const a = K.AREAS[K.AID[Math.floor(P.y) * MW + Math.floor(P.x)]];
      if (a && a.zone > seen) { seen = a.zone; E.banner(T('city.area.' + a.zone), '', 2.4); }
      bump -= dt;
      if (bump <= 0 && P.moving > 0.4) GATES.forEach(function (g) {                         // נדחפים אל רחוב חשוך
        if (g.open || bump > 0) return;
        const nx = Math.max(g.rect[0], Math.min(g.rect[2] + 1, P.x)), ny = Math.max(g.rect[1], Math.min(g.rect[3] + 1, P.y));
        if (Math.hypot(P.x - nx, P.y - ny) < 0.42) { bump = 4; E.note(T('city.ui.dark')); E.sfx('noway', 0.5); }
      });
      showGoal();
      if (P.x > 93.4 && P.y > 14 && P.y < 17) leave();
    }

    /* ---------- E: להציל, להדליק, להפעיל ---------- */
    function facing(x, y, reach) { const P = E.P(), d = Math.hypot(x - P.x, y - P.y); if (d > reach) return false; const a = Math.atan2(y - P.y, x - P.x) - P.a; return d < 0.8 || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.05; }
    function target() {
      if (leaving) return null;
      let best = null, bd = 99; const P = E.P();
      FOLK.forEach(function (f) { if (f.state !== 'wait' || f.zone > litZone || !facing(f.x, f.y, 1.8)) return; const d = Math.hypot(f.x - P.x, f.y - P.y); if (d < bd) { bd = d; best = { kind: 'save', folk: f }; } });
      if (best) return best;
      SWITCH.forEach(function (s) { if (s.zone !== litZone || (s === GEN && GEN.state !== 0) || WAVES.length || !facing(s.x, s.y, s === GEN ? 1.9 : 1.5)) return; best = { kind: s === GEN ? 'gen' : 'switch', s: s }; });
      return best;
    }
    function hint(t) {
      if (t.kind === 'save') return T(crowded(t.folk) ? 'city.ui.clear' : 'city.ui.save');
      if (waiting(t.s.zone)) return T('city.ui.locked');
      return T(t.kind === 'gen' ? 'city.ui.generator' : 'city.ui.flip');
    }
    function use(t) {
      if (t.kind === 'save') { if (crowded(t.folk)) { E.sfx('noway', 0.5); return; } save(t.folk); return; }
      if (waiting(t.s.zone)) { E.note(T('city.ui.locked')); E.sfx('noway', 0.5); return; }
      if (t.kind === 'gen') { startGen(); return; }
      t.s.q.forEach(function (q) { q.tex = 'SW2COMP'; }); E.sfx('door', 0.5, 1.5);
      light(t.s.zone + 1, t.s.x, t.s.y);
    }

    /* ---------- ציור ---------- */
    const floorAt = function (x, y) { if (x < 80 || y < 8 || y >= 23) return 0; if (x >= 86) return 0.6; return y >= 13 && y < 18 ? Math.min(6, Math.floor(x) - 79) * 0.1 : 0; };
    const power = function (cx, cy) { return PW[cy * MW + cx]; };
    function sprites(items, cam) {
      const near = function (o) { const dx = o.x - cam.x, dy = o.y - cam.y; return dx * dx + dy * dy < 900; };
      CARS.forEach(function (c) { if (near(c)) items.push({ x: c.x, y: c.y, spr: carSprite(c), h: 0.55 }); });
      THINGS.forEach(function (t) { if (!near(t)) return; if (t.name === 'half') { const s = halfTree(); if (s) items.push({ x: t.x, y: t.y, spr: s, h: s.h * 0.0132 }); } else items.push({ x: t.x, y: t.y, spr: E.SPR[t.name], h: t.h }); });
      LAMPS.forEach(function (p) {
        if (!near(p)) return; const s = lampSprites(p.on), H = 1.5;
        items.push({ x: p.x, y: p.y, spr: s.pole, h: H });
        if (s.head) items.push({ x: p.x, y: p.y, spr: s.head, h: H * 11 / E.SPR.lamp.h, lift: H * (1 - 11 / E.SPR.lamp.h), full: true });
      });
      const A = K.manifest(), m = A && A.monsters.SSWV; if (!m) return;
      FOLK.forEach(function (f) {
        if (f.state === 'gone' || f.zone > litZone || (f.extra && f.t < -0.6) || !near(f)) return;
        const moving = f.state === 'run' && f.t > 0, letter = moving ? 'ABCD'[Math.floor(f.anim) % 4] : 'A', ang = Math.atan2(f.y - cam.y, f.x - cam.x), r = Math.floor((-(ang - f.face) + Math.PI * 9 / 8) / (Math.PI / 4));
        const fr = m.frames[letter]; if (!fr) return; const ref = fr[String(((r % 8) + 8) % 8 + 1)] || fr['1']; if (!ref) return;
        const s = shirt(ref[0], f.v), meta = m.files[ref[0]]; if (!s) return;
        const k = 0.0118, scared = moving ? 0 : Math.abs(Math.sin(clock * 11 + f.x)) * 0.012;                      // מי שמחכה רועד
        items.push({ x: f.x, y: f.y, spr: s, h: s.h * k, mirror: ref[1], off: ref[1] ? s.w - meta.left : meta.left, k: k, lift: Math.max(0, (meta.top - s.h) * k) + scared });
      });
    }
    function lamps(add, now) {
      const P = E.P(), near = function (o, d) { const dx = o.x - P.x, dy = o.y - P.y; return dx * dx + dy * dy < d * d; };
      FIRES.forEach(function (f) { if (!near(f, 19)) return; const k = 0.82 + 0.13 * Math.sin(now * 13 + f.p) + 0.08 * Math.sin(now * 29 + f.p * 3); add(f.x, f.y, f.z, 3.4, 1.7 * k, 0.78 * k, 0.2 * k); });
      LAMPS.forEach(function (p) { if (p.on && near(p, 17)) add(p.x, p.y, 1.36, 3.3, 0.9, 0.72, 0.36); });
      const blink = 0.55 + 0.45 * Math.sin(now * 6);
      if (near({ x: 94, y: 15.5 }, 16)) add(94, 15.5, 1.85, 2.4, 0.75, 0.8, 0.6);                   // האור שבתא המעלית
      SWITCH.forEach(function (s) { if (!near(s, 20)) return; if (s === GEN && GEN.state === 1) add(s.x, s.y, 0.7, 4.5, 1.8 * blink + 0.4, 0.8 * blink + 0.2, 0.1); else if (s.zone === litZone && !waiting(s.zone) && !WAVES.length) add(s.x, s.y, 0.75, 2.4, 1.7 * blink, 1.4 * blink, 0.15 * blink); });
      FOLK.forEach(function (f) { if (f.state === 'wait' && f.zone <= litZone && near(f, 18)) add(f.x, f.y, 0.95, 1.9, 0.2, 0.85, 0.35); });
    }
    function hud(g, left) {
      const P = E.P();
      E.text3(g, 'AREA ' + (litZone + 1) + ' SAVED ' + rescued + '/' + SURVIVORS.length, 238, 3, '#d8c89a'); E.text3(g, 'LEFT ' + left + ' G' + P.ammo.gren, 238, 10, '#d8c89a');
      E.text3(g, 'BULL ' + P.ammo.bull, 238, 17, '#c8b888'); E.text3(g, 'SHEL ' + P.ammo.shel, 238, 24, '#c8b888');
    }
    const MAPCOL = { road: [44, 44, 52], walk: [86, 86, 90], grass: [30, 66, 30], path: [96, 78, 52], in: [112, 100, 78], dark: [22, 16, 16] };
    function mapBase(x, y) {
      const a = K.AREAS[K.AID[y * MW + x]];
      if (!a) { for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const nx = x + ox, ny = y + oy; if (nx >= 0 && ny >= 0 && nx < MW && ny < MH && K.AID[ny * MW + nx]) return [140, 112, 96]; } return [12, 10, 12]; }
      const c = MAPCOL[a.map] || MAPCOL.road, k = a.zone > litZone ? 0.34 : 1;
      return [c[0] * k | 0, c[1] * k | 0, c[2] * k | 0];
    }
    function mapExtras(g, ox, oy, sc) {
      const blink = (performance.now() / 300) & 1, dot = function (x, y, col, r) { g.fillStyle = col; g.fillRect(Math.round(ox + x * sc - r / 2), Math.round(oy + y * sc - r / 2), r, r); };
      GATES.forEach(function (gt) { if (gt.open) return; g.fillStyle = '#5a1810'; g.fillRect(ox + gt.rect[0] * sc, oy + gt.rect[1] * sc, (gt.rect[2] - gt.rect[0] + 1) * sc, (gt.rect[3] - gt.rect[1] + 1) * sc); });
      FOLK.forEach(function (f) { if (f.zone > litZone) return; if (f.state === 'wait') dot(f.x, f.y, blink ? '#ffffff' : '#30ff60', Math.max(3, sc)); else if (f.state === 'run') dot(f.x, f.y, '#2a9a48', 2); });
      SWITCH.forEach(function (s) { if (s.zone === litZone && !waiting(s.zone) && !(s === GEN && GEN.state === 2)) dot(s.x, s.y, blink ? '#ffffff' : '#ffd020', Math.max(4, sc + 1)); });
      dot(76, 23, litZone === 4 && blink ? '#ffffff' : '#5a8ac0', Math.max(4, sc + 1));                   // משרד הבריאות
      dot(94, 15.5, litZone === 4 ? '#40e060' : '#245a30', Math.max(3, sc));                              // המעלית
    }

    const hooks = {
      title: T('city.title'), intro: T('city.intro'), help: T('city.help'), city: true,
      target: target, hint: hint, use: use, hud: hud, mapBase: mapBase, mapExtras: mapExtras,
      deathRows: function () { const S = E.S(); retry = true; return [['נהרגת על ידי', S.killer], ['אזור', T('city.area.' + litZone)], [T('city.end.saved'), rescued + '/' + SURVIVORS.length], ['אויבים שחוסלו', S.kills], ['זמן', E.fmtTime(S.time)], ['ניקוד', S.score]]; },
      auto: function () { return FROMSHOP; },                                           // הגענו ברגל מהחנות: ממשיכים ישר, והמסך עולה מהחושך
      music: function () { return E && E.SET.song ? (GEN && GEN.state === 1 ? FAST : SLOW) : null; },
      toggleSong: function () { E.SET.song = !E.SET.song; E.saveSet(); E.note('המוזיקה ' + (E.SET.song ? 'ממשיכה' : 'עצורה')); },
      ground: function (x, y) { return floorAt(x, y); },
      view: function () { return leaving ? LIFT().view() : null; },
      locked: function () { return !!leaving; }, safe: function () { return !!leaving; }, noSwitch: function () { return !!leaving; },
      overlay: function (g) { if (leaving) LIFT().draw(g); else if (fade > 0) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, fade).toFixed(3) + ')'; g.fillRect(0, -E.EX, E.W, E.H + E.EX); } },
    };

    return {
      layout: layout, furnish: furnish, lights: lights, init: init, newGame: newGame, update: update, sprites: sprites, lamps: lamps, floorAt: floorAt, power: power, hooks: hooks,
      /* לבדיקות מהקונסולה */
      state: function () { return { zone: litZone, rescued: rescued, folk: FOLK, gen: GEN, switches: SWITCH, gates: GATES, waves: WAVES.length, leaving: leaving, cp: cp }; },
      light: light, save: save, startGen: startGen,
    };
  }

  window.DOOM_CITY = { MW: MW, MH: MH, TALL: TALL, setup: setup };
})();
