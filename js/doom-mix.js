/* ווליום בלייב לצד המסך, בקרב הבוס: לכל שלב מוזיקה וצלילים משלו, והמעבר ביניהם חלק. הערכים נשמרים בדפדפן. V פותח וסוגר.
   ▶ ליד שלב קופץ אליו, ו"להריץ הכל מההתחלה" מריץ את כל השלב ברצף עם מה שנבחר. השלב שרץ עכשיו מסומן.
   כשהפאנל פתוח העכבר חופשי (המשחק לא עוצר). כשמושלם: "להעתיק את הערכים", ואז קובעים אותם כברירת מחדל ב-STAGES שב-js/doom-boss.js (ו-GLOBALS כאן) */
(function () {
  'use strict';
  const KEY = 'doom.boss.mix.v2';
  /* מפתח, שם, ברירת מחדל, מינימום, מקסימום, צעד, יחידה. רק voiceOnly: מופיע כשיש קובצי דיבוב */
  const GLOBALS = [
    { k: 'trans', name: 'כמה זמן לוקח מעבר בין שלבים', def: 2, max: 6, step: 0.5, unit: ' ש\'' },
    { k: 'stab', name: 'הדקירה', def: 1, max: 1.5, step: 0.05, unit: '%' },
    { k: 'rage', name: 'טלפון: להקדים (מינוס) או לאחר את הרעידה', def: 0, min: -3, max: 2.5, step: 0.1, unit: ' ש\'' },
    { k: 'voice', name: 'דיבובים', def: 1, max: 1.5, step: 0.05, unit: '%', voiceOnly: true },
  ];
  const KINDS = [['music', 'מוזיקה', 1.6], ['sfx', 'צלילים', 1.5]];
  const own = (function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } })();
  const save = function () { try { localStorage.setItem(KEY, JSON.stringify(own)); } catch (e) { /* ignore */ } };
  let open = false, root = null, opts = null, stages = [];
  const globalOf = function (k) { return GLOBALS.filter(function (g) { return g.k === k; })[0]; };
  const get = function (k) { return typeof own[k] === 'number' ? own[k] : globalOf(k).def; };
  const stage = function (id, kind) { const v = own[id + '.' + kind]; if (typeof v === 'number') return v; const s = stages.filter(function (x) { return x.id === id; })[0]; return s ? s[kind] : 1; };
  const shown = function (v, unit) { return unit === '%' ? Math.round(v * 100) + '%' : Math.round(v * 100) / 100 + unit; };
  const listed = function () { return GLOBALS.filter(function (g) { return !g.voiceOnly || opts.voice; }); };
  const text = function () {
    return 'ווליום (מוזיקה / צלילים):\n' + stages.map(function (s, i) { return (i + 1) + '. ' + s.name + ': ' + Math.round(stage(s.id, 'music') * 100) + ' / ' + Math.round(stage(s.id, 'sfx') * 100); }).join('\n') +
      '\n' + listed().map(function (g) { return g.name + ': ' + shown(get(g.k), g.unit); }).join('\n');
  };

  function init(o) {
    if (root) return;
    opts = o; stages = o.stages;
    const el = function (tag, cls, t) { const n = document.createElement(tag); if (cls) n.className = cls; if (t !== undefined) n.textContent = t; return n; };
    root = el('div', 'shut'); root.id = 'mix'; root.dir = 'rtl';
    const box = el('div', 'box'), tab = el('button', 'tab', 'ווליום (V)'), refresh = [], blocks = {};
    const button = function (into, cls, t, fn) { const b = el('button', cls, t); b.addEventListener('click', function () { b.blur(); fn(b); }); into.appendChild(b); return b; };
    /* סליידר אחד. key: איפה נשמר, read: מה ערכו עכשיו */
    const slider = function (into, name, key, read, max, step, unit, min) {
      const row = el('label'), out = el('b'), s = el('input'), scale = unit === '%' ? 100 : 1;
      row.appendChild(el('span', '', name)); s.type = 'range'; s.dir = 'ltr'; s.min = Math.round((min || 0) * scale); s.max = Math.round(max * scale); s.step = Math.round(step * scale * 10) / 10; s.setAttribute('aria-label', name);
      const show = function () { s.value = Math.round(read() * scale * 10) / 10; out.textContent = shown(read(), unit); };
      s.addEventListener('input', function () { own[key] = s.value / scale; out.textContent = shown(own[key], unit); save(); });
      ['change', 'pointerup'].forEach(function (n) { s.addEventListener(n, function () { s.blur(); }); });       // שהחצים יחזרו למשחק
      row.appendChild(s); row.appendChild(out); into.appendChild(row); refresh.push(show); show();
    };
    box.appendChild(el('h4', '', 'ווליום, בלייב'));
    button(box, 'act run', '▶ להריץ הכל מההתחלה', function () { opts.onRestart(); });
    listed().forEach(function (g) { const wrap = el('div', 'global'); wrap.appendChild(el('span', 'name', g.name)); slider(wrap, '', g.k, function () { return get(g.k); }, g.max, g.step, g.unit, g.min); box.appendChild(wrap); });
    stages.forEach(function (st, i) {
      const block = el('div', 'stage'), head = el('div', 'head');
      head.appendChild(el('span', 'name', (i + 1) + '. ' + st.name));
      button(head, 'play', '▶', function () { opts.onJump(st.id); }).title = 'לקפוץ לשלב הזה';
      block.appendChild(head);
      KINDS.forEach(function (k) { slider(block, k[1], st.id + '.' + k[0], function () { return stage(st.id, k[0]); }, k[2], 0.05, '%'); });
      blocks[st.id] = block; box.appendChild(block);
    });
    button(box, 'act', 'להעתיק את הערכים', function (b) {
      const done = function (ok) { b.textContent = ok ? 'הועתק' : 'לא הצליח להעתיק'; setTimeout(function () { b.textContent = 'להעתיק את הערכים'; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(text()).then(function () { done(true); }, function () { done(false); }); else done(false);
    });
    button(box, 'act', 'לאפס הכל', function () { Object.keys(own).forEach(function (k) { delete own[k]; }); save(); refresh.forEach(function (f) { f(); }); });
    tab.addEventListener('click', function () { toggle(); tab.blur(); });
    root.appendChild(box); root.appendChild(tab); document.body.appendChild(root);
    document.addEventListener('keydown', function (e) { if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) toggle(); });
    let at = null;
    setInterval(function () {                                  // מסמנים את השלב שרץ, וגוללים אליו כשהעכבר לא על הפאנל
      if (!open) { at = null; return; }
      const now = opts.now(); if (now === at || !blocks[now]) return; at = now;
      Object.keys(blocks).forEach(function (id) { blocks[id].classList.toggle('now', id === now); });
      if (!root.matches(':hover')) box.scrollTop = Math.max(0, blocks[now].offsetTop - box.clientHeight * 0.4);
    }, 250);
  }
  function toggle(to) {
    open = to === undefined ? !open : !!to;
    if (root) root.classList.toggle('shut', !open);
    document.body.classList.toggle('mixing', open);            // המשחק זז הצידה, שהפאנל לא יכסה אותו
    if (opts) opts.onToggle(open);
  }

  window.DOOM_MIX = { init: init, get: get, stage: stage, toggle: toggle, isOpen: function () { return open; }, text: text };
})();
