// Draws assets/shop/tipjar.png (the tip jar icon of the pitzutzia, 46x46) in the look of the old tahini jar (yellow lid with a coin slit, round glass body)
// with a white "TIP" label like in Benny's reference. A folded green bill and three flat coins (gold, silver, copper, ellipses) lie on the floor of the jar,
// behind the glass (so they get its tint). A stick with a note comes out of the lid. Pixel by pixel, no dependencies.
// usage: node tools/make-tipjar-icon.js [out.png] [preview-x8.png]
const fs = require('fs'), zlib = require('zlib');
const OUT = process.argv[2] || 'assets/shop/tipjar.png', PREVIEW = process.argv[3] || null, S = 46;
const buf = Buffer.alloc(S * S * 4);
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function px(x, y, col, a) {                                                    // "over" compositing on a transparent canvas
  if (x < 0 || y < 0 || x >= S || y >= S) return; a = a === undefined ? 1 : a; const c = hex(col), i = (y * S + x) * 4, ba = buf[i + 3] / 255, oa = a + ba * (1 - a);
  for (let k = 0; k < 3; k++) buf[i + k] = Math.round((c[k] * a + buf[i + k] * ba * (1 - a)) / (oa || 1)); buf[i + 3] = Math.round(oa * 255);
}
const rc = (x, y, w, h, col, a) => { for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) px(x + xx, y + yy, col, a); };
const O = '#1b1208';
function ell(cx, cy, rx, ry, main, dark, hi) {                                 // a coin lying flat: an ellipse with a darker rim and a highlight
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) { const d = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (d <= 1) px(cx + x, cy + y, d > 0.62 ? dark : main); }
  px(cx - 1, cy - 1, hi); px(cx, cy - 1, hi);
}
const L = 8, R = 37, T = 19, B = 44;                                           // inner glass box (the outline is drawn around it)
// contents on the floor first: a folded bill and three flat coins
rc(13, 39, 17, 1, '#9fd08c'); rc(11, 40, 21, 1, '#8fc57d'); rc(10, 41, 23, 1, '#6fae5a'); rc(11, 42, 21, 1, '#4a8638'); rc(19, 40, 1, 2, '#3d6e2d'); rc(26, 41, 1, 1, '#3d6e2d');
ell(15, 41, 5, 2.4, '#ecbc40', '#8a5e10', '#fff3b0'); ell(27, 42, 5, 2.4, '#d4d8de', '#5a6068', '#ffffff'); ell(32, 40, 4, 2.1, '#d98a4a', '#6a3410', '#f5c89a'); ell(22, 39, 4.5, 2.1, '#ecbc40', '#8a5e10', '#fff3b0');
rc(L, T, R - L + 1, B - T + 1, '#cfeaf7', 0.32);                               // the glass is in front of everything inside
// white TIP label (a sticker on the glass, in front of the contents)
rc(12, 22, 22, 11, '#8a8a80'); rc(13, 23, 20, 9, '#fbfbf6');
const G = { T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..'], I: ['###', '.#.', '.#.', '.#.', '.#.', '###'], P: ['####.', '#...#', '####.', '#....', '#....', '#....'] };
let lx = 15; 'TIP'.split('').forEach(ch => { G[ch].forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') px(lx + x, 24 + y, '#2a2118'); }); lx += G[ch][0].length + 1; });
// glass outline with rounded corners
for (let y = T + 3; y <= B - 3; y++) { px(L - 1, y, O); px(R + 1, y, O); }
rc(L + 3, B + 1, R - L - 5, 1, O); [[L, B - 2], [L + 1, B], [L - 1, B - 1]].forEach(p => px(p[0], p[1], O)); [[R, B - 2], [R - 1, B], [R + 1, B - 1]].forEach(p => px(p[0], p[1], O));
rc(L + 3, T - 1, R - L - 5, 1, O); [[L, T], [L + 1, T - 1], [L - 1, T + 1], [L - 1, T + 2]].forEach(p => px(p[0], p[1], O)); [[R, T], [R - 1, T - 1], [R + 1, T + 1], [R + 1, T + 2]].forEach(p => px(p[0], p[1], O));
rc(L + 2, T + 3, 2, 16, '#ffffff', 0.5);                                       // shine
// neck and lid (yellow, with a coin slit)
rc(14, 16, 19, 4, '#d7f0fa', 0.35); rc(13, 16, 1, 4, O); rc(33, 16, 1, 4, O);
rc(13, 11, 21, 5, O); rc(14, 12, 19, 3, '#e8c34a'); rc(14, 14, 19, 1, '#b88a1e'); rc(18, 12, 11, 1, O);
// stick with a note, coming out of the lid
for (let s = 3; s <= 11; s++) { const sx = 27 + Math.round((11 - s) * 0.12); rc(sx, s, 3, 1, O); px(sx + 1, s, '#d6ad6c'); }
rc(28, 0, 17, 11, O); rc(29, 1, 15, 9, '#fbfbf0'); rc(31, 4, 11, 1, '#7a7a70'); rc(31, 6, 8, 1, '#7a7a70'); rc(31, 8, 10, 1, '#7a7a70'); rc(34, 0, 6, 2, '#f0d264');

function crc32(b) { let c, crc = 0xffffffff; for (let n = 0; n < b.length; n++) { c = (crc ^ b[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(w, h, rgba) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); } const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); }
fs.writeFileSync(OUT, png(S, S, buf)); console.log('wrote', OUT);
if (PREVIEW) { const Z = 8, big = Buffer.alloc(S * Z * S * Z * 4); for (let y = 0; y < S * Z; y++) for (let x = 0; x < S * Z; x++) { const i = (((y / Z) | 0) * S + ((x / Z) | 0)) * 4, o = (y * S * Z + x) * 4, a = buf[i + 3] / 255; big[o] = Math.round(buf[i] * a + 74 * (1 - a)); big[o + 1] = Math.round(buf[i + 1] * a + 56 * (1 - a)); big[o + 2] = Math.round(buf[i + 2] * a + 42 * (1 - a)); big[o + 3] = 255; } fs.writeFileSync(PREVIEW, png(S * Z, S * Z, big)); }
