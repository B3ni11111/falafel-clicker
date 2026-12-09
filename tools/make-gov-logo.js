#!/usr/bin/env node
/* יוצר את הסמל ה"ממשלתי" של המסמכים (פרודיה: פקיד פלאפל עם משקפי שמש, שפם ועניבה, שני המלקחיים מהמשחק וענפי זית):
     node tools/make-gov-logo.js
   כותב את assets/documents/gov.png (הלוגו) ואת gov-seal.png (הפנים בלבד, בצבע אחד, בשביל החותמת).
   הפלאפל והמלקחיים הם ציורי המשחק עצמם. ציור 72×86, וכל פיקסל שלו 3×3 בקובץ. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const R = path.join(__dirname, '..', 'assets') + '/';
// קריאה וכתיבה של PNG: אותן פונקציות כמו ב-pix2sprite.js
const NL = String.fromCharCode(10);
const src = fs.readFileSync(path.join(__dirname, 'pix2sprite.js'), 'utf8').split(NL).map(l => l.trimEnd());
const part = src.slice(src.findIndex(l => l.startsWith('function crc32')), src.findIndex(l => l.startsWith('const img = decode'))).join(NL);
const P = new Function('fs', 'zlib', part + NL + 'return { encode: encode, decode: decode };')(fs, zlib);

const W = 72, H = 86;
const FAL = P.decode(R + 'falafel.png'), TONGS = P.decode(R + 'buildings/tongs.png');
const NAVY = '#17295c', NAVY2 = '#101d44', LIGHT = '#e9eef3', STEEL = '#9fb4c9', GOLD = '#f2c33c', RED = '#c4291e';
const buf = new Array(W * H).fill(null);
const px = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c; };
const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c); };
const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };
const art = (rows, x, y, map) => rows.forEach((r, j) => r.split('').forEach((ch, i) => { if (map[ch]) px(x + i, y + j, map[ch]); }));
const sprite = (s, x, y, flip) => { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const p = (j * s.w + i) * 4; if (s.rgba[p + 3] > 128) px(x + (flip ? s.w - 1 - i : i), y + j, '#' + [0, 1, 2].map(k => s.rgba[p + k].toString(16).padStart(2, '0')).join('')); } };
const inside = (p, X, Y) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > Y) !== (b[1] > Y) && X < (b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } return on; };

// המגן
const SHAPE = [[1, 0], [71, 0], [72, 1], [72, 58], [69, 68], [60, 76], [48, 82], [36, 86], [24, 82], [12, 76], [3, 68], [0, 58], [0, 1]];
const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && inside(SHAPE, x + 0.5, y + 0.5);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
  let d = 9; for (let k = 1; k <= 4 && d === 9; k++) for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (Math.abs(i) + Math.abs(j) <= k && !on(x + i, y + j)) d = k;
  px(x, y, d === 1 ? NAVY2 : d === 3 ? STEEL : NAVY);
}

// ענפי זית משני הצדדים: גבעול ועלים מוארכים ומחודדים, ופה ושם זית
const OL = { a: '#b9cd7c', b: '#7f9a45', s: '#6b7f3c' };
const UP_OUT = ['a....', 'aaa..', '.aab.', '..abb', '....b'], UP_IN = ['....a', '..aaa', '.baa.', 'bba..', 'b....'];
const mirror = rows => rows.map(r => r.split('').reverse().join(''));
function branch(flip) {
  const X = x => flip ? W - 1 - x : x;
  const stem = [[24, 65], [15, 61], [9, 54], [6, 45], [6, 36], [9, 29]];
  for (let i = 1; i < stem.length; i++) line(X(stem[i - 1][0]), stem[i - 1][1], X(stem[i][0]), stem[i][1], OL.s);
  const leaf = (rows, x, y) => art(flip ? mirror(rows) : rows, flip ? W - x - 5 : x, y, OL);
  [[2, 30], [2, 38], [2, 47], [6, 55], [13, 61]].forEach(l => leaf(UP_OUT, l[0], l[1]));
  [[8, 28], [7, 37], [8, 46], [12, 53]].forEach(l => leaf(UP_IN, l[0], l[1]));
  [[5, 52], [10, 35]].forEach(o => { rect(X(o[0]) - (flip ? 1 : 0), o[1], 2, 2, '#2c3a18'); px(X(o[0]), o[1], '#6d7f45'); });
}
branch(false); branch(true);

// שני המלקחיים מהמשחק, מאחוריו, יוצאים לצדדים
sprite(TONGS, -6, 2, true); sprite(TONGS, 30, 2, false);
// הוא עצמו
sprite(FAL, 18, 20);
// משקפי שמש שחורים לגמרי: מסגרת כסופה דקה וניצוץ, בלי אישונים
const LENS = ['rrrrrrrrrrrr', 'kkkkkkkkkkkk', 'kkkkkkkgkkkk', 'kkkkkkgkkkkk', 'kkkkkgkkkkkk', 'kkkkkkkkkkkk', '.kkkkkkkkkk.', '..kkkkkkkk..'];
const G = { r: '#aeb9c6', k: '#06070a', g: '#7e91ad' };
art(LENS, 22, 30, G); art(LENS, 38, 30, G);
rect(34, 30, 4, 1, G.r); rect(34, 31, 4, 1, G.k);
line(18, 29, 21, 31, G.k); line(53, 29, 50, 31, G.k); line(18, 28, 21, 30, G.r); line(53, 28, 50, 30, G.r);
// שפם
art(['.....mmmmm.mmmmm.....', '...mmmmmmmmmmmmmmm...', '.mmmmmmmm...mmmmmmmm.', 'mmm.mmm.......mmm.mmm', 'm...................m'], 25, 42, { m: '#2a1a0c' });
// צווארון ועניבה
art(['wwww.........wwww', '.wwwwww...wwwwww.', '..wwwwwrrrwwwww..', '...wwww.rrr.wwww.'], 27, 51, { w: LIGHT, r: RED });
art(['.rrr.', '.rRr.', 'rrRrr', 'rrRrr', 'rrRrr', '.rRr.', '.rrr.', '..r..'], 33, 55, { r: RED, R: '#e8503c' });

// "ממשלתי", מימין לשמאל
const GLYPH = { mem: ['#.##.', '.#..#', '.#..#', '#...#', '#...#', '#...#', '#.###'], shin: ['#..#..#', '#..#..#', '#..#..#', '##.#..#', '##....#', '#.....#', '.#####.'], lamed: ['#....', '#....', '#....', '#####', '....#', '....#', '...#.', '..#..', '..#..'], tav: ['.#####', '..#..#', '..#..#', '..#..#', '..#..#', '..#..#', '##...#'], yod: ['###', '..#', '..#', '.#.'] };
const order = ['mem', 'mem', 'shin', 'lamed', 'tav', 'yod'];
let right = Math.round((W + order.reduce((a, k) => a + GLYPH[k][0].length + 1, 0) + order.length - 1) / 2);
order.forEach(k => { const g = GLYPH[k], up = k === 'lamed' ? 3 : 0; right -= g[0].length + 1; g.forEach((row, j) => row.split('').forEach((ch, i) => { if (ch === '#') { px(right + i, 69 + j - up, LIGHT); px(right + i + 1, 69 + j - up, LIGHT); } })); right -= 1; });


function write(file, w, h, at) {                                  // at(x, y): צבע '#rrggbb' או null
  const Z = 3, out = Buffer.alloc(w * Z * h * Z * 4);
  for (let y = 0; y < h * Z; y++) for (let x = 0; x < w * Z; x++) {
    const c = at(Math.floor(x / Z), Math.floor(y / Z));
    if (!c) continue;
    const p = (y * w * Z + x) * 4;
    for (let k = 0; k < 3; k++) out[p + k] = parseInt(c.slice(1 + k * 2, 3 + k * 2), 16);
    out[p + 3] = 255;
  }
  fs.writeFileSync(R + 'documents/' + file, P.encode(w * Z, h * Z, out));
  console.log(file, w * Z + '×' + h * Z);
}
write('gov.png', W, H, (x, y) => buf[y * W + x]);

// החותמת: קו מתאר של הכדור עם כמה פירורים, ומה שהופך אותו לפקיד (משקפיים, שפם, צווארון, עניבה) מלא
const ball = (x, y) => { const i = x - 18, j = y - 20; return i >= 0 && j >= 0 && i < FAL.w && j < FAL.h && FAL.rgba[(j * FAL.w + i) * 4 + 3] > 128; };
const FACE = { '#aeb9c6': 1, '#06070a': 1, '#2a1a0c': 1, '#e9eef3': 1, '#c4291e': 1, '#e8503c': 1 };
write('gov-seal.png', W, H, (x, y) => {
  if (y > 65) return null;                                        // בלי הכיתוב: בחותמת יש כיתוב משלה
  const c = buf[y * W + x];
  if (c && FACE[c]) return '#000000';
  if (!ball(x, y)) return null;
  const rim = !ball(x - 2, y) || !ball(x + 2, y) || !ball(x, y - 2) || !ball(x, y + 2);
  const p = ((y - 20) * FAL.w + (x - 18)) * 4, lum = FAL.rgba[p] * 0.3 + FAL.rgba[p + 1] * 0.59 + FAL.rgba[p + 2] * 0.11;
  const nearFace = [-1, 0, 1].some(j => [-1, 0, 1].some(i => FACE[buf[(y + j) * W + x + i]]));          // רווח לבן סביב הפנים, כדי שלא יידבקו לפירורים
  return rim || (!nearFace && lum > 112 && (x * 7 + y * 3) % 3 === 0) ? '#000000' : null;
});
