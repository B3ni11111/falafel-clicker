/* מופע המילים של שלב המעבדה: כל המסכים בחדר מציגים בדיוק אותו דבר, את השורה שמתנגנת: טקסט שחור, ומאחוריו פלאשים של צבע.

   המילים לא כתובות בקוד: הן נקראות בזמן ריצה מתוך תגית המילים (USLT) שבתוך קובץ ה-MP3 עצמו.
   התזמון: סנכרון ידני שנשמר בדפדפן (song-sync.html), ואם אין, הערכה אוטומטית לפי אורך השיר והחלקים שלו.

   LyricShow.load(url)                 טוען את השיר: { url, title, lines, sections }
   LyricShow.timing(song, dur, sync)   זמן התחלה וסוף לכל שורה, טווח הסולו. בין סוף שורה להתחלת הבאה (אם יש רווח של ממש) המסכים מציגים גלי סאונד
   LyricShow.screen(w, h)              מסך משותף אחד: update(מצב) מצייר אותו, ו-pixels / tint משמשים את התמונה בשלב */
(function () {
  'use strict';

  const SONG_URL = 'assets/doom/songs/taking-the-long-road.mp3', SYNC_KEY = 'doom.lyricsSync.v1';

  /* ---------- קריאת התגיות מהקובץ ---------- */
  function synchsafe(b, o) { return (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3]; }
  function readTags(buf) {
    const b = new Uint8Array(buf), out = {};
    if (String.fromCharCode(b[0], b[1], b[2]) !== 'ID3') return out;
    const ver = b[3], end = 10 + synchsafe(b, 6);
    for (let o = 10; o + 10 < end && b[o];) {
      const id = String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
      const n = ver === 4 ? synchsafe(b, o + 4) : ((b[o + 4] << 24) | (b[o + 5] << 16) | (b[o + 6] << 8) | b[o + 7]);
      const d = b.subarray(o + 10, o + 10 + n);
      if (id === 'TIT2' || id === 'USLT') {
        const enc = d[0], wide = enc === 1 || enc === 2;
        let i = 1;
        if (id === 'USLT') {                                   // שפה (3 בתים) ואז תיאור שמסתיים באפס
          i = 4;
          if (wide) { while (i + 1 < d.length && (d[i] || d[i + 1])) i += 2; i += 2; } else { while (i < d.length && d[i]) i++; i++; }
        }
        out[id] = new TextDecoder(wide ? 'utf-16' : 'utf-8').decode(d.subarray(i)).replace(/\u0000/g, '').trim();
      }
      o += 10 + n;
    }
    return out;
  }

  /* שורה בסוגריים היא כותרת של חלק (בית, פזמון, סולו) ולא שורה ששרים */
  function parseLyrics(text) {
    const lines = [], sections = [];
    let sec = null;
    (text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (s) {
      const m = s.match(/^[\[(]([^\])]{1,60})[\])]$/);
      if (m) { sec = { name: m[1], first: lines.length, count: 0 }; sections.push(sec); return; }
      if (!sec) { sec = { name: 'Start', first: 0, count: 0 }; sections.push(sec); }
      sec.count++;
      lines.push({ text: s, sec: sections.length - 1 });
    });
    return { lines: lines, sections: sections };
  }

  async function load(url) {
    const res = await fetch(url || SONG_URL);
    if (!res.ok) throw new Error('song file not found');
    const buf = await res.arrayBuffer(), tags = readTags(buf), p = parseLyrics(tags.USLT);
    return { url: URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' })), title: tags.TIT2 || '', lines: p.lines, sections: p.sections };
  }

  /* ---------- תזמון ---------- */
  const isSolo = function (name) { return /solo/i.test(name); };

  function estimate(song, dur) {
    const LEAD = 11, TAIL = 12, GAP = 3.5, SOLO = 42;
    const weight = function (l) { return 14 + l.text.length; };
    let total = 0;
    song.lines.forEach(function (l) { total += weight(l); });
    let extra = LEAD + TAIL;
    song.sections.forEach(function (s, i) { if (i) extra += GAP; if (!s.count) extra += isSolo(s.name) ? SOLO : 8; });
    const perW = Math.max(0.02, (dur - extra) / Math.max(1, total));
    const times = [], ends = [];
    let t = LEAD, solo = null;
    song.sections.forEach(function (s, i) {
      if (i) t += GAP;
      if (!s.count) { const len = isSolo(s.name) ? SOLO : 8; if (isSolo(s.name)) solo = [t, t + len]; t += len; return; }
      for (let k = s.first; k < s.first + s.count; k++) { times.push(t); t += weight(song.lines[k]) * perW; ends.push(t); }
    });
    return { times: times, ends: ends, solo: solo };
  }

  function timing(song, dur, sync) {
    const est = estimate(song, dur), n = song.lines.length;
    const done = sync && sync.lines ? Math.min(n, sync.lines.length) : 0;
    const times = est.times.slice();
    if (done) {
      for (let k = 0; k < done; k++) times[k] = sync.lines[k];  // null = שורה שדילגו עליה כי היא לא מושרת
      let last = done - 1;
      while (last >= 0 && times[last] === null) last--;
      if (done < n && last >= 0) {                             // סנכרון חלקי: ההמשך נמתח בין השורה האחרונה שסומנה לסוף
        const a = est.times[last], b = sync.lines[last], scale = (dur - b) / Math.max(1, dur - a);
        for (let k = done; k < n; k++) times[k] = b + (est.times[k] - a) * scale;
      }
      for (let k = n - 1; k >= 0; k--) if (times[k] === null) times[k] = k + 1 < n ? times[k + 1] : dur;
    }
    // סוף כל שורה: מה שסומן ביד (החזקת רווח). בלי סימון: עד השורה הבאה באותו בית, ובסוף בית לפי אורך משוער, כדי שבקטעים בלי מילים יופיעו הגלים
    const ends = times.map(function (start, k) {
      const next = k + 1 < n ? times[k + 1] : dur, len = est.ends[k] - est.times[k], marked = k < done && sync.ends ? sync.ends[k] : null;
      let e = start + len;
      if (typeof marked === 'number') e = marked;
      else if (k < done) e = k + 1 < n && song.lines[k + 1].sec === song.lines[k].sec ? next : start + len * 1.2;
      return Math.max(start, Math.min(next, e));
    });
    return { times: times, ends: ends, solo: sync && sync.solo ? sync.solo : est.solo, synced: done };
  }

  function readSync() { try { return JSON.parse(localStorage.getItem(SYNC_KEY) || 'null'); } catch (e) { return null; } }
  function writeSync(s) { try { if (s) localStorage.setItem(SYNC_KEY, JSON.stringify(s)); else localStorage.removeItem(SYNC_KEY); } catch (e) { /* ignore */ } }

  /* ---------- המסך המשותף ---------- */
  const COLORS = [[255, 22, 22], [255, 255, 255], [255, 212, 0], [0, 226, 255], [255, 30, 190], [60, 255, 60], [255, 118, 0]];
  const mix = function (a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  const css = function (c) { return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; };
  const WHITE = [255, 255, 255], DIM = [70, 70, 76];

  /* שלט תקלה: משולש אזהרה ו-ERROR. on: מצב ההבהוב */
  function warning(g, w, h, on) {
    g.fillStyle = on ? '#2a0503' : '#0b0202'; g.fillRect(0, 0, w, h);
    const cx = w / 2, top = h * 0.07, base = h * 0.66, half = h * 0.35;
    const tri = function (grow, col) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, top - grow * 1.6); g.lineTo(cx + half + grow * 1.4, base + grow); g.lineTo(cx - half - grow * 1.4, base + grow); g.closePath(); g.fill(); };
    tri(3, on ? '#000' : '#4a3200'); tri(0, on ? '#ffd000' : '#5c4400'); tri(-6, on ? '#140c00' : '#0b0202');
    g.fillStyle = on ? '#ffd000' : '#5c4400'; g.fillRect(cx - 3, h * 0.27, 6, h * 0.22); g.fillRect(cx - 3, h * 0.53, 6, 6);
    g.font = '900 ' + Math.floor(h * 0.25) + 'px "Arial Black", Impact, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#ff2a14' : '#6a1208'; g.fillText('ERROR', cx, h * 0.84);
  }

  function screen(w, h) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const out = { canvas: canvas, w: w, h: h, pixels: new Uint32Array(w * h), tint: [60, 0, 0], power: 0.2, line: -1, mode: 'off' };
    let layoutKey = '', layout = null, burst = 0, burstWait = 4, lineAt = 0, beats = 0;

    function wrap(words, maxW) {
      const rows = []; let cur = '';
      words.forEach(function (x) { const next = cur ? cur + ' ' + x : x; if (cur && g.measureText(next).width > maxW) { rows.push(cur); cur = x; } else cur = next; });
      if (cur) rows.push(cur);
      return rows;
    }
    function fit(text) {
      if (layoutKey === text) return layout;
      const words = text.toUpperCase().split(/\s+/);
      let px = Math.floor(h * 0.46), rows;
      for (; px > 9; px--) {
        g.font = '900 ' + px + 'px "Arial Black", Impact, Arial, sans-serif'; rows = wrap(words, w * 0.94);
        if (rows.length * px * 1.02 <= h * 0.92 && rows.every(function (r) { return g.measureText(r).width <= w * 0.94; })) break;
      }
      layoutKey = text; layout = { px: px, rows: rows };
      return layout;
    }
    function bars(freq, y0, hh) {                              // פסי הצליל, בשחור
      const n = 32, bw = w / n;
      g.fillStyle = '#000';
      for (let i = 0; i < n; i++) { const v = freq ? freq[1 + i * 3] / 255 : 0; g.fillRect(i * bw + 1, y0 + hh - v * v * hh, bw - 2, v * v * hh + 1); }
    }
    function paint(bg) { g.fillStyle = css(bg); g.fillRect(0, 0, w, h); }

    /* s: { dt, t, playing, text, index, chorus, solo, title, beat 0..1, hit (פעימה חדשה), freq, soft (הבהובים עדינים), special: 'now' או 'error' (קרב הבוס) } */
    let turned = null, turnedFrom = null;
    out.tall = function () {                                                   // אותה תמונה מסובבת ברבע סיבוב, למסכים שעומדים לאורך
      if (turnedFrom !== out.pixels) {
        const src = out.pixels; if (!turned) turned = { w: h, h: w, data: new Uint32Array(w * h) };
        for (let y = 0; y < w; y++) for (let x = 0; x < h; x++) turned.data[y * h + x] = src[x * w + (w - 1 - y)];
        turnedFrom = src;
      }
      return turned;
    };
    function done(clean) { g.fillStyle = 'rgba(0,0,0,0.16)'; if (!clean) for (let y = Math.floor(performance.now() / 90) % 3; y < h; y += 3) g.fillRect(0, y, w, 1); out.pixels = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer); }
    function special(s) {
      out.mode = s.special; out.line = -1;
      if (s.special === 'error') { const on = (s.t * 1.5) % 1 < 0.6; warning(g, w, h, on); done(s.clean);out.tint = on ? [255, 52, 12] : [70, 10, 4]; out.power = on ? 0.3 : 0.08; return; }
      const white = Math.floor(s.t / (s.soft ? 0.6 : 0.085)) % 2 === 0;       // NOW: שחור על לבן ולבן על שחור, מהר (כשישה הבהובים בשנייה; "עדינים" בהגדרות נשאר איטי, ובפתיחת הקרב יש אזהרה)
      paint(white ? WHITE : [0, 0, 0]);
      g.save(); g.translate(w / 2, h / 2); const k = 1 + (s.beat || 0) * 0.08; g.scale(k, k);
      g.font = '900 ' + Math.floor(h * 0.6) + 'px "Arial Black", Impact, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = white ? '#000' : '#fff'; g.fillText('NOW', 0, 2, w * 0.92 / k);
      g.restore(); done(s.clean); out.tint = white ? [255, 255, 255] : [12, 12, 14]; out.power = white ? 0.55 : 0.04;
    }
    out.update = function (s) {
      if (s.special) { special(s); return; }
      if (s.hit) beats++;
      if (s.index !== out.line) { out.line = s.index; lineAt = s.t; }
      const age = s.t - lineAt;
      burstWait -= s.dt; burst -= s.dt;
      if (s.playing && s.hit && burstWait <= 0 && s.beat > 0.85 && !s.soft) { burst = 0.42; burstWait = s.chorus || s.solo ? 2.6 + Math.random() * 3 : 6 + Math.random() * 6; }
      const flick = Math.floor(s.t * 16) % 2 === 0;
      let bg, text = '', showBars = false;
      if (!s.playing) { out.mode = 'off'; bg = [90, 8, 8]; text = s.title; }
      else if (burst > 0) { out.mode = 'white'; bg = flick ? WHITE : DIM; }
      else if (s.solo) {
        out.mode = 'solo'; const c = COLORS[beats % COLORS.length];
        bg = s.soft ? mix(c, WHITE, s.beat * 0.2) : (s.beat > 0.7 && flick ? WHITE : mix(c, [0, 0, 0], 0.35 * (1 - s.beat))); showBars = true;
      } else if (s.text) {
        out.mode = 'line';
        const c = s.chorus ? COLORS[s.index % 2] : COLORS[(s.index * (s.index % 7 === 0 ? 1 : 3)) % COLORS.length];
        if (age < 0.36 && !s.soft) bg = Math.floor(age / 0.06) % 2 === 0 ? WHITE : c;
        else bg = mix(c, WHITE, s.beat * (s.soft ? 0.18 : 0.5));
        text = s.text;
      } else { out.mode = 'music'; const c = COLORS[beats % COLORS.length === 1 ? 0 : beats % COLORS.length]; bg = mix(c, [0, 0, 0], 0.55 * (1 - s.beat)); showBars = true; }
      paint(bg);
      if (showBars) bars(s.freq, h * 0.08, h * 0.92);
      if (text) {
        const box = fit(text), pop = s.playing && age < 0.2 ? 1 + (0.2 - age) * 1.1 : 1 + (s.chorus ? s.beat * 0.04 : 0);
        g.save(); g.translate(w / 2, h / 2); g.scale(pop, pop);
        g.font = '900 ' + box.px + 'px "Arial Black", Impact, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
        const lh = box.px * 1.02;
        box.rows.forEach(function (r, i) { g.fillText(r, 0, (i - (box.rows.length - 1) / 2) * lh + 1); });
        g.restore();
      }
      g.fillStyle = 'rgba(0,0,0,0.16)';
      if (!s.clean) for (let y = Math.floor(s.t * 11) % 3; y < h; y += 3) g.fillRect(0, y, w, 1);       // clean: בלי פסי הסריקה, שעל מסך ענק ונטוי הופכים לגלים
      out.pixels = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer);
      out.tint = bg;
      out.power = !s.playing ? 0.12 : out.mode === 'white' ? (flick ? 0.55 : 0.1) : out.mode === 'line' ? 0.2 + s.beat * 0.16 + (age < 0.36 && !s.soft ? 0.18 : 0) : 0.16 + s.beat * 0.28;
    };
    return out;
  }

  window.LyricShow = { warning: warning, SONG_URL: SONG_URL, load: load, readTags: readTags, parseLyrics: parseLyrics, timing: timing, readSync: readSync, writeSync: writeSync, screen: screen, isSolo: isSolo };
})();
