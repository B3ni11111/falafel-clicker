/* ============================================================
   מיני-גיימס של "ביקורת משרד הבריאות".

   איך מוסיפים משחק חדש: מוסיפים אובייקט לרשימה MINIGAMES בסוף הקובץ:

     { id: 'my-game',            // מזהה ייחודי (אפשר לפתוח את המשחק עם ?inspect=my-game)
       name: 'שם המשחק',
       seconds: 60,              // כמה זמן יש לשחקן
       intro: 'הוראות קצרות',
       start: function (root, api) {
         // root – אלמנט ריק שבו בונים את המשחק
         // api.win()          – השחקן ניצח
         // api.lose('הערה')   – השחקן הפסיד (ההערה מוצגת בתוצאה)
         // api.falafelSrc     – כתובת תמונת הפלאפל (איקון), אם צריך
         return function cleanup() { ... };   // מנקים מאזינים (למשל מקלדת)
       } }

   כל משחק כאן שומר את המצב ב-root.__state (לשימוש בבדיקות).
   ============================================================ */
(function () {
  const mk = function (tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };

  /* ================= וורדל בעברית ================= */
  const FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const norm = function (s) { return s.split('').map(function (c) { return FINAL[c] || c; }).join(''); };
  const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת';

  /* מילים פשוטות שנכנסו כתשובות: כולן בנות 5 אותיות. הרשימה המלאה (לקריאה) נמצאת גם בקובץ wordle-words.md.
     אפשר להוסיף או להסיר מילים כאן – רק לשים לב שכל מילה היא בדיוק 5 אותיות (אות סופית נחשבת אות אחת). */
  // מעולם הפלאפל
  const FALAFEL_WORDS = (
    'פלאפל הבסטה כוסבר גרגיר מטגנת מטוגן פריכה טעימה בעלים קונים תורים מפיות תוספת דיאטה טריים ' +
    'בלילה חריפה לקוחה קופאי מזומן ביסים נגיסה שתייה מיצים לאפות לטחון לגלגל לטעום עגולה חמוצה ' +
    'מתוקה מלוחה נקייה לכלוך בטטות פטריה להבות חמימה').split(/\s+/);
  // מילים פשוטות מאוד בעברית
  const SIMPLE_WORDS = (
    'ידיים רגלים שכנים בחורה נסיכה חתולה כבשים דובים זאבים תוכים שמיים אוויר גבעות ברקים רעמים סערות ' +
    'עפרון בובות צעצוע כיסים עגלות מגבות פנסים עוגות עוגיה בננות תמרים דלעות ' +
    'עכשיו אתמול פתאום בדיוק אפילו מישהו מישהי אנחנו איתנו אצלנו בפנים למעלה מימין קדימה אחורה הביתה שמאלה ימינה ' +
    'שלושה ארבעה חמישה שמונה אדומה כחולה ירוקה צהובה שחורה כתומה סגולה ורודה אפורה זהובה ' +
    'גדולה מצחיק צמאים עייפה לאכול לשתות לישון לרקוד לצחוק לשמוע לקרוא לכתוב לקנות לפתוח לסגור לראות').split(/\s+/);

  // מילים בנות 5 אותיות (אחרי החלפת אותיות סופיות באותיות רגילות)
  const RAW = (
    'משפחה מחשבה שולחן מחברת תמונה מסעדה מקלחת שכונה ציפור אבטיח גלידה ארוחה ' +
    'חולצה טלפון ספורט חופשה מסיבה סיפור ריקוד שיעור תלמיד בחינה מקצוע עבודה ' +
    'מכולת קניון מדרכה רמזור התחלה הפסקה כיוון תשובה מנורה שמיכה מכשיר קופסה ' +
    'גבינה שניצל קציצה נקניק קטשופ רימון אפרסק קישוא תינוק בדיחה מצלמה מקלדת ' +
    'מדפסת הודעה סרטון סיסמה פגישה הזמנה חשבון תשלום תקווה ארנבת דבורה ברווז ' +
    'צפרדע ינשוף רופאה סופרת עיתון חבילה מעטפה מספרה מגירה וילון גפרור סוללה ' +
    'מנעול שרשרת חגורה חולות סלעים אבנים מרפסת מעלית חצאית כפפות נשיקה חיבוק ' +
    'סליחה בבקשה ספינה קטנוע משאית מונית מסילה מנהרה תרבות דקדוק הרצאה תעודה ' +
    'לימוד ניסוי שאלון תוצאה פתרון רעיון הצלחה תחרות מדליה אימון שחייה הליכה ' +
    'קפיצה טיפוס ילדים אנשים חברים ספרים חדרים גינות כלבים פרחים ענבים תותים ' +
    'בגדים תיקים מתנות דמעות שיחות שאלות מילים שירים סרטים צבעים זמנים לילות ' +
    'גשמים רוחות נהרות אגמים יערות כפרים גשרים דלתות קירות מיטות כריות כפיות ' +
    'צלחות כוסות סירים שקיות חדשים ישנים טובים כבדים חזקים חלשים שמחים רעבים ' +
    'זקנים לבנים פעמים רגעים לבבות שערות עצמות סוסים נמלים אריות נמרים קופים ' +
    'פילים גמלים זברות נחשים ביצים אגסים תאנים אחיות דודים דודות אמהות נכדים ' +
    'ילדות חברות פחדים שקרים סודות קלפים מסכים אתרים קבצים כבאים טבחים שטרות ' +
    'בנקים חומוס טחינה לימון תבלין בצלים ירקות פירות גזרים עדשים זיתים סלטים ' +
    'מרקים בקבוק טיגון פיתות').split(/\s+/).concat(FALAFEL_WORDS, SIMPLE_WORDS)
    .filter(function (w, i, a) { return a.findIndex(function (x) { return norm(x) === norm(w); }) === i; });   // בלי כפילויות
  const WORDS = RAW.map(norm);
  // מילים נוספות שמותר לנחש (הן לא הופכות לתשובה). כללי הוורדל: ניחוש חייב להיות מילה אמיתית.
  // הרשימה כאן קטנה יחסית – אפשר להוסיף מילים בלי לגעת בשאר הקוד.
  const EXTRA = (
    'דגלים מלכים שערים חופים גברים מורים נהגים ראשים ענפים פרסים שלטים צמחים ' +
    'זרעים חיטים טעמים קולות רעשים אורות צללים רצפות מגשים מכסים מדפים קערות ' +
    'דברים עניין סיבות בעיות דרכים שטחים חלקים פרטים סוגים מצבים מקרים כוחות ' +
    'מילון מברשת תקופה אתמול עכשיו פתאום אפילו לבסוף בדיוק בקרוב בקלות לאכול ' +
    'לשתות לשמוע לראות לכתוב לקרוא לעבוד ללמוד לישון לנסוע לטייל לרקוד לצחוק ' +
    'לבכות לחשוב להבין לקנות למכור לבנות לפתוח לסגור לגמור לאפות לחתוך לשטוף ' +
    'לנקות לצייר לשלוח להגיד לשאול לענות לחכות למצוא ללבוש לשכוח לזכור לאהוב ' +
    'לשנוא לעזור לשבור להרים לעלות לעבור לחזור להיות לעשות הלכתי אכלתי שתיתי ' +
    'ראיתי שמעתי חשבתי אמרתי כתבתי קראתי למדתי ישנתי עבדתי רצינו הלכנו אכלנו ' +
    'ראינו שמענו אמרנו כתבנו קראנו למדנו אוכלת שותים יודעת רוצים אוהבת שומעת ' +
    'רואים כותבת קוראת לומדת עובדת חושבת מבינה מדברת מחכים קטנים קטנות טובות ' +
    'חדשות ישנות ארוכה קצרים גבוהה נמוכה רחבים עמוקה כבדות מהירה איטית קרירה ' +
    'רטובה עצובה כועסת עייפה מוכנה פתוחה סגורה צעירה זקנות בריאה חולים גדולה ' +
    'אדומה כחולה ירוקה צהובה שחורה כתומה סגולה ורודה אפורה זהובה כסופה שלושה ' +
    'ארבעה חמישה שמונה שניים אלפים חצאים שמלות מתנות ברכות שיחות ריצות מיטות ' +
    'כוסות צלחות כפיות שקיות דלתות גינות מקלות סירות רוצות מורות אחיות צלמים ' +
    'זמרים נמלים נחשים רכבות גשמים רוחות שלגים עננים נהרות אגמים שבתות לילות ' +
    'בקרים ערבים תחינה מסבחה חצויה קשיות ריחות אפונה כדורי').split(/\s+/);
  const VALID = new Set(WORDS.concat(EXTRA.map(norm)));

  function score(guess, answer) {
    const res = ['no', 'no', 'no', 'no', 'no'], left = {};
    for (let i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) res[i] = 'ok';
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < 5; i++) {
      if (res[i] !== 'ok' && left[guess[i]] > 0) { res[i] = 'near'; left[guess[i]]--; }
    }
    return res;
  }

  // מיפוי מקלדת אנגלית לעברית (לפי המקש הפיזי), למי שהמקלדת שלו באנגלית
  const LATIN2HEB = { KeyE: 'ק', KeyR: 'ר', KeyT: 'א', KeyY: 'ט', KeyU: 'ו', KeyI: 'נ', KeyO: 'מ', KeyP: 'פ', KeyA: 'ש', KeyS: 'ד',
    KeyD: 'ג', KeyF: 'כ', KeyG: 'ע', KeyH: 'י', KeyJ: 'ח', KeyK: 'ל', KeyL: 'כ', Semicolon: 'פ', KeyZ: 'ז', KeyX: 'ס', KeyC: 'ב',
    KeyV: 'ה', KeyB: 'נ', KeyN: 'מ', KeyM: 'צ', Comma: 'ת', Period: 'צ' };

  /* וורדל: בלי מקלדת על המסך. במחשב מקלידים במקלדת, ובטלפון נפתחת המקלדת של הטלפון (שדה טקסט שקוף על הלוח). */
  function wordle(root, api) {
    const wi = Math.floor(Math.random() * WORDS.length);
    const answer = WORDS[wi], display = RAW[wi];            // display: עם אותיות סופיות, להצגה בסוף
    const state = { answer: answer, guesses: [], cur: '', done: false };
    root.__state = state;
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    root.innerHTML = '<div class="wd">' +
      '<div class="wd-board"><div class="wd-grid"></div>' +
      '<input class="wd-input" type="text" lang="he" dir="rtl" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="הקלד את הניחוש"></div>' +
      '<div class="wd-msg"></div>' +
      '<div class="wd-tip">' + (coarse ? 'לחץ על הלוח כדי לפתוח את המקלדת' : 'מקלידים מילה אמיתית ולוחצים Enter לאישור') + '</div>' +
      '<button type="button" class="btn wd-go">אישור</button></div>';
    const grid = root.querySelector('.wd-grid'), msg = root.querySelector('.wd-msg'), input = root.querySelector('.wd-input');
    const tiles = [];
    for (let r = 0; r < 6; r++) {
      const row = mk('div', 'wd-row');
      tiles.push([]);
      for (let c = 0; c < 5; c++) { const t = mk('div', 'wd-tile'); row.appendChild(t); tiles[r].push(t); }
      grid.appendChild(row);
    }

    function say(t) { msg.textContent = t || ''; }
    function shake() {                                      // רטט קצר של השורה הנוכחית
      const row = grid.children[state.guesses.length];
      if (!row) return;
      row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
    }
    function render() {
      const r = state.guesses.length;
      if (r >= 6) return;
      for (let c = 0; c < 5; c++) { tiles[r][c].textContent = state.cur[c] || ''; tiles[r][c].classList.toggle('filled', !!state.cur[c]); }
    }
    function sync() {                                       // שדה הטקסט הוא מקור האמת: רק אותיות עבריות, עד 5
      const letters = input.value.split('').map(function (c) { return FINAL[c] || c; })
        .filter(function (c) { return LETTERS.indexOf(c) >= 0; }).slice(0, 5).join('');
      state.cur = letters;
      if (input.value !== letters) input.value = letters;
      say(''); render();
    }
    function addLetter(ch) { if (state.done) return; input.value = state.cur + ch; sync(); }
    function submit() {
      if (state.done) return;
      if (state.cur.length < 5) { say('צריך 5 אותיות'); shake(); return; }
      if (!VALID.has(state.cur)) { say('המילה לא ברשימה. נסה מילה אמיתית'); shake(); return; }      // כמו בוורדל: רק מילים אמיתיות, והניסיון לא נספר
      const guess = state.cur, res = score(guess, answer), r = state.guesses.length;
      state.guesses.push(guess); state.cur = ''; input.value = '';
      for (let c = 0; c < 5; c++) { tiles[r][c].textContent = guess[c]; tiles[r][c].classList.remove('filled'); tiles[r][c].classList.add(res[c]); }
      if (guess === answer) { state.done = true; say('בול!'); setTimeout(function () { api.win(); }, 700); }
      else if (state.guesses.length >= 6) { state.done = true; setTimeout(function () { api.lose('המילה הייתה: ' + display); }, 900); }
    }
    input.addEventListener('input', sync);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const heb = LATIN2HEB[e.code];
      if (heb && /^[A-Za-z;,.]$/.test(e.key)) { e.preventDefault(); addLetter(heb); }     // מקלדת באנגלית → אות עברית
    });
    root.querySelector('.wd-go').addEventListener('click', function () { submit(); input.focus({ preventScroll: true }); });
    root.addEventListener('pointerdown', function (e) {     // לחיצה על הלוח מחזירה את המיקוד (ופותחת את מקלדת הטלפון)
      if (!e.target.closest('.wd-go')) setTimeout(function () { input.focus({ preventScroll: true }); }, 0);
    });
    setTimeout(function () { input.focus({ preventScroll: true }); }, 60);
    state.submit = submit; state.addLetter = addLetter; state.valid = VALID;
    return function cleanup() { input.blur(); };
  }

  /* ================= מבוך המטבח =================
     תופסים את הפלאפל בעכבר (או באצבע) וגוררים אותו דרך המבוך אל הפיתה. הוא לא עובר דרך קירות,
     ומשאיר אחריו קו רציף מהכניסה שמתקצר כשחוזרים עליו אחורה. אפשר גם עם החצים / WASD.

     רמות קושי (לפי כמה מבוכים כבר שיחקו): 5×5 קל, 9×9 קצת יותר קשה, ואז מבוכים גדולים ומסובכים:
     - אלגוריתם Wilson (יוצר מבוך אחיד, עם הרבה הסתעפויות ומבויים סתומים), במקום "חיפוש לעומק" שנותן דפוסים קלים.
     - לולאות (braid): חלק מהמבויים הסתומים מחוברים בחזרה, כך שמסתובבים במעגלים.
     - הכניסה והיציאה בשני הקצוות הרחוקים ביותר של המבוך (מסלול הפתרון הארוך ביותר).
     - מבוך גדול מהמסך: המצלמה עוקבת אחרי הפלאפל.
     - ערפל: רואים רק סביב הפלאפל (ומה שכבר חקרת מוצג עמום), כך שלא רואים את הפיתה ואת המבויים מרחוק.      */
  function maze(root, api) {
    const MAZE_SECONDS = 30;                                          // אותו זמן לכל המבוכים (30 שניות), כך שהמבוכים הגדולים יותר קשים יותר ויותר
    const LEVELS = [
      { N: 5,  cell: 56, wall: 12, algo: 'dfs',    braid: 0,    fog: 0,   far: false, sec: MAZE_SECONDS },
      { N: 9,  cell: 30, wall: 10, algo: 'wilson', braid: 0,    fog: 0,   far: false, sec: MAZE_SECONDS },
      { N: 14, cell: 26, wall: 8,  algo: 'wilson', braid: 0.12, fog: 190, far: true,  sec: MAZE_SECONDS },
      { N: 20, cell: 24, wall: 7,  algo: 'wilson', braid: 0.2,  fog: 140, far: true,  sec: MAZE_SECONDS },
      { N: 26, cell: 24, wall: 7,  algo: 'wilson', braid: 0.25, fog: 112, far: true,  sec: MAZE_SECONDS },
      { N: 32, cell: 24, wall: 7,  algo: 'wilson', braid: 0.3,  fog: 90,  far: true,  sec: MAZE_SECONDS },
    ];
    const level = Math.min(api.plays || 0, LEVELS.length - 1), LV = LEVELS[level];
    if (api.setSeconds) api.setSeconds(LV.sec);
    const N = LV.N, G = 2 * N + 1, CELL = LV.cell, WALL = LV.wall, K = 2, FOG = LV.fog;
    const R = Math.min(9.5, CELL * 0.32), GRAB = Math.max(24, R * 3), SPEED = 150, FOLLOW = 1100;
    const sizeOf = function (i) { return i % 2 === 1 ? CELL : WALL; };
    const off = [0];
    for (let i = 0; i < G; i++) off.push(off[i] + sizeOf(i));
    const SIZE = off[G];                                              // גודל המבוך בפיקסלים
    const VIEW = 420, VW = Math.min(SIZE, VIEW), VH = VW;             // החלון שרואים (במבוך גדול המצלמה זזה)
    const idxAt = function (p) { let i = 0; while (i < G - 1 && off[i + 1] <= p) i++; return i; };
    const center = function (i) { return off[i] + sizeOf(i) / 2; };

    /* ----- יצירת המבוך ----- */
    const grid = [];                                                  // 1 = קיר, 0 = רצפה
    for (let y = 0; y < G; y++) { grid.push([]); for (let x = 0; x < G; x++) grid[y].push(1); }
    const tileOf = function (c) { return [2 * (c % N) + 1, 2 * Math.floor(c / N) + 1]; };
    const link = function (a, b) {
      const ta = tileOf(a), tb = tileOf(b);
      grid[ta[1]][ta[0]] = 0; grid[tb[1]][tb[0]] = 0; grid[(ta[1] + tb[1]) / 2][(ta[0] + tb[0]) / 2] = 0;
    };
    const isLinked = function (a, b) { const ta = tileOf(a), tb = tileOf(b); return grid[(ta[1] + tb[1]) / 2][(ta[0] + tb[0]) / 2] === 0; };
    const neigh = function (c) {
      const x = c % N, y = Math.floor(c / N), o = [];
      if (x > 0) o.push(c - 1); if (x < N - 1) o.push(c + 1); if (y > 0) o.push(c - N); if (y < N - 1) o.push(c + N);
      return o;
    };
    const shuffle = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    if (LV.algo === 'dfs') {                                          // חיפוש לעומק: מסלולים ארוכים ודפוס קל (לרמה הראשונה)
      const seen = new Uint8Array(N * N), st = [0];
      seen[0] = 1;
      while (st.length) {
        const c = st[st.length - 1], opts = shuffle(neigh(c).filter(function (n) { return !seen[n]; }));
        if (!opts.length) { st.pop(); continue; }
        seen[opts[0]] = 1; link(c, opts[0]); st.push(opts[0]);
      }
    } else {                                                          // Wilson: הליכות אקראיות עם מחיקת לולאות → מבוך אחיד ומסתעף
      const inTree = new Uint8Array(N * N), nextC = new Int32Array(N * N).fill(-1), order = shuffle(Array.from({ length: N * N }, function (_, i) { return i; }));
      inTree[order[0]] = 1;
      order.forEach(function (start) {
        if (inTree[start]) return;
        let u = start;
        while (!inTree[u]) { const o = neigh(u); nextC[u] = o[Math.floor(Math.random() * o.length)]; u = nextC[u]; }
        u = start;
        while (!inTree[u]) { inTree[u] = 1; link(u, nextC[u]); u = nextC[u]; }
      });
    }
    if (LV.braid > 0) {                                               // לולאות: מחברים חלק מהמבויים הסתומים בחזרה למסלול
      for (let c = 0; c < N * N; c++) {
        const linked = neigh(c).filter(function (n) { return isLinked(c, n); });
        if (linked.length !== 1 || Math.random() >= LV.braid) continue;
        const closed = neigh(c).filter(function (n) { return !isLinked(c, n); });
        if (!closed.length) continue;
        const deadClosed = closed.filter(function (n) { return neigh(n).filter(function (m) { return isLinked(n, m); }).length === 1; });
        const pool = deadClosed.length ? deadClosed : closed;
        link(c, pool[Math.floor(Math.random() * pool.length)]);
      }
    }
    const bfs = function (src) {
      const dist = new Int32Array(N * N).fill(-1), q = [src];
      dist[src] = 0;
      for (let h = 0; h < q.length; h++) { const c = q[h]; neigh(c).forEach(function (n) { if (dist[n] < 0 && isLinked(c, n)) { dist[n] = dist[c] + 1; q.push(n); } }); }
      return dist;
    };
    let startC = 0, exitC = N * N - 1;
    if (LV.far) {                                                     // הכניסה והיציאה בשני הקצוות הרחוקים ביותר
      const d0 = bfs(0); let a = 0; d0.forEach(function (d, i) { if (d > d0[a]) a = i; });
      const d1 = bfs(a); let b = a; d1.forEach(function (d, i) { if (d > d1[b]) b = i; });
      startC = a; exitC = b;
    }
    const sT = tileOf(startC), eT = tileOf(exitC);
    const state = { grid: grid, off: off, size: SIZE, level: level, fog: FOG, bx: center(sT[0]), by: center(sT[1]), ex: center(eT[0]), ey: center(eT[1]),
      trail: [[center(sT[0]), center(sT[1])]], done: false, grabbed: false, ptr: null, camX: 0, camY: 0 };
    state.camX = Math.max(0, Math.min(SIZE - VW, state.bx - VW / 2));
    state.camY = Math.max(0, Math.min(SIZE - VH, state.by - VH / 2));
    root.__state = state;

    root.innerHTML = '<div class="mz"><canvas class="mz-canvas" width="' + VW * K + '" height="' + VH * K + '" style="width:' + VW + 'px;height:' + VH + 'px"></canvas></div>';
    const cv = root.querySelector('canvas'), g = cv.getContext('2d');
    const fogCv = document.createElement('canvas'), fg = fogCv.getContext('2d');
    fogCv.width = VW * K; fogCv.height = VH * K;
    const MS = 0.5, mem = document.createElement('canvas'), mg = mem.getContext('2d');     // זיכרון: מה שכבר חקרת (בקנה מידה קטן)
    mem.width = Math.ceil(SIZE * MS); mem.height = Math.ceil(SIZE * MS);
    const ball = new Image(), pita = new Image(), sandwich = new Image();
    ball.src = api.falafelSrc || '';
    pita.src = 'assets/upgrades/pita.png';
    sandwich.src = 'assets/upgrades/sandwich.png';
    const ready = function (im) { return im.complete && im.naturalWidth > 0; };

    /* ----- התנגשות: עיגול (הפלאפל) מול ריבועי הקירות ----- */
    function resolve(x, y) {
      for (let it = 0; it < 4; it++) {
        const i0 = idxAt(x - R), i1 = idxAt(x + R), j0 = idxAt(y - R), j1 = idxAt(y + R);
        let moved = false;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          if (!grid[j][i]) continue;
          const rx0 = off[i], rx1 = off[i + 1], ry0 = off[j], ry1 = off[j + 1];
          const cx = Math.max(rx0, Math.min(x, rx1)), cy = Math.max(ry0, Math.min(y, ry1));
          const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
          if (d2 >= R * R) continue;
          moved = true;
          if (d2 > 1e-9) { const d = Math.sqrt(d2), push = R - d; x += dx / d * push; y += dy / d * push; }
          else {
            const l = x - rx0, r = rx1 - x, t = y - ry0, b = ry1 - y, m = Math.min(l, r, t, b);
            if (m === l) x = rx0 - R; else if (m === r) x = rx1 + R; else if (m === t) y = ry0 - R; else y = ry1 + R;
          }
        }
        if (!moved) break;
      }
      return [x, y];
    }
    function moveToward(tx, ty, maxDist) {
      let remaining = maxDist, guard = 0;
      while (remaining > 0.01 && guard++ < 400) {
        const dx = tx - state.bx, dy = ty - state.by, dist = Math.hypot(dx, dy);
        if (dist < 0.4) break;
        const step = Math.min(remaining, dist, 3);
        const res = resolve(state.bx + dx / dist * step, state.by + dy / dist * step);
        const moved = Math.hypot(res[0] - state.bx, res[1] - state.by);
        state.bx = res[0]; state.by = res[1];
        remaining -= step;
        if (moved < 0.04) break;
      }
    }

    /* ----- קלט ----- */
    const toWorld = function (cx, cy) { const r = cv.getBoundingClientRect(), s = VW / r.width; return [(cx - r.left) * s + state.camX, (cy - r.top) * s + state.camY]; };
    const nearBall = function (p) { return Math.hypot(p[0] - state.bx, p[1] - state.by) <= GRAB; };
    cv.style.cursor = 'default';
    cv.addEventListener('pointerdown', function (e) {
      if (state.done) return;
      if (!nearBall(toWorld(e.clientX, e.clientY))) return;
      state.grabbed = true; state.ptr = [e.clientX, e.clientY]; state.everGrabbed = true;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* אירוע מדומה */ }
      cv.style.cursor = 'grabbing';
      e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (state.grabbed) state.ptr = [e.clientX, e.clientY];
      else cv.style.cursor = !state.done && nearBall(toWorld(e.clientX, e.clientY)) ? 'grab' : 'default';
    });
    const letGo = function () { state.grabbed = false; state.ptr = null; cv.style.cursor = 'default'; };
    cv.addEventListener('pointerup', letGo);
    cv.addEventListener('pointercancel', letGo);
    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
    const held = {};
    function onKeyDown(e) { if (!KEYS[e.code]) return; e.preventDefault(); held[e.code] = true; }
    function onKeyUp(e) { delete held[e.code]; }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    /* ----- השובל ----- */
    const SPACING = 3, GUARD = 5, THR = Math.max(6, R * 0.95);
    function updateTrail() {
      const tr = state.trail, bx = state.bx, by = state.by;
      let best = -1, bd = 1e9;
      for (let i = 0; i < tr.length - GUARD; i++) { const d = Math.hypot(tr[i][0] - bx, tr[i][1] - by); if (d < bd) { bd = d; best = i; } }
      if (best >= 0 && bd < THR) tr.length = best + 1;                // חוזרים על הקו: מקצרים אותו
      const last = tr[tr.length - 1];
      if (Math.hypot(last[0] - bx, last[1] - by) >= SPACING) tr.push([bx, by]);
    }
    function win() {
      state.done = true; state.grabbed = false; state.ptr = null;
      cv.style.cursor = 'default';
      setTimeout(function () { api.win(); }, 800);
    }
    function update(dt) {
      if (state.done) return;
      if (state.grabbed && state.ptr) { const t = toWorld(state.ptr[0], state.ptr[1]); moveToward(t[0], t[1], FOLLOW * dt); }
      else {
        let vx = 0, vy = 0;
        Object.keys(held).forEach(function (k) { vx += KEYS[k][0]; vy += KEYS[k][1]; });
        if (vx || vy) { const n = Math.hypot(vx, vy); moveToward(state.bx + vx / n * 40, state.by + vy / n * 40, SPEED * dt); }
      }
      updateTrail();
      if (FOG) { mg.fillStyle = '#fff'; mg.beginPath(); mg.arc(state.bx * MS, state.by * MS, FOG * MS * 0.85, 0, Math.PI * 2); mg.fill(); }
      if (Math.hypot(state.bx - state.ex, state.by - state.ey) < Math.max(10, CELL * 0.42)) win();
    }
    function followCamera(dt) {                                       // המצלמה עוקבת אחרי הפלאפל (במבוך גדול מהמסך)
      const tx = Math.max(0, Math.min(SIZE - VW, state.bx - VW / 2)), ty = Math.max(0, Math.min(SIZE - VH, state.by - VH / 2)), k = Math.min(1, dt * 9);
      state.camX += (tx - state.camX) * k; state.camY += (ty - state.camY) * k;
    }

    /* ----- ציור ----- */
    function drawFog() {
      fg.setTransform(K, 0, 0, K, 0, 0);
      fg.globalCompositeOperation = 'source-over'; fg.globalAlpha = 1;
      fg.clearRect(0, 0, VW, VH);
      fg.fillStyle = 'rgba(6,4,2,0.97)'; fg.fillRect(0, 0, VW, VH);
      fg.globalCompositeOperation = 'destination-out';
      fg.globalAlpha = 0.5;                                           // מה שכבר חקרת: נראה עמום
      fg.drawImage(mem, state.camX * MS, state.camY * MS, VW * MS, VH * MS, 0, 0, VW, VH);
      fg.globalAlpha = 1;
      const x = state.bx - state.camX, y = state.by - state.camY, gr = fg.createRadialGradient(x, y, FOG * 0.3, x, y, FOG);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      fg.fillStyle = gr; fg.fillRect(0, 0, VW, VH);
      fg.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(fogCv, 0, 0);
    }
    function draw(now) {
      g.setTransform(K, 0, 0, K, 0, 0);
      g.clearRect(0, 0, VW, VH);
      g.save();
      g.translate(-state.camX, -state.camY);
      const i0 = idxAt(state.camX), i1 = idxAt(state.camX + VW), j0 = idxAt(state.camY), j1 = idxAt(state.camY + VH);
      for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) {
        const px = off[x], py = off[y], w = off[x + 1] - off[x], h = off[y + 1] - off[y];
        if (grid[y][x]) {
          g.fillStyle = '#3a2614'; g.fillRect(px, py, w, h);
          g.fillStyle = '#5a3d22'; g.fillRect(px, py, w, 1.5); g.fillRect(px, py, 1.5, h);
        } else {
          g.fillStyle = (x + y) % 4 === 0 ? '#d2c498' : '#cabb8d'; g.fillRect(px, py, w, h);
        }
      }
      const pulse = 0.5 + 0.5 * Math.sin(now / 260);
      if (!state.done) {
        const grad = g.createRadialGradient(state.ex, state.ey, 3, state.ex, state.ey, 24);
        grad.addColorStop(0, 'rgba(255,230,140,' + (0.5 + 0.25 * pulse).toFixed(2) + ')'); grad.addColorStop(1, 'rgba(255,230,140,0)');
        g.fillStyle = grad; g.fillRect(state.ex - 26, state.ey - 26, 52, 52);
      }
      const goal = state.done ? sandwich : pita, gs = Math.min(46, CELL * 1.15) + (state.done ? 0 : pulse * 2);
      if (ready(goal)) g.drawImage(goal, state.ex - gs / 2, state.ey - gs / 2, gs, gs);
      else {
        g.fillStyle = '#7a5a2a'; g.beginPath(); g.ellipse(state.ex, state.ey, 12, 9, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#e8cd92'; g.beginPath(); g.ellipse(state.ex, state.ey, 11, 8, 0, 0, Math.PI * 2); g.fill();
      }
      const pts = state.trail.concat([[state.bx, state.by]]);
      g.lineCap = 'round'; g.lineJoin = 'round';
      [[R * 0.95, '#6b3b0c'], [R * 0.68, '#d98a2b'], [2.2, '#ffd27a']].forEach(function (st) {
        g.lineWidth = st[0]; g.strokeStyle = st[1];
        g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
      });
      if (!state.done) {
        if (!state.everGrabbed) { g.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.4 * pulse).toFixed(2) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(state.bx, state.by, R + 4 + pulse * 3, 0, Math.PI * 2); g.stroke(); }
        const sc = state.grabbed ? 1.15 : 1;
        if (ready(ball)) g.drawImage(ball, state.bx - R * sc, state.by - R * sc, 2 * R * sc, 2 * R * sc);
        else { g.fillStyle = '#b36a1c'; g.beginPath(); g.arc(state.bx, state.by, R * sc, 0, Math.PI * 2); g.fill(); }
      }
      g.restore();
      if (FOG && !state.done) drawFog();
    }
    let raf = 0, last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      followCamera(dt);
      draw(now);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return function cleanup() {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }

  /* ================= הרשימה ================= */
  window.MINIGAMES = [
    // skipIntro: true = המשחק קופץ ישר, בלי מסך פתיחה ובלי כפתור "מתחילים" (הזמן מתחיל מיד)
    { id: 'maze', name: 'מבוך המטבח', seconds: 30,
      intro: 'תפוס את הפלאפל בעכבר (או באצבע) וגרור אותו דרך המבוך אל הפיתה. הוא משאיר קו שמתקצר כשחוזרים אחורה. אפשר גם עם החצים.', start: maze },
    { id: 'wordle', name: 'וורדל בעברית', seconds: 120, skipIntro: true,
      intro: 'נחש את המילה בת 5 האותיות (6 ניסיונות). ירוק: האות במקום הנכון. צהוב: האות במילה, אבל במקום אחר.', start: wordle },
  ];
})();
