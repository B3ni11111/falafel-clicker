/* ============================================================
   הטפסים הרשמיים (עירייה, משרד הבריאות, ממשלה): נייר, לוגו, קו מפריד, כותרת, חותמת גומי וחתימת יד.
   כאן רק הציור והעימוד. כל הטקסט (המסמכים, הכותרת, בס"ד ומה שכתוב על החותמות): js/content/clicker/documents.js.
   הלוגואים ב-assets/documents/: של העירייה, משרד הבריאות והפלאפל הם התמונות של בני כמו שהן.
   ה"ממשלתי" הוא פרודיה (פקיד פלאפל) שנוצרת ב-tools/make-gov-logo.js.
   כל דף בגודל מכתב קבוע (PAGE): טקסט ארוך מקטין מעט את הכתב, ואם עדיין לא נכנס עובר לדף נוסף. PAPER.view מציג במסך מלא.
   אפשר לנסות טקסטים בדף forms-sketch.html.
   ============================================================ */
const PAPER = (function () {
  'use strict';
  const DIR = 'assets/documents/';
  const UP = 3;                                                    // כל פיקסל של חותמת או חתימה הוא 3×3 בקנבס
  const FINE = 1.4;                                                // כמה פיקסלים של חותמת בכל יחידת ציור (יותר = כיתוב חד יותר ופחות מפוקסל)
  const FONT = function (px) { return '900 ' + px + 'px Rubik, Arial, sans-serif'; };
  const PAGE = { w: 560, h: 792 };                                 // דף מכתב (יחס A4). ב-CSS אותם מספרים
  const BODY_SIZES = [12.5, 12, 11.5];                             // גודל הכתב בטופס: מקטינים עד שנכנס לדף אחד, ואם לא, שני דפים בגודל הראשון
  const HAND = { max: 21, min: 11, step: 0.25 };                   // כתב היד: הגודל הגדול ביותר שבו הפתק כולו נכנס לדף אחד
  const ICON_FORM = { letter: 'city', form: 'health', gov: 'gov', blood: 'blood' };

  /* tone: צבע הנייר. ink: צבע דיו החותמת. emblem: איזה חלק מהלוגו (או מ-src) נכנס למרכז החותמת (box בפיקסלים של התמונה) */
  const KINDS = {
    city:   { tone: [238, 229, 197], ink: [86, 52, 140], pen: [28, 44, 118], bsd: true, stamp: 'round', size: [92, 92], tilt: -11, emblem: { box: [50, 20, 143, 131], pick: 'dark' } },
    health: { tone: [241, 239, 228], ink: [8, 112, 110], pen: [24, 34, 96], stamp: 'box', size: [118, 62], tilt: -6, emblem: { box: [0, 0, 170, 160], pick: 'solid' } },
    gov:    { tone: [233, 226, 204], ink: [34, 52, 128], pen: [22, 22, 30], stamp: 'seal', size: [96, 96], tilt: 9, emblem: { src: 'gov-seal', box: [54, 60, 162, 189], pick: 'solid' } },
  };

  function textOf(id) { const e = CONTENT.get(id); return e ? e.show : '(חסר טקסט: ' + id + ')'; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const images = {};
  function load(src) { return images[src] || (images[src] = new Promise(function (ok, fail) { const i = new Image(); i.onload = function () { ok(i); }; i.onerror = fail; i.src = src; })); }
  function fonts(sample) { return document.fonts ? document.fonts.load(FONT(12), sample).catch(function () {}) : Promise.resolve(); }

  /* ---------- הנייר: קנבס קטן עם גרגר, שוליים מוכהים, שני קפלים וכמה נקודות ---------- */
  const bgCache = {};
  function paperBg(kind) {
    if (bgCache[kind]) return bgCache[kind];
    const W = 147, H = 204, c = canvasOf(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), tone = KINDS[kind].tone, R = rng(kind.length * 977);
    const creases = [Math.round(H * 0.345), Math.round(H * 0.69)];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      let v = (R() - 0.5) * 7;
      if (edge < 7) v -= (7 - edge) * 2.4 + R() * 3;
      creases.forEach(function (cy) { if (y === cy) v -= 11; else if (y === cy + 1) v += 7; else if (y === cy - 1) v -= 4; });
      if (R() < 0.004) v -= 22;
      const i = (y * W + x) * 4;
      img.data[i] = tone[0] + v; img.data[i + 1] = tone[1] + v; img.data[i + 2] = tone[2] + v * 1.15; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return (bgCache[kind] = c.toDataURL());
  }

  /* ---------- דיו: הופכים ציור קטן לפיקסלים חדים בצבע אחד. wear = בלאי של חותמת גומי (חורים ומקומות חלשים) ---------- */
  function inked(src, color, alpha, seed, wear, cut) {
    const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
    const out = canvasOf(w, h), o = out.getContext('2d'), img = o.createImageData(w, h), R = rng(seed), step = 18, min = cut || 105;
    const gw = Math.ceil(w / step) + 2, grid = [];
    for (let i = 0; i < gw * (Math.ceil(h / step) + 2); i++) grid.push(R());
    const patch = function (x, y) {
      const fx = x / step, fy = y / step, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, at = function (i, j) { return grid[j * gw + i]; };
      return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] <= min) continue;
      let a = alpha;
      if (wear) {
        const p = patch(x, y);
        if (R() < 0.018 + Math.max(0, p - 0.66) * 0.8) continue;
        a = alpha - p * 70;
      }
      img.data[i] = color[0]; img.data[i + 1] = color[1]; img.data[i + 2] = color[2]; img.data[i + 3] = a;
    }
    o.putImageData(img, 0, 0);
    return out;
  }
  function scaleTo(target, src) {
    target.width = src.width * UP; target.height = src.height * UP;
    const g = target.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, target.width, target.height);
  }

  /* טקסט על קשת, אות אחרי אות, מימין לשמאל. bottom: הקשת התחתונה (האותיות עומדות, והתחתית שלהן כלפי חוץ) */
  function arcText(g, text, cx, cy, r, bottom, gap) {
    const chars = Array.from(text), widths = chars.map(function (c, i) { return g.measureText(c).width + gap + (c === 'ו' && chars[i + 1] === 'ו' ? gap * 4 : 0); });       // שתי ו' צמודות נדבקות לאות אחת בלי רווח נוסף
    const total = widths.reduce(function (a, b) { return a + b; }, 0), dir = bottom ? 1 : -1;
    let a = (bottom ? Math.PI / 2 : -Math.PI / 2) - dir * total / r / 2;
    chars.forEach(function (ch, i) {
      const step = widths[i] / r, t = a + dir * step / 2;
      g.save(); g.translate(cx + r * Math.cos(t), cy + r * Math.sin(t)); g.rotate(t + (bottom ? -Math.PI / 2 : Math.PI / 2));
      g.fillText(ch, 0, 0); g.restore();
      a += dir * step;
    });
  }

  /* הסמל שבמרכז החותמת: חתוך מהלוגו עצמו ומוקטן. pick: אילו פיקסלים של הלוגו הם "דיו" */
  function emblem(g, logo, spec, x, y, w, h) {
    const b = spec.box, bw = b[2] - b[0], bh = b[3] - b[1], s = Math.min(w / bw, h / bh), tw = Math.round(bw * s), th = Math.round(bh * s);
    const c = canvasOf(bw, bh), cg = c.getContext('2d'); cg.drawImage(logo, b[0], b[1], bw, bh, 0, 0, bw, bh);
    const img = cg.getImageData(0, 0, bw, bh), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      const on = d[i + 3] > 130 && (spec.pick === 'solid' || (spec.pick === 'dark' ? lum < 105 : lum > 135));
      d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = on ? 255 : 0;
    }
    cg.putImageData(img, 0, 0);
    g.drawImage(c, 0, 0, bw, bh, Math.round(x + (w - tw) / 2), Math.round(y + (h - th) / 2), tw, th);
  }

  /* ---------- חותמות ---------- */
  function ring(g, cx, cy, r, width) { g.lineWidth = width; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  const STAMPS = {
    round: function (g, logo, k, t) {                                            // עגולה: טבעת כפולה, טקסט על הקשת, והסמל במרכז
      const c = 46;
      ring(g, c, c, 43.5, 3); ring(g, c, c, 39.5, 1); ring(g, c, c, 25, 1);
      g.font = FONT(11); arcText(g, t.top, c, c, 32.5, false, 0.6);
      g.font = FONT(9); arcText(g, t.bottom, c, c, 32.5, true, 0.5);
      [-1, 1].forEach(function (s) { const x = c + s * 32; g.fillRect(x - 1, c - 3, 3, 7); g.fillRect(x - 3, c - 1, 7, 3); });
      emblem(g, logo, k.emblem, c - 18, c - 19, 36, 37);
    },
    seal: function (g, logo, k, t) {                                             // חותם ממשלתי: שוליים משוננים
      const c = 48;
      for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; g.beginPath(); g.arc(c + 45 * Math.cos(a), c + 45 * Math.sin(a), 2.2, 0, Math.PI * 2); g.fill(); }
      ring(g, c, c, 42, 2); ring(g, c, c, 26.5, 2);
      g.font = FONT(11); arcText(g, t.top, c, c, 34.5, false, 0.8);
      g.font = FONT(9); arcText(g, t.bottom, c, c, 34.5, true, 0.5);
      [-1, 1].forEach(function (s) { g.beginPath(); g.arc(c + s * 34.5, c, 2.5, 0, Math.PI * 2); g.fill(); });
      emblem(g, logo, k.emblem, c - 20, c - 20, 40, 40);
    },
    box: function (g, logo, k, t) {                                              // מלבנית: הצלב בצד ושתי שורות
      g.lineWidth = 3; g.strokeRect(1.5, 1.5, 115, 59); g.lineWidth = 1; g.strokeRect(5.5, 5.5, 107, 51);
      emblem(g, logo, k.emblem, 9, 17, 24, 28);
      g.fillRect(37, 11, 1, 40);
      g.font = FONT(11); g.fillText(t.top, 75, 21, 70);
      g.fillRect(45, 31, 60, 1);
      g.font = FONT(10); g.fillText(t.bottom, 75, 43, 70);
    },
  };
  function drawStamp(target, kind) {
    const k = KINDS[kind], t = { top: textOf('paper.stamp.' + kind + '.top'), bottom: textOf('paper.stamp.' + kind + '.bottom') };
    target.width = Math.round(k.size[0] * FINE) * UP; target.height = Math.round(k.size[1] * FINE) * UP;
    return Promise.all([load(DIR + (k.emblem.src || kind) + '.png'), fonts(t.top + t.bottom)]).then(function (r) {
      const c = canvasOf(Math.round(k.size[0] * FINE), Math.round(k.size[1] * FINE)), g = c.getContext('2d');
      g.scale(FINE, FINE);
      g.fillStyle = g.strokeStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
      STAMPS[k.stamp](g, r[0], k, t);
      scaleTo(target, inked(c, k.ink, 238, kind.length * 131 + 7, true, 100));
    });
  }

  /* ---------- חתימות יד: קו אחד מתפתל לכל גוף. M = התחלה, C = עקומה ---------- */
  const SIGNS = {
    city:   ['M 74 22 C 82 2 66 -2 66 14 C 66 30 76 30 60 18 C 52 12 52 26 46 24 C 40 22 46 8 40 12 C 34 18 36 30 28 22 C 24 18 22 18 18 24', 'M 84 27 C 62 22 30 34 6 29'],
    health: ['M 80 10 C 70 8 74 30 66 28 C 58 26 70 2 60 6 C 52 10 58 26 50 22 C 44 18 50 14 42 18 C 34 24 42 32 30 24 C 22 18 30 8 20 16 C 14 22 12 24 6 20', 'M 62 15 C 50 14 36 16 26 13'],
    gov:    ['M 70 30 C 76 14 80 0 72 4 C 64 8 62 30 68 24 C 74 16 56 12 54 22 C 52 30 62 24 52 20 C 44 17 46 6 40 10 C 32 18 44 28 32 25 C 22 22 24 14 14 22', 'M 88 20 C 70 32 36 26 8 33'],
  };
  function drawSignature(target, kind) {
    const c = canvasOf(94, 38), g = c.getContext('2d');
    g.strokeStyle = '#000'; g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round';
    SIGNS[kind].forEach(function (path, i) { g.lineWidth = i ? 1.2 : 1.6; g.stroke(new Path2D(path)); });
    scaleTo(target, inked(c, KINDS[kind].pen, 240, 5, false));
  }

  /* ---------- הטופס עצמו ---------- */
  function fill(node, text, standName) {                           // {name} = שם הדוכן. כטקסט בלבד, כדי ששום שם לא יהפוך לקוד
    text.split('{name}').forEach(function (part, i) { if (i) node.appendChild(el('bdi', '', standName)); node.appendChild(document.createTextNode(part)); });
    return node;
  }
  const UNMARKED = /^בניגוד לכך\s*,?\s*/;                          // מילות קישור בתחילת שורה מסומנת: המרקר מדלג עליהן
  function markText(node, text, standName, cls) {                  // שורה שסומנה במרקר: מוסיף אותה ל-node, ומחזיר את החלק המסומן
    const m = UNMARKED.exec(text), cut = m ? m[0].length : 0;
    if (cut) { const lead = fill(el('span'), text.slice(0, cut).replace(/\s+$/, ''), standName); lead.style.whiteSpace = 'nowrap'; node.appendChild(lead); node.appendChild(document.createTextNode(' ')); }       // "בניגוד לכך," נשאר תמיד יחד באותה שורה
    const span = fill(el('span', cls || 'pb-mark'), text.slice(cut), standName); node.appendChild(span);
    return span;
  }
  function heading(standName, text) {                              // מהגרש הראשון מתחילה השורה השנייה
    const h = el('h4', 'paper-head'), tpl = text || textOf('paper.heading'), q = tpl.indexOf('"');
    const line = function (s) { return fill(el('span'), s, standName); };
    if (q > 0) { h.appendChild(line(tpl.slice(0, q).trim())); h.appendChild(line(tpl.slice(q))); } else h.appendChild(line(tpl));
    return h;
  }
  // מחלק את שורות המסמך: מה הולך לראש הדף, מה לגוף ומה לחתימה (לפי הדגלים ותחילת השורה, ראו documents.js)
  function parts(entries) {
    const out = { dept: [], meta: [], to: '', sign: [], blocks: [] };
    (entries || []).forEach(function (e) {
      const t = e.show, f = e.flags || {};
      let m;
      const before = out.blocks.length;
      if (f.subject) out.blocks.push({ cls: 'pb-subject', text: t, keep: true });
      else if (f.dept) out.dept.push(t);
      else if (f.meta) out.meta.push(t);
      else if (f.to) out.to = t;
      else if (f.sign) out.sign.push(t);
      else if (/^הנדון:/.test(t)) out.blocks.push({ cls: 'pb-subject', text: t, keep: true });
      else if (/^\*\s+/.test(t)) out.blocks.push({ cls: 'pb-bullet', text: t.replace(/^\*\s+/, '') });
      else if ((m = /^(\d+)\.\s+(.*)$/.exec(t))) out.blocks.push(/\.$/.test(t) ? { cls: 'pb-num', num: m[1], text: m[2] } : { cls: 'pb-section', num: m[1], text: m[2], keep: true });
      else if (/^(העתק|הערה):/.test(t)) out.blocks.push({ cls: 'pb-note', text: t });
      else out.blocks.push({ cls: 'pb-p', text: t, keep: /:$/.test(t) });             // keep: לא נשארת לבד בתחתית דף
      if (f.mark && out.blocks.length > before) out.blocks[out.blocks.length - 1].mark = true;      // שורה שסומנה במרקר
    });
    return out;
  }
  function blockEl(b, standName) {
    const n = el('p', b.cls);
    if (b.num) n.dataset.num = b.num + '.';
    if (b.mark) { markText(n, b.text, standName); return n; }
    return fill(n, b.text, standName);
  }
  // דף אחד. first: עם לוגו וכותרת. בדף המשך אין, ונשאר יותר מקום לטקסט
  function page(kind, standName, p, first, size) {                 // p.noHead: בלי הכותרת הקבועה (שורת "לכבוד" של המסמך עצמו עדיין מופיעה)
    const k = KINDS[kind], a = el('article', 'paper paper-' + kind + (first ? '' : ' paper-next'));
    a.dir = p.ltr ? 'ltr' : 'rtl'; a.style.backgroundImage = 'url(' + paperBg(kind) + ')';
    if (first) {
      if (k.bsd) a.appendChild(el('div', 'paper-bsd', textOf('paper.bsd')));
      if (p.meta.length) { const m = el('div', 'paper-meta'); p.meta.forEach(function (t) { m.appendChild(fill(el('div'), t, standName)); }); a.appendChild(m); }
      const logo = el('img', 'paper-logo'); logo.src = DIR + kind + '.png'; logo.alt = ''; logo.draggable = false; a.appendChild(logo);
      p.dept.forEach(function (t) { a.appendChild(fill(el('div', 'paper-dept'), t, standName)); });
      a.appendChild(el('div', 'paper-rule'));
      if (p.to || !p.noHead) a.appendChild(heading(standName, p.to));
    }
    const body = el('div', 'paper-body'); body.style.fontSize = size + 'px'; a.appendChild(body);
    a.appendChild(el('div', 'paper-band'));
    return a;
  }
  // תחתית הדף האחרון: חתימת היד והחותמת בצד שמאל, ולידן השורות המודפסות של החתימה
  function footer(kind, standName, p) {
    const k = KINDS[kind], foot = el('div', 'paper-foot'), mark = el('div', 'paper-mark'), sign = el('canvas', 'paper-sign'), stamp = el('canvas', 'paper-stamp');
    drawSignature(sign, kind); drawStamp(stamp, kind);
    stamp.style.width = k.size[0] * 0.75 + 'px'; stamp.style.transform = 'rotate(' + k.tilt + 'deg)';
    mark.appendChild(sign); mark.appendChild(el('i', 'paper-line')); mark.appendChild(stamp);
    foot.appendChild(mark);
    if (p.sign.length) { const s = el('div', 'paper-signed'); s.dir = 'rtl'; p.sign.forEach(function (t) { s.appendChild(fill(el('div'), t, standName)); }); foot.appendChild(s); }
    return foot;
  }
  function overflows(a) { const b = a.querySelector('.paper-body'); return b.scrollHeight > b.clientHeight + 1; }
  // עימוד בתוך host (אלמנט מוסתר שנמצא בדף, כדי שאפשר יהיה למדוד)
  function layoutForm(host, kind, standName, entries, noHead, ltr) {
    const p = parts(entries);
    p.noHead = noHead; p.ltr = ltr;                               // ltr: מסמך באנגלית
    for (let i = 0; i < BODY_SIZES.length; i++) {                    // קודם מנסים דף אחד
      const a = page(kind, standName, p, true, BODY_SIZES[i]), body = a.querySelector('.paper-body');
      p.blocks.forEach(function (b) { body.appendChild(blockEl(b, standName)); });
      a.insertBefore(footer(kind, standName, p), a.lastChild);
      host.appendChild(a);
      if (!overflows(a)) return [a];
      a.remove();
    }
    const size = BODY_SIZES[0], pages = [];
    let a = null, on = [];                                            // on: השורות שבדף הנוכחי
    const open = function () { a = page(kind, standName, p, !pages.length, size); host.appendChild(a); pages.push(a); on = []; };
    const put = function (b) { const n = blockEl(b, standName); a.querySelector('.paper-body').appendChild(n); on.push({ b: b, n: n }); };
    const turn = function (b) {                                       // b לא נכנסת: דף חדש, וכותרות שנשארו בתחתית עוברות איתה
      const carry = [];
      while (on.length > 1 && on[on.length - 1].b.keep) { const x = on.pop(); x.n.remove(); carry.unshift(x.b); }
      open(); carry.forEach(put); if (b) put(b);
    };
    open();
    p.blocks.forEach(function (b) {
      put(b);
      if (overflows(a) && on.length > 1) { on.pop().n.remove(); turn(b); }
    });
    const foot = footer(kind, standName, p);
    a.insertBefore(foot, a.lastChild);
    if (overflows(a) && on.length > 1) {                              // החתימה לא נכנסת: היא עוברת לדף הבא יחד עם השורה האחרונה
      foot.remove();
      const last = on.pop(); last.n.remove(); turn(last.b);
      a.insertBefore(foot, a.lastChild);
    }
    pages.forEach(function (x, i) { x.insertBefore(el('div', 'paper-pageno', textOf('paper.page').replace('{page}', i + 1).replace('{pages}', pages.length)), x.lastChild); });
    return pages;
  }

  /* ---------- חותמת הפלאפל (למכתב המקומט): התמונה של בני, ורק הכיתוב התחתון מוחלף. bottom ריק = המקור ---------- */
  const FS = { cx: 128.5, cy: 127, r0: 57.5, r1: 104.5, a0: 30, a1: 150, textR: 82, px: 2, font: 24, red: [165, 14, 16] };
  function falafelStamp(target, bottom) {
    return Promise.all([load(DIR + 'falafel.png'), fonts(bottom || 'א')]).then(function (res) {
      const img = res[0], w = img.width, h = img.height;
      target.width = w; target.height = h;
      const g = target.getContext('2d'); g.drawImage(img, 0, 0);
      if (!bottom) return;
      const data = g.getImageData(0, 0, w, h), d = data.data, orig = new Uint8ClampedArray(d), R = rng(11);
      const sample = function (r, deg) { const x = Math.round(FS.cx + r * Math.cos(deg * Math.PI / 180)), y = Math.round(FS.cy + r * Math.sin(deg * Math.PI / 180)); return (y * w + x) * 4; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {                    // מוחקים את הכיתוב הישן: ממלאים בוורוד שלידו
        const dx = x - FS.cx, dy = y - FS.cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
        if (r < FS.r0 || r > FS.r1 || a < FS.a0 || a > FS.a1) continue;
        const right = sample(r, 26), left = sample(r, 154), t = Math.max(0, Math.min(1, (dx / r + 0.9) / 1.8)), n = (R() - 0.5) * 4, i = (y * w + x) * 4;
        for (let c = 0; c < 4; c++) d[i + c] = orig[left + c] * (1 - t) + orig[right + c] * t + (c < 3 ? n : 0);
      }
      g.putImageData(data, 0, 0);
      const small = canvasOf(Math.ceil(w / FS.px), Math.ceil(h / FS.px)), s = small.getContext('2d');
      s.fillStyle = '#000'; s.textAlign = 'center'; s.textBaseline = 'middle'; s.font = FONT(FS.font);
      arcText(s, bottom, FS.cx / FS.px, FS.cy / FS.px, FS.textR / FS.px, true, 1.4);
      g.imageSmoothingEnabled = false; g.drawImage(inked(small, FS.red, 255, 3, false, 105), 0, 0, small.width * FS.px, small.height * FS.px);
    });
  }

  /* ================= המכתב הממשלתי המקומט ומוכתם הדם =================
     שלוש שכבות קנבס: הנייר עצמו (צורה לא מלבנית, מסגרת עקומה), הקמטים שעוברים גם מעל הכתוב, והדם מעל הכול.
     הכל מצויר לפי הגובה של המכתב, כך שטקסט ארוך מאריך גם את הנייר. */
  const PX = 2;                                                    // פיקסל של נייר = 2×2 על המסך

  function polyline(g, pts, width, color) {                        // קו מפוקסל בלי החלקה
    g.fillStyle = color;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) || 1;
      for (let s = 0; s <= n; s++) g.fillRect(Math.round(a[0] + (b[0] - a[0]) * s / n), Math.round(a[1] + (b[1] - a[1]) * s / n), width, width);
    }
  }
  function wobbly(R, a, b, step, amp) {                            // קטע ישר שנשבר לנקודות עם סטייה
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / step)), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len, out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = i === 0 || i === n ? 0.4 : 1, o = (R() - 0.5) * 2 * amp * k;
      out.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]);
    }
    return out;
  }
  function inside(pts, x, y) {
    let on = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) on = !on;
    }
    return on;
  }
  /* קו המתאר: ארבע פינות עקומות, שוליים משוננים, שני קרעים, ופינה שמאלית עליונה מקופלת */
  function outline(R, W, H) {
    const j = function (v) { return v + R() * 5; }, ear = 22;
    const tr = [W - j(4), j(3)], br = [W - j(7), H - j(8)], bl = [j(9), H - j(3)], earTop = [ear + 6, j(3)], earSide = [j(3), ear + 9];
    let pts = [];
    const edge = function (a, b, notch) {
      const line = wobbly(R, a, b, 11, 2.6);
      if (notch) {
        const i = Math.floor(line.length * notch.at), p = line[i], q = line[i + 1];
        line.splice(i + 1, 0, [(p[0] + q[0]) / 2 + notch.dx, (p[1] + q[1]) / 2 + notch.dy]);
      }
      pts = pts.concat(line.slice(0, -1));
    };
    edge(earTop, tr, { at: 0.62, dx: 1, dy: 8 });
    edge(tr, br, { at: 0.43, dx: -11, dy: 2 });
    edge(br, bl, { at: 0.3, dx: 2, dy: -7 });
    edge(bl, earSide, { at: 0.38, dx: 9, dy: -1 });
    pts.push(earSide);
    return { pts: pts, ear: [earSide, earTop] };
  }
  /* הקמטים: פאות (כל אחת משופעת אחרת), קו בין פאה לפאה, וכמה קפלים ארוכים. ערך שלילי = צל */
  function wrinkles(R, W, H) {
    const cell = 54, cols = Math.ceil(W / cell) + 2, rows = Math.ceil(H / cell) + 2, seeds = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) seeds.push({ x: (i - 1 + R()) * cell, y: (j - 1 + R()) * cell, b: R() * 2 - 1, sx: R() * 2 - 1, sy: R() * 2 - 1 });
    const v = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ci = Math.floor(x / cell) + 1, cj = Math.floor(y / cell) + 1;
      let a = null, b = null, da = 1e9, db = 1e9;
      for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) {
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const s = seeds[j * cols + i], d = Math.hypot(x - s.x, y - s.y);
        if (d < da) { b = a; db = da; a = s; da = d; } else if (d < db) { b = s; db = d; }
      }
      let k = a.b * 8 + (a.sx * (x - a.x) + a.sy * (y - a.y)) * 0.4;
      if (db - da < 1.3) k += (a.b - b.b) * 9;                    // קו חזק רק איפה ששתי הפאות באמת שונות, אחרת זה נראה כמו אבנים
      v[y * W + x] = k + (R() - 0.5) * 5;
    }
    const folds = [[[0, H * 0.31], [W, H * 0.24]], [[0, H * 0.66], [W, H * 0.71]], [[W * 0.58, 0], [W * 0.31, H]], [[W * 0.05, H * 0.9], [W * 0.72, H * 0.47]], [[W * 0.66, H * 0.05], [W, H * 0.42]]];
    folds.forEach(function (f) {
      const line = wobbly(R, f[0], f[1], 28, 4);
      for (let s = 1; s < line.length; s++) {
        const p = line[s - 1], q = line[s], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
        for (let t = 0; t < n; t++) {
          const x = Math.round(p[0] + (q[0] - p[0]) * t / n), y = Math.round(p[1] + (q[1] - p[1]) * t / n), fade = 0.55 + 0.45 * Math.sin((s - 1 + t / n) / (line.length - 1) * Math.PI);
          [[-2, -5], [-1, -11], [0, -21], [1, 15], [2, 7]].forEach(function (o) { const yy = y + o[0]; if (x >= 0 && x < W && yy >= 0 && yy < H) v[yy * W + x] += o[1] * fade; });
        }
      }
    });
    return v;
  }
  function paintPaper(base, over, ruleY, seed) {
    const W = base.width, H = base.height, R = rng(seed), shape = outline(R, W, H), v = wrinkles(R, W, H), tone = [226, 214, 182];
    const mask = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = inside(shape.pts, x + 0.5, y + 0.5) ? 1 : 0;
    const on = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1; };
    const bg = base.getContext('2d'), og = over.getContext('2d'), a = bg.createImageData(W, H), b = og.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!on(x, y)) continue;
      const i = (y * W + x) * 4, rim = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
      let near = 0;
      for (let d = 2; d <= 8 && !near; d += 2) if (!on(x - d, y) || !on(x + d, y) || !on(x, y - d) || !on(x, y + d)) near = 9 - d;
      const dirt = near * 3.2;
      a.data[i] = rim ? 112 : tone[0] - dirt; a.data[i + 1] = rim ? 92 : tone[1] - dirt * 1.2; a.data[i + 2] = rim ? 58 : tone[2] - dirt * 1.5; a.data[i + 3] = 255;
      const k = v[y * W + x];
      if (k < 0) { b.data[i] = 74; b.data[i + 1] = 52; b.data[i + 2] = 22; b.data[i + 3] = Math.min(105, -k * 2.5); }
      else { b.data[i] = 255; b.data[i + 1] = 251; b.data[i + 2] = 232; b.data[i + 3] = Math.min(150, k * 4.6); }
    }
    bg.putImageData(a, 0, 0); og.putImageData(b, 0, 0);

    // הפינה המקופלת: גב הנייר, בהיר יותר, עם צל מתחתיו
    const e = shape.ear, tip = [e[1][0] - 3, e[0][1] - 4];
    const flap = function (g, dx, dy, color) { g.fillStyle = color; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (inside([[e[0][0] + dx, e[0][1] + dy], [e[1][0] + dx, e[1][1] + dy], [tip[0] + dx, tip[1] + dy]], x + 0.5, y + 0.5)) g.fillRect(x, y, 1, 1); };
    flap(bg, 3, 3, 'rgba(70,50,22,.45)'); flap(bg, 0, 0, '#cbb78a');
    polyline(bg, [e[0], tip, e[1]], 1, '#8a7348'); polyline(bg, [e[0], e[1]], 1, '#f4ead0');

    // המסגרת הכחולה: כבר לא מלבן, ונקטעת במקומות שבהם הדפוס התקלף
    const frame = function (inset, width, color, amp) {
      const j = function () { return (R() - 0.5) * 6; };
      const c = [[inset + 6 + j(), inset + j()], [W - inset + j(), inset + 3 + j()], [W - inset - 4 + j(), H - inset + j()], [inset + 2 + j(), H - inset - 5 + j()]];
      const start = [inset + 24, inset + 1], side = [inset + 2, inset + 30];
      const path = [start].concat(wobbly(R, start, c[1], 17, amp).slice(1), wobbly(R, c[1], c[2], 17, amp).slice(1), wobbly(R, c[2], c[3], 17, amp).slice(1), wobbly(R, c[3], side, 17, amp).slice(1));
      path.push(start);
      for (let i = 1; i < path.length; i++) if (R() > 0.06) polyline(bg, [path[i - 1], path[i]], width, color);
    };
    frame(14, 2, '#27356a', 2.8); frame(19, 1, '#4a568a', 2.8);

    // הקו שמתחת ללוגו: כפול, עקום, עם מעוין
    const mid = W / 2, span = W * 0.26, y0 = ruleY;
    const l1 = wobbly(R, [mid - span, y0 + 2], [mid + span, y0 - 2], 14, 1.2);
    polyline(bg, l1, 2, '#27356a'); polyline(bg, l1.map(function (p) { return [p[0] + 1, p[1] + 4]; }), 1, '#27356a');
    bg.fillStyle = '#27356a'; for (let d = -3; d <= 3; d++) bg.fillRect(Math.round(mid) + d, Math.round(y0) - 3 + Math.abs(d), 1, 7 - 2 * Math.abs(d));
    bg.globalCompositeOperation = 'destination-in';                // שום קו לא יוצא מגבולות הנייר
    const m = canvasOf(W, H), mg = m.getContext('2d'), mi = mg.createImageData(W, H);
    for (let i = 0; i < W * H; i++) mi.data[i * 4 + 3] = mask[i] ? 255 : 0;
    mg.putImageData(mi, 0, 0); bg.drawImage(m, 0, 0); bg.globalCompositeOperation = 'source-over';
    return m;
  }
  function paintBlood(target, mask, seed, spot) {                 // spot: המקום של {כתם דם} בפיקסלים של הקנבס
    const W = target.width, H = target.height, R = rng(seed + 5), g = target.getContext('2d');
    const c = canvasOf(W, H), x = c.getContext('2d');
    const dot = function (cx, cy, r, color) {
      x.fillStyle = color;
      for (let yy = Math.floor(cy - r); yy <= cy + r; yy++) for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r * r + 0.3) x.fillRect(xx, yy, 1, 1);
    };
    const blot = function (cx, cy, r, color) {                     // כתם עם שוליים לא סדירים
      const n = 26, pts = [];
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.66 + R() * 0.45 + (R() < 0.16 ? R() * 0.65 : 0)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
      x.fillStyle = color;
      for (let yy = Math.floor(cy - r * 2); yy <= cy + r * 2; yy++) for (let xx = Math.floor(cx - r * 2); xx <= cx + r * 2; xx++) if (inside(pts, xx + 0.5, yy + 0.5)) x.fillRect(xx, yy, 1, 1);
    };
    const splash = function (cx, cy, r, drops, reach) {
      blot(cx, cy, r, '#8c0d09'); blot(cx + r * 0.1, cy - r * 0.05, r * 0.68, '#a8140e'); blot(cx - r * 0.2, cy + r * 0.15, r * 0.34, '#6a0805');
      for (let i = 0; i < drops; i++) {
        const a = R() * Math.PI * 2, d = r * (1.15 + R() * reach), size = Math.max(0.5, (1 - (d / r - 1) / (reach + 0.4)) * (0.6 + R() * 2.4));
        const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
        dot(px, py, size, R() < 0.5 ? '#8c0d09' : '#a8140e');
        if (R() < 0.4) polyline(x, [[px, py], [px - Math.cos(a) * size * 4, py - Math.sin(a) * size * 4]], 1, '#8c0d09');
      }
    };
    const drip = function (px, py, len) {
      polyline(x, wobbly(R, [px, py], [px + (R() - 0.5) * 3, py + len], 7, 0.8), 2, '#8c0d09');
      dot(px + 0.5, py + len, 2.2, '#8c0d09');
    };
    if (spot) {                                                    // הכתם יוצא מהמילה האחרונה: מריחה שנגררת שמאלה ולמטה, ובסופה השלולית
      const ex = spot.x - 62, ey = Math.min(H - 22, spot.y + 17);
      for (let t = 0; t <= 1; t += 0.012) {
        const cx = spot.x - (spot.x - ex) * t, cy = spot.y + (ey - spot.y) * t * t, thick = 1 + t * 5.5;
        for (let q = -Math.ceil(thick); q <= thick; q++) if (R() > (1 - t) * 0.5 + (Math.abs(q) > thick - 1.2 ? 0.3 : 0)) { x.fillStyle = t < 0.6 ? '#a8140e' : '#8c0d09'; x.fillRect(Math.round(cx), Math.round(cy + q), 2, 1); }
      }
      dot(spot.x - 1, spot.y, 3, '#8c0d09');
      splash(ex - 6, ey + 1, 12, 34, 2.4);
      drip(ex - 12, ey + 7, 9); drip(ex - 3, ey + 9, 13);
    } else {
      splash(W * 0.83, H - 33, 20, 48, 2.2);                       // בלי {כתם דם}: הכתם הגדול למטה מימין, באזור שבדרך כלל ריק
      drip(W * 0.79, H - 26, 14); drip(W * 0.86, H - 28, 21); drip(W * 0.9, H - 33, 10);
    }
    splash(W * 0.9, H * 0.085, 9, 26, 3.4);                        // התזה למעלה מימין
    splash(W * 0.12, H * 0.36, 4, 12, 3);
    [[5, 0], [6, 10], [8, 20], [12, 29]].forEach(function (f, i) {   // יד מרוחה: ארבע אצבעות שנגררו מהשוליים
      const sy = H * 0.575 + f[1], sx = 2 + f[0], len = 56 - Math.abs(i - 1.5) * 10;
      for (let t = 0; t < len; t++) {
        const k = t / len, thick = (1 - k) * 3.8 + 0.4, cx = sx + t, cy = sy + t * 0.34 + Math.sin(t / 7 + i) * 0.9;
        for (let q = -Math.ceil(thick); q <= thick; q++) if (R() > k * 0.85 + (Math.abs(q) > thick - 1 ? 0.25 : 0)) { x.fillStyle = k < 0.35 ? '#8c0d09' : '#a8140e'; x.fillRect(Math.round(cx), Math.round(cy + q), 1, 1); }
      }
      dot(sx + 3, sy + 1, 4, '#7d0b08');
    });
    for (let i = 0; i < 34; i++) dot(R() * W, R() * H, R() < 0.85 ? 0.6 : 1.5, '#8c0d09');
    x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0);
    g.globalAlpha = 0.92; g.drawImage(c, 0, 0); g.globalAlpha = 1;
  }

  /* כתב יד של מישהו מפוחד: כל שורה בהזחה ובשיפוע אחרים, כל מילה קופצת, כל אות רועדת, ולקראת הסוף זה מחמיר.
     *מילים* = נלחצו חזק וגדולות.  ~מילים~ = נמחקו בקו */
  const STAIN = '\u0001';
  function handwriting(paragraphs, seed, standName) {
    const safe = String(standName).replace(/[*~{}]/g, '');
    const box = el('div', 'letter-hand'), R = rng(seed), total = paragraphs.length;
    const jit = function (a) { return (R() - 0.5) * 2 * a; };
    paragraphs.forEach(function (raw, n) {
      const text = raw.split('{name}').join(safe).replace(/\{כתם דם\}/g, ' ' + STAIN + ' ');
      const p = el('p'), fear = total > 1 ? n / (total - 1) : 0.5;
      p.style.margin = '0 ' + (R() * 1.3).toFixed(2) + 'em ' + (0.12 + R() * 0.24).toFixed(2) + 'em ' + (R() * 0.9).toFixed(2) + 'em';
      p.style.transform = 'rotate(' + (jit(0.9 + fear * 1.7) * Math.min(1, 36 / text.length)).toFixed(2) + 'deg)';          // שורה ארוכה נוטה פחות, אחרת היא עולה על השורה שלידה
      p.setAttribute('aria-label', text.split(STAIN).join('').replace(/[*~]/g, '').trim());
      let hard = false, struck = false;
      text.split(/\s+/).filter(Boolean).forEach(function (token) {
        if (token === STAIN) { p.appendChild(el('span', 'hw-stain')); return; }          // המקום שבו הדם נמרח (paintBlood)
        let word = token;
        if (word.charAt(0) === '*') { hard = true; word = word.slice(1); }
        if (word.charAt(0) === '~') { struck = true; word = word.slice(1); }
        const endHard = /\*[.,!?…:]*$/.test(word), endStruck = /~[.,!?…:]*$/.test(word);
        word = word.replace(/[*~]/g, '');
        const w = el('span', 'hw-word' + (hard ? ' hard' : '') + (struck ? ' struck' : ''));
        w.setAttribute('aria-hidden', 'true');
        w.style.transform = 'translateY(' + jit(1 + fear * 2.4).toFixed(1) + 'px) rotate(' + jit(2 + fear * 3.5).toFixed(1) + 'deg)';
        w.style.fontSize = (0.93 + R() * 0.16 + (hard ? 0.28 : 0) + (R() < fear * 0.09 ? 0.2 : 0)).toFixed(2) + 'em';
        w.style.marginInlineEnd = (0.16 + R() * 0.3).toFixed(2) + 'em';
        w.style.opacity = (0.8 + R() * 0.2).toFixed(2);
        if (/^[א-ת.,!?…:;'"()\-]+$/.test(word)) Array.from(word).forEach(function (ch) {          // רק עברית מתפרקת לאותיות: אנגלית ומספרים היו מתהפכים
          const s = el('i', '', ch);
          s.style.transform = 'translateY(' + jit(0.4 + fear * 1.5).toFixed(1) + 'px) rotate(' + jit(2.5 + fear * 6).toFixed(1) + 'deg)';
          w.appendChild(s);
        }); else w.appendChild(el('bdi', '', word));
        if (struck) w.style.setProperty('--slash', jit(7).toFixed(1) + 'deg');
        p.appendChild(w); p.appendChild(document.createTextNode(' '));
        if (endHard) hard = false;
        if (endStruck) struck = false;
      });
      box.appendChild(p);
    });
    return box;
  }

  /* החותמת של המכתב הזה היא של הפלאפל (ולא של הממשלה), והכיתוב התחתון שלה ב-paper.stamp.falafel */
  function letter(standName, paragraphs, noHead) {
    const art = el('article', 'letter'); art.dir = 'rtl';
    const base = el('canvas', 'letter-base'), over = el('canvas', 'letter-wrinkle'), blood = el('canvas', 'letter-blood'), body = el('div', 'letter-in');
    const logo = el('img', 'paper-logo'); logo.src = DIR + 'gov.png'; logo.alt = ''; logo.draggable = false;
    const rule = el('div', 'letter-rule'), hand = handwriting(paragraphs, 4177, standName);
    body.appendChild(logo); body.appendChild(rule); if (!noHead) body.appendChild(heading(standName)); body.appendChild(hand);
    const foot = el('div', 'paper-foot'), sign = el('canvas', 'paper-sign'), stamp = el('canvas', 'letter-falafel');
    drawSignature(sign, 'gov'); falafelStamp(stamp, textOf('paper.stamp.falafel'));
    foot.appendChild(sign); foot.appendChild(el('i', 'paper-line')); foot.appendChild(stamp);
    body.appendChild(foot);
    [base, body, over, blood].forEach(function (n) { art.appendChild(n); });

    let last = '';
    function offset(node) {                                       // מיקום בתוך הדף, בלי ההטיות והזום
      let x = 0, y = 0;
      for (let n = node; n && n !== art; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { x: x, y: y };
    }
    function paint() {
      const mark = hand.querySelector('.hw-stain'), at = mark ? offset(mark) : null;
      const spot = at ? { x: Math.round((at.x + mark.offsetWidth) / PX), y: Math.round((at.y + mark.offsetHeight * 0.6) / PX) } : null;
      const w = Math.round(art.offsetWidth / PX), h = Math.round(art.offsetHeight / PX), y = Math.round((offset(rule).y + rule.offsetHeight / 2) / PX);
      const key = w + 'x' + h + ':' + y + ':' + (spot ? spot.x + ',' + spot.y : '');
      if (!w || !h || key === last) return;
      last = key;
      [base, over, blood].forEach(function (c) { c.width = w; c.height = h; });
      paintBlood(blood, paintPaper(base, over, y, 90210), 90210, spot);
    }
    // מקטינים את כתב היד עד שהפתק כולו נכנס לדף. קוראים אחרי שהאלמנט בדף והגופנים נטענו
    function shrink() { for (let size = HAND.max; size >= HAND.min; size -= HAND.step) { hand.style.fontSize = size + 'px'; if (body.offsetHeight <= PAGE.h + 1) break; } }
    function covered() {                                          // מילה שנכנסת מתחת לחותמת ולחתימה שבצד שמאל
      const top = offset(foot).y + 4, right = offset(foot).x + 150;
      return Array.from(hand.querySelectorAll('.hw-word')).some(function (w) { const o = offset(w); return o.y + w.offsetHeight > top && o.x < right; });
    }
    art.fit = function () {
      foot.style.marginTop = '';
      shrink();
      if (covered()) { foot.style.marginTop = '0'; shrink(); }
      paint();
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(paint); ro.observe(art); ro.observe(body); } else setTimeout(paint, 0);
    return art;
  }

  /* ---------- בניית מסמך שלם (רשימת דפים) ותצוגה במסך מלא ---------- */
  function ready(sample) {                                         // הגופנים משנים את הגובה של הטקסט, אז מודדים רק אחרי שנטענו (ולא מחכים להם לנצח)
    if (!document.fonts) return Promise.resolve();
    const all = ['400 12px Rubik', '700 12px Rubik', '900 12px Rubik', '400 14px "Secular One"', '400 16px "Gveret Levin"'].map(function (f) { return document.fonts.load(f, sample || 'אבג'); });
    return Promise.race([Promise.all(all), new Promise(function (ok) { setTimeout(ok, 1500); })]).catch(function () {});
  }
  // doc = { icon, noHead, ltr, body: [שורות מ-CONTENT] }. מחזיר Promise של רשימת הדפים, מוכנים להצגה
  function build(doc, standName) {
    const kind = ICON_FORM[doc.icon] || 'city';
    return ready().then(function () {
      const host = el('div', 'paper-measure'); document.body.appendChild(host);
      let pages;
      if (kind === 'blood') {
        const a = letter(standName, doc.body.map(function (e) { return e.show; }), doc.noHead);
        host.appendChild(a); a.fit(); pages = [a];
      } else pages = layoutForm(host, kind, standName, doc.body, doc.noHead, doc.ltr);
      pages.forEach(function (x) { x.remove(); }); host.remove();
      return pages;
    });
  }
  // opts: { label: השם לקורא מסך, close: הכיתוב של כפתור הסגירה, parent, onClose: נקרא כשנסגר, noClose: רק הקוד סוגר }. מחזיר פונקציית סגירה
  function view(doc, standName, opts) {
    const o = opts || {}, ov = el('div', 'paper-view'), row = el('div', 'paper-pages'), x = el('button', 'paper-close', '✕');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); if (o.label) ov.setAttribute('aria-label', o.label);
    x.type = 'button'; x.setAttribute('aria-label', o.close || 'סגור');
    row.dir = 'rtl'; ov.appendChild(row); ov.appendChild(x);
    let pages = [], open = true;
    function zoom() {                                             // דף שלם בגובה המסך. מסך צר: לפי הרוחב
      if (!pages.length) return;
      const wide = (innerWidth - 40) / PAGE.w, tall = (innerHeight - 36) / (PAGE.h + 8);
      row.style.zoom = Math.max(0.5, Math.min(1.6, wide, Math.max(0.85, tall))).toFixed(3);
    }
    function close() { if (!open) return; open = false; ov.remove(); document.removeEventListener('keydown', onKey); removeEventListener('resize', zoom); if (o.onClose) o.onClose(); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    if (o.noClose) x.hidden = true;                               // הבזק בסצנה: אין סגירה ביד
    else {
      x.addEventListener('click', close);
      ov.addEventListener('pointerdown', function (e) { if (e.target === ov || e.target === row) close(); });
      document.addEventListener('keydown', onKey);
    }
    addEventListener('resize', zoom);
    (o.parent || document.body).appendChild(ov);
    if (!o.noClose) x.focus();
    build(doc, standName).then(function (list) { if (!open) return; pages = list; pages.forEach(function (p) { row.appendChild(p); }); zoom(); });
    return close;
  }

  return { build: build, view: view, letter: letter, falafelStamp: falafelStamp, markText: markText };
})();
