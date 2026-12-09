/* שלב המעבדה (doom.html?level=lab). המנוע הוא של js/doom.js; כאן: המפה, הציור של השלב, הנשקים והאויבים של השלב, הדלתות והכרטיסים, הדם, והמסכים עם השיר.
   כל הטקסטורות, החפצים, האויבים, הנשקים והצלילים הם של Freedoom (חינמי, רישיון BSD) ונמצאים ב-assets/doom/lab (כלי: tools/wad-lab.js).
   המיכלים עם הנוזל מורכבים בקוד: דמות של Freedoom, מתכת של Freedoom, ונוזל צבעוני שקוף מעליהן.

   המבנה: שלושה אזורים עם פניות, ממערב למזרח.
   1. משרדי המחשבים: מבוא, מסדרון שמתפתל צפונה, משרדים, חדר שרתים, וחדר ניטור (שם הכרטיס האדום).
   2. מעבדת הדגימות: אולם המיכלים, חדר הקירור, חדר הניתוחים, וחדר המוח (שם הכרטיס הכחול).
   3. אגף הבקרה: אולם הבקרה עם מסך הענק, אגף ההכלה (שם דלת היציאה), נשקייה וקן.

   אותו מנוע מצייר גם את קרב הבוס (doom.html?level=boss): הזירה, הבוס והסצנות נמצאים ב-js/doom-boss.js, שמתחבר לכאן.
   וגם את שלב העיר (doom.html?level=city), שבא לפני המעבדה: js/doom-city.js. המעלית שבין השלבים: js/doom-lift.js. */
