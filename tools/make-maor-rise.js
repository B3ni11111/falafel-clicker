#!/usr/bin/env node
/* ארבעת פריימי הנחיתה והקימה של מאור, מהתמונה שבני הביא: assets/reference/maor-chatgpt/sheet-02.png
     node tools/make-maor-rise.js
   כל פריים מומר משבצת אחרי משבצת (tools/pix2sprite.js), בלי לצייר שום דבר מחדש; הרקע האפור והמספרים נשארים בחוץ.
   כותב את assets/doom/maor/rise-01.png: ארבעה תאים באותו רוחב, מיושרים לרצפה, וכשאמצע שתי הנעליים באמצע התא, כדי שהוא לא יחליק בזמן שהוא קם. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), cp = require('child_process');
const R = path.join(__dirname, '..');
const NL = String.fromCharCode(10);
const src = fs.readFileSync(path.join(__dirname, 'pix2sprite.js'), 'utf8').split(NL).map(l => l.trimEnd());
const part = src.slice(src.findIndex(l => l.startsWith('function crc32')), src.findIndex(l => l.startsWith('const img = decode'))).join(NL);
const P = new Function('fs', 'zlib', part + NL + 'return { encode: encode, decode: decode };')(fs, zlib);

// [האזור בתמונה, איפה אמצע הנעליים (בפיקסלים של התמונה)]
const FRAMES = [[[60, 140, 480, 610], 348], [[590, 140, 960, 620], 842], [[1095, 130, 1480, 640], 1331], [[1645, 70, 2000, 630], 1815]];
const IN = path.join(R, 'assets', 'reference', 'maor-chatgpt', 'sheet-02.png'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rise-'));
const whole = P.decode(IN);
const frames = FRAMES.map(function (f, i) {
  const out = path.join(tmp, i + '.png');
  cp.execFileSync(process.execPath, [path.join(__dirname, 'pix2sprite.js'), IN, out, '--range', '5.8,6.4', '--region', f[0].join(','), '--tol', '4']);
  const raw = P.decode(out), n = raw.w * raw.h;
  /* הרקע: אפור בלי שום גוון. מורידים גושים כאלה שנוגעים בקצה, וגם כיסים סגורים (בין היד לרגל). המכנסיים והכובע כחלחלים, ולכן נשארים */
  const grey = function (k) { const r = raw.rgba[k * 4], g = raw.rgba[k * 4 + 1], b = raw.rgba[k * 4 + 2]; return !raw.rgba[k * 4 + 3] || (Math.max(r, g, b) - Math.min(r, g, b) <= 5 && r >= 36 && r <= 84); };
  const seen = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    if (seen[k] || !grey(k)) continue;
    const group = [k]; seen[k] = 1; let edge = false, sum = 0;
    for (let q = 0; q < group.length; q++) {
      const c = group[q], x = c % raw.w, y = (c / raw.w) | 0; sum += raw.rgba[c * 4];
      if (!x || !y || x === raw.w - 1 || y === raw.h - 1) edge = true;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { const X = x + d[0], Y = y + d[1], m = Y * raw.w + X; if (X >= 0 && Y >= 0 && X < raw.w && Y < raw.h && !seen[m] && grey(m)) { seen[m] = 1; group.push(m); } });
    }
    const mean = sum / group.length;
    if (edge || (group.length >= 5 && mean >= 50 && mean <= 76)) group.forEach(function (c) { raw.rgba[c * 4 + 3] = 0; });
  }
  let x0 = raw.w, y0 = raw.h, x1 = -1, y1 = -1;
  for (let k = 0; k < n; k++) if (raw.rgba[k * 4 + 3]) { const x = k % raw.w, y = (k / raw.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = { w: x1 - x0 + 1, h: y1 - y0 + 1 }; s.rgba = Buffer.alloc(s.w * s.h * 4);
  for (let y = 0; y < s.h; y++) raw.rgba.copy(s.rgba, y * s.w * 4, ((y0 + y) * raw.w + x0) * 4, ((y0 + y) * raw.w + x0 + s.w) * 4);
  let left = f[0][2];                                         // הקצה השמאלי של הדמות בתמונה המקורית: ממנו מודדים את מקום הנעליים
  for (let y = f[0][1]; y < f[0][3]; y++) for (let x = f[0][0]; x < left; x++) { const p = (y * whole.w + x) * 4; if (Math.abs(whole.rgba[p] - 68) + Math.abs(whole.rgba[p + 1] - 68) + Math.abs(whole.rgba[p + 2] - 68) > 90) { left = x; break; } }
  return { s: s, anchor: Math.round((f[1] - left) / 6.15) };
});
const MARGIN = 2;
const half = Math.max.apply(null, frames.map(f => Math.max(f.anchor, f.s.w - f.anchor))) + MARGIN, W = half * 2, H = Math.max.apply(null, frames.map(f => f.s.h)) + MARGIN;
const sheet = Buffer.alloc(W * frames.length * H * 4);
const cells = frames.map(function (f, i) {
  const x0 = i * W + half - f.anchor, y0 = H - f.s.h;
  for (let y = 0; y < f.s.h; y++) f.s.rgba.copy(sheet, ((y0 + y) * W * frames.length + x0) * 4, y * f.s.w * 4, (y + 1) * f.s.w * 4);
  return [i * W, H - f.s.h - MARGIN, W, f.s.h + MARGIN];
});
fs.writeFileSync(path.join(R, 'assets', 'doom', 'maor', 'rise-01.png'), P.encode(W * frames.length, H, sheet));
console.log(JSON.stringify(cells), frames.map(f => f.s.w + 'x' + f.s.h + ' @' + f.anchor).join('  '));
// תצוגה מוגדלת לבדיקה
if (process.argv[2]) {
  const K = 6, pw = W * frames.length * K, ph = H * K, big = Buffer.alloc(pw * ph * 4);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const p = (((y / K) | 0) * W * frames.length + ((x / K) | 0)) * 4, o = (y * pw + x) * 4; const on = sheet[p + 3] > 127; big[o] = on ? sheet[p] : 90; big[o + 1] = on ? sheet[p + 1] : 120; big[o + 2] = on ? sheet[p + 2] : 90; big[o + 3] = 255; }
  fs.writeFileSync(process.argv[2], P.encode(pw, ph, big));
}
