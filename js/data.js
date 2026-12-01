/* ============================================================
   נתוני המשחק: בניינים, שדרוגים, הודעות וטקסטים.
   כל התוכן נמצא כאן – אפשר לערוך בלי לגעת בלוגיקה (game.js).
   ============================================================ */
window.GAME = (function () {
  const TITLE = 'פלאפל קליקר';          // שם זמני למשחק
  const DEFAULT_NAME = 'בנימין ובניו';   // שם ברירת מחדל: "הבסטה של בנימין ובניו"

  /* ---------- בניינים ----------
     בניינים = ציוד ייצור (ומה שנלווה לייצור). חפצים כמו צ'יפס וקולה הם שדרוגים, לא בניינים.
     id     – שם קובץ האיקון בחנות: assets/buildings/<id>.png (48×48)
              וגרסאות לעמודה האמצעית: assets/buildings/<id>_row_1.png, _row_2.png ...
     base   – מחיר בסיס (המחיר עולה ב-15% עם כל קנייה)
     cps    – כדורים בשנייה ליחידה אחת
     emoji  – איקון זמני עד שיש תמונה                          */
  const BUILDINGS = [
    { id: 'scoop',    emoji: '🥄', name: 'כף פלאפל',             base: 15, cps: 0.1, clickToo: true,
      desc: `מעצבת כדור אחד מהתערובת הגולמית. הכי איטית מכולם, אבל כל התחלה היא כזו.`,
      quote: `"פעם היה רק כף אחת, ועוד כף."` },
    { id: 'tongs',    emoji: '🥢', name: 'מלקחיים',              base: 100, cps: 1,
      desc: `תופסים כדור אחד בכל פעם. לא נוגעים בידיים, כי יש תקנות.`,
      quote: `"אל תיגע בידיים! תשתמש במלקחיים."` },
    { id: 'kid',      emoji: '👦', name: 'מאור',                  base: 1100, cps: 8,
      desc: `הבן של בעל הבית. חייל משוחרר עם פתיל קצר.`,
      quote: `"אבא, אמרת שזה רק לשבוע." (מאור)` },
    { id: 'chipser',  emoji: '🍟', name: `צ'יפסר`,               base: 12000, cps: 47,
      desc: `נקנה בשביל צ'יפס. כולם יודעים מה הוא באמת עושה.`,
      quote: `"צ'יפס? אני עסוק. תחזור אחר כך."` },
    { id: 'fryer',    emoji: '🏪', name: 'סניף זכיין',            base: 130000, cps: 260,
      desc: `עוד בסטה עם השם שלך, ועוד מישהו שמשלם על הכבוד. הטקסט הזה זמני (הבדיחות אצל בני).`,
      quote: `"אצלנו זה אותו פלאפל, רק עם שלט."` },
    { id: 'tray',     emoji: '🏦', name: 'בנק',                  base: 1.4e6, cps: 1400,
      minigame: { name: 'בורסת הפלאפל', desc: 'מניות של רכיבי הפלאפל, מחירים שזזים כל חצי דקה: קונים בזול ומוכרים ביוקר.' },    // נפתח אחרי השיפור הראשון (LVL 1) בפלאפל זהב
      desc: `בנק פלאפל. הכסף כבר לא נשאר בקופה, הוא עובד בשבילך. מישהו אמר "מניות"?`,
      quote: `"אל תספור אותם. זה מביא מזל רע."` },
    { id: 'shawarma', emoji: '🍖', name: 'גלגל שווארמה',         base: 2e7, cps: 7800,
      desc: `מסתובב כל היום ליד הפלאפל ומקנא.`,
      quote: `"הוא מסתובב כבר שעתיים. אף אחד לא שאל אותו."` },
    { id: 'former',   emoji: '📿', name: 'עמדת תפילין',         base: 1e8, cps: 20000,
      minigame: { name: 'ספר הכישופים', desc: 'כישופים עם נקודות קסם: פלאפל, יד הגורל, מתיחת זמן ועוד. המקסימום גדל עם הרמה וכמות העמדות.' },     // נפתח אחרי השיפור הראשון (LVL 1) בפלאפל זהב. המחליף של מכונת הכדורים
      desc: `מחזקת אותך אצל הקהל החרדי. בין לבין, מישהו שם מגיש גם כישופים.`,
      quote: `"הנחת תפילין היום?"` },
    { id: 'ebike',    emoji: '🛴', name: 'קורקינט חשמלי',        base: 3.3e8, cps: 44000,
      desc: `משלוחי פלאפל לכל העיר. השליח לא מכיר רמזורים, והרמזורים לא מכירים אותו.`,
      quote: `"עוד חמש דקות אני אצלך." (לפני שעה)` },
    { id: 'factory',  emoji: '🏭', name: 'מפעל פלאפל',           base: 5.1e9, cps: 260000,
      desc: `מנהל המשמרת צועק "יותר מהר" כבר עשרים שנה.`,
      quote: `"כן, יש מסוע. לא, אין חימום."` },
    { id: 'chain',    emoji: '🏪', name: 'רשת בסטות',            base: 7.5e10, cps: 1.6e6,
      desc: `סניף בכל עיר. הפלאפל זהה. השמן שונה.`,
      quote: `"פלאפל שני בחצי מחיר, אם תצליח למצוא את הקופון."` },
    { id: 'ship',     emoji: '🚢', name: 'ספינת יצוא',           base: 1e12, cps: 1e7,
      desc: `פלאפל לכל העולם. בכל נמל שואלים: "יש עמבה?"`,
      quote: `"יש. לא נגיד לאן שלחנו אותה."` },
    { id: 'portal',   emoji: '🌀', name: 'פורטל לעולם הפלאפל',   base: 1.4e13, cps: 6.5e7,
      desc: `מימד שבו אף אחד לא שמע על דיאטה.`,
      quote: `"פה כל יום הוא יום שישי."` },
    { id: 'time',     emoji: '⏳', name: 'מכונת זמן',            base: 2e14, cps: 4.3e8,
      desc: `חוזרת ל-1998, כשפיתה עלתה שמונה שקל. הנוסע בכה.`,
      quote: `"אפשר להישאר פה? אפשר?"` },
    /* שבעת הבניינים האחרונים של Cookie Clicker (פריזמה, יוצר מזל, מנוע פרקטלי, קונסולה, איידלברס, אופה מוח, "אתה"): אותם מחירים ואותו ייצור.
       השמות, האימוג'ים, התיאורים והבדיחות זמניים, ויוחלפו בבניינים האבסורדיים של בני. */
    { id: 'prism',    emoji: '🔮', name: 'פריזמה',         base: 2.1e15, cps: 2.9e9, desc: `(זמני) הופכת אור לפלאפל.`, quote: `"(זמני)"` },
    { id: 'chancer',  emoji: '🎰', name: 'יוצר מזל',       base: 2.6e16, cps: 2.1e10, desc: `(זמני) מפיק מזל במכונה.`, quote: `"(זמני)"` },
    { id: 'fractal',  emoji: '🧬', name: 'מנוע פרקטלי',    base: 3.1e17, cps: 1.5e11, desc: `(זמני) בניין שמכיל בניינים.`, quote: `"(זמני)"` },
    { id: 'console',  emoji: '💻', name: 'קונסולה',        base: 7.1e19, cps: 1.1e12, desc: `(זמני) כותב קוד שמטגן פלאפל.`, quote: `"(זמני)"` },
    { id: 'idle',     emoji: '🌌', name: 'איידלברס',       base: 1.2e22, cps: 8.3e12, desc: `(זמני) יקום שלם שעובד בשבילך.`, quote: `"(זמני)"` },
    { id: 'cortex',   emoji: '🧠', name: 'אופה מוח',       base: 1.9e24, cps: 6.4e13, desc: `(זמני) מוח ענק שחושב על פלאפל.`, quote: `"(זמני)"` },
    { id: 'you',      emoji: '🧍', name: 'אתה',            base: 5.4e26, cps: 5.1e14, desc: `(זמני) עוד אתה, ועוד אתה, ועוד אתה.`, quote: `"(זמני)"` },
  ];

  /* ---------- שדרוגי בניינים ----------
     לכל בניין חמש דרגות. כל דרגה נפתחת אחרי שקונים מספר מסוים של הבניין עצמו (req), ועולה מכפלה של מחיר הבסיס שלו (mult).
     למשל, אחרי 50 מלקחיים נפתח שדרוג מלקחיים חדש. כל שדרוג מכפיל את התפוקה של הבניין פי 2.
     בחנות השדרוגים מסודרים לפי מחיר, מהזול ליקר, בלי קשר לבניין.
     הדרגות הראשונות פשוטות, והאחרונות מוגזמות ומדע בדיוניות. השמות הם רק וריאציות: האיקון הוא של הבניין, והמסגרת צבעונית לפי דרגה.
     איקון משלו: assets/upgrades/<id של הבניין>_1.png עד _5.png (אם אין, האיקון של הבניין). */
  const UP_NAMES = {
    scoop:    [`כף עם ידית ארוכה`, `כף מנירוסטה`, `כף כפולה`],       // מכאן השם נבנה מהחומר
    // המלקחיים ומאור: 3 שדרוגים רגילים עם האיקון הרגיל, ואז 5 שדרוגים שמשנים חומר (פלדה, כסף, זהב, יהלום, אנטי-חומר). השמות הם מקום שמור
    tongs:    [`מלקחיים מחוזקים`, `מלקחיים עם ידית גומי`, `מלקחיים ארוכים`],       // מכאן השם נבנה מהחומר (MATERIAL_NAMES)
    kid:      [`אוזניות לבן`, `מילה טובה מאבא`, `העלאה בדמי כיס`, `חופשה בים`, `מאור מתמנה למנהל`, `מאור פותח סניף משלו`, `מאור משתלט על העסק`, `מאור מתעלה`],
    chipser:  [`שמן שהוחלף השבוע`, `טיימר שמצלצל`, `צ'יפס מטובל`],       // מכאן השם נבנה מהחומר
    fryer:    [`שלט חדש`, `עוד סניף ברחוב`, `חולצות אחידות`],       // שמות זמניים (סניף זכיין במקום מטגנת שמן עמוק)
    tray:     [`קופה ממוזגת`, `פקיד עם עניבה`, `כספת לפלאפל`],       // מכאן השם נבנה מהחומר (MATERIAL_NAMES)
    shawarma: [`סכין חדה`, `רוטב מסתורי`, `גריל מזהב`, `גלגל מפלזמה`, `גלגל שמסתובב בין ממדים`],
    former:   [`רצועות חדשות`, `שקית מהודרת`, `עמדה בכל כיכר`],       // מכאן השם נבנה מהחומר
    ebike:    [`סוללה שמחזיקה עד הצהריים`, `תיק משלוחים מבודד`, `מנוע כפול`],       // מכאן השם נבנה מהחומר
    factory:  [`מסוע שמחזיק מעמד`, `מנהל משמרת עם מגפון`, `קו ייצור רובוטי`, `מפעל תת-קרקעי`, `מפעל על הירח`],
    chain:    [`שלט ניאון מהבהב`, `קופון "שני בחצי"`, `סניף בכל קניון`, `סניף בכל מדינה`, `סניף בכל כוכב`],
    ship:     [`מכולה מקוררת`, `ידית חירום לעמבה`, `ספינה כפולה`, `צי שלם`, `ספינת חלל`],
    portal:   [`כניסה בלי תור`, `פלאפל מעולם מקביל`, `פורטל כפול`, `פורטל לכל הממדים`, `פורטל שלא נסגר`],
    time:     [`שעון שלא מתקדם`, `פלאפל מאתמול (טרי)`, `לולאת זמן`, `פלאפל מהעתיד`, `זמן שנגמר ומתחיל מחדש`],
  };
  /* סולם הדרגות המלא, כמו ב-Cookie Clicker: 15 דרגות לכל בניין. הכמויות והמכפילים של המחיר הם אלה שהוויקי מפרט, ושם הסולם הזה
     מחזיק חודשים. (פעם היו כאן 5 דרגות בלבד, והסולם נגמר אחרי כמה עשרות יחידות, ואז ההתקדמות נעצרה.)
     השמות של דרגות 6 ומעלה זמניים (הבדיחות אצל בני). הצבע של המסגרת בדרגות 6 ומעלה זמני עד שתאושר סקיצה. */
  const LADDER_REQS = [1, 5, 25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600];
  const LADDER_MULT = [10, 50, 500, 5e4, 5e6, 5e8, 5e11, 5e14, 5e17, 5e20, 5e24, 5e28, 5e32, 5e36, 5e40];
  const TIERS = LADDER_REQS.map(function (req, i) { return { req: req, mult: LADDER_MULT[i] }; });
  /* הכף היא ה"סמן" של Cookie Clicker, והסולם שלה שונה: שני שדרוגים נפתחים כבר אחרי הכף הראשונה (100 ו-500), שלישי אחרי 10 כפות,
     ומשם "קו האצבעות": כל כף וכל קליק מקבלים תוספת על כל בניין אחר שיש לך (f = המכפיל של התוספת הזו). הכף החלשה הופכת לאחת החזקות.
     המחירים הם המחירים המקוריים של הסמן ב-Cookie Clicker. */
  const SCOOP_LADDER = [
    { req: 1, cost: 100 }, { req: 1, cost: 500 }, { req: 10, cost: 1e4 },
    { req: 25, cost: 1e5, f: 1 }, { req: 50, cost: 1e7, f: 5 }, { req: 100, cost: 1e8, f: 10 }, { req: 150, cost: 1e9, f: 20 },
    { req: 200, cost: 1e10, f: 20 }, { req: 250, cost: 1e13, f: 20 }, { req: 300, cost: 1e16, f: 20 }, { req: 350, cost: 1e19, f: 20 },
    { req: 400, cost: 1e22, f: 20 }, { req: 450, cost: 1e25, f: 20 }, { req: 500, cost: 1e28, f: 20 }, { req: 550, cost: 1e31, f: 20 },
  ];
  /* שדרוגים ושלבי יעד שמופיעים כשכבר נאפה חלק קטן ממחירם (בקוקי קליקר: חמישה אחוזים), כדי שתמיד יהיה יעד על המסך הרבה לפני שיש כסף אליו.
     (פעם זה היה כרבע מהמחיר, והיעדים הופיעו מאוחר.) */
  const UNLOCK_AT = 0.05;
  /* פלאפל זהב כמטבע. מטבע מקבלים רק כשהתוצאה של הפלאפל הזהוב טובה (לא גורל מר, ולא פלאפל זהוב שכישוף זימן). ראו clickGolden ב-game.js.
     בקוקי קליקר גוש סוכר מגיע בערך פעם ביום, ופלאפל זהוב מופיע אצלנו כל כמה דקות, אז מה שמרסן אותו הוא המחיר: כל רמה יקרה יותר.
     GOLD_LEVEL_COST: כמה מטבעות עולה הרמה הבאה. מכוונים כאן אחרי מדידה בסימולטור (tools/sim.js). */
  const GOLD_LEVEL_COST = function (lv) { return Math.ceil(Math.pow(lv + 1, 2)); };
  /* בניינים עם איקונים בחומרים (בינתיים המלקחיים ומאור): PLAIN_TIERS שדרוגים רגילים באיקון הרגיל, ואחריהם שדרוג אחד לכל חומר:
     mat 1 פלדה, 2 כסף, 3 זהב, 4 יהלום, 5 אנטי-חומר (ART.tierSprite). בבניינים האחרים עדיין חמש דרגות, והמסגרת צבעונית לפי הדרגה */
  const PLAIN_TIERS = 3;
  /* סדר החומרים, אותו סדר בכל פריט עם איקונים בחומרים: קודם PLAIN_TIERS גרסאות רגילות (u.plain 0 עד 2: הציור ושני צבעים שלו), ואחר כך חומר לכל דרגה (u.mat 1 עד 12). הציורים נוצרים בקוד: ART.tierSprite ו-ART.colorwaySprite (js/art.js).
     שמות החומרים מ-6 ומעלה (אחרי אנטי-חומר) זמניים. הם נכנסים לשמות השדרוגים: "מלקחיים מאבן", "בנק מזהב" ועוד. */
  const MATERIAL_NAMES = ['אבן', 'כסף', 'זהב', 'יהלום', 'אנטי-חומר', 'פלזמה', 'חומר אפל', 'קוונטים', 'זמן', 'קוסמוס', 'קשת', 'אינסוף'];
  const MATERIAL_BUILDINGS = { scoop: true, tongs: true, kid: true, chipser: true, fryer: true, tray: true, former: true, ebike: true };      // איקונים בחומרים: כל הבניינים שיש להם ציור. השאר יצטרפו כשיהיו להם ציורים
  const MAT_LADDER = { tongs: true, kid: true };                                         // סולם הכמויות והמחירים של שמונה הדרגות (TIERS_MAT). בנק וקורקינט נשארים עם הסולם הרגיל, רק האיקונים בחומרים
  const MATERIAL_NAMED = { scoop: true, tongs: true, chipser: true, fryer: true, tray: true, former: true, ebike: true };                       // השם של שדרוג בחומר נבנה מהחומר. למאור יש שמות סיפור
  /* כמה המחיר של בניין עולה בכל קנייה (גם game.js משתמש בו, דרך G.GROWTH).
     בבניינים עם חומרים: השדרוג נפתח בכמויות 1, 5, 15, 25 (קרובות זו לזו בהתחלה) ואז כל 50 (50, 100, 150, 200). לא צריך 300 או 400 יחידות כדי להגיע לאנטי-חומר.
     והמחיר הגיוני לכמות: פי UPGRADE_PRICE_X ממחיר היחידה הבאה באותה כמות, כלומר הוא גדל לפי אותה עקומה של הבניין עצמו. כך השדרוג האחרון לא זול בצורה מגוחכת
     ביחס למה שעלה להגיע אליו, והסולם כולו נשאר בטווח סביר (עד אחד קוודריליון בערך, ולא דיסיליון). */
  const GROWTH = 1.15;
  const UPGRADE_PRICE_X = 10;
  const MAT_REQS = [1, 5, 15, 25, 50, 100, 150, 200];
  // בבניינים עם חומרים: שמונה הדרגות הראשונות בכמויות הקרובות שבחרת (1, 5, 15, 25, 50, 100, 150, 200), ואחריהן שאר הסולם המלא (250 עד 600)
  const TIERS_MAT = MAT_REQS.map(function (req) { return { req: req, mult: Number((UPGRADE_PRICE_X * Math.pow(GROWTH, req - 1)).toPrecision(3)) }; })
    .concat(LADDER_REQS.slice(7).map(function (req, k) { return { req: req, mult: LADDER_MULT[7 + k] }; }));

  const UPGRADES = [];
  function upName(b, i) { return (UP_NAMES[b.id] && UP_NAMES[b.id][i]) || (MATERIAL_NAMED[b.id] && i >= PLAIN_TIERS && MATERIAL_NAMES[i - PLAIN_TIERS] ? b.name + ' מ' + MATERIAL_NAMES[i - PLAIN_TIERS] : b.name + ': שדרוג ' + (i + 1)); }      // שם זמני לדרגות שעוד אין להן שם
  BUILDINGS.forEach(function (b) {
    const ladder = b.id === 'scoop' ? SCOOP_LADDER : (MAT_LADDER[b.id] ? TIERS_MAT : TIERS);
    ladder.forEach(function (t, i) {
      const u = {
        id: b.id + '_' + (i + 1),
        building: b.id,
        tier: i + 1,
        name: upName(b, i),
        cost: t.cost || b.base * t.mult,
        desc: 'מכפיל את התפוקה של "' + b.name + '"' + (b.clickToo ? ' ואת הקליקים שלך' : '') + '.',
        unlocked: function (s) { return (s.owned[b.id] || 0) >= t.req; },
      };
      if (t.f) {                                                                         // קו האצבעות של הכף (game.js, recalc)
        u.fingers = t.f;
        u.desc = t.f === 1 ? 'כל כף וכל קליק מקבלים תוספת על כל בניין אחר שיש לך.' : 'התוספת של כל בניין אחר, לכפות ולקליקים, מוכפלת.';
        if (i > 3) { const prev = b.id + '_' + i; u.unlocked = function (s) { return (s.owned[b.id] || 0) >= t.req && !!(s.bought && s.bought[prev]); }; }    // כל שלב דורש את הקודם
      }
      if (MATERIAL_BUILDINGS[b.id]) { u.mat = Math.min(MATERIAL_NAMES.length, Math.max(0, i + 1 - PLAIN_TIERS)); if (i < PLAIN_TIERS) u.plain = i; }          // mat 0 = אחת משלוש הגרסאות הרגילות (plain 0 עד 2), 1 עד 12 = חומר
      UPGRADES.push(u);
    });
  });

  /* ---------- שדרוגי קליק (עמבה, חריף, חמוצים) ---------- */
  [
    { id: 'amba',    emoji: '🥭', name: 'עמבה על הפלאפל', cost: 500,   clicks: 50,  quote: `"בלי עמבה זה פשוט כדור."` },
    { id: 'harif',   emoji: '🌶️', name: 'חריף של סבתא',   cost: 5000,  clicks: 200, quote: `"זה לא חריף. זה רק קצת חם."` },
    { id: 'pickles', emoji: '🥒', name: 'חמוצים מהבית',   cost: 50000, clicks: 500, quote: `"הם חמוצים כבר מאז שנות התשעים."` },
  ].forEach(function (u) {
    UPGRADES.push({
      id: u.id, click: 2, emoji: u.emoji, name: u.name, cost: u.cost, quote: u.quote,
      desc: 'הקליקים שלך שווים פי 2.',
      unlocked: function (s) { return s.clicks >= u.clicks; },
    });
  });

  /* ---------- שדרוגי "אגודל" (כמו העכברים ב-Cookie Clicker): כל קליק מוסיף אחוז מהייצור לשנייה ----------
     עד עכשיו הקליק הגיע לתקרה של 256 (כל השדרוגים מכפילים פי 2 את ה-1 ההתחלתי), ואילו הייצור גדל בלי גבול. כאן הקליק מתחיל לגדול עם הייצור:
     כל אגודל מוסיף CLICK_PCT (1%) מהייצור לשנייה לכל קליק (מחוץ להכפלות, כדי שלא יכפיל את עצמו פי 256). עשרה שדרוגים, כל אחד פי 100 יקר מהקודם.
     השמות והאימוג'י זמניים (הבדיחות והציורים אצל בני). */
  const CLICK_PCT = 0.01;
  [
    { id: 'thumb_1', thumbN: 1, cost: 5e4 },
    { id: 'thumb_2', thumbN: 2, cost: 5e6 },
    { id: 'thumb_3', thumbN: 3, cost: 5e8 },
    { id: 'thumb_4', thumbN: 4, cost: 5e10 },
    { id: 'thumb_5', thumbN: 5, cost: 5e12 },
    { id: 'thumb_6', thumbN: 6, cost: 5e14 },
    { id: 'thumb_7', thumbN: 7, cost: 5e16 },
    { id: 'thumb_8', thumbN: 8, cost: 5e18 },
    { id: 'thumb_9', thumbN: 9, cost: 5e20 },
    { id: 'thumb_10', thumbN: 10, cost: 5e22 },
  ].forEach(function (u) {
    UPGRADES.push({
      id: u.id, clickPct: CLICK_PCT, thumbN: u.thumbN, emoji: '👆', cost: u.cost,
      name: u.thumbN <= 3 ? ['אגודל לבן', 'אגודל בגוון עור', 'אגודל כהה'][u.thumbN - 1] : 'אגודל מ' + MATERIAL_NAMES[u.thumbN - 4],       // שמות זמניים. הסדר: שלוש גרסאות רגילות ואז חומרים, כמו בכל פריט (MATERIAL_NAMES)
      desc: 'כל קליק מוסיף ' + Math.round(CLICK_PCT * 100) + '% מהייצור שלך בשנייה.',
      unlocked: function (s) { return s.total >= u.cost * UNLOCK_AT; },
    });
  });

  /* ---------- שדרוגי "מנה": חפצים שמוסיפים אחוזים לכל הייצור ----------
     pct – כמה אחוזים כל מנה מוסיפה. לא כולן שוות: פחית קולה היא לא עניין רציני, צלחת חומוס כן.
     מופיעים אחרי שנאפו מספיק כדורים (total). איקון: assets/upgrades/<id>.png */
  const pctWords = function (p) { return p === 1 ? 'באחוז אחד' : 'ב-' + p + ' אחוזים'; };
  [
    { id: 'salad',    emoji: '🥗', name: 'סלט קצוץ',            pct: 3,  cost: 25000,   total: 6000,   quote: `"בריא, כי יש עגבנייה."` },
    { id: 'tahini',   emoji: '🫙', name: 'טחינה על הכול',       pct: 6,  cost: 3e5,     total: 8e4,    quote: `"עוד טחינה? יש תמיד עוד טחינה."` },
    { id: 'schug',    emoji: '🌶️', name: 'סחוג של הבית',        pct: 5,  cost: 1.5e6,   total: 4e5,    quote: `"תשים עוד. אל תפחד."` },
    { id: 'fries',    emoji: '🍟', name: `צ'יפס בצד`,           pct: 4,  cost: 6e6,     total: 1.5e6,  quote: `"הוא לא הזמין צ'יפס. אבל הוא יאכל."` },
    { id: 'cola',     emoji: '🥤', name: 'קולה קרה',            pct: 2,  cost: 6e7,     total: 1.5e7,  quote: `"בלי קולה זה לא אותו דבר. גם עם קולה."` },
    { id: 'zero',     emoji: '🥤', name: 'קולה זירו',           pct: 1,  cost: 8e8,     total: 2e8,    quote: `"בשביל המצפון. הפלאפל בכל מקרה מטוגן."` },
    { id: 'turshi',   emoji: '🥬', name: 'לפת וחריפים',         pct: 4,  cost: 4e9,     total: 1e9,    quote: `"הוורוד הזה הוא לא צבע מאכל. אנחנו מקווים."` },
    { id: 'hummus',   emoji: '🥣', name: 'צלחת חומוס',          pct: 10, cost: 2e10,    total: 5e9,    quote: `"מי שאומר 'רק קצת' משקר."` },
    { id: 'sandwich', emoji: '🥙', name: 'פלאפל בפיתה',         pct: 8,  cost: 2e11,    total: 5e10,   quote: `"זה כבר לא נכנס בפה. אבל מנסים."` },
    { id: 'wrap',     emoji: '🌯', name: 'פיתה מקופלת',         pct: 7,  cost: 2e12,    total: 5e11,   quote: `"מקופלת, סגורה, ומוכנה ליפול על החולצה."` },
    { id: 'bag',      emoji: '🛍️', name: 'שקית פלאפל לדרך',     pct: 5,  cost: 2e13,    total: 5e12,   quote: `"עשר דקות אחר כך היא כבר ריקה."` },
  ].forEach(function (u) {
    UPGRADES.push({
      id: u.id, global: 1 + u.pct / 100, pct: u.pct, emoji: u.emoji, name: u.name, cost: u.cost, quote: u.quote,
      desc: 'מגדיל את כל הייצור ' + pctWords(u.pct) + '.',
      unlocked: function (s) { return s.total >= u.cost * UNLOCK_AT; },
    });
  });

  /* ---------- סוגי פלאפל ----------
     כדורי הפלאפל עצמם: כל סוג שנקנה מוסיף בדיוק 10% לכל הייצור, ומצטרף לגשם הפלאפלים שברקע.
     (הם החליפו את "פיתה חמה". מנות הצד שמעליהם נשארו.)
     הציורים נגזרים מהפלאפל האמיתי (assets/falafel.png, falafel-half.png, falafel-bitten.png), בשינויים קטנים בקוד (ART.tintSprite).
     בהתחלה הסוגים פשוטים ונראים כמו פלאפל אמיתי: צבע אחר בפנים, שרוף קצת, לא עגול מושלם.
     המוזרים והמוגזמים (ירוק, פחם, ספירולינה, קשת) נמצאים בסוף, והם יקרים מאוד. הם מסומנים extreme: true.

     איפה הם מופיעים: כל סוג שנקנה (פשוט או מוזר) יורד בגשם הדל והמהיר שבשכבה העליונה (יחד עם הפלאפל החצוי והנגוס),
     ויכול גם לקפוץ מהפלאפל בלחיצה, כמו בקוקי קליקר. השכבה האחורית של הגשם היא רק הפלאפל השלם הרגיל.

     shape  – הציור שממנו נגזר הסוג: whole = שלם, half = חצוי, bitten = נגוס.
     inner  – צבע הפנים (בחצוי ובנגוס): h = גוון במעלות (340 סלק), s = כפל רוויה, l = הוספת בהירות.
              או ramp = פלטה של צבעים מכהה לבהיר, שצובעת את כל הפנים בצבע אחד (צהוב, כתום) בלי שום ירוק.
     crust  – הקליפה: h = הזזת גוון במעלות, s = כפל רוויה, l = הוספת בהירות.
     burn   – כתמי שריפה בקליפה (0 עד 1).      warp – עיוות הצורה בפיקסלים (פחות עגול).
     squash – כיווץ לאורך הצירים [x, y] (עד 1).  tilt – סיבוב במעלות.
     specks – נקודות על הקליפה: { c: [r, g, b], d: צפיפות }.      rainbow – כל הגוונים לאורך הפלאפל.
     seed   – מספר קבוע, כדי שהצורה והכתמים יהיו תמיד אותו דבר.
     אפשר להחליף את האיקון בחנות בקובץ משלך: assets/upgrades/<id>.png                           */
  [
    // ---- פשוטים: תחילת המשחק והאמצע ----
    { id: 'fal_yellow',  name: 'פלאפל צהוב',          shape: 'bitten', inner: { ramp: [[150, 105, 0], [215, 165, 0], [250, 205, 20], [255, 235, 90], [255, 250, 170]] },  seed: 1, cost: 2000,    total: 500,    quote: `"זה לא כורכום. זו שמש. תאמין לי."` },
    { id: 'fal_orange',  name: 'פלאפל כתום',          shape: 'bitten', inner: { ramp: [[140, 40, 0], [200, 70, 0], [245, 110, 5], [255, 150, 30], [255, 195, 95]] },   seed: 2, cost: 12000,   total: 3000,   quote: `"בטטה. אף אחד לא שואל, וכולם מעמידים פנים שזה רגיל."` },
    { id: 'fal_meat',    name: 'פלאפל ממולא בבשר',    shape: 'bitten', inner: { h: 12, s: 0.6, l: -0.05 }, seed: 3, cost: 1.2e5,   total: 3e4,    quote: `"הטבעוני בתור הסתכל עליו הרבה זמן."` },
    { id: 'fal_burnt',   name: 'פלאפל שרוף קצת',      shape: 'whole',  burn: 0.85, warp: 1.0,               seed: 4, cost: 7e5,     total: 1.8e5,  quote: `"זה לא שרוף. זה מרקם."` },
    { id: 'fal_lumpy',   name: 'פלאפל שלא יצא עגול',  shape: 'whole',  warp: 2.1, squash: [0.92, 1], tilt: 14, burn: 0.3, seed: 5, cost: 4e6, total: 1e6, quote: `"הוא ניסה. באמת שניסה."` },
    { id: 'fal_beet',    name: 'פלאפל סלק',           shape: 'half',   inner: { h: 340, s: 1.0, l: -0.07 }, seed: 6, cost: 2.5e7,  total: 6e6,    quote: `"הידיים של כולם סגולות. זה שווה את זה."` },
    { id: 'fal_red',     name: 'פלאפל חריף',          shape: 'whole',  crust: { h: -5, s: 1.05 }, burn: 0.3, warp: 0.8, specks: { c: [205, 45, 25], d: 0.11 }, seed: 7, cost: 2e8, total: 5e7, quote: `"הוא אדום כי הוא כועס. גם אתה היית."` },
    { id: 'fal_sesame',  name: 'פלאפל בשומשום',       shape: 'whole',  crust: { l: 0.04 }, warp: 0.8, specks: { c: [245, 225, 170], d: 0.14 }, seed: 8, cost: 1.5e9, total: 4e8, quote: `"שומשום בכל מקום. גם בשיניים, עד מחר."` },
    { id: 'fal_white',   name: 'פלאפל כרובית',        shape: 'half',   inner: { h: 62, s: 0.45, l: 0.14 }, crust: { s: 0.5, l: 0.12 }, seed: 9, cost: 1.2e10, total: 3e9, quote: `"בריא. לפחות זה מה שכתוב על השלט."` },
    // ---- מוגזמים ואבסורדיים: רק הרבה יותר מאוחר ----
    { id: 'fal_green',   name: 'פלאפל ירוק מדי',      shape: 'whole',  crust: { h: 48, s: 0.9 },           seed: 10, extreme: true, cost: 1e11,   total: 2.5e10, quote: `"יותר פטרוזיליה ממה שהחוק מרשה."` },
    { id: 'fal_black',   name: 'פלאפל פחם',           shape: 'whole',  crust: { s: 0.12, l: -0.06 },       seed: 11, extreme: true, cost: 8e11,   total: 2e11,   quote: `"זה כבר לא שרוף. זו אסתטיקה."` },
    { id: 'fal_blue',    name: 'פלאפל ספירולינה',     shape: 'bitten', crust: { h: 190, s: 1.0 },          seed: 12, extreme: true, cost: 6e12,   total: 1.5e12, quote: `"אף אחד לא יודע מי הזמין את זה."` },
    { id: 'fal_rainbow', name: 'פלאפל קשת',           shape: 'whole',  rainbow: true,                      seed: 13, extreme: true, cost: 5e13,   total: 1.2e13, quote: `"ראינו אותו אחרי הגשם."` },
    // ---- מדע בדיוני ואבסורד: עוד יותר מאוחר. בלי ציטוטים בינתיים (הסיפור והבדיחות יגיעו אחר כך), עם הילה זוהרת. אושרו בסקיצה ----
    { id: 'fal_frozen',  name: 'פלאפל קפוא',          shape: 'whole',  crust: { ramp: [[40, 90, 130], [90, 160, 200], [170, 220, 240], [235, 248, 255]] }, specks: { c: [255, 255, 255], d: 0.1 }, seed: 21, extreme: true, cost: 2e14, total: 5e13 },
    { id: 'fal_burning', name: 'פלאפל בוער',          shape: 'whole',  crust: { ramp: [[90, 10, 0], [190, 40, 0], [255, 120, 10], [255, 210, 60]] }, burn: 0.35, glow: [255, 140, 20], seed: 22, extreme: true, cost: 1e15, total: 2.5e14 },
    { id: 'fal_gold',    name: 'פלאפל זהב',           shape: 'whole',  crust: { ramp: [[110, 70, 0], [190, 130, 10], [240, 190, 40], [255, 235, 130]] }, seed: 23, extreme: true, cost: 8e15, total: 2e15 },
    { id: 'fal_crystal', name: 'פלאפל קריסטל',        shape: 'bitten', crust: { ramp: [[70, 40, 130], [130, 90, 200], [190, 160, 240], [235, 225, 255]] }, inner: { ramp: [[30, 110, 140], [60, 190, 220], [130, 235, 250], [210, 252, 255]] }, glow: [190, 150, 255], seed: 24, extreme: true, cost: 6e16, total: 1.5e16 },
    { id: 'fal_mech',    name: 'פלאפל מכני',          shape: 'whole',  crust: { ramp: [[40, 44, 52], [90, 96, 108], [150, 156, 168], [205, 210, 220]] }, specks: { c: [50, 54, 62], d: 0.08 }, seed: 25, extreme: true, cost: 5e17, total: 1.2e17 },
    { id: 'fal_radio',   name: 'פלאפל רדיואקטיבי',    shape: 'bitten', crust: { ramp: [[20, 70, 0], [70, 170, 10], [150, 240, 30], [220, 255, 120]] }, inner: { ramp: [[60, 150, 0], [120, 220, 10], [190, 255, 60], [240, 255, 160]] }, glow: [150, 255, 40], seed: 26, extreme: true, cost: 4e18, total: 1e18 },
    { id: 'fal_alien',   name: 'פלאפל חייזר',         shape: 'whole',  crust: { ramp: [[60, 10, 90], [130, 30, 160], [200, 70, 210], [250, 150, 250]] }, warp: 1.6, squash: [0.93, 1], tilt: 10, glow: [120, 255, 220], seed: 27, extreme: true, cost: 3e19, total: 7.5e18 },
    { id: 'fal_anti',    name: 'פלאפל אנטי-חומר',     shape: 'whole',  crust: { ramp: [[10, 0, 20], [25, 5, 45], [50, 15, 90], [90, 40, 150]] }, glow: [200, 120, 255], seed: 28, extreme: true, cost: 2e21, total: 5e20 },
    { id: 'fal_star',    name: 'פלאפל כוכב',          shape: 'whole',  crust: { ramp: [[200, 120, 0], [255, 180, 20], [255, 230, 90], [255, 255, 200]] }, glow: [255, 240, 140], seed: 30, extreme: true, cost: 2e25, total: 5e24 },
    { id: 'fal_hole',    name: 'פלאפל חור שחור',      shape: 'whole',  crust: { ramp: [[0, 0, 0], [6, 6, 12], [28, 28, 44], [185, 190, 215], [255, 255, 255]], l: -0.2 }, ring: { r: 0.62, w: 0.13, amp: 0.45 }, swirl: { arms: 2, tight: 0.55, amp: 0.08 }, warp: 2.0, squash: [0.92, 1], tilt: 12, glow: [225, 232, 255], seed: 29, extreme: true, cost: 2e23, total: 5e22 },
    { id: 'fal_galaxy',  name: 'פלאפל גלקסיה',        shape: 'whole',  crust: { ramp: [[8, 6, 36], [30, 18, 90], [110, 40, 150], [230, 120, 200], [255, 235, 245]], l: -0.12 }, swirl: { arms: 2, tight: 0.45, amp: 0.2 }, ring: { r: 0, w: 0.3, amp: 0.4 }, specks: { c: [245, 240, 225], d: 0.09 }, warp: 0.9, squash: [0.96, 1], tilt: 8, glow: [150, 130, 255], seed: 31, extreme: true, cost: 2e28, total: 5e27 },
    // ---- עוד סוגים (הבדיחות והציטוטים: אצל בני) ----
    { id: 'fal_chickpea', name: 'פלאפל עם גרגירי חומוס', shape: 'whole',  specks: { c: [235, 215, 150], d: 0.12 }, warp: 0.7, seed: 41, cost: 4e4, total: 1e4 },
    { id: 'fal_parsley',  name: 'פלאפל פטרוזיליה',       shape: 'bitten', inner: { ramp: [[20, 70, 10], [50, 130, 25], [110, 190, 50], [190, 235, 110], [225, 250, 170]] }, seed: 42, cost: 2.5e5, total: 6e4 },
    { id: 'fal_garlic',   name: 'פלאפל שום',             shape: 'half',   inner: { ramp: [[170, 160, 110], [215, 205, 150], [240, 232, 185], [252, 248, 220], [255, 255, 240]] }, seed: 43, cost: 1.5e6, total: 4e5 },
    { id: 'fal_cheese',   name: 'פלאפל גבינה',           shape: 'bitten', inner: { ramp: [[170, 110, 0], [225, 160, 10], [250, 205, 50], [255, 235, 120], [255, 250, 190]] }, crust: { l: 0.03 }, seed: 44, cost: 1.2e7, total: 3e6 },
    { id: 'fal_mold',     name: 'פלאפל עם עובש',         shape: 'whole',  crust: { h: 60, s: 0.8 }, burn: 0.4, specks: { c: [90, 170, 150], d: 0.14 }, seed: 54, cost: 6e8, total: 1.5e8 },
    { id: 'fal_choc',     name: 'פלאפל שוקולד',          shape: 'whole',  crust: { ramp: [[20, 8, 2], [60, 30, 12], [105, 60, 28], [160, 105, 60]] }, specks: { c: [245, 225, 190], d: 0.08 }, seed: 45, cost: 4e9, total: 1e9 },
    { id: 'fal_pink',     name: 'פלאפל ורוד',            shape: 'whole',  crust: { ramp: [[120, 30, 70], [200, 80, 130], [245, 150, 185], [255, 215, 230]] }, seed: 46, extreme: true, cost: 3e10, total: 8e9 },
    { id: 'fal_neon',     name: 'פלאפל ניאון',           shape: 'whole',  crust: { ramp: [[0, 70, 90], [0, 170, 200], [60, 240, 255], [200, 255, 255]] }, glow: [0, 255, 230], seed: 47, extreme: true, cost: 4e11, total: 1e11 },
    { id: 'fal_lava',     name: 'פלאפל לבה',             shape: 'whole',  crust: { ramp: [[10, 0, 0], [90, 10, 0], [220, 50, 0], [255, 170, 20], [255, 240, 120]] }, burn: 0.5, warp: 1.2, glow: [255, 90, 0], seed: 48, extreme: true, cost: 3e12, total: 8e11 },
    { id: 'fal_slime',    name: 'פלאפל סליים',           shape: 'bitten', crust: { ramp: [[10, 70, 0], [60, 160, 10], [140, 235, 40], [215, 255, 130]] }, inner: { ramp: [[20, 100, 20], [60, 190, 50], [150, 250, 100], [230, 255, 190]] }, glow: [120, 255, 60], seed: 49, extreme: true, cost: 2e13, total: 5e12 },
    { id: 'fal_silver',   name: 'פלאפל כסף',             shape: 'whole',  crust: { ramp: [[40, 44, 52], [110, 118, 130], [190, 198, 210], [250, 252, 255]] }, seed: 50, extreme: true, cost: 2e15, total: 5e14 },
    { id: 'fal_diamond',  name: 'פלאפל יהלום',           shape: 'bitten', crust: { ramp: [[10, 50, 80], [40, 150, 190], [130, 230, 250], [255, 255, 255]] }, inner: { ramp: [[20, 90, 120], [80, 200, 230], [170, 245, 255], [255, 255, 255]] }, glow: [160, 240, 255], seed: 51, extreme: true, cost: 2e16, total: 5e15 },
    { id: 'fal_shadow',   name: 'פל-אפל',                shape: 'whole',  crust: { ramp: [[0, 0, 0], [14, 14, 20], [34, 34, 48], [70, 70, 96]] }, glow: [100, 100, 140], seed: 52, extreme: true, cost: 1.5e18, total: 4e17 },
    { id: 'fal_ghost',    name: 'פלאפל רפאים',           shape: 'whole',  crust: { ramp: [[150, 160, 190], [200, 208, 230], [235, 240, 252], [255, 255, 255]] }, warp: 1.4, squash: [0.94, 1], glow: [200, 220, 255], seed: 53, extreme: true, cost: 1e20, total: 2.5e19 },
  ].forEach(function (u) {
    UPGRADES.push({
      id: u.id, global: 1.1, pct: 10, name: u.name, cost: u.cost, quote: u.quote,
      falafel: u,                                                  // כל ההגדרות של הציור (ART.tintSprite)
      desc: 'פלאפל מסוג חדש. מגדיל את כל הייצור ב-10 אחוזים, מצטרף לגשם המיוחד שברקע, ולפעמים קופץ מהפלאפל כשלוחצים.',
      unlocked: function (s) { return s.total >= u.cost * UNLOCK_AT; },
    });
  });

  /* ---------- יחידות אוכל נדירות בגשם (לא פלאפל) ----------
     מופיעות בגשם העליון ובקפיצות בלחיצה רק אחרי שקונים את השדרוג שלהן, ובנדירות (w = משקל יחסי, 1 = כמו פלאפל רגיל).
     הציורים נוצרים ב-js/art.js: chipSprite (צ'יפס אחד) ו-pepperSprite (הפלפל הירוק מהציור של "חריף של סבתא", קצת יותר צהוב). */
  const FOODS = [
    { id: 'food_chip',   name: `צ'יפס אחד`,   upgrade: 'fries', w: 0.35 },
    { id: 'food_pepper', name: 'פלפל שיפקה', upgrade: 'harif', w: 0.35 },
    { id: 'food_eggplant', name: 'חציל מטוגן', upgrade: 'salad', w: 0.35 },
  ];

  /* ---------- הישגים ----------
     bake – כמה כדורי פלאפל נאפו בסך הכול. המדרגות מתחלפות: ×100, ×10, ×100, ×10 ...
            (1, 100, 1,000, 100,000, מיליון, 100 מיליון, מיליארד, 100 מיליארד, ...)
     cps  – כמה כדורים בשנייה. המדרגות מתחלפות: ×10, ×100, ×10, ×100 ...
            (1, 10, 1,000, 10,000, מיליון, 10 מיליון, מיליארד, ...)
     כל מספר מוגדר כחזקה של 10 (EXP). השמות והאיקונים לפי הסדר. emoji = איקון זמני. */
  const BAKE_EXP   = [0, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 23, 24, 26, 27, 29, 30, 32, 33];
  const BAKE_NAMES = [`הכדור הראשון`, `מגש מלא`, `הבסטה פתוחה`, `ריח עד הרחוב`, `מיליונר פלאפל`, `כל השכונה אכלה`,
    `מיליארדר שמן`, `אין עיר בלי פלאפל`, `טריליון כדורים`, `מערכת שמש של פלאפל`, `גלקסיית טחינה`, `חור שחור של שמן`,
    `יקום מקביל`, `אף אחד לא סופר יותר`, `החשבונאי התפטר`, `המחשבון קרס`, `מעבר לאותיות`, `זה כבר לא פלאפל, זה פיזיקה`,
    `הפיזיקאים מתקשרים`, `הקיר נשבר`, `חרגנו מהסקאלה`, `אין עוד מה לאפות`, `הפלאפל האחרון`];
  const BAKE_EMOJI = ['🧆', '🍽️', '🏪', '👃', '💰', '🏘️', '🏙️', '🌍', '🌟', '☀️', '🌌', '🕳️', '🌀', '🔢', '📉', '🧮', '🔤', '⚛️', '📞', '🧱', '📏', '🔚', '👑'];
  const CPS_EXP    = [0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28, 30];
  const CPS_NAMES  = [`כדור בשנייה`, `עשרה בשנייה`, `אלף בשנייה`, `הסל לא מספיק`, `מיליון בשנייה`, `השמן בקושי עומד`,
    `מיליארד בשנייה`, `סערת כדורים`, `טריליון בשנייה`, `המלקחיים התפטרו`, `המגש בורח`, `גשם כדורים`, `מפץ פלאפל`,
    `השמן רותח בחלל`, `חור תולעת של חומוס`, `מי מחזיק את זה?`, `כבידה של טחינה`, `אין מקום בשמיים`,
    `הזמן נעצר, הפלאפל לא`, `קצב שאי אפשר למדוד`, `מהירות הפלאפל`];
  const CPS_EMOJI  = ['⏱️', '⚡', '🔥', '🧺', '🚀', '🛢️', '🏭', '🌪️', '🌊', '🥢', '🍱', '🌧️', '💥', '♨️', '🕳️', '🏗️', '🧲', '🌠', '⏳', '📐', '🏎️'];

  const ACHIEVEMENTS = [];
  BAKE_EXP.forEach(function (e, i) { ACHIEVEMENTS.push({ id: 'bake_' + e, kind: 'bake', value: Number('1e' + e), name: BAKE_NAMES[i], emoji: BAKE_EMOJI[i] }); });
  CPS_EXP.forEach(function (e, i) { ACHIEVEMENTS.push({ id: 'cps_' + e, kind: 'cps', value: Number('1e' + e), name: CPS_NAMES[i], emoji: CPS_EMOJI[i] }); });

  /* ---------- הישגי בניינים ----------
     לכל בניין יש הישג בכל פעם שמגיעים לכמות מסוימת ממנו: 1 (הקנייה הראשונה, כלומר פתיחת הבניין), 10, 25, 50, 100, 150, 200, 300, 400.
     בלשונית ההישגים הם מוצגים עם התמונה של הבניין עצמו. בלי כמות מסוימת הם נשארים צללית.
     השמות כרגע זמניים (שם הבניין, וכמות). כדי לתת שם והבדיחה משלך: ACH_BUILDING_NAMES[id של הבניין] = רשימה של 9 שמות, בסדר של BUILDING_COUNTS. */
  const BUILDING_COUNTS = [1, 10, 25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600];       // כמו סולם השדרוגים: הישג על כל דרגה
  const ACH_BUILDING_NAMES = {
    // למשל: tongs: ['מלקחיים ראשונים', ...],
  };
  BUILDINGS.forEach(function (b) {
    BUILDING_COUNTS.forEach(function (n, i) {
      ACHIEVEMENTS.push({
        id: 'bld_' + b.id + '_' + n, kind: 'bld', building: b.id, count: n,
        name: (ACH_BUILDING_NAMES[b.id] && ACH_BUILDING_NAMES[b.id][i]) || (n === 1 ? b.name : b.name + ' ×' + n),
      });
    });
  });

  /* ---------- עוד סוגי הישגים (כמו ב-Cookie Clicker). כל השמות כאן זמניים: הבדיחות אצל בני ----------
     made:  כמה כדורים ייצר בניין מסוים בסך הכול (עם התמונה של הבניין)
     blds:  כמה בניינים יש בסך הכול.   ups: כמה שדרוגים נקנו.   all: כמה יש לפחות מכל בניין.
     gold:  על כמה פלאפלים זהובים לחצת.   click: כמה כדורים הרווחת מקליקים. */
  BUILDINGS.forEach(function (b, i) {
    [9, 15, 21].forEach(function (e, k) {
      ACHIEVEMENTS.push({ id: 'made_' + b.id + '_' + (k + 1), kind: 'made', building: b.id, value: Number('1e' + (e + i)), name: b.name + ': ייצור ' + (k + 1) });
    });
  });
  [50, 100, 250, 500, 1000, 2000, 3500, 5000, 7500, 10000].forEach(function (n) { ACHIEVEMENTS.push({ id: 'blds_' + n, kind: 'blds', count: n, name: 'בניינים: ' + n, emoji: '🏗️' }); });
  [10, 25, 50, 100, 150, 200, 250, 300].forEach(function (n) { ACHIEVEMENTS.push({ id: 'ups_' + n, kind: 'ups', count: n, name: 'שדרוגים: ' + n, emoji: '⬆️' }); });
  [1, 10, 25, 50, 100, 150, 200, 250, 300, 400].forEach(function (n) { ACHIEVEMENTS.push({ id: 'all_' + n, kind: 'all', count: n, name: 'מכל בניין: ' + n, emoji: '🧱' }); });
  [1, 50, 200].forEach(function (n) { ACHIEVEMENTS.push({ id: 'zpop_' + n, kind: 'zpop', count: n, name: 'זומבים: ' + n, emoji: '🧟' }); });
  [1, 7, 27, 77, 777, 7777].forEach(function (n) { ACHIEVEMENTS.push({ id: 'gold_' + n, kind: 'gold', count: n, name: 'פלאפל זהוב: ' + n, emoji: '🌟' }); });
  [3, 5, 7, 9, 11, 13, 15, 17].forEach(function (e) { ACHIEVEMENTS.push({ id: 'click_' + e, kind: 'click', value: Number('1e' + e), name: 'קליקים: 1e' + e, emoji: '👆' }); });

  /* האם הישג מתקיים. st = { owned, total, cps, made, bought, goldClicks, clickMade } (המשחק והסימולטור משתמשים באותה פונקציה). */
  function achMet(a, st) {
    switch (a.kind) {
      case 'bld':   return (st.owned[a.building] || 0) >= a.count;
      case 'bake':  return st.total >= a.value;
      case 'cps':   return st.cps >= a.value;
      case 'made':  return ((st.made && st.made[a.building]) || 0) >= a.value;
      case 'blds':  { let t = 0; BUILDINGS.forEach(function (b) { t += st.owned[b.id] || 0; }); return t >= a.count; }
      case 'ups':   return Object.keys(st.bought).length >= a.count;
      case 'all':   return BUILDINGS.every(function (b) { return (st.owned[b.id] || 0) >= a.count; });
      case 'gold':  return (st.goldClicks || 0) >= a.count;
      case 'zpop':  return (st.zpops || 0) >= a.count;
      case 'click': return (st.clickMade || 0) >= a.value;
    }
    return false;                                                                    // secret: נפתח באירוע (unlockAch)
  }

  /* ---------- טחינה וחתולי רחוב (במקום החלב והחתלתולים של Cookie Clicker) ----------
     כל הישג מעלה את הטחינה. הטחינה לבדה לא עושה כלום. חתולי רחוב (שדרוגים שקונים) הופכים אותה לייצור: כל אחד מכפיל את כל הייצור
     לפי רמת הטחינה, וכל הישג נוסף שווה עוד קצת. נפתחים אחרי מספר הישגים, והמחירים והמקדמים הם אלה של הקיטנים ב-Cookie Clicker.
     השמות זמניים. */
  const MILK_PER_ACH = 0.04;
  const CATS = [
    { n: 13, f: 0.1, cost: 9e6 }, { n: 25, f: 0.125, cost: 9e9 }, { n: 50, f: 0.15, cost: 9e13 }, { n: 75, f: 0.175, cost: 9e16 },
    { n: 100, f: 0.2, cost: 9e20 }, { n: 125, f: 0.2, cost: 9e23 }, { n: 150, f: 0.2, cost: 9e26 }, { n: 175, f: 0.2, cost: 9e29 },
    { n: 200, f: 0.2, cost: 9e32 }, { n: 225, f: 0.175, cost: 9e35 }, { n: 250, f: 0.15, cost: 9e38 }, { n: 275, f: 0.125, cost: 9e41 },
    { n: 300, f: 0.115, cost: 9e44 }, { n: 325, f: 0.11, cost: 9e47 }, { n: 350, f: 0.105, cost: 9e50 },
  ];
  CATS.forEach(function (c, i) {
    UPGRADES.push({
      id: 'cat_' + (i + 1), cat: c.f, emoji: '🐈', catN: i + 1, name: i < 3 ? ['חתול אפור', 'חתול כתום', 'חתול שחור'][i] : 'חתול מ' + MATERIAL_NAMES[i - 3], cost: c.cost,
      desc: 'חתולי הרחוב מכפילים את כל הייצור לפי רמת הטחינה. הטחינה עולה עם כל הישג.',
      unlocked: function (s) { return Object.keys(s.ach || {}).length >= c.n; },
    });
  });

  /* ---------- שדרוגי המזל (Lucky day, Serendipity, Get lucky ב-Cookie Clicker): נפתחים אחרי 7, 27 ו-77 לחיצות על פלאפל זהוב (בכל הזמן).
     הראשונים מכפילים את התדירות ואת משך ההישארות על המסך, והשלישי מכפיל את משך ההשפעות. שמות זמניים. */
  [
    { id: 'luck_1', name: 'יום מזל', n: 7, cost: 7.77778e8, gold: { freq: 0.5, life: 2 }, desc: 'פלאפלים זהובים מופיעים פי 2 יותר ונשארים פי 2 זמן על המסך.' },
    { id: 'luck_2', name: 'מזל גדול', n: 27, cost: 7.77778e10, gold: { freq: 0.5, life: 2 }, desc: 'שוב: פי 2 יותר תכופים ופי 2 זמן על המסך.' },
    { id: 'luck_3', name: 'מזל מחזיק', n: 77, cost: 7.77778e13, gold: { len: 2 }, desc: 'ההשפעות של פלאפל זהוב נמשכות פי 2 זמן.' },
  ].forEach(function (u) {
    UPGRADES.push({ id: u.id, gold: u.gold, emoji: '🍀', name: u.name, desc: u.desc, cost: u.cost, unlocked: function (s) { return (s.goldClicks || 0) >= u.n; } });
  });

  /* ---------- האירוע: הפלאפל המורעל (כמו ה-Grandmapocalypse ב-Cookie Clicker: One mind, Communal brainsweep, Elder Pact) ----------
     שלושה שדרוגים בשרשרת, אחרי שנאפה מספיק (at). הראשון שואל "בטוח?" ומתחיל את האירוע. כל שלב: יותר פלאפלים זהובים הם גורל מר (0%, 33%, 66%, 100%),
     זומבים מופיעים ואוכלים חלק מהייצור (ומחזירים יותר מזה אם מפוצצים אותם), החדשות מוזרות יותר, ויש בונוס ייצור גדול (global).
     אחרי השלב השלישי אפשר להרגיע את האירוע בכסף (Elder Pledge) או לעצור אותו לתמיד במחיר של קצת ייצור (Elder Covenant), בפיצוציה.
     המחירים הם המחירים של Cookie Clicker. הטקסטים והשמות זמניים (הבדיחות אצל בני). האירוע חוזר בכל לידה מחדש. */
  const EVENT_UPS = [
    { stage: 1, id: 'ev_1', name: 'הפלאפל המורעל', cost: 1.6e16, at: 1e15, global: 1.5, emoji: '☠️', desc: '(זמני) פלאפל ישן שנשכח בפינה כמה שנים.', warn: 'מישהו כבר אכל מזה בעבר. אתה בטוח שאתה רוצה לבשל עם זה? אי אפשר לחזור אחורה, והדברים יתחילו להשתנות.' },
    { stage: 2, id: 'ev_2', name: 'המטבח נרקב', cost: 6.4e16, at: 5e15, global: 2, emoji: '☠️', desc: '(זמני) הריח כבר לא הולך.', warn: 'זה כבר לא רק פלאפל. אתה בטוח?' },
    { stage: 3, id: 'ev_3', name: 'כולם מגיעים', cost: 2.56e17, at: 2e16, global: 3, emoji: '☠️', desc: '(זמני) אין דרך חזרה, חוץ מלהרגיע אותם בכסף.', warn: 'זה השלב האחרון. מכאן כל פלאפל זהוב הוא גורל מר, והם בכל מקום. בטוח?' },
  ];
  EVENT_UPS.forEach(function (u) {
    UPGRADES.push({ id: u.id, ev: u.stage, global: u.global, emoji: u.emoji, name: u.name, desc: u.desc, warn: u.warn, cost: u.cost,
      unlocked: function (s) { return s.total >= u.at && (u.stage === 1 || !!(s.bought && s.bought['ev_' + (u.stage - 1)])); } });
  });
  // שורות החדשות לפי שלב האירוע (זמניות)
  const EV_TICKER = {
    1: ['משהו בפלאפל לא בסדר. כולם מעמידים פנים שזה רגיל.', 'לקוחות מתלוננים על טעם מוזר, ומבקשים עוד.', 'הבסטה ריחנית היום. הריח לא נעים, אבל הוא מושך.'],
    2: ['מאור לא נראה טוב. מאור לא עונה כשקוראים לו.', 'שמעו רעשים מהמטבח בלילה. אף אחד לא בדק.', 'הלקוחות מגיעים בשקט, אוכלים בשקט, והולכים בשקט.'],
    3: ['הם בחוץ. כולם בחוץ.', 'העיר ריקה, חוץ מהם.', 'אל תפתח את הדלת. תמשיך לטגן.'],
  };

  /* ---------- התחפושות של מאור (כמו סוגי הסבתות ב-Cookie Clicker) ----------
     לכל בניין שבא אחרי מאור יש תחפושת אחת של מאור, והיא קשורה לבניין הזה. זה שדרוג רגיל (בפלאפלים, בשורת השדרוגים), בדיוק כמו סוג סבתא:
     נפתח כשיש 15 מהבניין הקשור ומאור אחד לפחות, ועולה פי 50 ממחיר הבסיס של הבניין. המראה של מאור בשורה צריך להשתנות לפי מה שקנית (ציור: אחרי אישור סקיצה).
     האפקט: מאור מייצר כפול, והבניין הקשור מקבל אחוז ייצור על כל N מאורים (N עולה בבניינים היקרים, כמו בסבתות).
     (קודם חשבנו לקנות אותן בפלאפל זהב. ויתרנו: זה נשאר לדום, אם בכלל. התחפושות מתאפסות בכל לידה מחדש וחוזרות מהר.)
     השמות והתיאורים זמניים (הבדיחות אצל בני). */
  const MAOR = 'kid';
  const SKINS = [];
  (function () {
    const m = BUILDINGS.map(function (x) { return x.id; }).indexOf(MAOR);
    BUILDINGS.forEach(function (b, i) {
      if (i <= m) return;
      const per = i - m;
      SKINS.push({
        id: 'skin_' + b.id, building: b.id, per: per, emoji: '🧥', name: 'מאור: ' + b.name,
        desc: 'מאור בתחפושת שקשורה ל"' + b.name + '". מאור מייצר כפול, וכל ' + (per === 1 ? 'מאור' : per + ' מאורים') + ' מוסיפים אחוז ייצור ל"' + b.name + '".',
        need: 15,
        unlocked: function (s) { return (s.owned[b.id] || 0) >= 15 && (s.owned[MAOR] || 0) >= 1; },
      });
    });
  })();
  SKINS.forEach(function (sk) {                                                      // כל תחפושת היא גם שדרוג רגיל (id זהה), שקונים בפלאפלים
    UPGRADES.push({ id: sk.id, skin: sk.building, emoji: sk.emoji, name: sk.name, desc: sk.desc, cost: 50 * BUILDINGS.filter(function (x) { return x.id === sk.building; })[0].base, unlocked: sk.unlocked });
  });

  /* ---------- לידה מחדש עם מתנה (כמו ה-Ascension ב-Cookie Clicker) ----------
     הדרגה נקבעת לפי כל הכדורים שנאפו בכל הסיבובים (שורש שלישי, כמו שם): prestigeLevel. כל דרגה מזרזת הכול באחוז קבוע (HEAVEN_PCT), תמיד, בלי לחשוב.
     בנוסף, דרגות חדשות הן מטבע לקניית מתנות בעץ (HEAVEN). הכפתור מופיע רק כשיש מה להרוויח (REBIRTH_MIN דרגות חדשות לפחות), כלומר כשההתקדמות כבר מאטה.
     node: id, שם, תיאור, עלות בדרגות פנויות, needs (מתנה שצריך קודם), fx (מה היא עושה, ראו heavenFx). הכול זמני, השמות אצל בני. */
  /* REBIRTH_WORTH: הכפתור זוהר (כדאי) כשהדרגות החדשות הן לפחות חלק כזה מהדרגה שיש לך. לפני כן אפשר להיוולד, אבל כמעט לא מרוויחים. */
  const PRESTIGE_BASE = 1e12, REBIRTH_MIN = 300, REBIRTH_WORTH = 0.25, HEAVEN_PCT = 0.01;
  function prestigeLevel(allTime) { return Math.max(0, Math.floor(Math.cbrt(allTime / PRESTIGE_BASE))); }
  const HEAVEN = [
    { id: 'h_start1', branch: 'התחלה', name: 'ערכת פתיחה', desc: 'כל סיבוב מתחיל עם כמה כפות.', cost: 10, fx: { start: { scoop: 10 } } },
    { id: 'h_start2', branch: 'התחלה', name: 'מטבח לפתיחה', desc: 'וגם עם כמה מלקחיים.', cost: 100, needs: 'h_start1', fx: { start: { tongs: 5 } } },
    { id: 'h_off1', branch: 'ברקע', name: 'עובדים בלילה', desc: 'הבסטה מייצרת יותר כשהמשחק סגור.', cost: 50, fx: { offRate: 0.10 } },
    { id: 'h_off2', branch: 'ברקע', name: 'משמרת כפולה', desc: 'ועוד יותר.', cost: 500, needs: 'h_off1', fx: { offRate: 0.10 } },
    { id: 'h_off3', branch: 'ברקע', name: 'לא סוגרים', desc: 'ועוד יותר.', cost: 5000, needs: 'h_off2', fx: { offRate: 0.10 } },
    { id: 'h_len1', branch: 'ברקע', name: 'ישנים בבסטה', desc: 'המשחק מייצר זמן ארוך יותר כשהוא סגור.', cost: 100, needs: 'h_off1', fx: { offCap: 2 } },
    { id: 'h_len2', branch: 'ברקע', name: 'חופשה', desc: 'עוד יותר זמן.', cost: 1000, needs: 'h_len1', fx: { offCap: 2 } },
    { id: 'h_len3', branch: 'ברקע', name: 'פורשים מהעבודה', desc: 'עוד יותר זמן.', cost: 10000, needs: 'h_len2', fx: { offCap: 2 } },
    { id: 'h_luck1', branch: 'מזל', name: 'מזל', desc: 'פלאפל זהוב מופיע קצת יותר.', cost: 30, fx: { goldFreq: 0.95 } },
    { id: 'h_luck2', branch: 'מזל', name: 'מזל מחזיק', desc: 'ההשפעות של פלאפל זהוב נמשכות יותר.', cost: 300, needs: 'h_luck1', fx: { goldLen: 1.1 } },
    { id: 'h_luck3', branch: 'מזל', name: 'מזל גדול', desc: 'גם יותר, וגם ארוך יותר.', cost: 3000, needs: 'h_luck2', fx: { goldFreq: 0.95, goldLen: 1.05 } },
    { id: 'h_disc1', branch: 'הנחות', name: 'הנחה לקבועים', desc: 'בניינים זולים קצת יותר.', cost: 150, fx: { discount: 0.99 } },
    { id: 'h_disc2', branch: 'הנחות', name: 'הנחה גדולה', desc: 'בניינים זולים עוד קצת.', cost: 1500, needs: 'h_disc1', fx: { discount: 0.98 } },
    { id: 'h_tier1', branch: 'שדרוגים חזקים', name: 'שדרוגים חזקים', desc: 'כל שדרוג בניין מכפיל קצת יותר מפעמיים.', cost: 200, fx: { tier: 0.1 } },
    { id: 'h_tier2', branch: 'שדרוגים חזקים', name: 'שדרוגים חזקים 2', desc: 'עוד קצת.', cost: 2000, needs: 'h_tier1', fx: { tier: 0.1 } },
    { id: 'h_tier3', branch: 'שדרוגים חזקים', name: 'שדרוגים חזקים 3', desc: 'עוד קצת.', cost: 20000, needs: 'h_tier2', fx: { tier: 0.1 } },
    { id: 'h_tier4', branch: 'שדרוגים חזקים', name: 'שדרוגים חזקים 4', desc: 'עוד קצת.', cost: 200000, needs: 'h_tier3', fx: { tier: 0.1 } },
    { id: 'h_cat1', branch: 'חתולים', name: 'חתולים שמנים', desc: 'חתולי הרחוב שווים יותר.', cost: 500, fx: { catPower: 1.05 } },
    { id: 'h_cat2', branch: 'חתולים', name: 'חתולים שמנים 2', desc: 'עוד קצת.', cost: 5000, needs: 'h_cat1', fx: { catPower: 1.05 } },
    { id: 'h_click1', branch: 'ידיים', name: 'כפפות', desc: 'הקליקים חזקים יותר.', cost: 80, fx: { clickMult: 1.1 } },
    { id: 'h_slot1', branch: 'שמירה', name: 'מגירה', desc: 'שדרוג אחד לבחירתך נשאר גם אחרי לידה מחדש.', cost: 100, fx: { slots: 1 } },
    { id: 'h_slot2', branch: 'שמירה', name: 'עוד מגירה', desc: 'עוד שדרוג שנשאר.', cost: 20000, needs: 'h_slot1', fx: { slots: 1 } },
    { id: 'h_slot3', branch: 'שמירה', name: 'ארון', desc: 'ועוד אחד.', cost: 3000000, needs: 'h_slot2', fx: { slots: 1 } },
  ];
  /* מה כל המתנות שנקנו עושות ביחד. tree = מפה של id של מתנות שנקנו. offRate/offCap: ייצור כשהמשחק סגור (נפתח באיפוס הראשון, בהתחלה קטן וקצר: 5% מהייצור, עד שעה) */
  function heavenFx(tree) {
    const fx = { tier: 0, goldFreq: 1, goldLen: 1, discount: 1, clickMult: 1, catPower: 1, offRate: 0.05, offCap: 3600, start: {}, slots: 0 };
    HEAVEN.forEach(function (n) {
      if (!tree || !tree[n.id]) return;
      const e = n.fx;
      if (e.tier) fx.tier += e.tier;
      if (e.goldFreq) fx.goldFreq *= e.goldFreq;
      if (e.goldLen) fx.goldLen *= e.goldLen;
      if (e.discount) fx.discount *= e.discount;
      if (e.clickMult) fx.clickMult *= e.clickMult;
      if (e.catPower) fx.catPower *= e.catPower;
      if (e.offRate) fx.offRate += e.offRate;
      if (e.offCap) fx.offCap *= e.offCap;
      if (e.slots) fx.slots += e.slots;
      if (e.start) Object.keys(e.start).forEach(function (k) { fx.start[k] = Math.max(fx.start[k] || 0, e.start[k]); });
    });
    return fx;
  }

  /* ---------- הישגים סודיים ("מיסטר X") ----------
     נפתחים באירוע ולא לפי מספר (game.js, unlockAch(id)). כל הישג שלא נפתח (גם הרגילים) מסומן בסימן שאלה, ובטולטיפ השם והתנאי מוסתרים.
     להוסיף עוד: שורה כאן, וקריאה ל-unlockAch('המזהה') ברגע הנכון. השמות זמניים: הבדיחות אצל בני. */
  const SECRET_ACH = [
    { id: 'x_rename', name: 'שם חדש', emoji: '✏️', desc: 'שינית את שם הבסטה בפעם הראשונה' },
    { id: 'x_benny',  name: 'תן לו לנשום', emoji: '👆', desc: 'לחצת על בנימין הרבה פעמים בשנייה' },
    // השמות והתיאורים הבאים זמניים (הבדיחות אצל בני). כל אחד נפתח באירוע, ראו unlockAch ב-game.js
    { id: 'x_insp_win',  name: 'עבר את הביקורת', emoji: '📋', desc: 'עברת ביקורת של משרד הבריאות' },
    { id: 'x_insp_lose', name: 'נכשל בביקורת',   emoji: '🚫', desc: 'נכשלת בביקורת של משרד הבריאות' },
    { id: 'x_tax',       name: 'הפקיד הגיע',     emoji: '🧾', desc: 'שילמת מס הכנסה בפעם הראשונה' },
    { id: 'x_prot_safe', name: 'השוטגאן עבד',    emoji: '🔫', desc: 'סילקת פרוטקשן עם שוטגאן' },
    { id: 'x_prot_paid', name: 'שילמת פרוטקשן',  emoji: '💸', desc: 'שילמת פרוטקשן' },
    { id: 'x_radio',     name: 'מוזיקה בבסטה',   emoji: '📻', desc: 'קנית רדיו' },
    { id: 'x_gloves',    name: 'כפפות סטריליות', emoji: '🧤', desc: 'קנית כפפות לטקס' },
    { id: 'x_shotgun',   name: 'מצוידים',        emoji: '🔫', desc: 'קנית שוטגאן' },
    { id: 'x_spell',     name: 'הכישוף הראשון',  emoji: '✨', desc: 'הטלת כישוף בפעם הראשונה' },
    { id: 'x_ev1',       name: 'אכלת את זה',     emoji: '☠️', desc: 'התחלת את האירוע' },
    { id: 'x_ev2',       name: 'זה מחמיר',       emoji: '☠️', desc: 'האירוע הגיע לשלב השני' },
    { id: 'x_ev3',       name: 'אין דרך חזרה',   emoji: '☠️', desc: 'האירוע הגיע לשלב האחרון' },
    { id: 'x_calm',      name: 'שקט לרגע',       emoji: '🕊️', desc: 'הרגעת את האירוע בפעם הראשונה' },
    { id: 'x_cov',       name: 'שלום לתמיד',     emoji: '📜', desc: 'עצרת את האירוע לתמיד' },
  ];
  SECRET_ACH.forEach(function (a) { ACHIEVEMENTS.push({ id: a.id, kind: 'secret', name: a.name, emoji: a.emoji, desc: a.desc }); });

  /* ---------- הודעות ברקע (השורה שמתחלפת למעלה) ----------
     אפשר מחרוזת רגילה, או { t: 'טקסט', when: (s, info) => boolean }  */
  const own = function (id, n) { return function (s) { return (s.owned[id] || 0) >= (n || 1); }; };
  const fcount = function (s) { return Object.keys(s.bought).filter(function (k) { return k.indexOf('fal_') === 0; }).length; };   // כמה סוגי פלאפל נקנו
  const TICKER = [
    `הבסטה פתוחה. פלאפל טרי, חם, ולפעמים אפילו מטוגן היום.`,
    `לקוח שאל אם יש עמבה. לקוח שני שאל אם יש עוד עמבה.`,
    `סקר: 100% מהישראלים בטוחים שהפלאפל של השכונה שלהם הכי טוב. 0% הצליחו להוכיח.`,
    `זבוב נחת על הפלאפל. הזבוב ביקש תוספת.`,
    `מישהו ביקש פלאפל בלי חריף. הבעלים עדיין מנסה להבין מה זה אומר.`,
    `מחקר חדש: פלאפל הוא ארוחה מושלמת, אם לא סופרים את כל השאר.`,
    `מכתב למערכת: "למה כדורי הפלאפל לא לגמרי עגולים?" תשובה: "כי כן."`,
    `הבעלים: "השמן? בדיוק כמו ביום הפתיחה." השמן: "..."`,
    `טיפ: הקליק הוא העובד הכי טוב שלך. הוא לא מבקש העלאה.`,
    `הפיתה נקרעה. כולם הניחו שזה בגלל העמבה.`,
    `ילד צעק "אמא, אני רוצה פלאפל!". ארבעה פלאפלים אחר כך, הוא כבר לא רוצה.`,
    `צלחת הסלט נשארת בחוץ מאז 2017. אף אחד לא מעז לגעת בה.`,
    `נשמע מישהו אומר "עוד אחד ואני הולך". זה היה לפני שלוש שעות.`,
    `טחינה על המרפק היא סימן שהארוחה הצליחה.`,
    `הוכח מדעית: ריח של שמן מטוגן מושך אנשים ממרחק של שלושה רחובות, ומרחיק אותם ממרחק של שניים.`,
    { t: `יאללה, תלחץ על הפלאפל. הוא לא יקפוץ לבד.`,                                    when: function (s) { return s.clicks === 0; } },
    { t: `המלקחיים נראים מרוצים. כמה שמלקחיים יכולים.`,                                 when: own('tongs') },
    { t: `מאור, הבן של בנימין, שאל אם מותר לו לצאת. התשובה: "אחרי עוד אחד."`,           when: own('kid') },
    { t: `מישהו הזמין צ'יפס. הצ'יפסר ענה: "פלאפל."`,                                    when: own('chipser') },
    { t: `סניף זכיין חדש נפתח ליד הבסטה. הבעלים מתעקש שזה אותו פלאפל.`,              when: own('fryer') },
    { t: `הבנק פתח סניף חדש. הפלאפל התרוקן ואז התמלא. אף אחד לא שאל.`,        when: own('tray') },
    { t: `גלגל השווארמה מסתובב ומסתכל על הפלאפל. הוא לא אומר כלום, אבל אתה מרגיש.`,    when: own('shawarma') },
    { t: `המלקחיים שאלו אם הם עדיין נחוצים. עמדת התפילין לא ענתה.`,                           when: own('former') },
    { t: `שליח הקורקינט נעלם עם שלוש הזמנות. בטח עוד רגע הוא חוזר.`,                     when: own('ebike') },
    { t: `המפעל עובד בשלוש משמרות. הפלאפל עובד בארבע.`,                                 when: own('factory') },
    { t: `סניף חדש נפתח בעיר שלא ביקשה. הוא כבר מלא.`,                                  when: own('chain') },
    { t: `הספינה יצאה. בנמל הבא שאלו: "יש עמבה?"`,                                      when: own('ship') },
    { t: `דרך הפורטל רואים עולם שבו אף אחד לא שמע על קלוריות.`,                         when: own('portal') },
    { t: `מכונת הזמן חזרה ל-1998. פיתה עלתה שמונה שקל. הנוסע בכה.`,                     when: own('time') },
    { t: `קולה זירו וצלחת פלאפל. הבריאות שלך מתרגשת.`,                                  when: function (s) { return s.bought.zero; } },
    { t: `הרחוב כולו מריח כמו שמן. השכנים מקווים שזה זמני.`,                            when: function (s, i) { return i.cps >= 100; } },
    { t: `מיליון כדורים! השמן עדיין לא הוחלף.`,                                         when: function (s) { return s.total >= 1e6; } },
    { t: `הפלאפל הצהוב מתעקש שהוא "רגיל". אף אחד לא מתווכח איתו.`,                      when: function (s) { return s.bought.fal_yellow; } },
    { t: `יורד גשם. של פלאפל. בכל הצבעים, ואף אחד כבר לא זוכר מה הזמין.`,               when: function (s) { return fcount(s) >= 4; } },
    { t: `שכן שאל מאיפה כל הפלאפלים הכתומים. הבעלים: "בטטה". השכן: "אה."`,             when: function (s) { return s.bought.fal_orange; } },
  ];

  /* ---------- מס הכנסה: הטקסטים (הפקיד לוקח בין 10% ל-50% מהכדורים שבבסטה) ----------
     ticker – השורה בחדשות הבסטה. vendor – מה בנימין אומר. popup – המשפט שבחלון הקופץ.   */
  const TAX_LINES = {
    ticker: [
      `פקיד מס הכנסה נכנס לבסטה. הוא לא הזמין כלום, הוא רק מסתכל על הקופה.`,
      `מס הכנסה בדלת. מישהו הסתיר את הקבלות. הקבלות היו מוסתרות כבר ממילא.`,
      `"סתם בדיקה שגרתית", אמר הפקיד, והלך עם חצי מהקופה.`,
    ],
    vendor: ['מס הכנסה?! אני לא אמרתי כלום!', 'תגיד לו שאני לא פה.', 'אמרו לי שזה לא יקרה השנה.', 'מאור! תחביא את הקופה!'],
    popup: ['"קבלה? אין קבלה? אז זה בחשבון שלך."', '"זו לא גזילה, זו תרומה לאומית."', '"תודה על שיתוף הפעולה. לא שאלתי."', '"נתראה בשנה הבאה. או בשבוע הבא."'],
  };

  /* ---------- מכירת בניינים: מה בעל הבסטה אומר ----------
     המפתח הוא ה-id של הבניין (tongs, kid, chipser...). המפתח _ הוא משפטים כלליים, שמתווספים לכל בניין.
     כל מכירה בוחרת משפט אקראי מהרשימה של הבניין ומהכלליים. אפשר להוסיף כאן בדיחות בלי לגעת בקוד.  */
  const SELL_LINES = {
    _: ['מוכרים? בסדר. אני רושם הפסד.', 'היום קונים, מחר מוכרים. ככה זה בעסקים.', 'מי צריך את זה בכלל?', 'הוא יסתדר. כנראה.'],
    kid: ['מאור! אני צוחק, תחזור!', 'מכרת את הבן? גם אני חשבתי על זה.'],
    tongs: ['נעבוד עם הידיים. לא, לא אמרתי כלום על תקנות.'],
    shawarma: ['הגלגל התחיל להסתובב לכיוון הדלת.'],
    ebike: ['לפחות עכשיו לא יהיו עוד משלוחים "בדרך".'],
  };

  /* ---------- משפטים של בעל הבסטה (לחיצה עליו) ---------- */
  const VENDOR_LINES = [
    'מה אתה מסתכל?',
    'לא, אין עמבה.',
    'אנחנו סגורים. כבר שעה.',
    'תן כסף ותשתוק.',
    'זה חם. לא, אל תיגע.',
    'אל תתקרב, אני מזיע.',
    'הפלאפל לא יטגן את עצמו. טוב, אולי כן.',
    'יש סלט. אל תשאל כמה זמן.',
    'שלום, אחי. מה אתה רוצה?',
    'כאן בנימין ובניו. מה אתה רוצה?',
    'מאור! עוד כדורים!',
  ];

  /* ---------- הפיצוציה ממול ----------
     קניות חד פעמיות שנשארות לכל המשחק. האימוג'י זמני עד שתאושר גרפיקה.
     שוטגאן: מגן מפני הפרוטקשן (אחרת הפרוטקשן לוקח 50%). רדיו: מושך לקוחות (+5% ייצור) ומנגן שירים. */
  const SHOP = [      // הסדר והמחירים: הרדיו הראשון (הכי זול והכי נחמד), אחריו כפפות, ובסוף השוטגאן (הכי קיצוני)
    { id: 'tipjar', emoji: '🫙', name: 'צנצנת טיפים', cost: 5e6, desc: 'צנצנת על הדלפק. מדי פעם לקוח משאיר טיפ. על הפתק שבצנצנת כתוב משהו אחר בכל רענון.' },
    { id: 'radio',   emoji: '📻', name: 'רדיו',   cost: 1e7, desc: 'מנגן שירים ומושך לקוחות: +5% לייצור, כל הזמן.' },
    { id: 'gloves',  emoji: '🧤', name: 'כפפות לטקס סטריליות', cost: 2e7, desc: 'כפפות שנשארות סטריליות. כשמשרד הבריאות מגיע, האירוע עדיין קורה, אבל אפשר להראות למפקח את הכפפות ולוותר על הביקורת בלי קנס. אבל גם בלי פרס.' },
    { id: 'shotgun', emoji: '🔫', name: 'שוטגאן', cost: 5e7, desc: 'ההגנה היחידה מפני הפרוטקשן. כשהם באים, הם הולכים בידיים ריקות.' },
  ];
  /* הפתק שמבצבץ מצנצנת הטיפים: נבחר פעם אחת בכל רענון (לא מתחלף תוך כדי משחק). השורות הן זמניות, בני כותב את הבדיחות. כותבים קצר, שייכנס על פתק קטן. */
  const TIPJAR_NOTES = [
    'טיפים: כי גם שמן עולה כסף.',
    'תן טיפ. הפלאפל יזכור.',
    'אל תשאל לאן הטיפים הולכים.',
    'טיפ של חמישה שקלים = חיוך של בנימין.',
  ];
  /* שירי הרדיו: רשימת נתיבים לקבצי שמע, למשל { name: 'שם השיר', src: 'assets/songs/shir1.mp3' }. מוסיפים כאן והרדיו מנגן אותם. */
  const RADIO_SONGS = [
    // { name: 'שיר ראשון', src: 'assets/songs/song1.mp3' },
  ];

  /* ---------- בורסת הפלאפל (בנק) ----------
     מניה לכל בניין שנפתח (יש לך לפחות אחד ממנו). rest = מחיר ממוצע (ב"דולרים", כל דולר שווה דקת ייצור). humor: שורה שמופיעה בטולטיפ. */
  const STOCKS = [      // sym: סימול (כמו ב-Cookie Clicker). info: שורת מידע בטולטיפ (זמנית, הבדיחות של בני)
    { b: 'scoop',    sym: 'HMS', name: 'גרגירי חומוס', rest: 14, info: 'הבסיס של הכול. יציב, משעמם, אמין.' },
    { b: 'tongs',    sym: 'SSM', name: 'סומסום',        rest: 22, info: 'קטן, אבל נמצא בכל מקום.' },
    { b: 'kid',      sym: 'TCH', name: 'טחינה',         rest: 31, info: 'המחיר שלה תלוי במצב הרוח של מאור.' },
    { b: 'chipser',  sym: 'FRS', name: `צ'יפס`,         rest: 18, info: 'מניה שכולם קונים ואף אחד לא מודה.' },
    { b: 'fryer',    sym: 'OIL', name: 'שמן מנועים',    rest: 44, info: 'מחירו עולה כשהמחיר של הדלק עולה.' },
    { b: 'tray',     sym: 'PTA', name: 'פיתות',         rest: 27, info: 'מתנפחת ומתכווצת.' },
    { b: 'shawarma', sym: 'SHW', name: 'שווארמה',       rest: 58, info: 'מסתובבת לאט, אבל משתלמת.' },
    { b: 'former',   sym: 'AMB', name: 'עמבה',          rest: 36, info: 'חריפה ותנודתית.' },
    { b: 'ebike',    sym: 'KSB', name: 'כוסברה',        rest: 21, info: 'אוהבים אותה או שונאים אותה, ובבורסה שונאים.' },
    { b: 'factory',  sym: 'PKL', name: 'חמוצים',        rest: 49, info: 'חמוצה, ומתיישנת טוב.' },
    { b: 'chain',    sym: 'SLD', name: 'סלט ישראלי',    rest: 33, info: 'חתוך דק, מתנדנד חזק.' },
    { b: 'ship',     sym: 'PRS', name: 'פטרוזיליה',     rest: 25, info: 'מקשטת את הצלחת ואת התיק.' },
    { b: 'portal',   sym: 'LMN', name: 'לימון',         rest: 41, info: 'חמוץ-מתוק, כמו התשואה.' },
    { b: 'time',     sym: 'GRL', name: 'שום',           rest: 70, info: 'רחוק מלהיות ריחני בלבד.' },
  ];

  /* ---------- ספר הכישופים (עמדת תפילין, כמו מגדל הקוסמים ב-Cookie Clicker) ----------
     עלות כישוף = max(min, מקסימום_קסם × pct). המקסימום תלוי בכמות העמדות וברמה (S.gl.former). מילוי מלא: פלאפל זהב אחד.
     הטקסטים והאימוג'ים זמניים (גרפיקה: רק אחרי אישור). הלוגיקה של כל כישוף ב-game.js (SPELL_RUN). */
  const SPELLS = [      // desc: האפקט (ירוק בטולטיפ). bf: מה קורה בכישלון (אדום). min/pct: עלות. לכל כישוף 15% כישלון, ל"יד הגורל" גם 15% נוספים לכל פלאפל זהוב שעל המסך
    { id: 'conjure', emoji: '🧆', name: 'קסם הפלאפל',     min: 2,  pct: 0.40, desc: 'מוסיף כדורים: 15% ממה שיש לך, עד 30 דקות ייצור (ועוד 13).',                   bf: 'מאבד כדורים: 15% ממה שיש לך, עד 15 דקות ייצור.' },
    { id: 'hand',    emoji: '✋', name: 'יד הגורל',        min: 10, pct: 0.60, desc: 'מזמן פלאפל זהוב. כל פלאפל זהוב שכבר על המסך מוסיף 15% לסיכוי להיכשל.',        bf: 'מזמן פלאפל זהוב של גורל מר.' },
    { id: 'stretch', emoji: '⏳', name: 'מתיחת זמן',      min: 5,  pct: 0.20, desc: 'מאריך כל בונוס פעיל ב-10% מהזמן המקורי שלו, ומקצר גורלות מרים.',              bf: 'מקצר בונוסים פעילים ב-10%, ומאריך גורלות מרים.' },
    { id: 'haggle',  emoji: '🤝', name: 'קסם הרוכל',      min: 4,  pct: 0.10, desc: 'מחירי כל הבניינים נמוכים ב-2% למשך דקה.',                                       bf: 'מחירי כל הבניינים גבוהים ב-2% למשך שעה.' },
    { id: 'edifice', emoji: '🏗️', name: 'בנייה ספונטנית', min: 20, pct: 0.75, desc: 'נותן יחידה אחת בחינם מבניין אקראי שיש לך.',                                   bf: 'מוחק יחידה אחת מבניין אקראי שיש לך.' },
  ];

  return { TIPJAR_NOTES: TIPJAR_NOTES, EV_TICKER: EV_TICKER, PRESTIGE_BASE: PRESTIGE_BASE, REBIRTH_MIN: REBIRTH_MIN, REBIRTH_WORTH: REBIRTH_WORTH, HEAVEN_PCT: HEAVEN_PCT, prestigeLevel: prestigeLevel, HEAVEN: HEAVEN, heavenFx: heavenFx, SKINS: SKINS, MAOR: MAOR, achMet: achMet, MILK_PER_ACH: MILK_PER_ACH, GOLD_LEVEL_COST: GOLD_LEVEL_COST, MATERIAL_NAMES: MATERIAL_NAMES, GROWTH: GROWTH, TITLE: TITLE, DEFAULT_NAME: DEFAULT_NAME, BUILDINGS: BUILDINGS, UPGRADES: UPGRADES, ACHIEVEMENTS: ACHIEVEMENTS, TICKER: TICKER, VENDOR_LINES: VENDOR_LINES, TAX_LINES: TAX_LINES, SELL_LINES: SELL_LINES, FOODS: FOODS, SHOP: SHOP, RADIO_SONGS: RADIO_SONGS, STOCKS: STOCKS, SPELLS: SPELLS };
})();