(function () {
  'use strict';
  const LEVEL = (/[?&]level=(lab|boss|city)\b/.exec(location.search) || [])[1];
  if (!LEVEL) return;
  const KIT = LEVEL === 'boss' ? window.DOOM_BOSS : null;
  let BOSS = null;                                          // קרב הבוס (נבנה בסוף הקובץ)
  const CITYKIT = LEVEL === 'city' ? window.DOOM_CITY : null;
  let CITY = null;                                          // שלב העיר (גם הוא נבנה בסוף הקובץ)
  const SIZE = KIT || CITYKIT;

  const MW = SIZE ? SIZE.MW : 96, MH = SIZE ? SIZE.MH : 56, TALL = SIZE ? SIZE.TALL : 1.7;      // TALL: גובה התקרה (בעיר הוא 1)
  const PX = 0.0132;                                        // גובה בעולם לפיקסל אחד של ציור Freedoom
  const AREAS = [null];                                     // 0 = קיר
  const AID = new Uint8Array(MW * MH), PROPS = [], QUADS = [], DOORS = [], HANGS = [], LAMPCELL = [];
  const BRES = 12, BW = MW * BRES, BH = MH * BRES, BLOOD = new Uint8Array(BW * BH);                       // מפת דם על הרצפה
  let SPLATS = [], FX = [], POOLS = [], splatN = 0, shake = 0;
  const PORTALS = [], TANKLIST = [], BARRELLIST = [], PADCELL = new Uint8Array(MW * MH), WINDOWS = [];
  let W3 = null, SHOTS = [], BROKEN = [], BURSTQ = [], PS = [], DUEL = null, alarm = 0, tflash = 0;
  let E = null, A = null, G = null, screen = null, song = null, audio = null, ac = null, analyser = null, freq = null, times = null, fileSync = null, lastDraw = 0, bassAvg = 0, beat = 0, beatWait = 0, hit = false, songGain = null;

  /* ---------- הנשקים של השלב: בלי אקדח. הסכין נשארת, ושלושה נשקים אוטומטיים ---------- */
  const WEAPONS = {
    1: { name: 'סכין', ammo: null, per: 0, melee: true, range: 1.15, dmg: 40, delay: 3, snd: 'knife', ready: 'KNF0', seq: [['KNF1', 3], ['KNF2', 3], ['KNF3', 7], ['KNF0', 4]] },
    2: { name: 'M16', ammo: 'bull', per: 1, dmg: 16, pellets: 1, spread: 0.028, auto: true, snd: 'shot', ready: 'M16A', seq: [['M16B', 2], ['M16A', 3]], cwFlash: true },
    3: { scale: 0.9, drop: 0, name: 'שוטגן', ammo: 'shel', per: 1, dmg: 11, pellets: 8, spread: 0.1, auto: false, snd: 'shotgun', ready: 'SHTGA0', seq: [['SHTGA0', 3], ['SHTGA0', 5], ['SHTGB0', 4], ['SHTGC0', 4], ['SHTGD0', 4], ['SHTGC0', 4], ['SHTGB0', 4], ['SHTGA0', 3], ['SHTGA0', 4]], flash: [['SHTFA0', 4], ['SHTFB0', 3]] },
    4: { scale: 1.1, drop: 0, name: 'מקלע מסתובב', ammo: 'bull', per: 1, dmg: 14, pellets: 1, spread: 0.055, auto: true, snd: 'shot', ready: 'CHGGA0', alt: ['CHGGA0', 'CHGGB0'], seq: [['CHGGA0', 2], ['CHGGB0', 1]], flash: [], altFlash: ['CHGFA0', 'CHGFB0'] },
    5: { name: 'רימון', ammo: 'gren', per: 1, thrown: true, grenade: true, dmg: 0, delay: 6, snd: 'throw', ready: 'GRN0', seq: [['GRN1', 2], ['GRN2', 3], ['GRN3', 1], ['GRN4', 4], ['GRN5', 5], ['GRN0', 8]] },
    6: { name: 'רובה פלזמה', ammo: 'cell', per: 1, dmg: 30, pellets: 1, spread: 0.014, auto: true, plasma: true, snd: 'plasma', ready: 'PLSGA0', seq: [['PLSGA0', 3]], flash: [], altFlash: ['PLSFA0', 'PLSFB0'] },
    7: { name: 'משגר רקטות', ammo: 'rocket', per: 1, dmg: 0, proj: 'rocket', auto: true, snd: 'rlaunch', ready: 'MISGA0', seq: [['MISGB0', 8], ['MISGB0', 8], ['MISGA0', 4]], flash: [['MISFA0', 3], ['MISFB0', 4], ['MISFC0', 4], ['MISFD0', 4]] },
    8: { name: 'תותח אנרגיה', ammo: 'cell', per: 40, dmg: 0, proj: 'bfg', delay: 22, snd: 'bfg', ready: 'BFGGA0', seq: [['BFGGA0', 20], ['BFGGB0', 10], ['BFGGC0', 12], ['BFGGA0', 6]], flash: [] },
    9: { scale: 0.9, drop: 0, name: 'שוטגן כפול', ammo: 'shel', per: 2, dmg: 13, pellets: 18, spread: 0.17, auto: false, snd: 'ssg', ready: 'SHT2A0', seq: [['SHT2A0', 3], ['SHT2A0', 5], ['SHT2B0', 4], ['SHT2C0', 4], ['SHT2D0', 4], ['SHT2E0', 4], ['SHT2F0', 4], ['SHT2G0', 4], ['SHT2H0', 4], ['SHT2A0', 3]], flash: [['SHT2I0', 4], ['SHT2J0', 3]] },
  };
  const SFX = ['plasma', 'plasmahit', 'slop', 'impsit', 'impdie', 'octosit', 'octodie', 'slugsit', 'slugdie', 'knightsit', 'knightdie', 'golemsit', 'golemdie', 'eyesit', 'eyedie', 'spidersit', 'spiderdie', 'skullatk', 'bosssit', 'bossdie', 'fireshot', 'teleport', 'rlaunch', 'bfg', 'rexplode', 'octoatk', 'slugatk', 'barrel', 'flame', 'golematk', 'pistol', 'oof', 'strain', 'grunt', 'creak', 'reveal', 'itemback', 'slam', 'roar', 'roardie', 'monpain', 'squeal', 'spit', 'tink', 'metal', 'stomp', 'punch', 'liftstart', 'liftstop', 'stab', 'bossgone', 'keenpain'];

  /* ---------- האויבים ----------
     walk / attack / pain / die / gib: אותיות הפריימים של Freedoom. hm: רוחב (לפגיעה ולטווח), painC: סיכוי שירייה עוצרת אותו, fly: מרחף */
  const RED = [150, 20, 20], GREEN = [50, 160, 50], BLUE = [50, 70, 200], ORANGE = [210, 110, 40], BROWN = [135, 55, 22];
  const TYPES = {
    lab_zombie: { mon: 'POSS', name: 'זומבי מעבדה', hp: 35, speed: 1.6, dmg: 9, blood: RED, score: 10, walk: 'ABCD', attack: 'EF', pain: 'G', die: 'HIJKL', gib: 'MNOPQRSTU' },
    lab_guard: { mon: 'SPOS', name: 'מאבטח זומבי', hp: 75, speed: 1.35, dmg: 14, blood: RED, score: 25, painC: 0.7, walk: 'ABCD', attack: 'EF', pain: 'G', die: 'HIJKL', gib: 'MNOPQRSTU' },
    lab_imp: { mon: 'TROO', name: 'זוחל', hp: 100, speed: 2.2, dmg: 15, blood: [160, 30, 40], score: 40, painC: 0.6, walk: 'ABCD', attack: 'EFG', pain: 'H', die: 'IJKLM', gib: 'NOPQRSTU', sit: 'impsit', cry: 'impdie' },
    lab_beast: { mon: 'SARG', name: 'מוטציה', hp: 180, speed: 2.5, dmg: 20, blood: [120, 10, 30], score: 60, painC: 0.5, walk: 'ABCD', attack: 'EFG', pain: 'H', die: 'IJKLMN' },
    lab_skull: { mon: 'SKUL', name: 'גולה מרחפת', hp: 60, speed: 3.3, dmg: 12, blood: ORANGE, score: 35, painC: 0.8, fly: 0.34, rate: 0.75, walk: 'AB', attack: 'CD', pain: 'E', die: 'FGHIJK', sit: 'skullatk' },
    lab_eye: { mon: 'HEAD', name: 'מרחף', hp: 320, speed: 1.6, dmg: 24, blood: BLUE, score: 120, painC: 0.35, fly: 0.2, hm: 1.4, reach: 0.9, walk: 'A', attack: 'BCD', pain: 'E', die: 'GHIJKL', dieT: 1.1, sit: 'eyesit', cry: 'eyedie' },
    lab_octo: { mon: 'SKEL', name: 'תמנון', hp: 300, speed: 2.35, dmg: 24, blood: GREEN, score: 110, painC: 0.3, reach: 0.9, walk: 'ABCDEF', attack: 'GHI', pain: 'L', die: 'LMNOPQ', dieT: 1.1, sit: 'octosit', cry: 'octodie' },
    lab_spider: { mon: 'BSPI', name: 'עכביש מוח', hp: 380, speed: 2.05, dmg: 22, blood: BROWN, score: 130, painC: 0.25, hm: 1.6, reach: 0.85, rate: 0.7, walk: 'ABCDEF', attack: 'GH', pain: 'I', die: 'JKLMNOP', dieT: 1.1, sit: 'spidersit', cry: 'spiderdie' },
    lab_golem: { mon: 'VILE', name: 'גולם בשר', hp: 460, speed: 2.9, dmg: 27, blood: [160, 20, 20], score: 180, painC: 0.2, reach: 0.9, walk: 'ABCDEF', attack: 'GHIJ', pain: 'Q', die: 'QRSTUVWXYZ', dieT: 1.5, sit: 'golemsit', cry: 'golemdie' },
    lab_slug: { mon: 'FATT', name: 'גוש', hp: 600, speed: 1.05, dmg: 34, blood: BROWN, score: 200, painC: 0.15, hm: 1.7, reach: 0.9, rate: 1.1, walk: 'ABCDEF', attack: 'GHI', pain: 'J', die: 'KLMNOPQRST', dieT: 1.6, sit: 'slugsit', cry: 'slugdie' },
    lab_knight: { mon: 'BOS2', name: 'שריונר', hp: 650, speed: 1.75, dmg: 34, blood: GREEN, score: 250, painC: 0.12, hm: 1.3, reach: 0.95, walk: 'ABCD', attack: 'EFG', pain: 'H', die: 'IJKLMNO', dieT: 1.3, sit: 'knightsit', cry: 'knightdie' },
    lab_boss: { mon: 'BOSS', name: 'שומר המעבדה', hp: 2200, speed: 1.8, dmg: 46, blood: GREEN, score: 1500, noPain: true, hm: 2, sc: 1.45, reach: 1.15, walk: 'ABCD', attack: 'EFG', pain: 'H', die: 'IJKLMNO', dieT: 1.8, sit: 'bosssit', cry: 'bossdie' },
  };

  /* מי שאנימציית התקיפה שלו היא ירי, יורה מרחוק. sight: מאיזה מרחק הוא רואה אותך. gun: bullet / pellet (פגיעה מיידית עם סיכוי), ball (כדור שרואים ואפשר להתחמק ממנו), fire (אש מתחת לרגליים, בורחים מקו הראייה) */
  const shooter = function (key, o) { Object.assign(TYPES[key], { ranged: true, wind: 0.45, recover: 0.3, sight: 11 }, o); };
  shooter('lab_zombie', { gun: 'bullet', sight: 9.5, range: 7.5, wind: 0.35, cd: [1.6, 3.2], dmg2: [3, 7], acc: 0.72 });
  shooter('lab_guard', { gun: 'pellet', sight: 10, range: 7, cd: [2, 3.4], dmg2: [6, 15], acc: 0.75 });
  shooter('lab_imp', { gun: 'ball', ball: 'imp', range: 10, cd: [1.7, 3.1], dmg2: [10, 16] });
  shooter('lab_eye', { gun: 'ball', ball: 'eye', sight: 12, range: 11, cd: [1.9, 2.9], dmg2: [18, 24] });
  shooter('lab_octo', { gun: 'ball', ball: 'octo', sight: 12, range: 11, cd: [2.4, 3.8], dmg2: [18, 24], shoot: 'JK' });
  shooter('lab_slug', { gun: 'ball', ball: 'slug', volley: 3, spread: 0.24, range: 9.5, wind: 0.8, cd: [3, 4.4], dmg2: [14, 20], shoot: 'GHIGHI' });
  shooter('lab_spider', { gun: 'ball', ball: 'plasma', burst: 5, range: 10, cd: [2.2, 3.6], dmg2: [5, 8], shoot: 'GH' });
  shooter('lab_knight', { gun: 'ball', ball: 'knight', range: 10.5, cd: [2.1, 3.3], dmg2: [20, 28] });
  shooter('lab_boss', { gun: 'ball', ball: 'knight', volley: 5, spread: 0.17, sight: 18, range: 16, cd: [1.5, 2.5], dmg2: [16, 24] });
  shooter('lab_golem', { gun: 'fire', range: 10, wind: 1.15, cd: [3.2, 4.8], dmg2: [20, 27], shoot: 'GHIJKLMNOP' });
  TYPES.lab_skull.lunge = true;
  /* במעבדה הרגילים חלשים: כדור אחד או שניים מה-M16, אבל יש הרבה מהם. החזקים נשארים כמו שהם (גם בעיר ובבוס) */
  if (!KIT && !CITYKIT) Object.assign(TYPES.lab_zombie, { hp: 14 }), Object.assign(TYPES.lab_guard, { hp: 24 }), Object.assign(TYPES.lab_imp, { hp: 28 }), Object.assign(TYPES.lab_skull, { hp: 20 }), Object.assign(TYPES.lab_beast, { hp: 30 });
  Object.assign(TYPES, {
    lab_big: { big: true, name: 'THE BIG FALAFEL', hp: 9000, hm: 4.5, noPain: true, blood: [150, 100, 40], score: 5000, speed: 0, dmg: 0, walk: 'A', attack: 'A', die: 'A' },
    lab_tank: { prop: true, name: 'מיכל', hp: 70, hm: 1.3, blood: [90, 220, 190], score: 5, speed: 0, dmg: 0 },
    lab_barrel: { prop: true, name: 'פיצוץ של חבית', hp: 22, hm: 0.85, blood: [255, 170, 40], score: 5, speed: 0, dmg: 0 },
    lab_core: { prop: true, core: true, name: 'עין הפורטל', hp: 180, hm: 1.4, blood: [220, 70, 255], score: 150, speed: 0, dmg: 0 },
  });
  /* הכדורים: [פריימים בטיסה, פריימים בפגיעה, מהירות, גודל] */
  const BALLS = {
    imp: [['BAL1A0', 'BAL1B0'], ['BAL1C0', 'BAL1D0', 'BAL1E0'], 6.2, 1.5, 'fireshot'], eye: [['BAL2A0', 'BAL2B0'], ['BAL2C0', 'BAL2D0', 'BAL2E0'], 5.8, 1.6, 'fireshot'],
    octo: [['FATBA5', 'FATBB5'], ['MISLB0', 'MISLC0', 'MISLD0'], 5.2, 1.3, 'octoatk'], slug: [['MANFA5', 'MANFB5'], ['MISLB0', 'MISLC0', 'MISLD0'], 6, 1.2, 'slugatk'],
    plasma: [['APLSA0', 'APLSB0'], ['APBXA0', 'APBXB0', 'APBXC0', 'APBXD0'], 8, 1.4, 'plasma'], knight: [['BAL7A1A5', 'BAL7B1B5'], ['BAL7C0', 'BAL7D0', 'BAL7E0'], 7.2, 1.7, 'fireshot'],
    falafel: [['FALAF0', 'FALAF1'], ['FHITA0', 'FHITB0', 'FHITC0'], 6.4, 0.85],
    rocket: [['MISLA5'], ['MISLB0', 'MISLC0', 'MISLD0'], 11.5, 1.4], bfg: [['BFS1A0', 'BFS1B0'], ['BFE1A0', 'BFE1B0', 'BFE1C0', 'BFE1D0', 'BFE1E0', 'BFE1F0'], 8, 2.2],
  };

  /* ---------- המפה ---------- */
  function area(rect, walls, floor, ceil, light, extra) {
    const a = Object.assign({ walls: walls, floor: floor, ceil: ceil, light: light, flick: false, f: 1 }, extra || {});
    AREAS.push(a); const id = AREAS.length - 1; fill(rect, id);
    return id;
  }
  function fill(rect, id) { for (let y = rect[1]; y <= rect[3]; y++) for (let x = rect[0]; x <= rect[2]; x++) AID[y * MW + x] = id; }

  function build(world) {
    const GRID = world.GRID, LMAP = world.LMAP; G = GRID;
    if (BOSS) BOSS.layout(); else if (CITY) CITY.layout(); else rooms();
    for (let i = 0; i < MW * MH; i++) GRID[i] = AID[i] ? 0 : 1;
    WINDOWS.forEach(function (c) { GRID[c[1] * MW + c[0]] = 9; });                             // חלון: חוסם הליכה, לא ראייה ולא יריות
    W3 = world;
    if (!BOSS && !CITY) {
      DOORS.push({ x: 33, y0: 11, y1: 14, key: 'red', open: 0, moving: false }, { x: 63, y0: 9, y1: 12, key: 'blue', open: 0, moving: false }, { x: 92, y0: 9, y1: 12, key: null, open: 0, moving: false, exit: true });
      DOORS.forEach(function (d) { for (let y = d.y0; y < d.y1; y++) GRID[y * MW + d.x] = 8; });
      CABIN.in = addCab({ x: 2, back: 0, y0: 39, y1: 42, z: 0, h: TALL }); CABIN.out = addCab({ x: 93, back: 95, y0: 9, y1: 12, z: 0, h: TALL });
    }

    furnish(world);
    lights(LMAP); if (CITY) CITY.lights(LMAP);
  }

  /* ---------- החדרים של המעבדה ---------- */
  function rooms() {
    const L = 'AQF063', L2 = 'AQF014';
    // אזור 1: משרדי המחשבים
    area([2, 36, 9, 44], ['STARGR1', 'STARGR2', 'STARGR1', 'SHAWN2'], 'FLOOR0_3', 'CEIL5_1', 0.7, { lamp: L, hall: 1 });                                  // מבוא
    area([10, 38, 19, 42], ['STARGR1', 'COMPUTE1', 'STARGR2'], 'FLOOR0_3', 'CEIL5_1', 0.64, { lamp: L, hall: 1 });
    area([16, 24, 20, 37], ['STARGR2', 'COMPSTA1', 'STARGR1', 'SHAWN2'], 'FLOOR0_3', 'CEIL5_1', 0.6, { lamp: L, hall: 1, flick: true });
    const o1 = area([3, 22, 14, 33], ['SHAWN2', 'PLANET1', 'SHAWN2', 'STARGR1'], 'FLAT19', 'CEIL5_1', 0.74, { lamp: L, hall: 1 });                          // משרדים
    fill([15, 26, 15, 29], o1);
    area([21, 24, 28, 28], ['STARGR1', 'COMPSTA2', 'STARGR2'], 'FLOOR0_3', 'CEIL5_1', 0.62, { lamp: L, hall: 1 });
    const o2 = area([23, 31, 31, 44], ['SILVER2', 'SILVER3', 'SILVER1', 'SILVER2'], 'FCGRATE2', 'CEIL3_5', 0.46, { hall: 1, flick: true });                 // שרתים
    fill([24, 29, 26, 30], o2);
    area([24, 10, 28, 23], ['COMPSTA1', 'STARGR1', 'COMPUTE1'], 'FLAT23', 'CEIL5_1', 0.56, { lamp: L, hall: 1, flick: true });
    const o3 = area([6, 5, 21, 18], ['COMPSTA2', 'COMPSTA1', 'COMPUTE4', 'COMPUTE1'], 'FLAT14', 'CEIL3_5', 0.52, { hall: 1 });                              // חדר ניטור
    fill([22, 13, 23, 16], o3);
    area([29, 11, 32, 13], ['METAL2'], 'FCGRATE2', 'CEIL3_5', 0.6, { hall: 1 });
    // אזור 2: מעבדת הדגימות
    area([33, 11, 33, 13], ['METAL2'], 'FCGRATE2', 'CEIL3_5', 0.6, { hall: 2 });
    area([34, 10, 40, 14], ['TEKGREN1', 'TEKGREN3', 'TEKGREN4'], 'FLOOR4_8', 'CEIL5_1', 0.56, { lamp: L2, hall: 2 });
    area([36, 15, 50, 30], ['TEKGREN1', 'TEKGREN5', 'SFALL1', 'TEKGREN3', 'TEKWALL5'], 'FLOOR4_8', 'CEIL5_1', 0.46, { lamp: L2, hall: 2, channel: [22, 26] });  // אולם המיכלים
    const meat = area([36, 34, 48, 45], ['SKINMET1', 'SKINCUT', 'SP_DUDE7', 'SKINMET2', 'BFALL1', 'SKINSCAB', 'SP_DUDE8', 'SKINMET1'], 'AQF053', 'CEIL3_5', 0.4, { hall: 2, flick: true });  // חדר הקירור
    fill([42, 31, 44, 33], meat);
    area([51, 24, 57, 28], ['TEKGREN4', 'TEKWALL1', 'TEKWALL4'], 'FLOOR4_8', 'CEIL5_1', 0.55, { lamp: L2, hall: 2 });
    area([54, 8, 58, 23], ['TEKGREN3', 'PIPEWAL1', 'TEKGREN5', 'NUKEPOIS'], 'FLAT23', 'CEIL3_5', 0.5, { hall: 2, flick: true });
    const brain = area([42, 2, 52, 11], ['SK_LEFT', 'SKIN2', 'SKINFACE', 'SK_RIGHT', 'SP_FACE1'], 'FLOOR4_8', 'CEIL3_5', 0.44, { hall: 2, flick: true });     // חדר המוח
    fill([53, 8, 53, 10], brain);
    const autop = area([51, 32, 62, 45], ['AQCONC08', 'AQPANL05', 'PIPE4', 'AQPANL06'], 'AQF053', 'CEIL5_1', 0.5, { hall: 2 });                             // חדר הניתוחים
    fill([54, 29, 56, 31], autop);
    area([59, 9, 62, 11], ['METAL2'], 'FCGRATE2', 'CEIL3_5', 0.6, { hall: 2 });
    // אזור 3: אגף הבקרה
    area([63, 9, 63, 11], ['METAL2'], 'FCGRATE2', 'CEIL3_5', 0.6, { hall: 3 });
    area([64, 8, 70, 12], ['COMPUTE1', 'SILVER2', 'COMPSTA2', 'SILVER3'], 'FLAT23', 'CEIL3_5', 0.58, { lamp: L, hall: 3 });
    area([67, 13, 71, 22], ['COMPUTE1', 'SILVER2', 'COMPSTA2', 'SILVER3'], 'FLAT23', 'CEIL3_5', 0.55, { lamp: L, hall: 3, flick: true });
    area([66, 23, 90, 37], ['COMPUTE1', 'COMPSTA2', 'SILVER2', 'COMPTALL', 'COMPSTA1', 'SILVER3'], 'FLAT23', 'CEIL3_5', 0.6, { lamp: L, hall: 3 });          // אולם הבקרה
    const cont = area([74, 3, 90, 19], ['SHAWN2', 'SILVER1', 'SFALL1', 'SILVER1'], 'FLAT19', 'CEIL5_1', 0.52, { lamp: L, hall: 3 });                        // אגף ההכלה
    fill([80, 20, 83, 22], cont); fill([91, 9, 92, 11], cont);
    const arm = area([66, 41, 76, 45], ['SILVER2', 'COMPBLUE', 'COMPWERC'], 'FLAT14', 'CEIL3_5', 0.58, { hall: 3 });                                        // נשקייה
    fill([70, 38, 72, 40], arm);
    const nest = area([80, 41, 90, 45], ['SKINFACE', 'SP_FACE2', 'SKIN2', 'SK_LEFT', 'SK_RIGHT'], 'FLOOR4_8', 'CEIL3_5', 0.4, { hall: 3, flick: true });      // קן
    fill([84, 38, 86, 40], nest);
    area([93, 9, 94, 11], ['SHAWN2'], 'FCGRATE2', 'CEIL3_5', 0.85, { hall: 3, exit: true });                                                      // תא המעלית ביציאה
    area([0, 39, 1, 41], ['SHAWN2'], 'FCGRATE2', 'CEIL3_5', 0.85, { hall: 0 });                                                                    // תא המעלית שבה מגיעים
    // חדרים צדדיים: משרדים, מחסן, וחדרי תצפית עם חלון לחדר ניסויים סגור
    area([24, 2, 32, 8], ['SHAWN2', 'COMPSTA1', 'SHAWN2'], 'FLOOR0_3', 'CEIL5_1', 0.72, { lamp: L, hall: 1 }); fill([25, 9, 27, 9], AREAS.length - 1);
    area([2, 10, 4, 17], ['SILVER1', 'SILVER2'], 'FLAT19', 'CEIL3_5', 0.46, { hall: 1, flick: true }); fill([5, 13, 5, 15], AREAS.length - 1);
    area([34, 2, 40, 8], ['TEKWALL4', 'TEKGREN1'], 'FLOOR4_8', 'CEIL5_1', 0.55, { lamp: L2, hall: 2 }); fill([36, 9, 38, 9], AREAS.length - 1);
    area([64, 2, 72, 6], ['SILVER2', 'COMPSTA2'], 'FLAT23', 'CEIL3_5', 0.62, { lamp: L, hall: 3 }); fill([67, 7, 69, 7], AREAS.length - 1);
    const lookout = function (room, door, win, chamber, hall, look) {
      const obs = area(room, ['SHAWN2', 'STARGR1', 'COMPSTA1'], 'FLAT19', 'CEIL3_5', 0.5, { hall: hall }); fill(door, obs);
      area(chamber, look.walls, look.floor, 'CEIL3_5', 0.95, { hall: hall, sealed: true, flick: true });
      for (let x = win[0]; x <= win[1]; x++) { AID[win[2] * MW + x] = obs; WINDOWS.push([x, win[2]]); }
    };
    lookout([10, 45, 20, 49], [13, 43, 15, 44], [12, 18, 50], [10, 51, 20, 54], 1, { walls: ['SKINMET1', 'SKINCUT', 'SKINMET2'], floor: 'AQF053' });
    lookout([52, 47, 61, 49], [55, 46, 57, 46], [54, 59, 50], [51, 51, 62, 54], 2, { walls: ['SFALL1', 'TEKGREN5', 'NUKEPOIS'], floor: 'FLOOR4_8' });
    lookout([66, 47, 75, 49], [70, 46, 72, 46], [68, 73, 50], [65, 51, 76, 54], 3, { walls: ['SK_LEFT', 'SKIN2', 'SK_RIGHT', 'SP_FACE1'], floor: 'FLOOR4_8' });
  }

  /* תאורה לכל תא: בסיס של האזור, ובריכות אור מתחת לנורות בתקרה */
  function lights(LMAP) {
    const lamps = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const a = AREAS[AID[y * MW + x]]; if (a && a.lamp && x % 4 === 2 && y % 5 === 2) lamps.push([x + 0.5, y + 0.5]); }
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const a = AREAS[AID[y * MW + x]]; let l = a ? a.light : 0.5;
      if (a) lamps.forEach(function (p) { const d = Math.hypot(p[0] - x - 0.5, p[1] - y - 0.5); if (d < 3.2) l += 0.3 * (1 - d / 3.2); });
      LMAP[y * MW + x] = Math.min(1.1, l);
    }
    LAMPCELL.length = 0; lamps.forEach(function (p) { LAMPCELL[Math.floor(p[1]) * MW + Math.floor(p[0])] = true; });
  }

  /* ---------- מה יש בחדרים ---------- */
  function furnish(w) {
    const circle = function (x, y, r) { const c = { x: x, y: y, r: r }; w.CIRCLES.push(c); w.ZBLOCK[Math.floor(y) * MW + Math.floor(x)] = 1; return c; };
    const thing = function (name, x, y, r, extra) { PROPS.push(Object.assign({ kind: 'lab', thing: name, x: x, y: y }, extra || {})); if (r) circle(x, y, r); };
    const flat = function (name, x, y) { thing(name, x, y, 0); };                                             // גופה או שלולית על הרצפה
    const tank = function (kind, x, y) { TANKLIST.push({ tank: kind, x: x, y: y }); circle(x, y, 0.34); };
    const tube = function (x, y, broken) { thing(broken ? 'KEEND0' : 'KEENA0', x, y, 0.3, { h: 1.25, glow: !broken }); };
    const column = function (x, y) { thing('ELECA0', x, y, 0.28, { h: 1.55, glow: true }); };
    const lamp = function (x, y) { thing('TLMPA0', x, y, 0.14, { anim: ['TLMPA0', 'TLMPB0', 'TLMPC0', 'TLMPD0'], h: 0.95, glow: true }); };
    const barrel = function (x, y) { BARRELLIST.push({ x: x, y: y, c: circle(x, y, 0.22) }); };
    const eyepod = function (x, y) { thing('COL5A0', x, y, 0.26, { anim: ['COL5A0', 'COL5B0'], h: 0.7, glow: true }); };
    const eye = function (x, y) { thing('CEYEA0', x, y, 0.22, { anim: ['CEYEA0', 'CEYEB0', 'CEYEC0', 'CEYEB0'], glow: true }); };
    const skullrock = function (x, y) { thing('FSKUA0', x, y, 0.22, { anim: ['FSKUA0', 'FSKUB0', 'FSKUC0'], glow: true }); };
    const fire = function (x, y) { thing('FCANA0', x, y, 0.2, { anim: ['FCANA0', 'FCANB0', 'FCANC0'], glow: true }); };
    const hung = function (name, x, y) { thing(name, x, y, 0.18, { hang: true }); };                          // תלוי מהתקרה
    const heart = function (name, x, y) { thing(name, x, y, 0.24); };
    /* שולחן עם מסך. face: לאן המסך פונה (מעלות) */
    const desk = function (x, y, face) {
      const horiz = face === 90 || face === 270, bw = horiz ? 0.8 : 0.45, bd = horiz ? 0.45 : 0.8;
      box(x - bw / 2, y - bd / 2, bw, bd, 0.34, 'CONS1_5', 'AQPANL05'); circle(x, y, 0.34);
      hang(x, y, face, 0.52, 0.3, 0.68, 0.05, { thin: true, free: true });
    };
    const table = function (x, y, body) { box(x - 0.45, y - 0.28, 0.9, 0.56, 0.3, 'AQF063', 'METAL2'); circle(x, y, 0.4); thing(body, x, y, 0, { lift: 0.3 }); };
    const big = { big: true };
    /* כיסא: מושב ומשענת. face: לאן יושבים */
    const chair = function (x, y, face) {
      const a = face * Math.PI / 180, nx = Math.round(Math.cos(a)), ny = Math.round(Math.sin(a));
      [[-0.11, -0.11], [0.08, -0.11], [-0.11, 0.08], [0.08, 0.08]].forEach(function (c) { slab(x + c[0], y + c[1], 0.03, 0.03, 0, 0.19, 'METAL2', 'METAL2'); });
      slab(x - 0.12, y - 0.12, 0.24, 0.24, 0.19, 0.22, 'BROWN1', 'METAL2');
      const bx = x - nx * 0.11, by = y - ny * 0.11;                                   // משענת: שני עמודים ופס עליון
      [-0.11, 0.08].forEach(function (k) { slab(bx + (ny ? k : -0.015), by + (nx ? k : -0.015), 0.03, 0.03, 0.22, 0.34, 'METAL2', 'METAL2'); });
      slab(bx - (ny ? 0.12 : 0.02), by - (nx ? 0.12 : 0.02), ny ? 0.24 : 0.04, nx ? 0.24 : 0.04, 0.34, 0.41, 'BROWN1', 'BROWN1'); circle(x, y, 0.13);
    };
    /* חלון: אדן למטה, קורה למעלה ומוטות. השורה y היא תאי החלון, והזכוכית נראית משני הצדדים */
    const windowRow = function (x0, x1, y) {
      [[y, -1], [y + 1, 1]].forEach(function (f) {
        const yy = f[0], n = f[1], wd = x1 - x0 + 1;
        const strip = function (xa, w, zTop, zBot, tex, gain) { quad([n < 0 ? xa + w : xa, yy, zTop], [n < 0 ? -w : w, 0, 0], [0, 0, zBot - zTop], tex, { gain: gain || 1 }); };
        for (let x = x0; x <= x1; x++) { strip(x, 1, 0.34, 0, 'METAL2', 1.3); strip(x, 1, TALL, 1.28, 'METAL2', 1.3); }
        for (let x = x0; x <= x1 + 1; x += wd / 3) strip(Math.min(x, x1 + 1) - 0.04, 0.08, 1.28, 0.34, 'SUPPORT2', 1.6);
      });
    };

    if (CITY) { CITY.furnish(w, { circle: circle, thing: thing, barrel: barrel }); return; }
    if (BOSS) { BOSS.furnish({ thing: thing, flat: flat, tank: tank, tube: tube, column: column, lamp: lamp, barrel: barrel, eye: eye, eyepod: eyepod, hung: hung, desk: desk, chair: chair }); return; }
    /* מסמך המחקר (ניסוי 044-B): על שולחן בחדר המוח */
    desk(43, 8.4, 0); quad([43.05, 8.52, 0.352], [0.16, 0, 0], [0, 0.22, 0], 'PAPER044', { gain: 1.3 });
    /* חדרים צדדיים */
    desk(26, 3.4, 90); desk(30, 3.4, 90); chair(26, 4.3, 270); chair(30, 4.3, 270); desk(31.4, 6.5, 180); chair(30.5, 6.5, 0); hang(28, 2, 90, 2, 0.75, 1.64, 0.36); hang(24, 5.5, 0, 2.2, 0.8, 1.64, 0.36); chair(25, 7.4, 20); flat('PLAYN0', 28.6, 6.8);
    barrel(2.5, 10.6); barrel(3.2, 10.4); barrel(2.5, 17.4); thing('SUITA0', 4.4, 17.5, 0); thing('SUITA0', 3.8, 17.5, 0); flat('POB1A0', 3, 14);
    desk(35, 3.4, 90); desk(38.8, 3.4, 90); chair(35, 4.3, 270); chair(38.8, 4.3, 270); hang(37, 2, 90, 2.2, 0.8, 1.64, 0.36); hang(34, 5.5, 0, 2, 0.75, 1.64, 0.36); chair(36.8, 6.6, 90); flat('POSSL0', 39.3, 7.4);
    [65, 68, 71].forEach(function (x) { desk(x, 3, 90); chair(x, 3.9, 270); }); hang(66.5, 2, 90, 2, 0.75, 1.64, 0.36); hang(70, 2, 90, 2, 0.75, 1.64, 0.36); hang(64, 4.5, 0, 1.8, 0.7, 1.64, 0.34); barrel(72.4, 6.4);
    windowRow(12, 18, 50); desk(10.6, 47, 0); chair(11.5, 47, 180); desk(19.4, 47, 180); chair(18.5, 47, 0); chair(14, 48.6, 90); chair(16, 48.6, 90); hang(15, 45, 90, 1.6, 0.6, 1.66, 0.34); hang(21, 47.5, 180, 2.2, 0.8, 1.64, 0.34);
    tank('imp', 11, 54.2); tank('beast', 19.6, 54.2); hung('HDB4A0', 13, 53.4); hung('GOR1A0', 17.2, 53); flat('PLAYW0', 15, 52.4); hang(15, 55, 270, 3, 1.1, 1.66, 0.3);
    windowRow(54, 59, 50); desk(52.6, 48, 0); chair(53.5, 48, 180); desk(60.4, 48, 180); chair(59.5, 48, 0); chair(56.5, 48.8, 90); hang(52, 48, 0, 1.8, 0.7, 1.64, 0.34); hang(62, 48, 180, 1.8, 0.7, 1.64, 0.34);
    tank('eye', 52, 54.2); tank('brain', 56.5, 54.3); tank('octo', 61.2, 54.2); eyepod(54, 52.6); eyepod(59, 52.6);
    windowRow(68, 73, 50); desk(66.6, 48, 0); chair(67.5, 48, 180); desk(74.4, 48, 180); chair(73.5, 48, 0); chair(70.5, 48.8, 90); hang(66, 48, 0, 1.8, 0.7, 1.64, 0.34); hang(76, 48, 180, 1.8, 0.7, 1.64, 0.34);
    thing('BBRNA0', 70.5, 53.4, 0.5, { sc: 1.1, pulse: true, glow: true }); tank('body', 66.2, 54.2); tank('brain', 74.8, 54.2); eye(68, 52); eye(73, 52);
    /* כיסאות גם בחדרים הגדולים */
    [5.5, 8.5, 11.5].forEach(function (x) { chair(x, 25.5, 270); chair(x, 30.5, 90); });
    [[12.5, 8], [12.5, 11.5], [12.5, 15]].forEach(function (c) { chair(c[0], c[1], 180); });
    [73.5, 77.5, 81.5].forEach(function (x) { chair(x - 0.9, 27.4, 0); chair(x - 0.9, 33.6, 0); });

    /* פורטלים שמזרימים אויבים: על הקיר, עם עין מרחפת מלפנים. יורים בעין כדי לסגור */
    portal(32, 38, 180, ['zombie', 'zombie', 'imp'], 6, 6);
    portal(7.7, 5, 90, ['zombie', 'guard', 'skull'], 6, 6);
    portal(36, 23.2, 0, ['zombie', 'imp', 'skull'], 4, 8);
    portal(46.8, 46, 270, ['zombie', 'skull', 'imp', 'beast'], 5, 7);
    portal(47.5, 2, 90, ['zombie', 'imp', 'skull'], 6, 6.5);
    portal(66, 25.8, 0, ['guard', 'imp', 'skull', 'zombie'], 7, 6);
    portal(66, 35.2, 0, ['beast', 'skull', 'imp', 'zombie'], 7, 6.5);
    portal(76.5, 20, 270, ['imp', 'beast', 'guard', 'skull'], 6, 6.5);
    /* משטחי קפיצה: עולים על אחד ויוצאים מהשני, כדי לברוח */
    [[[4.5, 43.4], [24.4, 33.6]], [[19.8, 17.2], [4.2, 31.8]], [[37.5, 16.8], [49.2, 29.4]], [[53, 44], [49.2, 9.6]], [[67.8, 36], [89, 18.2]]].forEach(function (pair) { addPad(pair[0], pair[1]); });

    /* מבוא: משם מתחילים */
    hang(6, 36, 90, 2.6, 1.0, 1.66, 0.38); hang(2, 40.5, 0, 3, 1.15, 1.66, 0.34); hang(6, 45, 270, 2.6, 0.9, 1.66, 0.38);
    lamp(2.6, 36.6); lamp(2.6, 44.4); barrel(8.6, 44.2); flat('PLAYN0', 7.5, 42.6); flat('POB1A0', 7.9, 42.2); thing('SUITA0', 9.4, 36.5, 0);
    hang(20, 40.5, 180, 3.2, 1.35, 1.68, 0.18, big); hang(12.5, 38, 90, 2, 0.7, 1.69, 0.45); hang(14.5, 43, 270, 2, 0.7, 1.69, 0.45);
    flat('POSSL0', 13.5, 41.8); flat('POL5A0', 17.2, 39.4);
    hang(18.5, 24, 90, 3, 1.2, 1.68, 0.18, big); hang(16, 34, 0, 2, 0.7, 1.69, 0.45); hang(21, 33.5, 180, 2, 0.7, 1.69, 0.45);
    barrel(16.4, 37.6); hung('GOR1A0', 20.3, 30.5); flat('PLAYW0', 19.4, 30);
    /* משרדים */
    hang(3, 28, 0, 3, 1.15, 1.66, 0.36); [6.5, 11].forEach(function (x) { hang(x, 22, 90, 2.4, 0.85, 1.66, 0.38); hang(x, 34, 270, 2.4, 0.85, 1.66, 0.38); });
    [5.5, 8.5, 11.5].forEach(function (x) { desk(x, 24.6, 90); desk(x, 31.4, 270); });
    lamp(3.6, 22.6); lamp(3.6, 33.4); flat('PLAYN0', 9.5, 29.2); flat('POB2A0', 6.8, 26.2); barrel(14.4, 33.4);
    hang(29, 26.5, 180, 3, 1.2, 1.68, 0.18, big); hang(22.2, 29, 270, 1.5, 0.6, 1.69, 0.4); flat('POSSU0', 22.6, 25);
    /* שרתים */
    hang(27.5, 45, 270, 3.4, 1.2, 1.68, 0.3, big);
    [25, 29.5].forEach(function (x) { [34, 37.5, 41].forEach(function (y) { column(x, y); }); });
    barrel(23.5, 44.5); barrel(24.2, 44.6); barrel(31.4, 31.6); tank('zombie', 31.3, 44.3); flat('PLAYW0', 27.2, 38.6);
    /* המסדרון הצפוני */
    hang(26.5, 10, 90, 3, 1.2, 1.68, 0.18, big); hang(29, 17.5, 180, 2.2, 0.75, 1.69, 0.45); hang(29, 21.8, 180, 2.2, 0.75, 1.69, 0.45); hang(24, 20, 0, 2.2, 0.75, 1.69, 0.45);
    lamp(24.4, 10.5); lamp(28.6, 10.5); hung('HDB3A0', 28.4, 19); flat('POB1A0', 25.2, 15.6);
    /* חדר הניטור */
    hang(6, 11.5, 0, 4.2, 1.6, 1.68, 0.16, big); [10, 15].forEach(function (x) { hang(x, 5, 90, 2.6, 0.95, 1.66, 0.38); }); hang(19.5, 5, 90, 2, 0.8, 1.66, 0.38); [10, 16].forEach(function (x) { hang(x, 19, 270, 2.6, 0.95, 1.66, 0.38); });
    [[11.5, 8], [11.5, 11.5], [11.5, 15], [15.5, 7], [15.5, 16]].forEach(function (c) { desk(c[0], c[1], 0); });
    column(7, 6.2); column(7, 17.8); eyepod(21.4, 5.6); eyepod(21.4, 18.4); tank('imp', 19.5, 11.5); flat('POL5A0', 9.4, 12.6);

    /* מעבר לאזור 2 */
    hang(33, 12.5, 180, 1.9, 0.5, 1.69, 0.3, { free: true }); hang(34, 12.5, 0, 1.9, 0.5, 1.69, 0.3, { free: true });
    tube(40.4, 10.5); tube(34.6, 14.4, true);
    /* אולם המיכלים */
    hang(45.5, 15, 90, 3.4, 1.2, 1.68, 0.34, big); hang(51, 19.5, 180, 3, 1.1, 1.66, 0.36); hang(36, 19, 0, 2.6, 0.9, 1.66, 0.38); hang(36, 27.5, 0, 2.6, 0.9, 1.66, 0.38); hang(38.8, 31, 270, 2.6, 0.9, 1.66, 0.38); hang(47.5, 31, 270, 2.8, 0.9, 1.66, 0.38);
    [['zombie', 39.5, 19.5], ['octo', 43.5, 19.5], ['imp', 47.5, 19.5], ['beast', 39.5, 24.2], ['eye', 43.5, 24.2], ['brain', 47.5, 24.2], ['guard', 39.5, 28.5], ['slug', 46.5, 28.8], ['body', 49.6, 16.2], ['skull', 36.6, 22.4]].forEach(function (c) { tank(c[0], c[1], c[2]); });
    tube(42, 16); tube(46, 16, true); tube(50.4, 22.4); tube(50.4, 30.4); flat('POB2A0', 41.6, 28.2); flat('PLAYN0', 45.2, 21.4);
    /* חדר הקירור */
    hang(38.5, 34, 90, 2.4, 0.85, 1.66, 0.38); hang(42, 46, 270, 3, 1.1, 1.66, 0.36);
    [['HDB1A0', 38.2, 37.2], ['HDB2A0', 41, 37], ['HDB3A0', 46.8, 37.4], ['HDB4A0', 38.4, 40.6], ['GOR5A0', 43.8, 39.8], ['HDB5A0', 46.6, 42.6], ['HDB6A0', 41.2, 43.2], ['GOR3A0', 44.2, 44.4], ['GOR1A0', 37, 44.4]].forEach(function (c) { hung(c[0], c[1], c[2]); });
    heart('POL1A0', 36.6, 34.6); heart('POL2A0', 48.4, 34.6); heart('POL6A0', 48.4, 45.4); thing('POL3A0', 36.6, 45.4, 0.22, { anim: ['POL3A0', 'POL3B0'], glow: true });
    [['PLAYW0', 39.6, 39], ['POL5A0', 45.4, 41], ['SARGN0', 42.6, 41.6], ['POB1A0', 40.4, 35.8], ['POSSU0', 47, 39.8]].forEach(function (c) { flat(c[0], c[1], c[2]); });
    /* מסדרון הדגימות */
    hang(58, 26.5, 180, 3, 1.15, 1.68, 0.18, big); hang(52.4, 24, 90, 1.8, 0.65, 1.69, 0.4); hang(56.5, 8, 90, 3, 1.2, 1.68, 0.18, big);
    hang(59, 16, 180, 2.2, 0.75, 1.69, 0.45); hang(59, 21, 180, 2.2, 0.75, 1.69, 0.45); hang(54, 18, 0, 2.2, 0.75, 1.69, 0.45);
    tank('zombie', 57.9, 13.4); tank('skull', 54.8, 21.4); barrel(51.5, 28.4); barrel(57.6, 28.5); flat('POB2A0', 55.8, 12.6);
    /* חדר המוח */
    hang(42, 6.5, 0, 3.2, 1.2, 1.66, 0.3); hang(48, 12, 270, 3, 1, 1.66, 0.34);
    thing('BBRNA0', 46.8, 6.5, 0.55, { sc: 1.2, pulse: true, glow: true });
    eye(43.2, 3.2); eye(50.4, 3.2); eye(43.2, 10.6); eye(50.4, 10.6); skullrock(52.2, 5); heart('COL3A0', 46.8, 2.7); heart('COL4A0', 46.8, 10.9);
    tank('brain', 49.6, 6.5); tank('brain', 52.2, 2.8); flat('POB1A0', 45.4, 6); flat('POL5A0', 47.8, 8.4);
    /* חדר הניתוחים */
    hang(56.5, 46, 270, 3.4, 1.1, 1.66, 0.34); hang(63, 39, 180, 3, 1.1, 1.66, 0.34); hang(51, 39, 0, 3, 1.1, 1.66, 0.34);
    table(54, 35, 'PLAYN0'); table(59.5, 35, 'POSSL0'); table(54, 41, 'PLAYW0'); table(59.5, 41, 'PLAYN0');
    heart('COL3A0', 51.6, 32.6); heart('COL6A0', 62.4, 32.6); heart('COL4A0', 51.6, 45.4); tank('body', 56.8, 44.6); tank('imp', 62.3, 45.3); hung('GOR5A0', 57, 38); flat('POL5A0', 56.4, 36.6);

    /* אזור 3 */
    hang(63, 10.5, 180, 1.9, 0.5, 1.69, 0.3, { free: true }); hang(64, 10.5, 0, 1.9, 0.5, 1.69, 0.3, { free: true });
    hang(71, 10.5, 180, 3, 1.2, 1.68, 0.18, big); hang(67, 8, 90, 2.2, 0.75, 1.69, 0.42); hang(67, 17.8, 0, 2.4, 0.8, 1.69, 0.45); hang(72, 17.8, 180, 2.4, 0.8, 1.69, 0.45);
    flat('PLAYN0', 69.2, 19); flat('POB1A0', 68.4, 14.6);
    /* אולם הבקרה */
    hang(91, 30.5, 180, 4.2, 1.6, 1.68, 0.15, big); hang(91, 25.2, 180, 2, 0.95, 1.55, 0.2); hang(91, 35.8, 180, 2, 0.95, 1.55, 0.2);
    hang(66, 30.5, 0, 3, 1.2, 1.66, 0.3); [75.5, 87.5].forEach(function (x) { hang(x, 23, 90, 3, 1.1, 1.68, 0.36); }); hang(78, 38, 270, 3, 1.1, 1.68, 0.36); hang(68, 38, 270, 1.8, 0.65, 1.69, 0.4); hang(89, 38, 270, 2, 0.9, 1.68, 0.36);
    [73.5, 77.5, 81.5].forEach(function (x) { desk(x, 27.4, 180); desk(x, 33.6, 180); });
    [['zombie', 73, 23.6], ['imp', 78.5, 23.6], ['octo', 73, 37.4], ['guard', 81, 37.4]].forEach(function (c) { tank(c[0], c[1], c[2]); });
    column(89.6, 28); column(89.6, 33); eye(90.4, 23.6); eye(90.4, 37.4); fire(66.6, 23.6); fire(66.6, 37.4); flat('PLAYW0', 76, 30.4); flat('POSSU0', 84.2, 28.2); flat('SARGN0', 70, 34.4);
    /* אגף ההכלה: היציאה */
    hang(82, 3, 90, 4, 1.3, 1.68, 0.3, big); hang(74, 11, 0, 3, 1.1, 1.66, 0.34); hang(91, 5.5, 180, 2.4, 0.85, 1.66, 0.38); hang(91, 15.5, 180, 3, 1.1, 1.66, 0.36);
    hang(92, 10.5, 180, 0.9, 0.22, 1.42, 0.05, { tex: 'EXITSIGN', thin: true, free: true });
    [['slug', 76.5, 5], ['eye', 80.5, 5], ['beast', 85, 5], ['octo', 89.2, 5], ['guard', 76.5, 16.4], ['brain', 85.8, 16.4], ['imp', 89.2, 16.4], ['zombie', 76.5, 10.8]].forEach(function (c) { tank(c[0], c[1], c[2]); });
    tube(81, 10.8, true); tube(85.4, 10.8); barrel(74.5, 18.5); barrel(75.2, 18.6); flat('POB2A0', 80.6, 12); flat('PLAYN0', 87.4, 9);
    /* נשקייה */
    hang(71, 46, 270, 3, 1, 1.66, 0.34); lamp(66.4, 41.4); lamp(76.6, 41.4); barrel(66.5, 45.5); thing('SUITA0', 76.5, 45.4, 0);
    /* קן */
    hang(85.5, 46, 270, 3, 1.1, 1.66, 0.36);
    eyepod(80.6, 41.6); eyepod(90.4, 45.4); heart('POL4A0', 80.6, 45.4); heart('COL6A0', 90.4, 41.6); hung('GOR5A0', 83, 43.6); hung('HDB2A0', 88, 43); fire(85.5, 45.4); flat('POL5A0', 84, 42.4); flat('SARGN0', 87, 44);

    // פסי צבע על הקירות ליד הדלתות הנעולות: מראים איזה כרטיס צריך
    DOORS.forEach(function (d) {
      if (!d.key) return; const tex = d.key === 'red' ? 'DOORRED2' : 'DOORBLU2';
      [d.x - 0.3, d.x + 1.3].forEach(function (x) {
        quad([x - 0.08, d.y0 + 0.012, TALL], [0.16, 0, 0], [0, 0, -TALL], tex, { full: true });
        quad([x + 0.08, d.y1 - 0.012, TALL], [-0.16, 0, 0], [0, 0, -TALL], tex, { full: true });
      });
    });
  }

  const PADS = [];
  function addPad(a, b) { PADS.push([a, b], [b, a]); PADCELL[Math.floor(a[1]) * MW + Math.floor(a[0])] = 1; PADCELL[Math.floor(b[1]) * MW + Math.floor(b[0])] = 1; }
  function portal(wx, wy, face, pool, max, every) {
    const a = face * Math.PI / 180, nx = Math.round(Math.cos(a)), ny = Math.round(Math.sin(a)), rx = ny, ry = -nx;
    const panel = function (w, top, bot, off, tex, extra) { return quad([wx + nx * off - rx * w / 2, wy + ny * off - ry * w / 2, top], [rx * w, ry * w, 0], [0, 0, bot - top], tex, extra); };
    panel(1.8, 1.6, 0, 0.014, 'SUPPORT2', { gain: 1.8 });
    const lab = !KIT && !CITYKIT;                                               // במעבדה: יותר מפלצות מכל פורטל, ומהר יותר. אבל נגמרות (אין חזרה)
    PORTALS.push({ x: wx + nx * 0.75, y: wy + ny * 0.75, pool: pool, max: lab ? Math.round(max * 1.6) : max, every: lab ? every * 0.55 : every, q: panel(1.5, 1.48, 0.04, 0.03, 'FIREBLU1', { full: true, u1: 0.8 }) });
  }

  /* ---------- מלבנים בתלת ממד: מסכים, מסגרות, שולחנות, כתמי דם ---------- */
  function makeQuad(o, u, v, tex, extra) {
    const q = Object.assign({ o: o, u: u, v: v, tex: tex, full: false, u0: 0, u1: 1 }, extra || {});
    q.n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    q.uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2]; q.vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    q.cx = o[0] + (u[0] + v[0]) / 2; q.cy = o[1] + (u[1] + v[1]) / 2;
    return q;
  }
  function quad(o, u, v, tex, extra) { const q = makeQuad(o, u, v, tex, extra); QUADS.push(q); return q; }
  function box(x, y, w, d, h, top, side) {
    quad([x, y, h], [w, 0, 0], [0, d, 0], top);
    quad([x + w, y, h], [-w, 0, 0], [0, 0, -h], side); quad([x, y + d, h], [w, 0, 0], [0, 0, -h], side);
    quad([x, y, h], [0, d, 0], [0, 0, -h], side); quad([x + w, y + d, h], [0, -d, 0], [0, 0, -h], side);
  }
  /* קופסה דקה בין שני גבהים (מעקות, חלקי כיסא) */
  function slab(x, y, wd, dp, z0, z1, top, side) {
    quad([x, y, z1], [wd, 0, 0], [0, dp, 0], top);
    quad([x + wd, y, z1], [-wd, 0, 0], [0, 0, z0 - z1], side); quad([x, y + dp, z1], [wd, 0, 0], [0, 0, z0 - z1], side);
    quad([x, y, z1], [0, dp, 0], [0, 0, z0 - z1], side); quad([x + wd, y + dp, z1], [0, -dp, 0], [0, 0, z0 - z1], side);
  }
  /* מסך תלוי: (wx, wy) נקודה על הקיר, face לאן הוא פונה. tilt: כמה הקצה העליון רחוק מהקיר (כך המסך תלוי בין הקיר לתקרה ומוטה למטה). free: לא צמוד לקיר */
  const SKIPPED = [];
  function hang(wx, wy, face, w, h, zTop, tilt, opt) {
    opt = opt || {};
    const a = face * Math.PI / 180, nx = Math.round(Math.cos(a)), ny = Math.round(Math.sin(a)), rx = ny, ry = -nx, back = 0.05;
    if (!KIT && !CITYKIT && opt.big) { SKIPPED.push([wx, wy, face, w, true]); return null; }        // המסכים הגדולים במעבדה הסתירו כניסות לחדרים: הורדנו את כולם
    if (!KIT && !CITYKIT && !opt.free) {                                     // מסך שתלוי מול פתח (מאחוריו יש רצפה ולא קיר) מסתיר כניסה לחדר: לא תולים אותו
      for (let k = -w / 2 + 0.1; k <= w / 2 - 0.1; k += 0.2) { const cx = Math.floor(wx - nx * 0.3 + rx * k), cy = Math.floor(wy - ny * 0.3 + ry * k); if (AID[cy * MW + cx]) { SKIPPED.push([wx, wy, face, w, !!opt.big]); return null; } }
    }
    HANGS.push({ x: wx, y: wy, nx: nx, ny: ny, w: w, free: !!opt.free });
    const T = [wx + nx * tilt, wy + ny * tilt, zTop], v = [nx * (back - tilt), ny * (back - tilt), -h], o = [T[0] - rx * w / 2, T[1] - ry * w / 2, zTop], u = [rx * w, ry * w, 0];
    const vl = Math.hypot(v[0], v[1], v[2]), vh = [v[0] / vl, v[1] / vl, v[2] / vl], m = opt.thin ? 0.035 : opt.big ? 0.09 : 0.065;
    const s = quad(o, u, v, opt.tex || 'screen', { full: true });
    const nl = Math.hypot(s.n[0], s.n[1], s.n[2]), nh = [s.n[0] / nl, s.n[1] / nl, s.n[2] / nl];
    quad([o[0] - rx * m - vh[0] * m - nh[0] * 0.012, o[1] - ry * m - vh[1] * m - nh[1] * 0.012, o[2] - vh[2] * m - nh[2] * 0.012], [u[0] + rx * m * 2, u[1] + ry * m * 2, 0], [v[0] + vh[0] * m * 2, v[1] + vh[1] * m * 2, v[2] + vh[2] * m * 2], 'METAL2', { gain: 1.5 });
    if (!opt.thin && TALL - zTop > 0.012) [-0.34, 0.34].forEach(function (k) { quad([T[0] + rx * (w * k - 0.03), T[1] + ry * (w * k - 0.03), TALL], [rx * 0.06, ry * 0.06, 0], [0, 0, zTop - TALL], 'METAL2'); });
    return s;
  }

  /* ---------- טעינת הציורים של Freedoom ---------- */
  const TEX = { walls: {}, flats: {}, things: {}, mon: {} };
  function loadAssets() {
    return fetch('assets/doom/lab/lab.json').then(function (r) { return r.json(); }).then(function (m) {
      A = m;
      const img = function (dir, name, into, then) { const im = new Image(); im.onload = function () { const c = E.canvasOf(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); into[name] = E.dataOf(c); if (then) then(); }; im.src = 'assets/doom/lab/' + dir + '/' + name + '.png'; };
      Object.keys(m.walls).forEach(function (n) { img('walls', n, TEX.walls); });
      Object.keys(m.flats).forEach(function (n) { img('flats', n, TEX.flats); });
      let waiting = 6; const parts = ['BLUDA0', 'BLUDB0', 'BLUDC0', 'POB1A0', 'POB2A0', 'POL5A0'];
      Object.keys(m.things).forEach(function (n) { img('things', n, TEX.things, parts.indexOf(n) >= 0 ? function () { if (--waiting === 0) makeSplats(); } : null); });
      Object.keys(m.monsters).forEach(function (k) { Object.keys(m.monsters[k].files).forEach(function (f) { img('monsters', f, TEX.mon); }); });
      Object.keys(m.weapons || {}).forEach(function (n) { E.addSprite(n, m.weapons[n]); });
    });
  }
  /* כתמי דם לקירות: מורכבים מציורי הדם של Freedoom בפיזור אקראי */
  function makeSplats() {
    const bits = ['BLUDA0', 'BLUDB0', 'BLUDC0', 'POB1A0', 'POB2A0', 'POL5A0'].map(function (n) { return TEX.things[n].canvas; });
    for (let k = 0; k < 5; k++) {
      const c = E.canvasOf(48, 48), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      for (let i = 0; i < 22; i++) {
        const im = bits[(Math.random() * (i < 4 ? 6 : 3)) | 0], a = Math.random() * 6.28, r = Math.pow(Math.random(), 1.6) * 20, s = i < 4 ? 0.5 + Math.random() * 0.4 : 0.6 + Math.random();
        g.save(); g.translate(24 + Math.cos(a) * r, 22 + Math.sin(a) * r); g.rotate(a); g.drawImage(im, -im.width * s / 2, -im.height * s / 2, im.width * s, im.height * s); g.restore();
      }
      for (let i = 0; i < 6; i++) { g.fillStyle = '#6a0808'; const x = 10 + Math.random() * 28, y = 22 + Math.random() * 8; g.fillRect(x | 0, y | 0, 1 + (Math.random() * 2 | 0), 5 + (Math.random() * 16 | 0)); }                      // נזילות
      TEX.walls['SPLAT' + k] = E.dataOf(c);
    }
  }

  /* ---------- מיכלים עם נוזל: דמות של Freedoom בתוך זכוכית עם נוזל צבעוני, מכסה ובסיס מהמתכת של Freedoom ---------- */
  const TANKS = {
    zombie: { mon: 'POSS', col: [40, 200, 90] }, guard: { mon: 'SPOS', col: [60, 190, 160] }, imp: { mon: 'TROO', col: [40, 120, 220] }, beast: { mon: 'SARG', col: [200, 40, 50] }, octo: { mon: 'SKEL', col: [150, 200, 40] },
    eye: { mon: 'HEAD', col: [40, 190, 210] }, slug: { mon: 'FATT', col: [210, 170, 30] }, skull: { mon: 'SKUL', col: [220, 120, 30] }, body: { thing: 'GOR1A0', col: [30, 160, 150] }, brain: { thing: 'BBRNA0', col: [190, 60, 160], sc: 0.62 },
  };
  const tankCache = {};
  function tankFrames(kind) {
    if (tankCache[kind]) return tankCache[kind];
    const d = TANKS[kind]; let src = null;
    if (d.thing) src = TEX.things[d.thing];
    else if (A && A.monsters[d.mon]) { const fr = A.monsters[d.mon].frames.A, ref = fr && (fr['1'] || fr['0']); src = ref && TEX.mon[ref[0]]; }
    const metal = TEX.walls.METAL2; if (!src || !metal) return null;
    const sc = d.sc || 1, iw = Math.round(src.w * sc), ih = Math.round(src.h * sc), W = Math.max(46, iw + 16), H = Math.max(86, ih + 40), col = d.col;
    const rgb = function (k, a) { return 'rgba(' + (col[0] * k | 0) + ',' + (col[1] * k | 0) + ',' + (col[2] * k | 0) + ',' + a + ')'; };
    const frames = [];
    for (let f = 0; f < 8; f++) {
      const c = E.canvasOf(W, H), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      const top = 12, bot = H - 16, grad = g.createLinearGradient(3, 0, W - 3, 0);
      grad.addColorStop(0, rgb(0.14, 1)); grad.addColorStop(0.3, rgb(0.62, 1)); grad.addColorStop(0.55, rgb(0.8, 1)); grad.addColorStop(1, rgb(0.12, 1));
      g.fillStyle = grad; g.fillRect(3, top, W - 6, bot - top);
      const bob = Math.round(Math.sin(f / 8 * 6.283) * 2);
      g.drawImage(src.canvas, Math.round((W - iw) / 2), Math.round(bot - 6 - ih + bob), iw, ih);
      g.fillStyle = rgb(0.9, 0.3); g.fillRect(3, top, W - 6, bot - top);
      for (let i = 0; i < 12; i++) {                              // בועות עולות
        const x = 6 + ((i * 37) % (W - 14)), y = bot - 3 - ((i * 23 + f * (bot - top) / 8) % (bot - top - 6)), s = i % 4 === 0 ? 2 : 1;
        g.fillStyle = 'rgba(235,255,250,0.75)'; g.fillRect(x | 0, y | 0, s, s);
      }
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(7, top, 3, bot - top); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(W - 12, top, 2, bot - top);
      g.fillStyle = '#0c0c0e'; g.fillRect(2, top, 1, bot - top); g.fillRect(W - 3, top, 1, bot - top);
      [[0, top + 1], [bot, H - bot]].forEach(function (cap) {
        g.drawImage(metal.canvas, 0, 20, Math.min(metal.w, W), cap[1], 0, cap[0], W, cap[1]);
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, cap[0], W, 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, cap[0] + cap[1] - 3, W, 3); g.fillRect(0, cap[0], 3, cap[1]); g.fillRect(W - 3, cap[0], 3, cap[1]);
      });
      g.fillStyle = f % 4 < 2 ? rgb(1.2, 1) : '#301008'; g.fillRect(W / 2 - 3, H - 9, 6, 3);
      frames.push(E.dataOf(c));
    }
    return (tankCache[kind] = frames);
  }

  /* ---------- משחק חדש ---------- */
  function newGame() {
    DOORS.forEach(function (d) { d.open = 0; d.moving = false; for (let y = d.y0; y < d.y1; y++) E.GRID[y * MW + d.x] = 8; });
    BLOOD.fill(0); SPLATS = []; FX = []; POOLS = []; splatN = 0; shake = 0; hallNow = 0;
    SHOTS = []; BROKEN = []; BURSTQ = []; alarm = 0; tflash = 0; DUEL = null;
    if (BOSS) { PS = []; return BOSS.newGame(); }
    if (CITY) { PS = []; return CITY.newGame(); }
    const enemies = [];
    const put = function (key, list) { list.forEach(function (c) { enemies.push(make('lab_' + key, c[0], c[1], false)); }); };
    // המפלצות כבר מחכות בחדרים, מזהות מרחוק ובאות. חדשות מגיעות רק מהפורטלים
    put('zombie', [[17.5, 39.5], [19, 41.5], [6.5, 27], [10.5, 28.6], [13, 23.4], [24.5, 42.5], [27, 20.5], [13.5, 9.5]]);
    put('guard', [[18, 31.5], [25.5, 13.5], [18, 8]]);
    put('imp', [[4.5, 23.6], [19.5, 6.5]]);
    put('beast', [[29, 43]]);
    put('zombie', [[38.5, 12.5], [37, 6]]);
    put('guard', [[41.5, 17.5], [56.5, 22]]);
    put('imp', [[45.5, 21.4], [49.5, 9.4]]);
    put('skull', [[49, 18]]); put('beast', [[55.5, 12.5]]);
    put('zombie', [[67.5, 11], [68, 43], [70, 4]]);
    put('guard', [[74, 44], [68, 4.5]]);
    // החזקים: כל אחד לבד בחדר שלו, לקרב אחד על אחד
    put('golem', [[42.5, 40.5], [82.5, 7]]);
    put('slug', [[57, 38.2]]);
    put('knight', [[69.5, 18]]);
    put('spider', [[85, 43]]);
    put('boss', [[87.5, 30.5]]);
    /* עוד הרבה חלשים: ליד כל אחד מהרגילים עומדים עוד אחד או שניים (רק על רצפה פנויה, לא בחדרים של החזקים ולא ליד המעלית) */
    const free = function (x, y) { const i = Math.floor(y) * MW + Math.floor(x); return x > 0 && y > 0 && x < MW && y < MH && E.GRID[i] === 0 && !W3.ZBLOCK[i] && !ARENAS.some(function (r) { return inRect({ x: x, y: y }, r); }) && Math.hypot(x - 2, y - 40.5) > 7; };
    const MATE = { lab_zombie: ['zombie', 'zombie'], lab_guard: ['zombie', 'guard'], lab_imp: ['imp', 'zombie'], lab_beast: ['imp'], lab_skull: ['skull'] };
    enemies.slice().forEach(function (e) {
      const mates = MATE[e.key]; if (!mates) return;
      mates.forEach(function (k) {
        for (let tries = 0; tries < 8; tries++) {
          const a = Math.random() * 6.283, r = E.rand(0.9, 1.8), x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r;
          if (free(x, y)) { enemies.push(make('lab_' + k, x, y, false)); break; }
        }
      });
    });
    enemies.forEach(function (e) { if (ELITE[e.key]) e.arena = ARENAS.find(function (r) { return inRect(e, r); }) || null; });
    put('golem', [[15.5, 53]]); put('slug', [[56.5, 52.4]]); put('imp', [[69, 52.5], [72, 52.5]]);      // כלואים מאחורי החלונות
    enemies.forEach(function (e) { if (e.y > 50.5) e.caged = true; });
    things(enemies, true);
    PS = PORTALS.map(function (p) { const core = make('lab_core', p.x, p.y, true); core.high = true; core.hp = 90; /* במעבדה העין תלויה גבוה: קופצים כדי לפגוע בה */ const st = { p: p, active: false, dead: false, t: 1.2, left: p.max, core: core }; core.portal = st; enemies.push(core); p.q.tex = 'FIREBLU1'; return st; });
    const items = {
      health: [[11, 40], [16, 26], [26, 33], [12.5, 17], [27, 12], [35, 12], [48, 28], [38, 42], [60, 43], [57, 10], [69, 15], [78, 5], [88, 6], [68, 31], [84, 35], [87, 42], [9, 36.6], [4, 30], [27, 24.8], [25, 33], [20.5, 16.5], [37, 14], [49.5, 30], [55, 15.5], [37.5, 45], [66, 12], [74, 35], [75, 18], [69, 45], [90, 3.6]],
      medkit: [[23.5, 37], [37.5, 30], [47.5, 35.5], [56, 34], [65.5, 11], [82, 43.6], [72, 25], [8, 13.5], [41, 45], [61, 38.5], [51.5, 4.5], [68, 30], [90, 19], [67, 43], [88, 41.5]],
      stim: [[6, 38], [20, 13], [45, 29], [53, 26], [12, 42], [18, 36], [14, 28], [30, 40], [25, 11], [43, 22], [52, 27], [67, 20], [79, 30], [84, 24]],
      bull: [[7, 40], [10.5, 39], [19.5, 37], [10, 26.5], [22.5, 27.5], [28, 22], [26, 17], [18.5, 17.5], [35.5, 13.5], [41, 26], [48, 22], [55, 20], [45.5, 36], [54.5, 30], [65.5, 9.5], [70, 21.5], [72, 32], [83, 30], [77, 8], [86, 13]],
      bullbox: [[5, 43], [26.5, 43.5], [16, 5.6], [36.5, 30], [52, 44], [66.5, 25], [89, 24], [70, 43.5], [74, 45], [75, 3.8]],
      shel: [[13, 30.5], [20, 25.5], [30.5, 31.8], [21, 8.5], [40, 12], [50, 27], [62, 35], [47.5, 45], [68, 9], [86, 37], [84, 17.8]],
      shelbox: [[8.6, 28], [24.5, 39], [37, 26], [72, 42], [90.5, 41.8]],
      cell: [[58, 33.5], [55, 10], [51.5, 4], [67, 33], [79, 36.5], [85, 3.6], [88, 18]],
      cellpack: [[61.5, 44], [73, 41.5], [74.5, 14]],
      gren: [[8.5, 37.5], [3.8, 22.8], [31, 36], [7, 5.8], [39, 34.8], [53, 24.8], [76.5, 12], [76.5, 42], [90, 25]],
      bonus: [[3.5, 38], [4.3, 38], [5.1, 38], [14.5, 38.6], [15.3, 38.6], [26.5, 30], [26.5, 29.2], [39, 21.5], [40, 21.5], [41, 21.5], [57.5, 15], [57.5, 16], [67.5, 26], [68.3, 26], [81, 21], [81, 22]],
      shard: [[17, 30], [17, 29.2], [23, 14], [22.4, 15], [44, 32], [56, 30], [65, 11.5], [82, 35.5]],
      armor: [[30.5, 44], [43.5, 15.8], [61.5, 10], [66.5, 36.5]],
      megaarmor: [[75.5, 43.5]],
      soul: [[89.5, 44.5], [36.8, 39]],
      backpack: [[13.8, 32.8], [68, 41.8]],
      minigun: [[9, 11.8]],
      plasma: [[60.5, 38.5]],
      ssg: [[27.5, 35.8]],
      launcher: [[42, 38.6]],
      bfg: [[75.5, 41.6]],
      rocket: [[43.5, 36], [57, 45], [37, 7.6], [31.5, 3], [65, 5.5], [73, 36], [84, 15]],
      rocketbox: [[38.5, 44.5], [72, 5.8], [76, 45.5], [90.5, 36.5], [2.6, 12]],
      redkey: [[8, 10.5]],
      bluekey: [[44.4, 6.5]],
    };
    const pickups = [];
    Object.keys(items).forEach(function (k) { items[k].forEach(function (c) { pickups.push({ x: c[0], y: c[1], k: k, taken: false, shown: true }); }); });
    /* כל שלב מתחיל מהציוד שלו (שום דבר לא עובר בין שלבים), וכל שלב מוסיף על הקודם: כאן כבר יש שוטגן, והכבדים נמצאים בפנים */
    const player = { x: CABIN.in.mid, y: CABIN.in.y, a: CABIN.in.face, z: 0, hp: 100, armor: 25, ammo: { bull: 150, shel: 16, cell: 0, rocket: 0, ball: 0, gren: 3 }, max: { bull: 400, shel: 80, cell: 300, rocket: 50, ball: 0, gren: 8 }, owned: { 1: true, 2: true, 3: true, 4: false, 5: true, 6: false, 7: false, 8: false, 9: false }, cur: 2, keys: {}, padLock: false };
    LIFT().stop(); songGo = false; arriving = !arrived; CABIN.in.door = arriving ? 0 : 1; CABIN.out.door = 1; walkOut = false; intro = null; shutT = -1;
    for (let y = CABIN.in.y0; y < CABIN.in.y1; y++) E.GRID[y * MW + Math.floor(CABIN.in.x) - 1] = 0;          // אחרי מוות מתחילים שוב בתוך המעלית הפתוחה       // בפעם הראשונה מגיעים במעלית. אחרי מוות מתחילים בתוכה, והדלתות כבר פתוחות
    if (audio) { audio.pause(); audio.currentTime = 0; }
    return { player: player, enemies: enemies, pickups: pickups };
  }
  /* ---------- המעלית (js/doom-lift.js): מגיעים בה מהעיר, ובסוף יורדים בה אל הפלאפל הגדול ---------- */
  const LIFT = function () { return window.DOOM_LIFT; };
  const inLift = function () { return LIFT().active; };
  const CABIN = {}; let arrived = false, arriving = false, songGo = false;            // songGo: השיר מתחיל רק כשיוצאים מהמעלית
  function addCab(spec) { const c = LIFT().cabin(spec); LIFT().build(c, { add: function (q) { QUADS.push(q); }, make: makeQuad, block: function (x, y, r) { W3.CIRCLES.push({ x: x, y: y, r: r }); } }); return c; }
  const jolt = function (v) { shake = Math.max(shake, v); };
  function leaveLab() { SHOTS = []; LIFT().start(CABIN.out, 'leave', { floors: ['B2', 'B3'], shake: jolt, done: function () { location.href = 'doom.html?level=boss&lift=1'; } }); }
  function liftTick(dt) {
    if (arriving) { arriving = false; arrived = true; LIFT().start(CABIN.in, 'arrive', { floors: ['G', 'B1', 'B2'], shake: jolt, done: function () { walkOut = true; } }); }
    LIFT().update(dt);
  }
  /* אחרי שהמעלית נפתחת: מאור יוצא ממנה לבד, הדלת נסגרת מאחוריו, ובפעם הראשונה מצלמה עוברת על החדרים
     עד רגע לפני שהשורה הראשונה של השיר מתחילה, ואז חוזרת אליו */
  let walkOut = false, shutT = -1, intro = null, introSeen = false;
  const TOUR = [[3.6, 40.5, 0], [11, 40, 0], [17.6, 39.5, -1.2], [18, 31, -1.57], [18.2, 26.5, -0.4], [24.5, 26, -0.9], [26, 20, -1.57], [26, 15, -2.6], [19, 13.4, 3.14], [12, 12, 2.7]];
  const TOUR_LEN = (function () { let n = 0; for (let i = 1; i < TOUR.length; i++) n += Math.hypot(TOUR[i][0] - TOUR[i - 1][0], TOUR[i][1] - TOUR[i - 1][1]); return n; })();
  function introTick(dt) {
    const P = E.P(), c = CABIN.in;
    if (walkOut) {
      P.a = 0; P.x = Math.min(c.x + 1.6, P.x + dt * 2.2); P.moving = 1; P.bob = (P.bob || 0) + dt * 9;
      if (P.x >= c.x + 1.6) { walkOut = false; P.moving = 0; if (!introSeen) { introSeen = true; intro = { t: 0 }; } }
    }
    if (shutT < 0 && P.x > c.x + 0.6) { shutT = 0; E.sfx('door', 0.8, 0.7); }
    if (shutT >= 0 && shutT < 1) {
      shutT = Math.min(1, shutT + dt / 1.1); c.door = 1 - shutT * shutT * (3 - 2 * shutT);
      if (shutT >= 1) { for (let y = c.y0; y < c.y1; y++) E.GRID[y * MW + Math.floor(c.x) - 1] = 9; E.sfx('slam', 0.5, 0.5); jolt(0.25); }
    }
    if (intro) {
      intro.t += dt;
      const first = times && times.times && times.times[0], sung = audio && !audio.paused && first ? audio.currentTime : null;
      intro.end = sung !== null ? Math.max(4, Math.min(14, intro.t + (first - 0.5 - sung))) : 10;       // נגמר חצי שנייה לפני המילים הראשונות (בלי שיר: 10 שניות)
      if (intro.t >= intro.end) intro = null;
    }
  }
  const smooth = function (v) { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  function introCam() {
    if (!intro) return null;
    const k = smooth(intro.t / Math.max(1, intro.end - 0.6)) * TOUR_LEN;
    let i = 1, run = 0;
    for (; i < TOUR.length - 1; i++) { const l = Math.hypot(TOUR[i][0] - TOUR[i - 1][0], TOUR[i][1] - TOUR[i - 1][1]); if (run + l >= k) break; run += l; }
    const A = TOUR[i - 1], B = TOUR[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, f = Math.max(0, Math.min(1, (k - run) / l));
    const da = Math.atan2(Math.sin(B[2] - A[2]), Math.cos(B[2] - A[2]));
    return { x: A[0] + (B[0] - A[0]) * f, y: A[1] + (B[1] - A[1]) * f, a: A[2] + da * smooth(f), z: E.EYE + 0.22, hz: E.HORIZON - 6 };
  }
  /* כמה שחור יש במעבר: בסוף הסיור המסך מחשיך לרגע וחוזר אל מאור */
  function introDark() { if (!intro) return 0; const left = intro.end - intro.t; return left < 0.6 ? 1 - left / 0.6 : intro.t < 0.35 ? 1 - intro.t / 0.35 : 0; }
  const scripted = function () { return inLift() || walkOut || !!intro; };
  /* המיכלים והחביות: עצמים שאפשר לשבור. release: לפעמים מי שבמיכל יוצא */
  function things(enemies, release) {
    TANKLIST.forEach(function (t) { const e = make('lab_tank', t.x, t.y, true); e.tank = t.tank; e.release = release && ['zombie', 'guard', 'imp', 'skull', 'beast'].indexOf(t.tank) >= 0 && Math.random() < 0.35; enemies.push(e); });
    BARRELLIST.forEach(function (b) { b.c.x = b.x; W3.ZBLOCK[Math.floor(b.y) * MW + Math.floor(b.x)] = 1; const e = make('lab_barrel', b.x, b.y, true); e.barrel = b; enemies.push(e); });
  }
  function make(key, x, y, awake) {
    const t = TYPES[key];
    return { x: x, y: y, type: t, key: key, hp: t.hp, hm: t.hm || 1, state: 'walk', t: 0, atkT: 0.5, pain: 0, anim: Math.random() * 4, spd: E.rand(0.9, 1.12), groan: E.rand(1, 6), boss: key === 'lab_boss', asleep: !awake, face: E.rand(0, 6.28), cd: E.rand(0.4, 1.6), shot: 0, wt: 0, walking: false };
  }
  const dist = function (e) { const P = E.P(); return Math.hypot(P.x - e.x, P.y - e.y); };
  const hear = function (e, name, vol) { const d = dist(e); if (d < 22) E.sfx(name, vol * Math.max(0.18, 1 - d / 24)); };
  function wake(e) {
    if (!e.asleep) return; e.asleep = false; e.lost = 0; e.sees = true; e.seeT = 0.25; hear(e, e.type.sit || 'sight', e.type.sit ? 0.7 : 0.45);
    if (e.boss && !e.said) { e.said = true; E.banner('שומר המעבדה התעורר', '', 2.6); }
  }
  /* מי שעוד לא ראה אותך מסתובב בחדר, ומתעורר כשהוא רואה אותך מרחוק. בזמן קרב אחד על אחד אף אחד אחר לא מצטרף */
  function sleeper(e, dt) {
    const P = E.P(), d = dist(e), sight = e.boss ? 18 : Math.max(13, e.type.sight || 0);
    if (!DUEL && d < sight && E.lineClear(e.x, e.y, P.x, P.y)) { wake(e); return; }
    if (d > 26) return;
    e.wt -= dt; if (e.wt <= 0) { e.wt = E.rand(0.8, 3); e.walking = Math.random() < 0.72; e.face = E.rand(0, 6.283); }
    if (e.walking) { const sp = e.type.speed * 0.34 * dt, x = e.x, y = e.y; E.moveBody(e, Math.cos(e.face) * sp, Math.sin(e.face) * sp, 0.26); if (Math.hypot(e.x - x, e.y - y) < sp * 0.4) e.face += 2.2 + Math.random(); }
  }
  /* התרחקת מספיק (או נעלמת מאחורי קירות): אחרי כמה שניות המפלצת מוותרת וחוזרת להסתובב */
  function giveUp(e, dt) {
    if (e.relentless) return false;                       // מי שבא בגל של הגנרטור לא מוותר
    const P = E.P(), d = dist(e);
    e.seeT = (e.seeT || 0) - dt; if (e.seeT <= 0) { e.seeT = 0.25; e.sees = E.lineClear(e.x, e.y, P.x, P.y); }
    const path = E.flowAt(Math.floor(e.y) * MW + Math.floor(e.x));
    const far = !(e === DUEL && inRect(P, e.arena)) && (d > (e.arena ? 20 : 17) || (!e.sees && d > 6 && (path < 0 || path > 22)));
    e.lost = far ? (e.lost || 0) + dt : 0;
    if (e.lost < 2.5) return false;
    e.asleep = true; e.lost = 0; e.state = 'walk'; e.shot = 0; e.burstLeft = 0; e.dash = 0; e.wt = 0; return true;
  }
  function noise() { if (DUEL) return; const P = E.P(); E.enemies().forEach(function (e) { if (!e.asleep || e.state === 'dead') return; const d = dist(e); if (d < 5 || (d < 11 && E.lineClear(e.x, e.y, P.x, P.y))) wake(e); }); }

  /* ---------- קרב אחד על אחד: עם המפלצות החזקות נלחמים לבד, בלי כל השאר ---------- */
  const ELITE = { lab_golem: true, lab_slug: true, lab_knight: true, lab_spider: true, lab_boss: true };
  const ARENAS = [[36, 34, 48, 45], [51, 32, 62, 45], [67, 13, 71, 22], [74, 3, 90, 19], [80, 41, 90, 45], [66, 23, 90, 37]];      // חדר הקירור, ניתוחים, מסדרון אזור 3, אגף ההכלה, הקן, אולם הבקרה
  const inRect = function (b, r) { return !!r && b.x >= r[0] && b.x < r[2] + 1 && b.y >= r[1] && b.y < r[3] + 1; };
  const down = function (e) { return e.state === 'die' || e.state === 'dead'; };
  function duels() {
    const P = E.P();
    if (DUEL) { if (down(DUEL)) { DUEL = null; E.banner('ניצחת בקרב', '', 2); } else if (DUEL.asleep) DUEL = null; return; }
    const strong = E.enemies().filter(function (e) { return e.arena && !down(e); });
    const found = strong.find(function (e) { return inRect(P, e.arena); }) || strong.find(function (e) { return !e.asleep && dist(e) < 12 && E.lineClear(e.x, e.y, P.x, P.y); });      // קודם מי שנכנסת לחדר שלו
    if (found) startDuel(found);
  }
  function startDuel(e) {
    const P = E.P(), list = E.enemies(); wake(e); DUEL = e;
    for (let i = list.length - 1; i >= 0; i--) {                                          // מי שרדף אחריך או עומד בחדר נעלם. חזקים אחרים חוזרים לישון
      const o = list[i]; if (o === e || o.type.prop || o.caged || down(o) || (o.asleep && !inRect(o, e.arena))) continue;
      if (o.arena) { o.asleep = true; o.state = 'walk'; o.shot = 0; continue; }
      if (dist(o) < 16 && E.lineClear(P.x, P.y, o.x, o.y)) fx(o.x, o.y, 0.55, TFOG, 0.8, 1.6, true);
      list.splice(i, 1);
    }
    SHOTS = SHOTS.filter(function (b) { return b.owner !== 'enemy' || b.from === e; });
    E.banner('קרב אחד על אחד', e.type.name || '', 2.8); E.sfx('wave', 0.8);
  }

  function shootBall(kind, x, y, z, a, owner, dmg, extra) {
    const b = BALLS[kind];
    SHOTS.push(Object.assign({ kind: kind, x: x, y: y, z: z, vx: Math.cos(a) * b[2], vy: Math.sin(a) * b[2], vz: 0, owner: owner, dmg: dmg, life: 5 }, extra || {}));
  }
  function fireAt(e) {
    const P = E.P(), t = e.type, d = dist(e), a = Math.atan2(P.y - e.y, P.x - e.x), roll = function () { return E.rand(t.dmg2[0], t.dmg2[1]); };
    if (t.gun === 'bullet' || t.gun === 'pellet') {
      hear(e, t.gun === 'pellet' ? 'shotgun' : 'pistol', 0.6); fx(e.x + Math.cos(a) * 0.35, e.y + Math.sin(a) * 0.35, 0.45, ['PUFFA0', 'PUFFB0'], 0.14, 1.3, true);
      const p = Math.max(0.14, t.acc - d * 0.065) * (P.moving > 0.6 ? 0.72 : 1) * (P.z > 0.1 ? 0.7 : 1);
      if (Math.random() < p && E.lineClear(e.x, e.y, P.x, P.y)) E.hurt(roll(), e);
      else fx(P.x + E.rand(-0.7, 0.7), P.y + E.rand(-0.7, 0.7), E.rand(0.1, 0.7), PUFFF, 0.25, 0.8, true);
    } else if (t.gun === 'fire') {
      if (E.lineClear(e.x, e.y, P.x, P.y)) { E.hurt(roll(), e); P.vz = 3.4; shake = Math.max(shake, 0.7); fx(P.x + Math.cos(P.a) * 0.7, P.y + Math.sin(P.a) * 0.7, 0.5, ['FIREA0', 'FIREB0', 'FIREC0', 'FIRED0', 'FIREE0', 'FIREF0', 'FIREG0', 'FIREH0'], 0.7, 1.5, true); hear(e, 'barrel', 0.8); }
    } else {
      const n = t.volley || 1; hear(e, BALLS[t.ball][4] || 'fireshot', 0.6);
      for (let i = 0; i < n; i++) shootBall(t.ball, e.x + Math.cos(a) * 0.4, e.y + Math.sin(a) * 0.4, 0.45 + (t.fly || 0) + (CITY ? CITY.floorAt(e.x, e.y) : 0), a + (i - (n - 1) / 2) * (t.spread || 0) + E.rand(-0.035, 0.035), 'enemy', roll(), { from: e, homing: t.ball === 'octo' });
    }
  }
  /* מחזיר true אם השלב טיפל בתנועה של האויב בפריים הזה (ירי, התחמקות, זינוק, או עצם שלא זז) */
  function ai(e, dt) {
    const t = e.type; if (t.prop || t.big) return true;
    const P = E.P(), dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (!e.caged && giveUp(e, dt)) return true;
    if (e.caged) {                                                                       // כלוא מאחורי החלון: רודף אחריך לאורך הזגוגית ומכה בה
      if (d > 10) { e.state = 'walk'; e.wt -= dt; if (e.wt <= 0) { e.wt = E.rand(1, 3); e.face = E.rand(0, 6.283); } E.moveBody(e, Math.cos(e.face) * t.speed * 0.25 * dt, Math.sin(e.face) * t.speed * 0.25 * dt, 0.26); return true; }
      e.face = Math.atan2(dy, dx); const want = Math.abs(dx) > 0.25 || e.y > 51.5;
      if (want) { E.moveBody(e, (Math.abs(dx) > 0.25 ? Math.sign(dx) : 0) * t.speed * 0.45 * dt, -(e.y > 51.5 ? 1 : 0) * t.speed * 0.45 * dt, 0.26); e.state = 'walk'; } else e.state = d < 4 ? 'attack' : 'walk';
      return true;
    }
    if (t.lunge) {                                                                         // הגולה המרחפת: נטענת ואז מזנקת
      e.cd -= dt;
      if (e.dash > 0) { e.dash -= dt; E.moveBody(e, e.dvx * dt, e.dvy * dt, 0.24); e.state = 'attack'; if (d < 0.7) { E.hurt(t.dmg * E.rand(0.8, 1.2), e); e.dash = 0; } if (e.dash <= 0) e.state = 'walk'; return true; }
      if (e.cd <= 0 && d < 7 && d > 1.4 && E.lineClear(e.x, e.y, P.x, P.y)) { e.cd = E.rand(2, 3.4); e.dash = 0.65; e.dvx = dx / d * 7.5; e.dvy = dy / d * 7.5; e.face = Math.atan2(dy, dx); hear(e, 'skullatk', 0.7); return true; }
      return false;
    }
    if (!t.ranged) return false;
    if (e.shot > 0) {
      e.shot -= dt; e.state = 'attack'; e.face = Math.atan2(dy, dx);
      if (t.gun === 'fire' && !e.fired) { e.warn = (e.warn || 0) - dt; if (e.warn <= 0 && E.lineClear(e.x, e.y, P.x, P.y)) { e.warn = 0.2; fx(P.x + Math.cos(P.a) * 0.9 + E.rand(-0.4, 0.4), P.y + Math.sin(P.a) * 0.9 + E.rand(-0.4, 0.4), 0.2, ['FIREA0', 'FIREB0', 'FIREC0'], 0.3, 0.7, true); } }
      if (!e.fired && e.shot <= t.recover) { e.fired = true; fireAt(e); if (t.burst) e.burstLeft = t.burst - 1; }
      if (e.burstLeft > 0) { e.burstT = (e.burstT || 0) - dt; if (e.burstT <= 0) { e.burstT = 0.11; e.burstLeft--; fireAt(e); e.shot = Math.max(e.shot, 0.2); } }
      if (e.shot <= 0) { e.state = 'walk'; e.cd = E.rand(t.cd[0], t.cd[1]); }
      return true;
    }
    if (e.stand) {                                                                       // שורת יורים במסדרון: עומדים במקום, מסתובבים אליך ויורים
      e.cd -= dt; e.face = Math.atan2(dy, dx); e.state = 'walk';
      if (e.cd <= 0 && d < t.range + 2 && !E.S().dead && E.lineClear(e.x, e.y, P.x, P.y)) { e.shot = t.wind + t.recover; e.fired = false; e.state = 'attack'; }
      return true;
    }
    e.cd -= dt;
    if (d > (t.reach || 0.75) + 0.6 && d < t.range && !E.S().dead && E.lineClear(e.x, e.y, P.x, P.y)) {
      if (e.cd <= 0) { e.shot = t.wind + t.recover; e.fired = false; e.state = 'attack'; if (t.gun === 'fire') hear(e, 'golematk', 0.8); return true; }
      e.strafeT = (e.strafeT || 0) - dt; if (e.strafeT <= 0) { e.strafeT = E.rand(0.45, 1.3); e.strafe = Math.random() < 0.24 ? 0 : Math.random() < 0.5 ? 1 : -1; }
      const sp = t.speed * e.spd * dt, near = d > 3.5 ? 0.65 : 0, side = e.strafe * 0.8, x = e.x, y = e.y;
      E.moveBody(e, (dx / d * near - dy / d * side) * sp, (dy / d * near + dx / d * side) * sp, 0.24);
      if (Math.hypot(e.x - x, e.y - y) < sp * 0.15 && e.strafe) e.strafe = -e.strafe;
      e.state = 'walk'; e.face = Math.atan2(dy, dx); return true;
    }
    return false;
  }

  /* ---------- כדורים באוויר ---------- */
  function endShot(b, hitEnemy) {
    const info = BALLS[b.kind], bx = b.x - b.vx * 0.015, by = b.y - b.vy * 0.015;
    fx(bx, by, b.z, info[1], b.kind === 'bfg' ? 0.9 : 0.45, info[3] * (b.kind === 'bfg' ? 2 : 1.2), true);
    if (b.kind === 'rocket') { E.explode({ x: bx, y: by, by: { key: 'rocket', type: { name: 'הרקטה של עצמך' } } }); if (hitEnemy) E.hit(hitEnemy, 90, b.vx / 11.5, b.vy / 11.5); E.sfx('rexplode', 0.6); }
    else if (b.kind === 'bfg') {
      shake = 1; tflash = 0.5; E.sfx('rexplode', 1, 0.7);
      E.enemies().forEach(function (e) { if (e.state === 'die' || e.state === 'dead') return; const ex = e.x - bx, ey = e.y - by, d = Math.hypot(ex, ey); if (d < 8 && E.lineClear(bx, by, e.x, e.y)) { fx(e.x, e.y, 0.6, ['BFE1A0', 'BFE1B0', 'BFE1C0'], 0.5, 1.4, true); E.hit(e, 520 * (1 - d / 10), ex / (d || 1), ey / (d || 1)); } });
    } else if (b.onEnd) b.onEnd(b); else E.sfx('plasmahit', 0.12, 1.2);
  }
  function updateShots(dt) {
    const P = E.P(), S = E.S();
    SHOTS = SHOTS.filter(function (b) {
      b.life -= dt;
      if (b.homing && b.life > 2) { const want = Math.atan2(P.y - b.y, P.x - b.x), now = Math.atan2(b.vy, b.vx), diff = Math.atan2(Math.sin(want - now), Math.cos(want - now)), a = now + Math.max(-1.5 * dt, Math.min(1.5 * dt, diff)), v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
        if (b.vz) { b.z += b.vz * dt / steps; if (b.z <= 0.05) { b.z = 0.05; endShot(b, null); return false; } }        // ירי בקשת (הפלאפל הגדול)
        const v = E.GRID[Math.floor(b.y) * MW + Math.floor(b.x)];
        if (v === 1 || v === 8 || b.life <= 0) { endShot(b, null); return false; }
        const list = E.enemies();
        for (let k = 0; k < list.length; k++) {
          const e = list[k]; if (e.state === 'die' || e.state === 'dead' || (b.owner === 'enemy' && !e.type.prop) || e.type.core && (b.owner === 'enemy' || (e.high && !b.hi))) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < 0.3 * (e.hm || 1)) { if (b.owner === 'enemy') E.hit(e, b.dmg, b.vx / 8, b.vy / 8); endShot(b, e); return false; }
        }
        if (b.owner === 'enemy' && !S.dead && Math.hypot(P.x - b.x, P.y - b.y) < 0.34 * (b.sc || 1) && Math.abs(b.z - (E.EYE + P.z - 0.1)) < 0.45) { E.hurt(b.dmg, b.from || { key: 'grenade' }); endShot(b, null); return false; }
      }
      return true;
    });
  }
  function launch(w) {
    const P = E.P(), a = P.a;
    shootBall(w.proj, P.x + Math.cos(a) * 0.35, P.y + Math.sin(a) * 0.35, E.EYE + P.z - 0.12, a, 'player', 0, { hi: P.z >= 0.12 });
    shake = Math.max(shake, 0.45); noise();
  }

  /* ---------- פורטלים ואזעקות. מפלצות חדשות מגיעות רק מפורטל, אף פעם לא סתם מאחוריך ---------- */
  const TFOG = ['TFOGA0', 'TFOGB0', 'TFOGC0', 'TFOGD0', 'TFOGE0', 'TFOGF0', 'TFOGG0', 'TFOGH0', 'TFOGI0', 'TFOGJ0'];
  function spawn(kind, x, y) {
    const e = make('lab_' + kind, x, y, true); e.cd = E.rand(0.7, 1.5); E.enemies().push(e);
    fx(x, y, 0.55, TFOG, 0.8, 1.6, true); hear(e, 'teleport', 0.5);
    return e;
  }
  const awakeCount = function () { let n = 0; E.enemies().forEach(function (e) { if (!e.type.prop && !e.caged && !e.asleep && !down(e)) n++; }); return n; };
  function activate(st) { if (st.active || st.dead || st.left <= 0) return; st.active = true; st.t = 1.4; E.note('פורטל נפתח. לקפוץ ולירות בעין שלמעלה כדי לסגור אותו'); E.sfx('teleport', 0.7, 0.7); }
  function director(dt) {
    const P = E.P(); if (E.S().dead || DUEL) return;
    let n = awakeCount();
    PS.forEach(function (st) {
      if (st.dead || st.left <= 0) return;
      const d = Math.hypot(P.x - st.p.x, P.y - st.p.y);
      if (!st.active) { if (d < 10 && E.lineClear(P.x, P.y, st.p.x, st.p.y)) activate(st); return; }
      st.t -= dt;
      if (st.t > 0 || d > 14 || d < 1.8 || n >= 11) return;
      const path = E.flowAt(Math.floor(st.p.y) * MW + Math.floor(st.p.x)); if ((path < 0 || path > 18) && !E.lineClear(P.x, P.y, st.p.x, st.p.y)) return;
      st.t = st.p.every * E.rand(0.8, 1.2); st.left--; n++; spawn(st.p.pool[(Math.random() * st.p.pool.length) | 0], st.p.x + E.rand(-0.25, 0.25), st.p.y + E.rand(-0.25, 0.25));
      if (st.left <= 0) { st.p.q.tex = 'METAL2'; E.note('הפורטל התרוקן'); }
    });
  }
  /* לקיחת כרטיס: אזעקה, והפורטל של אותו חדר נפתח */
  /* אחרי שלוקחים כרטיס: במסדרון שמוביל לדלת שלו עומדת שורה של יורים, שעוברים דרכה ברוץ עם הרובה האוטומטי */
  const ROWS = {
    red: [[26, 10.5], [27.5, 10.5], [29.5, 11.4], [30.5, 13.6], [31.5, 11.4], [32.4, 13.5], [28.5, 16], [28.5, 18.5], [25, 20.5], [27.5, 21.5]],
    blue: [[57.5, 8.5], [57.5, 12], [59.5, 9.4], [60.5, 11.5], [61.5, 9.4], [62.4, 11.5], [56, 14], [57.5, 15.5], [55, 18], [57.5, 19.5]],
  };
  function shooterRow(key) {
    ROWS[key].forEach(function (c, i) { const e = make(i % 3 === 2 ? 'lab_guard' : 'lab_zombie', c[0], c[1], true); e.stand = true; e.relentless = true; e.cd = E.rand(0.8, 2.6); E.enemies().push(e); });
  }
  function raiseAlarm(title, mine) { alarm = 7; E.banner(title, '', 2.4); E.sfx('wave', 0.8); PS.forEach(function (st) { if (mine(st.p)) activate(st); }); }

  /* ---------- מיכלים, חביות ופורטלים שנשברים ---------- */
  function breakThing(e) {
    const t = e.type;
    if (t.core) {
      const st = e.portal; st.dead = true; st.p.q.tex = 'METAL2'; E.banner('הפורטל נסגר', '', 2); E.sfx('rexplode', 0.8); shake = Math.max(shake, 0.8); tflash = 0.25;
      for (let i = 0; i < 5; i++) fx(e.x + E.rand(-0.4, 0.4), e.y + E.rand(-0.4, 0.4), E.rand(0.4, 1.1), ['BFE1B0', 'BFE1C0', 'BFE1D0', 'BFE1E0'], E.rand(0.4, 0.8), 1.4, true);
      spray(e, 36, 2.2, 0, 0, true); ['medkit', 'cellpack', 'rocketbox', 'bullbox'].forEach(function (k) { E.pickups().push({ x: e.x + E.rand(-0.5, 0.5), y: e.y + E.rand(-0.5, 0.5), k: k, taken: false, shown: true }); });
    } else if (e.barrel) {
      e.barrel.c.x = -100; W3.ZBLOCK[Math.floor(e.y) * MW + Math.floor(e.x)] = 0; BURSTQ.push({ t: 0.14, x: e.x, y: e.y }); e.gone = true;
    } else {
      BROKEN.push({ x: e.x, y: e.y }); e.gone = true; E.sfx('slop', 0.7); E.sfx('knife', 0.5, 2.2);
      const col = TANKS[e.tank].col;
      for (let i = 0; i < 40; i++) E.particles().push({ x: e.x + E.rand(-0.25, 0.25), y: e.y + E.rand(-0.25, 0.25), z: E.rand(0.15, 1.1), t: E.rand(0.5, 1.1), c: i % 5 ? col : [225, 245, 250], vx: E.rand(-1.8, 1.8), vy: E.rand(-1.8, 1.8), vz: E.rand(-0.4, 1.6), g: 6, sz: E.rand(0.025, 0.06) });
      const P = E.P(), turn = Math.atan2(e.y - P.y, e.x - P.x) - P.a, ahead = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 1.1 && E.lineClear(P.x, P.y, e.x, e.y);
      if (e.release && ahead && !DUEL && TYPES['lab_' + e.tank]) {                        // מי שהיה בפנים יוצא, רק כשהמיכל מולך
        const d = dist(e) || 1, c = make('lab_' + e.tank, e.x + (P.x - e.x) / d * 0.55, e.y + (P.y - e.y) / d * 0.55, true); c.cd = E.rand(0.8, 1.4); E.enemies().push(c); hear(c, c.type.sit || 'sight', 0.8);
      }
    }
  }
  function updateThings(dt) {
    BURSTQ = BURSTQ.filter(function (b) { b.t -= dt; if (b.t > 0) return true; E.explode({ x: b.x, y: b.y, by: { key: 'lab_barrel', type: TYPES.lab_barrel } }); E.sfx('barrel', 0.7); return false; });
    const P = E.P(); let on = null;
    PADS.forEach(function (p) { if (Math.hypot(P.x - p[0][0], P.y - p[0][1]) < 0.45) on = p; });
    if (!on) { if (PADS.every(function (p) { return Math.hypot(P.x - p[0][0], P.y - p[0][1]) > 0.7; })) P.padLock = false; }
    else if (!P.padLock) { P.padLock = true; P.x = on[1][0]; P.y = on[1][1]; tflash = 0.45; E.sfx('teleport', 0.9); fx(P.x + Math.cos(P.a) * 0.9, P.y + Math.sin(P.a) * 0.9, 0.5, ['TFOGA0', 'TFOGB0', 'TFOGC0', 'TFOGD0', 'TFOGE0'], 0.5, 1.2, true); E.reflow(); }
  }

  /* ---------- דם ---------- */
  function paint(x, y, r, amount) {
    const cx = x * BRES, cy = y * BRES, R = r * BRES;
    for (let py = Math.max(0, Math.floor(cy - R)); py <= Math.min(BH - 1, Math.ceil(cy + R)); py++) for (let px = Math.max(0, Math.floor(cx - R)); px <= Math.min(BW - 1, Math.ceil(cx + R)); px++) {
      const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / (R || 1); if (d > 1 || Math.random() < d * d * 0.8) continue;
      const i = py * BW + px; BLOOD[i] = Math.min(235, BLOOD[i] + amount * (1 - d * 0.5));
    }
  }
  function splatter(x, y, n, reach) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * reach; paint(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.04 + Math.random() * 0.1, 120 + Math.random() * 90); } }
  /* כתם על הקיר שמאחורי מי שנפגע */
  function wallSplat(x, y, dx, dy, reach, size) {
    if (!TEX.walls.SPLAT0) return;
    let px = x, py = y;
    for (let s = 0; s < reach; s += 0.08) {
      const nx = x + dx * s, ny = y + dy * s, cx = Math.floor(nx), cy = Math.floor(ny);
      if (E.GRID[cy * MW + cx] !== 1) { px = nx; py = ny; continue; }
      let ox = 0, oy = 0, wx, wy;
      if (Math.floor(px) !== cx) { ox = dx > 0 ? -1 : 1; wx = dx > 0 ? cx : cx + 1; wy = py; } else { oy = dy > 0 ? -1 : 1; wy = dy > 0 ? cy : cy + 1; wx = px; }
      const rx = oy, ry = -ox, w = size * E.rand(0.8, 1.3), top = E.rand(0.6, 1.05) + w * 0.2;
      const q = makeQuad([wx + ox * 0.012 - rx * w / 2, wy + oy * 0.012 - ry * w / 2, top], [rx * w, ry * w, 0], [0, 0, -w], 'SPLAT' + ((Math.random() * 5) | 0), { gain: 1.1 });
      if (SPLATS.length < 90) SPLATS.push(q); else SPLATS[splatN++ % 90] = q;
      return;
    }
  }
  function spray(e, n, power, dx, dy, big) {
    const list = E.particles(); if (list.length > 650) return;
    for (let i = 0; i < n; i++) list.push({ x: e.x + E.rand(-0.1, 0.1), y: e.y + E.rand(-0.1, 0.1), z: E.rand(0.25, 0.75), t: E.rand(0.5, 1.2), c: e.type.blood, vx: E.rand(-1, 1) * power + dx * power, vy: E.rand(-1, 1) * power + dy * power, vz: E.rand(-0.2, 2.2), g: 6, sz: big && i % 3 === 0 ? E.rand(0.05, 0.085) : E.rand(0.018, 0.04), mark: i % 2 === 0 });
  }
  function landed(p) { if (p.mark && p.c) paint(p.x, p.y, p.sz * 2.2, 150); }
  const fx = function (x, y, z, frames, dur, sc, full, more) { if (FX.length < 140) FX.push(Object.assign({ x: x, y: y, z: z, t: 0, dur: dur, frames: frames, sc: sc || 1, full: !!full }, more)); };       // more: תפיחה (grow), עלייה (rise) ועוצמת אור (lum)
  /* פיצוץ שאינו חבית: כדור האש של הרקטה, בלי פריימים של חבית. הפריים האחרון, כשהאש מתפזרת, נשאר הכי הרבה */
  const FIREBALL = ['MISLB0', 'MISLB0', 'MISLC0', 'MISLC0', 'MISLC0', 'MISLD0', 'MISLD0', 'MISLD0', 'MISLD0', 'MISLD0'];
  const BLUDF = ['BLUDC0', 'BLUDB0', 'BLUDA0'], PUFFF = ['PUFFA0', 'PUFFB0', 'PUFFC0', 'PUFFD0'], PLSF = ['PLSEA0', 'PLSEB0', 'PLSEC0', 'PLSED0', 'PLSEE0'];
  function onHit(e, dmg, dx, dy) {
    if (e.type.prop) { spray(e, 5, 0.9, -dx * 0.5, -dy * 0.5, false); return; }
    e.lost = -4;                                                                         // מי שנפגע לא מוותר מיד
    if (e.state === 'pain') { e.shot = 0; e.burstLeft = 0; e.dash = 0; e.cd = Math.max(e.cd || 0, 0.35); }        // מכה שמרתיעה קוטעת את הירי
    const red = e.type.blood[0] > e.type.blood[1];
    if (red) for (let i = 0; i < 2; i++) fx(e.x - dx * 0.22 + E.rand(-0.12, 0.12), e.y - dy * 0.22 + E.rand(-0.12, 0.12), E.rand(0.3, 0.7) + (e.type.fly || 0), BLUDF, E.rand(0.25, 0.45), E.rand(1.4, 2.4));
    spray(e, Math.min(16, 6 + (dmg / 6 | 0)), 1.1, dx, dy, false);
    splatter(e.x + dx * 0.35, e.y + dy * 0.35, 2, 0.35);
    if (red && Math.random() < 0.55) wallSplat(e.x, e.y, dx, dy, 2.4, 0.4);
  }
  /* מוות: שלולית שגדלה, נתזים על הקירות, ובמכה חזקה הגוף מתפרק */
  function onDeath(e, dmg) {
    if (e.type.prop) { breakThing(e); return; }
    const P = E.P(), d = Math.hypot(e.x - P.x, e.y - P.y) || 1, dx = (e.x - P.x) / d, dy = (e.y - P.y) / d;
    const burst = dmg > 55 || (P.cur === 3 && d < 3.4) || ((P.cur === 4 || P.cur === 6) && Math.random() < 0.22);
    if (e.type.gib && burst) { e.gib = true; E.sfx('slop', 0.8); }
    if (e.type.cry) E.sfx(e.type.cry, 0.65);
    spray(e, burst ? 46 : 22, burst ? 2.4 : 1.5, dx * 0.5, dy * 0.5, burst || e.hm > 1.2);
    splatter(e.x, e.y, burst ? 26 : 10, burst ? 1.4 : 0.8);
    POOLS.push({ x: e.x, y: e.y, r: 0.08, max: 0.34 * Math.min(2, e.hm) + (burst ? 0.18 : 0) });
    for (let i = 0; i < (burst ? 5 : 2); i++) { const a = Math.atan2(dy, dx) + E.rand(-1.3, 1.3); wallSplat(e.x, e.y, Math.cos(a), Math.sin(a), burst ? 3.4 : 2.2, burst ? 0.75 : 0.5); }
    for (let i = 0; i < (burst ? 6 : 2); i++) fx(e.x + E.rand(-0.35, 0.35), e.y + E.rand(-0.35, 0.35), E.rand(0.25, 0.9), BLUDF, E.rand(0.3, 0.6), E.rand(2, 3.4));
    if (e.boss) { shake = 1; E.banner('שומר המעבדה נפל', '', 3); }
  }
  /* ירי: ניצוץ על הקיר, או פיצוץ פלזמה */
  function shot(w, dx, dy, wallD, best, bestT) {
    const P = E.P();
    if (w.plasma) { const d = best ? bestT - 0.2 : wallD - 0.1; if (d < 40) { fx(P.x + dx * d, P.y + dy * d, 0.5, PLSF, 0.35, 1.5, true); E.sfx('plasmahit', 0.16, 1.5); } }
    else if (!best && wallD < 40) fx(P.x + dx * (wallD - 0.1), P.y + dy * (wallD - 0.1), E.rand(0.42, 0.62), PUFFF, 0.3, 0.9, true);
  }
  function boom(g) {
    shake = Math.max(shake, 0.8); splatter(g.x, g.y, 4, 0.8);
    if (g.by && g.by.key === 'lab_barrel') fx(g.x, g.y, 0.5, ['BEXPB0', 'BEXPC0', 'BEXPD0', 'BEXPE0'], 0.65, 2.4, true);       // רק חבית של ממש נקרעת כמו חבית
    else fx(g.x, g.y, 0.6, FIREBALL, 0.9, 1.9, true, { grow: 0.3, rise: 0.2 });
  }
  /* שלל: הרבה יותר מאשר בגלים */
  function drop(e) {
    if (e.type.prop) return;
    const P = E.P(), big = e.type.hp >= 200, list = E.pickups();
    const add = function (k) { list.push({ x: e.x + E.rand(-0.35, 0.35), y: e.y + E.rand(-0.35, 0.35), k: k, taken: false, shown: true, life: 90 }); };
    const roll = function () { const r = Math.random(); return r < 0.38 ? 'bull' : r < 0.56 ? 'shel' : r < 0.69 ? (P.owned[6] || P.owned[8] ? 'cell' : 'bull') : r < 0.76 ? (P.owned[7] ? 'rocket' : 'shel') : r < 0.91 ? 'stim' : 'bonus'; };
    if (big) { add('bullbox'); add(P.owned[6] ? 'cellpack' : 'shelbox'); add('medkit'); add('medkit'); if (e.boss) { add('soul'); add('megaarmor'); add('gren'); add('gren'); } }
    else { if (Math.random() < 0.75) add(roll()); if (Math.random() < 0.2) add(roll()); if (Math.random() < 0.22) add('stim'); }
    if (Math.random() < (big ? 1 : 0.3)) add('gem');
  }

  /* ---------- איסוף ---------- */
  const PICKS = { cell: ['CELLA0', 'cell'], cellpack: ['CELPA0', 'cell'], plasma: ['PLASA0', 'gun'], minigun: ['MGUNA0', 'gun'], shelbox: ['SBOXA0', 'shel'], backpack: ['BPAKA0', 'bull'], soul: ['SOULA0', 'health'], bonus: ['BON1A0', 'health'], shard: ['BON2A0', 'armor'], megaarmor: ['ARM2A0', 'armor'], medkit: ['MEDIA0', 'health'], stim: ['STIMA0', 'health'], launcher: ['LAUNA0', 'gun'], bfg: ['BFUGA0', 'gun'], ssg: ['SGN2A0', 'gun'], rocket: ['ROCKA0', 'rocket'], rocketbox: ['BROKA0', 'rocket'] };
  const AMMO = { bull: ['bull', 30], bullbox: ['bull', 80], shel: ['shel', 8], shelbox: ['shel', 20], cell: ['cell', 40], cellpack: ['cell', 100], rocket: ['rocket', 3], rocketbox: ['rocket', 10] };
  const HEAL = { health: [30, 200], stim: [15, 200], medkit: [50, 200], bonus: [5, 200], soul: [100, 200] };      // כל ריפוי מצטבר עד 200 אחוז
  const ARMOR = { armor: [40, 100], shard: [6, 150], megaarmor: [150, 200] };
  function add(type, n) { const P = E.P(); if (P.ammo[type] >= P.max[type]) return false; P.ammo[type] = Math.min(P.max[type], P.ammo[type] + n); return true; }
  const GUNS = { shotgun: [3, 'shel', 16, 'שוטגן'], minigun: [4, 'bull', 100, 'מקלע מסתובב'], plasma: [6, 'cell', 120, 'רובה פלזמה'], launcher: [7, 'rocket', 12, 'משגר רקטות'], bfg: [8, 'cell', 120, 'תותח אנרגיה'], ssg: [9, 'shel', 20, 'שוטגן כפול'] };
  const KEYNAME = { red: 'האדום', blue: 'הכחול' };
  function give(p) {
    const P = E.P(), k = p.k;
    if (k === 'redkey') { P.keys.red = true; shooterRow('red'); raiseAlarm('אזעקה! לקחת את הכרטיס האדום', function (p) { return p.x < 12 && p.y < 8; }); return true; }
    if (k === 'bluekey') { P.keys.blue = true; shooterRow('blue'); raiseAlarm('המוח התעורר! לקחת את הכרטיס הכחול', function (p) { return p.x > 40 && p.y < 4; }); if (DOC && !DOC.seen()) { E.note(DOC.text('boss.ui.docfound')); DOC.readDoc(E); } return true; }
    if (GUNS[k]) { const w = GUNS[k], had = P.owned[w[0]]; P.owned[w[0]] = true; const got = add(w[1], w[2]); if (had) return got; E.setWeapon(w[0]); E.banner(w[3], '', 1.8); return true; }
    if (AMMO[k]) return add(AMMO[k][0], AMMO[k][1]);
    if (HEAL[k]) { const h = HEAL[k]; if (P.hp >= h[1]) return false; P.hp = Math.min(h[1], P.hp + h[0]); P.lowSaid = false; return true; }
    if (ARMOR[k]) { const a = ARMOR[k]; if (P.armor >= a[1]) return false; P.armor = Math.min(a[1], P.armor + a[0]); return true; }
    if (k === 'backpack') { P.max.bull = 600; P.max.shel = 120; P.max.cell = 450; P.max.rocket = 80; add('bull', 60); add('shel', 12); add('cell', 60); add('rocket', 5); add('gren', 3); E.banner('תיק גב', 'מקום ליותר תחמושת', 2); return true; }
    return null;
  }

  /* ---------- דלתות ויציאה ---------- */
  const DOC = window.DOOM_BOSS || null;                     // מסמך המחקר משותף למעבדה ולקרב הבוס
  function target() {
    const P = E.P(); let best = null;
    if (DOC && Math.hypot(P.x - 43.2, P.y - 8.6) < 1.4) { const a = Math.atan2(8.4 - P.y, 43 - P.x) - P.a; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1) return { kind: 'labdoc' }; }
    DOORS.forEach(function (d) {
      if (d.moving) return; const dx = d.x + 0.5 - P.x, dy = (d.y0 + d.y1) / 2 - P.y, dist = Math.hypot(dx, dy); if (dist > 2.4) return;
      const a = Math.atan2(dy, dx) - P.a; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 1) return;
      best = { kind: 'labdoor', door: d, x: d.x + 0.5, y: (d.y0 + d.y1) / 2 };
    });
    return best;
  }
  function hint(t) { if (t.kind === 'labdoc') return DOC.text('boss.ui.read'); const d = t.door; return d.key && !E.P().keys[d.key] ? 'E: הדלת נעולה. צריך את הכרטיס ' + KEYNAME[d.key] : d.exit ? 'E: לצאת מהמעבדה' : 'E: לפתוח את הדלת'; }
  function use(t) {
    if (t.kind === 'labdoc') { DOC.readDoc(E); return; }
    const d = t.door;
    if (d.key && !E.P().keys[d.key]) { E.note('נעול. צריך את הכרטיס ' + KEYNAME[d.key]); E.sfx('noway', 0.5); return; }
    d.moving = true; E.sfx('door', 0.8);
  }
  let hallNow = 0;
  const HALLS = ['', 'משרדי המחשבים', 'מעבדת הדגימות', 'אגף הבקרה'];
  function update(dt) {
    const P = E.P();
    DOORS.forEach(function (d) { if (d.moving && d.open < 1) { d.open = Math.min(1, d.open + dt * 0.9); if (d.open > 0.7) for (let y = d.y0; y < d.y1; y++) E.GRID[y * MW + d.x] = 0; } });
    AREAS.forEach(function (a) { if (a && a.flick) a.f = Math.random() < 0.025 ? 0.45 + Math.random() * 0.3 : Math.min(1, a.f + dt * 3); });
    const rate = BOSS ? BOSS.timeScale() : 1;                                 // הילוך איטי וקפאון בסצנות הבוס
    FX.forEach(function (f) { f.t += dt * rate; }); FX = FX.filter(function (f) { return f.t < f.dur; });
    POOLS.forEach(function (p) { p.r += dt * 0.22; paint(p.x, p.y, p.r, 22); }); POOLS = POOLS.filter(function (p) { return p.r < p.max; });
    shake = Math.max(0, shake - dt * 1.8); alarm = Math.max(0, alarm - dt); tflash = Math.max(0, tflash - dt);
    if (BOSS) { if (!E.S().dead) { updateShots(dt); updateThings(dt); } BOSS.update(dt); return; }
    if (CITY) { if (!E.S().dead) { updateShots(dt); updateThings(dt); } CITY.update(dt); return; }
    liftTick(dt); if (inLift()) return;
    introTick(dt);
    if (!songGo && E.P().x > CABIN.in.x + 0.25) { songGo = true; if (wantPlay) onPlay(); }
    if (!E.S().dead) { updateShots(dt); updateThings(dt); duels(); director(dt); }
    const a = AREAS[AID[Math.floor(P.y) * MW + Math.floor(P.x)]];
    if (a && a.hall !== hallNow) { hallNow = a.hall; E.banner('אזור ' + a.hall, HALLS[a.hall], 2.8); }
    if (a && a.exit && !E.S().dead && P.x > 93.2) leaveLab();
  }
  function deathRows() { const S = E.S(); return [['נהרגת על ידי', S.killer], ['אזור', HALLS[hallNow || 1]], ['אויבים שחוסלו', S.kills], ['זמן', E.fmtTime(S.time)], ['ניקוד', S.score]]; }

  /* ---------- השיר ---------- */
  const SYNC_URL = 'assets/doom/songs/taking-the-long-road.sync.json';
  function loadSong() {
    const sync = fetch(SYNC_URL).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    Promise.all([window.LyricShow.load(), sync]).then(function (res) {
      song = res[0]; fileSync = res[1]; audio = new Audio(song.url); audio.loop = true; audio.volume = 0.75;
      audio.addEventListener('loadedmetadata', function () { times = window.LyricShow.timing(song, audio.duration, window.LyricShow.readSync() || fileSync); });
      if (wantPlay) onPlay();
    }).catch(function () { E.note('קובץ השיר לא נמצא'); });
  }
  let wantPlay = false;
  function onPlay() {
    if (BOSS) BOSS.paused(false);
    wantPlay = true; if (!audio) return;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaElementSource(audio); analyser = ac.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.55; songGain = ac.createGain(); src.connect(analyser); analyser.connect(songGain); songGain.connect(ac.destination); freq = new Uint8Array(analyser.frequencyBinCount); } catch (e) { analyser = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    volume();
    if (E.SET.song && (songGo || BOSS || CITY)) { const p = audio.play(); if (p) p.catch(function () { /* ידרוש לחיצה */ }); }
  }
  function onPause() { if (BOSS) BOSS.paused(true); wantPlay = false; if (audio) audio.pause(); }
  function toggleSong() { E.SET.song = !E.SET.song; E.saveSet(); if (!E.SET.song) { if (audio) audio.pause(); } else onPlay(); E.note((BOSS ? 'המוזיקה ' : 'השיר ') + (E.SET.song ? (BOSS ? 'ממשיכה' : 'ממשיך') : (BOSS ? 'עצורה' : 'עצור'))); }
  function volume() { if (!audio) return; if (songGain) songGain.gain.value = E.SET.musicVol; else audio.volume = Math.min(1, 0.75 * E.SET.musicVol); }

  /* איזו שורה מושרת עכשיו: -1 אם עוד לא התחילה אף אחת. השורה נשארת עד שהיא נגמרת (ואם הבאה מתחילה כמעט מיד, עד שהבאה מתחילה). בקטעים בלי מילים: גלים */
  function lineAt(t) {
    const T = times.times; let index = -1;
    for (let i = 0; i < T.length && T[i] <= t; i++) index = i;
    if (index < 0) return { index: -1, sung: false };
    const end = times.ends[index], next = index + 1 < T.length ? T[index + 1] : Infinity;
    return { index: index, sung: t < end || next - end < 1.6 };
  }
  function updateScreen() {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (lastDraw || now)); lastDraw = now;
    const playing = !!(audio && !audio.paused && times), t = audio ? audio.currentTime : 0;
    hit = false; beatWait -= dt; beat = Math.max(0, beat - dt * 4.5);
    if (analyser && playing) {
      analyser.getByteFrequencyData(freq);
      let b = 0; for (let i = 1; i < 8; i++) b += freq[i]; b /= 7;
      if (b > bassAvg * 1.16 + 6 && b > 90 && beatWait <= 0) { beat = Math.min(1, 0.6 + (b - bassAvg) / 90); beatWait = 0.24; hit = true; }
      bassAvg += (b - bassAvg) * Math.min(1, dt * 3);
    }
    let index = -1, text = '', chorus = false, solo = false;
    if (playing) {
      const l = lineAt(t); index = l.index;
      if (l.sung) { text = song.lines[index].text; chorus = /chorus/i.test(song.sections[song.lines[index].sec].name); }
      solo = !l.sung && !!(times.solo && t >= times.solo[0] && t < times.solo[1]);
    }
    const show = { dt: dt, t: now, playing: playing, text: text, index: index, chorus: chorus, solo: solo, title: song ? song.title : '', beat: beat, hit: hit, freq: playing ? freq : null, soft: !!E.SET.softFlash };
    if (BOSS) Object.assign(show, BOSS.screenState(now));                                      // בקרב הבוס אין שיר: המסכים מציגים את הניסוי
    screen.update(show);
  }

  /* ---------- ציור השלב ---------- */
  const NIGHT = [0.84, 0.85, 0.96];                                         // אור הלילה בעיר: קצת כחלחל, כדי שהאש והפנסים יבלטו
  let skyU = null;
  let qd = null, em = null, ld = null, lm = null;                  // עומק, "זוהר" (לצבעי המסכים), ולתאורה: עומק ו"זוהר בעצמו"
  const LIGHT = window.DOOM_LIGHT;
  const lutR = new Uint8Array(256), lutG = new Uint8Array(256), lutB = new Uint8Array(256);
  const lightAt = function (d, base) { return Math.max(CITY ? 0.08 : 0.14, Math.min(1, Math.round(Math.min(1.2, base * (1.28 - d * 0.04)) * 16) / 16 + E.flash() * (BOSS || CITY ? 0.25 : 1.3))); };      // בקרב הבוס ובעיר ההבזק של הירי מאיר באמת, מהמקום שלו
  const cellLight = function (cx, cy) { if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) return 0.4; const a = AREAS[AID[cy * MW + cx]]; return E.LMAP[cy * MW + cx] * (a ? a.f : 1) * (CITY ? CITY.power(cx, cy) : 1); };      // בעיר: כמה הפנסים של האזור כבר דלוקים
  const bloody = function (c, v) { const k = v / 270, r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; return (0xff000000 | ((b * (1 - k) + 4 * k) << 16) | ((g * (1 - k) + 2 * k) << 8) | (r * (1 - k) + 112 * k)) >>> 0; };

  function render(over) {                                                    // over: צילום של מצלמת אבטחה (קרב הבוס), בלי לקדם את המסכים
    if (!over && BOSS && BOSS.frozen()) return;                              // קפאון: התמונה הקודמת נשארת
    if (!over && BOSS) BOSS.prerender(render);
    const W = E.W, VH = E.VH + E.EX, SCALE = E.SCALE, buf = E.buf, zbuf = E.zbuf, camXs = E.camXs;       // VH: כאן מספר השורות של התמונה, כולל אלה שנוספו לחלון גבוה
    const scene = over || (BOSS ? BOSS.camera() : !CITY ? introCam() : null), P = scene || E.P(), HZ = (scene ? Math.round(scene.hz) : E.HORIZON) + E.EX;      // בסצנה מבוימת המצלמה לא נמצאת בעיניים של מאור
    if (!qd) { const n = W * (E.VH + E.EXMAX); qd = new Float32Array(n); em = new Uint8Array(n); ld = new Float32Array(n); lm = new Uint8Array(n); }
    if (!over) updateScreen(); em.fill(0);
    const now = performance.now() / 1000, jolt = E.S().paused ? 0 : shake * shake;
    const ang = P.a + (Math.random() - 0.5) * jolt * 0.03;
    const dirX = Math.cos(ang), dirY = Math.sin(ang), plX = -dirY * E.PLANE, plY = dirX * E.PLANE, eye = (scene ? scene.z : E.EYE + P.z - (P.dip || 0)) + (Math.random() - 0.5) * jolt * 0.09;
    const marks = BOSS ? BOSS.floorFx() : null, wallRep = BOSS || CITY ? TALL / 1.7 : 1;
    const sky = CITY ? TEX.walls.SKY2 : null;                                  // בעיר: מעל הרחובות שמיים של עיר בוערת, שמסתובבים עם המבט
    if (sky) { if (!skyU) skyU = new Uint16Array(W); for (let x = 0; x < W; x++) skyU[x] = (((ang + Math.atan(E.PLANE * camXs[x])) / 6.283185 * 1024) % 256 + 256) % 256; }
    const nuk = 'NUKAGE' + (1 + (Math.floor(now * 4) % 3)), fall = 1 + (Math.floor(now * 9) % 4), pad = 'GATE' + (1 + (Math.floor(now * 7) % 4));
    PS.forEach(function (st) { if (!st.dead) { st.p.q.tex = 'FIREBLU' + (1 + (Math.floor(now * (st.active ? 12 : 4)) % 2)); st.p.q.u0 = (now * (st.active ? 0.5 : 0.1)) % 0.2; st.p.q.u1 = st.p.q.u0 + 0.8; } });
    // רצפה ותקרה
    for (let y = 0; y < VH; y++) {
      const floor = y >= HZ, rowD = floor ? SCALE * eye / (y - HZ + 0.5) : SCALE * (TALL - eye) / (HZ - y - 0.5);
      for (let x = 0; x < W; x++) {
        const fx_ = P.x + rowD * (dirX + plX * camXs[x]), fy = P.y + rowD * (dirY + plY * camXs[x]), cx = Math.floor(fx_), cy = Math.floor(fy), i = y * W + x;
        const inb = cx >= 0 && cy >= 0 && cx < MW && cy < MH, a = inb ? AREAS[AID[cy * MW + cx]] : null;
        ld[i] = rowD; lm[i] = 0;
        if (sky && !floor && (!a || a.sky)) { buf[i] = sky.data[Math.max(0, Math.min(127, 128 - (HZ - y))) * 256 + skyU[x]]; lm[i] = 1; em[i] = 1; continue; }
        if (!a) { buf[i] = 0xff000000; lm[i] = 1; continue; }
        let name = floor ? a.floor : a.ceil, glow = false;
        if (floor && a.channel && a.channel.indexOf(cy) >= 0) { name = nuk; glow = true; }
        if (floor && PADCELL[cy * MW + cx]) { name = pad; glow = true; }
        if (!floor && LAMPCELL[cy * MW + cx]) { name = a.lamp; glow = true; }
        const t = TEX.flats[name]; if (!t) { buf[i] = 0xff202020; continue; }
        if (glow) lm[i] = 1;
        let c = t.data[(((fy - cy) * 64) & 63) * 64 + (((fx_ - cx) * 64) & 63)];
        if (floor) { const v = BLOOD[((fy * BRES) | 0) * BW + ((fx_ * BRES) | 0)]; if (v) c = bloody(c, v); }
        if (floor && marks) { const m = marks(fx_, fy, c); if (m) { const tag = m >>> 24; if (tag === 0xfe) { buf[i] = (m | 0xff000000) >>> 0; em[i] = 1; lm[i] = 1; continue; } if (tag === 0xfd) { buf[i] = (m | 0xff000000) >>> 0; lm[i] = 2; continue; } c = m; } }
        buf[i] = E.shade(c, glow ? Math.min(1, 0.9 * a.f) : lightAt(rowD, cellLight(cx, cy)) * (floor ? 1 : 0.85));
      }
    }
    // קירות
    const cam = { x: P.x, y: P.y, z: eye, dx: dirX, dy: dirY, px: plX, py: plY, hz: HZ };
    if (BOSS) BOSS.walls(cam, qd, zbuf, ld, lm);                              // האולם העגול: גליל במקום תאים
    else for (let x = 0; x < W; x++) {
      const rdx = dirX + plX * camXs[x], rdy = dirY + plY * camXs[x];
      let mx = Math.floor(P.x), my = Math.floor(P.y), sx, sy, sdx, sdy, side = 0, found = false;
      const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9));
      if (rdx < 0) { sx = -1; sdx = (P.x - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - P.x) * ddx; }
      if (rdy < 0) { sy = -1; sdy = (P.y - my) * ddy; } else { sy = 1; sdy = (my + 1 - P.y) * ddy; }
      for (let i = 0; i < 200 && !found; i++) { if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; } found = mx < 0 || my < 0 || mx >= MW || my >= MH || E.GRID[my * MW + mx] === 1; }
      const dist = Math.max(0.05, side === 0 ? sdx - ddx : sdy - ddy); zbuf[x] = dist;
      for (let y = 0; y < VH; y++) qd[y * W + x] = dist;
      const pcx = side === 0 ? mx - sx : mx, pcy = side === 1 ? my - sy : my, a = AREAS[AID[pcy * MW + pcx]] || AREAS[1];
      const along = side === 0 ? P.y + dist * rdy : P.x + dist * rdx;
      let wn = a.walls[Math.floor((side === 0 ? my : mx) / 2) % a.walls.length], liquid = false;
      if (wn === 'SFALL1' || wn === 'BFALL1') { wn = wn.slice(0, 5) + fall; liquid = true; }
      const tex = TEX.walls[wn]; if (!tex) continue;
      let u = Math.floor(((along * 64) % tex.w + tex.w) % tex.w); if ((side === 0 && rdx < 0) || (side === 1 && rdy > 0)) u = tex.w - 1 - u;
      const lh = SCALE * TALL / dist, top = HZ - SCALE * (TALL - eye) / dist, y0 = Math.max(0, Math.floor(top)), y1 = Math.min(VH - 1, Math.floor(top + lh)), step = Math.max(tex.h, 128) * wallRep / lh, lf = liquid ? 0.95 : lightAt(dist, cellLight(pcx, pcy)) * (side ? 0.8 : 1);
      const flow = liquid ? (now * 60) % tex.h : 0;
      let tp = (y0 - top) * step + (CITY ? tex.h * 4 - 128 * wallRep : 0);          // בעיר הטקסטורה יושבת על המדרכה, בלי חיתוך באמצע חלון
      for (let y = y0; y <= y1; y++, tp += step) buf[y * W + x] = E.shade(tex.data[(((tp - flow + tex.h * 8) | 0) % tex.h) * tex.w + u], lf);
    }
    // מלבנים: מסכים, מסגרות, שולחנות, כתמי דם ודלתות
    const doorQ = [];
    DOORS.forEach(function (d) {
      if (d.open >= 1) return;
      const half = (d.y1 - d.y0) / 2, left = half * (1 - d.open), tex = d.exit ? 'SPCDOOR3' : 'BIGDOOR2', X = d.x + 0.5;
      [-0.06, 0.06].forEach(function (off) {
        const w = off < 0;
        const a = [X + off, d.y0, TALL], b = [X + off, d.y1, TALL];
        if (w) { doorQ.push(makeQuad(a, [0, left, 0], [0, 0, -TALL], tex, { u0: 0.5 * d.open, u1: 0.5 })); doorQ.push(makeQuad([X + off, d.y1 - left, TALL], [0, left, 0], [0, 0, -TALL], tex, { u0: 0.5, u1: 1 - 0.5 * d.open })); }
        else { doorQ.push(makeQuad(b, [0, -left, 0], [0, 0, -TALL], tex, { u0: 0.5 * d.open, u1: 0.5 })); doorQ.push(makeQuad([X + off, d.y0 + left, TALL], [0, -left, 0], [0, 0, -TALL], tex, { u0: 0.5, u1: 1 - 0.5 * d.open })); }
      });
    });
    QUADS.forEach(function (q) { drawQuad(q, cam); });
    SPLATS.forEach(function (q) { drawQuad(q, cam); });
    doorQ.forEach(function (q) { drawQuad(q, cam); });
    if (BOSS) BOSS.quads(cam).forEach(function (q) { drawQuad(q, cam); }); else LIFT().quads().forEach(function (q) { drawQuad(q, cam); });
    AURAS.length = 0; drawSprites(cam, now);
    if (BOSS && LIGHT) { LIGHT.begin(); fightLights(now, cam, !!scene); BOSS.lights(LIGHT.add, now, screen); LIGHT.apply(buf, ld, lm, cam, E, BOSS.mood ? BOSS.mood() : undefined, em); }
    else if (CITY && LIGHT) { LIGHT.begin(); fightLights(now, cam, false); CITY.lamps(LIGHT.add, now); LIGHT.apply(buf, ld, lm, cam, E, NIGHT, em); }
    grade(); AURAS.forEach(function (a) { aura.apply(null, a); });
  }

  const CORNER = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], FAR = KIT ? 2000 : 900;
  function drawQuad(q, cam) {
    const W = E.W, VH = E.VH + E.EX, HZ = cam.hz, SCALE = E.SCALE, buf = E.buf;
    const dcx = q.cx - cam.x, dcy = q.cy - cam.y; if (dcx * dcx + dcy * dcy > FAR || q.uu < 1e-6) return;
    const ox = q.o[0] - cam.x, oy = q.o[1] - cam.y, oz = q.o[2] - cam.z, num = ox * q.n[0] + oy * q.n[1] + oz * q.n[2];
    if (num >= 0) return;                                      // רואים את הגב
    /* התיבה על המסך: מקרינים את הפינות, ופינה שמאחורי המצלמה נחתכת במישור הקרוב (כך מלבן ליד השחקן לא סורק את כל המסך) */
    let x0 = W, x1 = -1, y0 = VH, y1 = -1;
    const NEAR = 0.05;
    for (let k = 0; k < 4; k++) { const a = k === 1 || k === 2 ? 1 : 0, b = k > 1 ? 1 : 0, c = CORNER[k]; c[0] = ox + q.u[0] * a + q.v[0] * b; c[1] = oy + q.u[1] * a + q.v[1] * b; c[2] = oz + q.u[2] * a + q.v[2] * b; c[3] = c[0] * cam.dx + c[1] * cam.dy; }
    const seen = function (px, py, pz, depth) { const sx = W / 2 * (1 + (px * -cam.dy + py * cam.dx) / (E.PLANE * depth)), sy = HZ - pz * SCALE / depth; if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy; };
    for (let k = 0; k < 4; k++) {
      const c = CORNER[k], n = CORNER[(k + 1) & 3];
      if (c[3] >= NEAR) seen(c[0], c[1], c[2], c[3]);
      if ((c[3] >= NEAR) !== (n[3] >= NEAR)) { const s = (NEAR - c[3]) / (n[3] - c[3]); seen(c[0] + (n[0] - c[0]) * s, c[1] + (n[1] - c[1]) * s, c[2] + (n[2] - c[2]) * s, NEAR); }
    }
    x0 = Math.max(0, Math.floor(x0)); x1 = Math.min(W - 1, Math.ceil(x1)); y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(VH - 1, Math.ceil(y1));
    if (x1 < x0 || y1 < y0) return;
    const tall = q.tex === 'screenv', isScreen = tall || q.tex === 'screen', tex = tall ? screen.tall() : isScreen ? { w: screen.w, h: screen.h, data: screen.pixels } : TEX.walls[q.tex] || TEX.flats[q.tex]; if (!tex) return;
    const lf0 = cellLight(Math.floor(q.cx), Math.floor(q.cy)) || 0.5;
    for (let x = x0; x <= x1; x++) {
      const dx = cam.dx + cam.px * E.camXs[x], dy = cam.dy + cam.py * E.camXs[x], base = dx * q.n[0] + dy * q.n[1];
      for (let y = y0; y <= y1; y++) {
        const dz = (HZ - y - 0.5) / SCALE, den = base + dz * q.n[2]; if (den >= -1e-9) continue;
        const t = num / den, i = y * W + x; if (t < 0.05 || t >= qd[i]) continue;
        const rx = dx * t - ox, ry = dy * t - oy, rz = dz * t - oz;
        const a = (rx * q.u[0] + ry * q.u[1] + rz * q.u[2]) / q.uu; if (a < 0 || a >= 1) continue;
        const b = (rx * q.v[0] + ry * q.v[1] + rz * q.v[2]) / q.vv; if (b < 0 || b >= 1) continue;
        const tx = Math.min(tex.w - 1, Math.max(0, ((q.u0 + a * (q.u1 - q.u0)) * tex.w) | 0)), c = tex.data[((b * tex.h) | 0) * tex.w + tx];
        const al = c >>> 24;
        if (al < 128) {                                          // זכוכית: מערבבים עם מה שמאחור, בלי לחסום
          if (!q.blend || al < 8) continue;
          const g = E.shade(c | 0xff000000, Math.min(1, lightAt(t, lf0) * (q.gain || 1))), o = buf[i];
          const r = (o & 255) + ((((g & 255) - (o & 255)) * al) >> 7), gr = ((o >>> 8) & 255) + (((((g >>> 8) & 255) - ((o >>> 8) & 255)) * al) >> 7), bl = ((o >>> 16) & 255) + (((((g >>> 16) & 255) - ((o >>> 16) & 255)) * al) >> 7);
          buf[i] = (0xff000000 | (bl << 16) | (gr << 8) | r) >>> 0; continue;
        }
        qd[i] = t; ld[i] = t;
        if (q.full) { buf[i] = c; em[i] = 1; lm[i] = 1; } else { buf[i] = E.shade(c, Math.min(1, lightAt(t, lf0) * (q.gain || 1))); lm[i] = q.keep ? 2 : 0; }
      }
    }
  }

  function drawSprites(cam, now) {
    const W = E.W, VH = E.VH + E.EX, HZ = cam.hz, SCALE = E.SCALE, buf = E.buf, P = cam, items = [];      // P: מאיפה מסתכלים
    PROPS.forEach(function (p) {
      const dx = p.x - P.x, dy = p.y - P.y; if (dx * dx + dy * dy > FAR) return;
      const name = p.anim ? p.anim[Math.floor(now * 5 + p.x) % p.anim.length] : p.thing, s = TEX.things[name]; if (!s) return;
      const h = (p.h || s.h * PX * (p.sc || 1)) * (p.pulse ? 1 + Math.sin(now * 2.4) * 0.025 : 1);
      items.push({ x: p.x, y: p.y, spr: s, h: h, full: p.glow, lift: p.hang ? TALL - h : p.lift || 0 });
    });
    E.pickups().forEach(function (p) {
      if (p.taken || !p.shown) return;
      const key = p.k === 'redkey' || p.k === 'bluekey', d = E.PICK[p.k], name = key ? d[0].slice(0, 4) + (Math.floor(now * 3) & 1 ? 'B0' : 'A0') : d[0], s = TEX.things[name] || E.THING[d[0]] || E.SPR[d[1]];
      if (s) items.push({ x: p.x, y: p.y, spr: s, h: key ? 0.2 : Math.max(0.1, s.h / 90), lift: key ? 0.05 + Math.sin(now * 3) * 0.03 : 0, full: key || d[1] === 'gun' });
    });
    BROKEN.forEach(function (b) { const s = TEX.things.KEEND0; if (s) items.push({ x: b.x, y: b.y, spr: s, h: 1.15 }); });
    PADS.forEach(function (p) { const f = 'FGHIJ'[Math.floor(now * 9 + p[0][0]) % 5], s = TEX.things['TFOG' + f + '0']; if (s) items.push({ x: p[0][0], y: p[0][1], spr: s, h: s.h * PX * 0.8, lift: 0.05, full: true }); });
    SHOTS.forEach(function (b) { const f = BALLS[b.kind][0], s = TEX.things[f[Math.floor(now * 12) % f.length]]; if (s) { const h = Math.max(0.16, s.h * PX * BALLS[b.kind][3] * 0.8) * (b.sc || 1); items.push({ x: b.x, y: b.y, spr: s, h: h, lift: b.z - h / 2, full: true, air: true }); } });
    E.enemies().forEach(function (e) {
      const t = e.type;
      if (t.prop) {
        if (e.gone) return;
        if (t.core) { if (e.state === 'die' || e.state === 'dead') return; const s = TEX.things['CEYE' + 'ABCB'[Math.floor(now * 8) % 4] + '0']; if (s) items.push({ x: e.x, y: e.y, spr: s, h: 0.62, lift: e.high ? 0.78 + Math.sin(now * 2.6 + e.x) * 0.06 : 0.34 + Math.sin(now * 2.6 + e.x) * 0.08, full: true }); }
        else if (e.barrel) { const s = TEX.things['BAR1' + 'AB'[Math.floor(now * 4 + e.x) % 2] + '0']; if (s) items.push({ x: e.x, y: e.y, spr: s, h: 0.46 }); }
        else { const f = tankFrames(e.tank); if (f) { const s = f[Math.floor(now * 7 + e.x * 3) % f.length]; items.push({ x: e.x, y: e.y, spr: s, h: Math.min(TALL - 0.04, s.h * PX), full: true }); } }
        return;
      }
      if (t.big) return;
      const dead = e.state === 'die' || e.state === 'dead';
      if (t.wave) {                                                                       // הזומבים של הגלים (מלצר, שליח, שף), עם הציורים שלהם
        const sp = t.spr, w = e.state === 'die' ? sp.die[Math.min(3, Math.floor(e.t / (t.dieT || 0.8) * 4))] : e.state === 'dead' ? sp.die[3] : e.state === 'pain' ? sp.pain : e.state === 'attack' ? sp.attack[Math.floor(e.anim) & 1] : sp.walk[e.asleep && !e.walking ? 0 : Math.floor(e.anim) & 3];
        items.push({ x: e.x, y: e.y, spr: w, h: t.h * (e.hm || 1), hurt: e.state === 'pain' }); return;
      }
      const m = A && A.monsters[t.mon]; if (!m) return;
      let letter, rot = null;
      if (dead) { const seq = e.gib && t.gib ? t.gib : t.die; letter = seq[e.state === 'dead' ? seq.length - 1 : Math.min(seq.length - 1, Math.floor(e.t / ((t.dieT || 0.8) / seq.length)))]; rot = '0'; }
      else if (e.state === 'pain') letter = t.pain; else if (e.shot > 0) { const f = t.shoot || t.attack; letter = f[Math.max(0, Math.min(f.length - 1, Math.floor((1 - e.shot / (t.wind + t.recover)) * f.length)))]; } else if (e.state === 'attack') letter = t.attack[Math.floor(e.anim * 1.4) % t.attack.length]; else letter = t.walk[e.asleep && !e.walking ? 0 : Math.floor(e.anim) % t.walk.length];
      if (rot === null) { const ang = Math.atan2(e.y - P.y, e.x - P.x), r = Math.floor((-(ang - (e.face || 0)) + Math.PI * 9 / 8) / (Math.PI / 4)); rot = String(((r % 8) + 8) % 8 + 1); }
      const fr = m.frames[letter]; if (!fr) return; const ref = fr[rot] || fr['0'] || fr['1']; if (!ref) return;
      const s = TEX.mon[ref[0]], meta = m.files[ref[0]]; if (!s) return;
      const k = PX * (t.sc || 1);
      let lift = dead ? 0 : Math.max(0, (meta.top - s.h) * k);
      if (t.fly) { const float = t.fly + Math.sin(now * 3 + e.anim * 0.4) * 0.05; lift = dead ? Math.max(0, float * (1 - (e.state === 'dead' ? 1 : e.t / (t.dieT || 0.8)))) : float; }
      if (!dead && e.state === 'walk' && !e.asleep && !t.fly) lift += Math.abs(Math.sin(e.anim * 1.6)) * 0.018;      // נדנוד בהליכה
      items.push({ x: e.x, y: e.y, spr: s, h: s.h * k, mirror: ref[1], off: ref[1] ? s.w - meta.left : meta.left, k: k, lift: lift, full: (!dead && !!t.fly) || (e.shot > 0 && e.fired), hurt: e.state === 'pain' });
    });
    FX.forEach(function (f) { const s = TEX.things[f.frames[Math.min(f.frames.length - 1, Math.floor(f.t / f.dur * f.frames.length))]]; if (!s) return; const age = f.t / f.dur, big = f.grow ? 0.6 + 0.4 * Math.min(1, age * 5) + f.grow * age : 1, h = s.h * PX * f.sc * big; if (f.grow && Math.hypot(f.x - P.x, f.y - P.y) < h * 0.45) return; items.push({ x: f.x, y: f.y, spr: s, h: h, lift: f.z + (f.rise || 0) * f.t - h / 2 - (f.full ? 0 : f.t * 0.5), full: f.full }); });
    E.particles().forEach(function (p) { items.push({ x: p.x, y: p.y, dot: p.c, h: p.sz || 0.03, lift: p.z }); });
    E.S().grenades.forEach(function (g) { items.push({ x: g.x, y: g.y, spr: E.SPR.gren, h: 0.13, lift: Math.max(0, g.z - 0.06) }); });
    if (BOSS) BOSS.sprites(items, cam);
    if (CITY) { CITY.sprites(items, cam); items.forEach(function (it) { if (it.air) return; const up = CITY.floorAt(it.x, it.y); if (up) it.lift = (it.lift || 0) + up; }); }       // על המדרגות ובקומה העליונה הכול עומד על הרצפה הגבוהה
    items.forEach(function (it) { it.d = (it.x - P.x) * (it.x - P.x) + (it.y - P.y) * (it.y - P.y); });
    items.sort(function (a, b) { return b.d - a.d; });
    const invDet = 1 / (cam.px * cam.dy - cam.dx * cam.py);
    items.forEach(function (it) {
      const sx = it.x - P.x, sy = it.y - P.y, tX = invDet * (cam.dy * sx - cam.dx * sy), tY = invDet * (-cam.py * sx + cam.px * sy);
      if (tY < 0.15) return;
      const scrX = W / 2 * (1 + tX / tY), sh = SCALE * it.h / tY, floorY = HZ + SCALE * cam.z / tY, top = floorY - sh - (it.lift || 0) * SCALE / tY;
      let lf = it.full ? 1 : lightAt(tY, cellLight(Math.floor(it.x), Math.floor(it.y)));
      if (it.hurt) lf = 1;
      if (it.dot) {
        const spark = Math.max(it.dot[0], it.dot[1], it.dot[2]) > 200 ? 1 : 0; if (BOSS && spark) lf = 1;            // גיצים זוהרים בעצמם
        const r = Math.max(0, sh * 0.5 | 0), cx = scrX | 0, cy = Math.floor(top + sh / 2), col = E.rgba(it.dot[0] * lf | 0, it.dot[1] * lf | 0, it.dot[2] * lf | 0);
        for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) if (xx >= 0 && xx < W && yy >= 0 && yy < VH && tY < qd[yy * W + xx]) { const i = yy * W + xx; buf[i] = col; ld[i] = tY; lm[i] = spark; }
        return;
      }
      const s = it.spr, sw = sh * s.w / s.h * (it.wk || 1), xl = Math.floor(it.off === undefined ? scrX - sw / 2 : scrX - it.off * it.k * SCALE / tY), xr = Math.floor(xl + sw);
      for (let x = Math.max(0, xl); x <= Math.min(W - 1, xr); x++) {
        let tx = Math.min(s.w - 1, Math.floor((x - xl) / sw * s.w)); if (tx < 0) continue; if (it.mirror) tx = s.w - 1 - tx;
        const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(VH - 1, Math.floor(top + sh));
        for (let y = y0; y <= y1; y++) { const i = y * W + x; if (tY >= qd[i]) continue; const ty = Math.min(s.h - 1, Math.max(0, Math.floor((y - top) / sh * s.h))), c = s.data[ty * s.w + tx]; if ((c >>> 24) < 128) continue; buf[i] = E.shade(c, lf); em[i] = 0; ld[i] = tY; lm[i] = it.full || it.dull ? 1 : it.keep ? 2 : 0; }
      }
      if (it.aura !== undefined || it.edge) AURAS.push([s, it, xl, xr, sw, sh, top, tY]);          // ההילה אחרי התאורה והצבע: אחרת החושך של הסצנה מכבה אותה
    });
  }

  const AURAS = [];
  /* הילה ירוקה סביב דמות (it.aura = הזמן): קו זוהר של פיקסל אחד על הקצה שלה, ומעליו עוד פיקסל של להבות קטנות שמהבהבות */
  function aura(s, it, xl, xr, sw, sh, top, tY) {
    const W = E.W, VH = E.VH + E.EX, buf = E.buf, y0 = Math.floor(top), y1 = Math.floor(top + sh), t = it.aura, beat = Math.floor(t * 11), pulse = 0.9 + 0.1 * Math.sin(t * 7);
    const solid = function (x, y) { if (x < xl || x > xr || y < y0 || y > y1) return false; let tx = Math.min(s.w - 1, Math.floor((x - xl) / sw * s.w)); if (tx < 0) return false; if (it.mirror) tx = s.w - 1 - tx; const ty = Math.min(s.h - 1, Math.max(0, Math.floor((y - top) / sh * s.h))); return (s.data[ty * s.w + tx] >>> 24) >= 128; };
    if (it.edge) {                                             // אור מלפנים ומימין תופס את קו המתאר: מערבבים אותו בצבע של הפיקסל, בלי להבות
      for (let y = Math.max(0, y0); y <= Math.min(VH - 1, y1); y++) for (let x = Math.max(0, xl); x <= Math.min(W - 1, xr); x++) {
        const i = y * W + x; if (tY >= qd[i] || ld[i] < tY - 0.02 || !solid(x, y)) continue;
        const k = !solid(x + 1, y) ? 0.55 : !solid(x, y - 1) && !solid(x + 1, y - 1) ? 0.42 : 0;
        const m = 0.46 + 0.34 * Math.max(0, Math.min(1, (x - xl) / sw));          // הצל עצמו: כהה יותר בצד הרחוק מהפלאפל
        const c = buf[i], e = it.edge; buf[i] = E.rgba(((c & 255) * m * (1 - k) + e[0] * k) | 0, (((c >>> 8) & 255) * m * (1 - k) + e[1] * k) | 0, (((c >>> 16) & 255) * m * (1 - k) + e[2] * k) | 0);
      }
      return;
    }
    const noise = function (a, b) { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const put = function (i, r, g, b) { buf[i] = E.rgba(r | 0, g | 0, b | 0); };
    for (let y = Math.max(0, y0 - 1); y <= Math.min(VH - 1, y1); y++) for (let x = Math.max(0, xl - 1); x <= Math.min(W - 1, xr + 1); x++) {
      const i = y * W + x; if (tY >= qd[i] || ld[i] < tY - 0.02) continue;           // קיר, או משהו קרוב יותר שצויר מעליו
      if (solid(x, y)) { if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1)) put(i, 120 * pulse, 240 * pulse, 88 * pulse); continue; }
      const under = solid(x, y + 1), side = solid(x - 1, y) || solid(x + 1, y); if (!under && !side) continue;
      const n = noise(x - xl, y - y0 + beat * 3.7); if (n > (under ? 0.68 : 0.34)) continue;                    // להבות: למעלה צפופות, בצדדים פה ושם
      const hot = noise(y - y0 + beat, x - xl) > 0.72; put(i, hot ? 100 : 36, hot ? 214 : 140, hot ? 60 : 30);
    }
  }

  /* קרב הבוס: האור של היריות, הפיצוצים, ההבזקים של האויבים, המיכלים והחביות. [רדיוס, אדום, ירוק, כחול] */
  const SHOTLIGHT = { plasma: [4.2, 0.4, 1.1, 2.1], bfg: [7, 0.5, 2.5, 0.7], knight: [4.2, 0.35, 1.9, 0.5], rocket: [4.4, 2.1, 1.15, 0.35], imp: [3.8, 2, 0.9, 0.25], slug: [3.8, 2, 0.85, 0.2], octo: [3.8, 1.9, 0.95, 0.25], eye: [4, 2.1, 0.3, 0.5], falafel: [3.6, 1.2, 1.7, 0.35] };
  const FXLIGHT = [['BFE1', 10, 0.7, 3, 0.8], ['GFE', 9, 0.7, 3, 0.8], ['BEXP', 8.5, 3, 1.6, 0.5], ['MISL', 8.5, 3, 1.5, 0.45], ['PLSE', 4.5, 0.5, 1.3, 2.4], ['APBX', 4.5, 0.5, 1.3, 2.4], ['TFOG', 5.5, 0.45, 1.9, 1.4], ['BAL7', 4, 0.4, 1.8, 0.45], ['BAL', 4, 1.9, 0.85, 0.3], ['FHIT', 3.4, 0.9, 1.4, 0.3], ['PUFF', 2.2, 0.9, 0.7, 0.4]];
  function fightLights(now, cam, scripted) {
    const k0 = BOSS && BOSS.fxPower ? BOSS.fxPower() : 1, add = k0 === 1 ? LIGHT.add : function (x, y, z, r, a, b, c) { LIGHT.add(x, y, z, r, a * k0, b * k0, c * k0); }, S = E.S(), P = E.P(), f = Math.min(0.35, E.flash());
    if (f > 0 && !scripted) { const c = P.cur === 6 ? [0.5, 1.2, 2.2] : P.cur === 8 ? [0.6, 2.4, 0.7] : [2.2, 1.55, 0.7], k = f / 0.22; add(P.x + cam.dx * 0.9, P.y + cam.dy * 0.9, cam.z - 0.12, 8, c[0] * k, c[1] * k, c[2] * k); }
    SHOTS.forEach(function (b) { const c = SHOTLIGHT[b.kind]; if (!c) return; const k = 0.88 + 0.24 * Math.sin(now * 31 + b.x * 7); add(b.x, b.y, b.z, c[0], c[1] * k, c[2] * k, c[3] * k); });
    FX.forEach(function (e) { const n = e.frames[0]; for (let i = 0; i < FXLIGHT.length; i++) { const c = FXLIGHT[i]; if (n.indexOf(c[0]) !== 0) continue; if (c[0] === 'PUFF' && !e.full) return; const k = Math.max(0, 1 - e.t / e.dur) * (e.lum || 1); add(e.x, e.y, e.z, c[1], c[2] * k, c[3] * k, c[4] * k); return; } });
    S.booms.forEach(function (b) { const k = Math.max(0, 1 - b.t / 0.75); add(b.x, b.y, 0.8, 9, 3.2 * k, 1.8 * k, 0.55 * k); });
    S.grenades.forEach(function (g) { if (Math.floor(now * 8) & 1) add(g.x, g.y, g.z, 1.4, 1.4, 0.2, 0.15); });
    E.enemies().forEach(function (e) {
      const t = e.type;
      if (t.prop) {
        if (e.gone || e.state === 'die' || e.state === 'dead') return;
        if (t.core) add(e.x, e.y, 0.7, 3.6, 1.7, 0.3, 2);
        else if (e.barrel) add(e.x, e.y, 0.55, 2, 0.25, 0.85, 0.15);
        else if (e.tank) { const c = TANKS[e.tank].col, k = 1.35 / 220 * (1 + 0.08 * Math.sin(now * 5 + e.x * 3)); add(e.x, e.y, 0.9, 3.4, c[0] * k, c[1] * k, c[2] * k); }
      } else if (e.shot > 0 && e.fired) add(e.x, e.y, 0.7, 4.2, 1.8, 1.15, 0.4);
    });
  }

  /* צבעי פלטה כמו בדום, ועוד האור שהמסכים זורקים על כל החדר */
  function grade() {
    const buf = E.buf, n = E.W * (E.VH + E.EX), t = screen.tint, k = CITY ? 0 : screen.power * (BOSS ? 0.2 : 0.85);        // בקרב הבוס המסכים מאירים מהמקום שלהם (doom-light.js), וכאן רק נגיעה
    for (let v = 0; v < 256; v++) { lutR[v] = Math.min(255, v * (1 - k * 0.7 + k * 1.35 * t[0] / 255) + t[0] * k * 0.12) & 0xf8; lutG[v] = Math.min(255, v * (1 - k * 0.7 + k * 1.35 * t[1] / 255) + t[1] * k * 0.12) & 0xf8; lutB[v] = Math.min(255, v * (1 - k * 0.7 + k * 1.35 * t[2] / 255) + t[2] * k * 0.12) & 0xf8; }
    if (alarm > 0 && Math.floor(alarm * 4) % 2) for (let v = 0; v < 256; v++) { lutR[v] = Math.min(255, lutR[v] * 1.3 + 40) & 0xf8; lutG[v] = lutG[v] * 0.6; lutB[v] = lutB[v] * 0.6; }
    if (tflash > 0) { const w = Math.min(1, tflash * 2.2); for (let v = 0; v < 256; v++) { lutR[v] += (255 - lutR[v]) * w * 0.8; lutG[v] += (255 - lutG[v]) * w; lutB[v] += (255 - lutB[v]) * w * 0.9; } }
    for (let i = 0; i < n; i++) { if (em[i]) continue; const c = buf[i]; buf[i] = (0xff000000 | (lutB[(c >> 16) & 255] << 16) | (lutG[(c >> 8) & 255] << 8) | lutR[c & 255]) >>> 0; }
  }

  /* ---------- סרגל ומפות ---------- */
  function hud(g, left) {
    const P = E.P();
    E.text3(g, 'AREA ' + (hallNow || 1), 238, 3, '#d8c89a'); E.text3(g, 'LEFT ' + left + ' G' + P.ammo.gren, 238, 10, '#d8c89a');
    [['red', '#e03020', 294], ['blue', '#2a6ae0', 306]].forEach(function (k) { g.fillStyle = '#14100c'; g.fillRect(k[2] - 1, 2, 10, 13); g.fillStyle = P.keys && P.keys[k[0]] ? k[1] : '#3a3329'; g.fillRect(k[2], 3, 8, 11); if (P.keys && P.keys[k[0]]) { g.fillStyle = '#f2e6c0'; g.fillRect(k[2] + 2, 5, 4, 2); } });
    E.text3(g, 'BULL ' + P.ammo.bull + ' SHEL ' + P.ammo.shel, 238, 17, '#c8b888'); E.text3(g, 'CELL ' + P.ammo.cell + ' ROCK ' + P.ammo.rocket, 238, 24, '#c8b888');
  }
  function mapExtras(g, ox, oy, sc) {
    DOORS.forEach(function (d) { if (d.open >= 0.7) return; g.fillStyle = d.key === 'red' ? '#ff3020' : d.key === 'blue' ? '#3a80ff' : '#40e060'; g.fillRect(ox + d.x * sc, oy + d.y0 * sc, sc, (d.y1 - d.y0) * sc); });
    const blink = (performance.now() / 300) & 1;
    PADS.forEach(function (p) { g.fillStyle = '#40ff70'; g.fillRect(ox + Math.floor(p[0][0]) * sc, oy + Math.floor(p[0][1]) * sc, sc, sc); });
    PS.forEach(function (st) { if (st.dead) return; g.fillStyle = st.active && blink ? '#ffffff' : '#d040ff'; g.fillRect(ox + Math.floor(st.p.x) * sc - 1, oy + Math.floor(st.p.y) * sc - 1, sc + 2, sc + 2); });
    E.pickups().forEach(function (p) { if (p.taken || (p.k !== 'redkey' && p.k !== 'bluekey')) return; g.fillStyle = blink ? '#ffffff' : p.k === 'redkey' ? '#ff3020' : '#3a80ff'; g.fillRect(ox + p.x * sc - 2, oy + p.y * sc - 2, 4, 4); });
  }
  function mapBase(x, y) { const v = G[y * MW + x]; if (v === 9) return [110, 190, 220]; if (v === 1) return AID[y * MW + x] ? [160, 160, 170] : (touches(x, y) ? [128, 120, 108] : [14, 12, 14]); const a = AREAS[AID[y * MW + x]]; return !a ? [20, 18, 20] : a.hall === 2 ? [34, 56, 40] : a.hall === 3 ? [36, 40, 62] : [56, 54, 50]; }
  function touches(x, y) { for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const nx = x + ox, ny = y + oy; if (nx >= 0 && ny >= 0 && nx < MW && ny < MH && AID[ny * MW + nx]) return true; } return false; }

  function init(engine) { E = engine; Object.assign(E.PICK, PICKS); screen = window.LyricShow.screen(192, 108); if (DOC) TEX.walls.PAPER044 = DOC.paperTexture(); loadAssets(); LIFT().textures(E, TEX.walls); if (BOSS) BOSS.init(E); else if (CITY) CITY.init(E); else loadSong(); }

  window.DOOM_LAB = {
    MW: MW, MH: MH, PROPS: PROPS, TYPES: TYPES, DOORS: DOORS, HANGS: HANGS, WEAPONS: WEAPONS, SFX: SFX, AUTO: [6, 4, 9, 2, 3, 7], PORTALS: PORTALS, PADS: PADS, SKIPPED: SKIPPED, ai: ai, launch: launch, spawn: spawn,
    get shots() { return SHOTS; }, get portals() { return PS; }, get duel() { return DUEL; }, volume: volume,
    build: build, init: init, newGame: newGame, update: update, render: render, cellLight: cellLight,
    sleeper: sleeper, wake: wake, noise: noise, onHit: onHit, onDeath: onDeath, shot: shot, boom: boom, drop: drop, landed: landed,
    target: target, hint: hint, use: use, give: give, hud: hud, mapExtras: mapExtras, mapBase: mapBase,
    timeScale: function () { return BOSS ? BOSS.timeScale() : 1; },
    onPlay: onPlay, onPause: onPause, toggleSong: toggleSong, deathRows: deathRows, lineAt: lineAt, modal: DOC ? DOC.modal : null,
    /* בזמן המעלית: השליטה אצל השלב, בלי פגיעות ובלי נשק על המסך */
    locked: scripted, safe: scripted, noSwitch: scripted, view: function () { return intro ? { noWeapon: true, noMap: true } : LIFT().view(); },
    overlay: function (g) { LIFT().draw(g); const d = introDark(); if (d > 0) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(0,0,0,' + d.toFixed(3) + ')'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); } },
    auto: function () { return /[?&]lift=1/.test(location.search); },                  // הגענו במעלית: אחרי הטעינה ממשיכים בלי תפריט, אם אפשר
    get audio() { return audio; }, get screen() { return screen; }, get times() { return times; }, get blood() { return BLOOD; }, get splats() { return SPLATS; },
  };
  /* ---------- קרב הבוס מתחבר לכאן: מקבל את כלי הבנייה והציור, ומחליף את מה ששונה ---------- */
  if (KIT) {
    BOSS = KIT.setup({
      AREAS: AREAS, AID: AID, TEX: TEX, TYPES: TYPES, BALLS: BALLS, area: area, fill: fill, quad: quad, makeQuad: makeQuad, box: box, slab: slab, hang: hang, make: make, things: function (list) { things(list, false); }, shootBall: shootBall, fx: fx, spawn: spawn,
      W3: function () { return W3; }, manifest: function () { return A; }, clearShots: function () { SHOTS = []; }, shake: function (v) { shake = Math.max(shake, v); }, tflash: function (v) { tflash = Math.max(tflash, v); }, alarm: function (v) { alarm = Math.max(alarm, v); },
    });
    Object.assign(window.DOOM_LAB, BOSS.hooks);
    window.DOOM_LAB.fight = BOSS;                                 // לבדיקות ולכוונון מהקונסולה: מצב הקרב
  }
  /* ---------- וגם העיר: אותם כלים, ועוד הדם, הקרבות אחד על אחד והחפצים שעומדים בחדרים ---------- */
  if (CITYKIT) {
    CITY = CITYKIT.setup({
      AREAS: AREAS, AID: AID, PROPS: PROPS, TEX: TEX, TYPES: TYPES, area: area, quad: quad, box: box, make: make, things: function (list) { things(list, false); }, duels: duels, paint: paint, splatter: splatter,
      manifest: function () { return A; }, shake: function (v) { shake = Math.max(shake, v); }, cabin: addCab, clearShots: function () { SHOTS = []; },
    });
    Object.assign(window.DOOM_LAB, CITY.hooks);
    window.DOOM_LAB.town = CITY;                                  // לבדיקות מהקונסולה
  }
})();
