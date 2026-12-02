// Converts an upscaled pixel-art picture (the kind found online: a clean grid of big blocks on a flat background) into a real sprite:
// finds the block grid, samples every cell, removes the background, merges noisy near-identical colours, crops, and writes a PNG at native size.
// No dependencies. Reproduces the picture cell for cell; it never redraws anything.
//
// usage: node tools/pix2sprite.js <in.png> <out.png> [options]
//   --range lo,hi     search range for the block size in source pixels (default 4,40)
//   --region x0,y0,x1,y1  only look inside this source rectangle (to leave out a watermark or caption)
//   --tol n           colour distance counted as "the same colour" (default 40)
//   --canvas n        centre the result in an n x n transparent canvas (error if it does not fit)
//   --grid s,ox,oy    use this block size and offsets instead of fitting them
//   --upscale n       repeat every cell n x n times (tiny sprites: an exact 2x for a 48 px icon)
//   --info            print the grid and an ASCII map, write nothing
//   --preview file    also write a 10x enlargement on grey, to compare with the original
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--') && !/^[-\d,.]+$/.test(a));
const opt = n => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1]; };
const IN = pos[0], OUT = pos[1];
const range = (opt('range') || '4,40').split(',').map(Number), tol = +(opt('tol') || 40);
const region = opt('region') ? opt('region').split(',').map(Number) : null, canvasN = opt('canvas') ? +opt('canvas') : 0;

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function encode(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function decode(file) {
  const b = fs.readFileSync(file);
  let p = 8, ihdr = null, plte = null, trns = null; const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len); p += 12 + len;
    if (type === 'IHDR') ihdr = { w: data.readUInt32BE(0), h: data.readUInt32BE(4), depth: data[8], ctype: data[9], interlace: data[12] };
    else if (type === 'PLTE') plte = data; else if (type === 'tRNS') trns = data; else if (type === 'IDAT') idat.push(data);
  }
  if (ihdr.interlace || ihdr.depth !== 8) throw new Error('only 8-bit non-interlaced PNG is supported');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ihdr.ctype], bpp = ch, stride = ihdr.w * ch;
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(stride * ihdr.h);
  for (let y = 0; y < ihdr.h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = px.subarray(y * stride, (y + 1) * stride), prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[x - bpp] : 0, up = prev ? prev[x] : 0, c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? up : c); }
      out[x] = v & 255;
    }
  }
  const rgba = Buffer.alloc(ihdr.w * ihdr.h * 4);
  for (let i = 0; i < ihdr.w * ihdr.h; i++) {
    let r, g, bl, a = 255;
    if (ihdr.ctype === 6) { r = px[i * 4]; g = px[i * 4 + 1]; bl = px[i * 4 + 2]; a = px[i * 4 + 3]; }
    else if (ihdr.ctype === 2) { r = px[i * 3]; g = px[i * 3 + 1]; bl = px[i * 3 + 2]; }
    else if (ihdr.ctype === 0) { r = g = bl = px[i]; }
    else if (ihdr.ctype === 4) { r = g = bl = px[i * 2]; a = px[i * 2 + 1]; }
    else { const k = px[i]; r = plte[k * 3]; g = plte[k * 3 + 1]; bl = plte[k * 3 + 2]; if (trns && k < trns.length) a = trns[k]; }
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = bl; rgba[i * 4 + 3] = a;
  }
  return { w: ihdr.w, h: ihdr.h, rgba };
}

const img = decode(IN);
const R0 = region ? region : [0, 0, img.w, img.h];                       // x0,y0,x1,y1 (x1,y1 exclusive)
const get = (x, y) => { const i = (y * img.w + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2]]; };
const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

// 1. the block grid: where do colour edges fall? Try block sizes (fractional, because pictures are often scaled by a non-integer factor)
const rw = R0[2] - R0[0], rh = R0[3] - R0[1], ex = new Array(rw).fill(0), ey = new Array(rh).fill(0);
for (let y = 1; y < rh - 1; y++) for (let x = 1; x < rw - 1; x++) {
  if (dist(get(R0[0] + x - 1, R0[1] + y), get(R0[0] + x, R0[1] + y)) > 70) ex[x]++;
  if (dist(get(R0[0] + x, R0[1] + y - 1), get(R0[0] + x, R0[1] + y)) > 70) ey[y]++;
}
function fit(e, n) {
  // score = share of all edge mass that falls within a 3 px window around the grid lines, minus what chance would give (3 / s), so tiny block sizes do not win by covering everything
  const total = e.reduce((a, b) => a + b, 0) || 1;
  let best = { sc: -1e9 };
  for (let s = range[0]; s <= range[1]; s += 0.01) {
    for (let o = 0; o < s; o += 0.25) {
      let m = 0; for (let k = 0; o + k * s < n; k++) { const p = Math.round(o + k * s); m += (e[p] || 0) + (e[p - 1] || 0) + (e[p + 1] || 0); }
      const sc = m / total - 3 / s;
      if (sc > best.sc) best = { sc, s, o };
    }
  }
  return best;
}
// the edge score gets close; then refine around it by what a grid is for: pixels inside one cell should all look like the cell's centre
function refine(start, n, axis) {
  let best = { err: Infinity, s: start.s, o: start.o };
  const lines = [], step = axis === 'x' ? 3 : 3, other = axis === 'x' ? rh : rw;
  for (let l = 0; l < other; l += step) lines.push(l);
  const px = (a, l) => axis === 'x' ? get(R0[0] + a, R0[1] + l) : get(R0[0] + l, R0[1] + a);
  for (let s = start.s - 0.15; s <= start.s + 0.15; s += 0.01) for (let o = start.o - 1.5; o <= start.o + 1.5; o += 0.25) {
    let err = 0, cnt = 0;
    for (let k = 0; o + k * s < n - 1; k++) {
      const a = Math.round(o + k * s) + 1, b = Math.round(o + (k + 1) * s) - 1, c = Math.min(n - 1, Math.round(o + (k + .5) * s));
      if (a < 0 || b >= n) continue;
      for (let x = a; x <= b; x++) for (let li = 0; li < lines.length; li++) { err += dist(px(x, lines[li]), px(c, lines[li])); cnt++; }
    }
    err /= Math.max(1, cnt);
    if (err < best.err) best = { err: err, s: s, o: o };
  }
  return best;
}
let fx = refine(fit(ex, rw), rw, 'x'), fy = refine(fit(ey, rh), rh, 'y');
if (opt('grid')) { const g = opt('grid').split(',').map(Number); fx = { s: g[0], o: g[1] }; fy = { s: g[0], o: g[2] }; }      // --grid size,offsetX,offsetY: skip the fit and use this grid (when noise or a cropped edge fools it)
const cols = Math.floor((rw - fx.o) / fx.s + 0.02), rows = Math.floor((rh - fy.o) / fy.s + 0.02);
console.log('block x', fx.s.toFixed(2), 'y', fy.s.toFixed(2), 'grid', cols + 'x' + rows);

// 2. one colour per cell: the median of a small window around the cell centre (robust against compression noise)
const cells = [];
for (let r = 0; r < rows; r++) {
  const row = [];
  for (let c = 0; c < cols; c++) {
    const cx = Math.round(R0[0] + fx.o + (c + .5) * fx.s), cy = Math.round(R0[1] + fy.o + (r + .5) * fy.s), rr = Math.max(1, Math.floor(Math.min(fx.s, fy.s) / 4)), vals = [[], [], []];
    for (let y = cy - rr; y <= cy + rr; y++) for (let x = cx - rr; x <= cx + rr; x++) { const p = get(Math.max(0, Math.min(img.w - 1, x)), Math.max(0, Math.min(img.h - 1, y))); for (let k = 0; k < 3; k++) vals[k].push(p[k]); }
    row.push(vals.map(v => { v.sort((a, b) => a - b); return v[v.length >> 1]; }));
  }
  cells.push(row);
}

// 3. palette: merge near-identical colours into the most common one
const masters = [];
function palIndex(c) { for (let i = 0; i < masters.length; i++) if (dist(masters[i].c, c) <= tol) { masters[i].n++; return i; } masters.push({ c: c, n: 1 }); return masters.length - 1; }
const idx = cells.map(r => r.map(palIndex));

// 4. background: flood fill (4-neighbourhood) from the border over cells that look like the border colour
const borderColors = {}; for (let c = 0; c < cols; c++) { borderColors[idx[0][c]] = (borderColors[idx[0][c]] || 0) + 1; borderColors[idx[rows - 1][c]] = (borderColors[idx[rows - 1][c]] || 0) + 1; }
for (let r = 0; r < rows; r++) { borderColors[idx[r][0]] = (borderColors[idx[r][0]] || 0) + 1; borderColors[idx[r][cols - 1]] = (borderColors[idx[r][cols - 1]] || 0) + 1; }
const bgIdx = +Object.keys(borderColors).sort((a, b) => borderColors[b] - borderColors[a])[0];
const isBg = []; for (let r = 0; r < rows; r++) isBg.push(new Array(cols).fill(false));
const stack = [];
for (let c = 0; c < cols; c++) { stack.push([0, c]); stack.push([rows - 1, c]); }
for (let r = 0; r < rows; r++) { stack.push([r, 0]); stack.push([r, cols - 1]); }
while (stack.length) {
  const p = stack.pop(), r = p[0], c = p[1];
  if (r < 0 || c < 0 || r >= rows || c >= cols || isBg[r][c]) continue;
  // --bg-green: the background is a green gradient (and maybe a darker green ground shadow), so any greenish cell connected to the border counts
  const cc = cells[r][c];
  if (idx[r][c] !== bgIdx && !(args.includes('--bg-green') && cc[1] - cc[0] >= 18 && cc[1] >= cc[2])) continue;
  isBg[r][c] = true; stack.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]);
}
// --all-bg: also clear background-coloured cells that are enclosed (gaps between columns, the inside of a handle...). Only safe when the sprite itself has no cell of that colour.
if (args.includes('--all-bg')) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (idx[r][c] === bgIdx) isBg[r][c] = true;

// 5. crop to what is left
let x0 = cols, y0 = rows, x1 = -1, y1 = -1;
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!isBg[r][c]) { if (c < x0) x0 = c; if (c > x1) x1 = c; if (r < y0) y0 = r; if (r > y1) y1 = r; }
const W = x1 - x0 + 1, H = y1 - y0 + 1;
const used = {}; for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) if (!isBg[r][c]) used[idx[r][c]] = (used[idx[r][c]] || 0) + 1;
const order = Object.keys(used).sort((a, b) => used[b] - used[a]), letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', letter = {}; order.forEach((k, i) => letter[k] = letters[i] || '?');
console.log('sprite', W + 'x' + H, 'colours', order.length);
if (args.includes('--info')) {
  order.forEach(k => console.log(letter[k], masters[k].c.join(','), 'x' + used[k]));
  for (let r = y0; r <= y1; r++) console.log(String(r - y0).padStart(2) + ' ' + cells[r].slice(x0, x1 + 1).map((_, i) => isBg[r][x0 + i] ? '.' : letter[idx[r][x0 + i]]).join(''));
  process.exit(0);
}

// 6. write
const UP = Math.max(1, +(opt('upscale') || 1)), SW = W * UP, SH = H * UP;
const CW = canvasN || SW, CH = canvasN || SH;
if (canvasN && (SW > canvasN || SH > canvasN)) { console.error('sprite ' + SW + 'x' + SH + ' does not fit the ' + canvasN + 'x' + canvasN + ' canvas'); process.exit(1); }
const offX = Math.floor((CW - SW) / 2), offY = canvasN ? Math.floor((CH - SH + 1) / 2) : 0;
const out = Buffer.alloc(CW * CH * 4);
for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) if (!isBg[r][c]) { const m = masters[idx[r][c]].c; for (let dy = 0; dy < UP; dy++) for (let dx = 0; dx < UP; dx++) { const i = (((r - y0) * UP + dy + offY) * CW + (c - x0) * UP + dx + offX) * 4; out[i] = m[0]; out[i + 1] = m[1]; out[i + 2] = m[2]; out[i + 3] = 255; } }
// --patch file.json: the changes the user asked for, as [[x, y, [r,g,b] or null], ...] in the sprite's own cell coordinates (null = transparent)
if (opt('patch')) JSON.parse(fs.readFileSync(opt('patch'), 'utf8')).forEach(function (e) {
  for (let dy = 0; dy < UP; dy++) for (let dx = 0; dx < UP; dx++) {
    const i = ((e[1] * UP + dy + offY) * CW + e[0] * UP + dx + offX) * 4;
    if (e[2]) { out[i] = e[2][0]; out[i + 1] = e[2][1]; out[i + 2] = e[2][2]; out[i + 3] = 255; } else { out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0; }
  }
});
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, encode(CW, CH, out));
const pv = opt('preview');
if (pv) {
  const S = 10, pw = CW * S, pb = Buffer.alloc(pw * CH * S * 4);
  for (let y = 0; y < CH * S; y++) for (let x = 0; x < pw; x++) { const i = (y * pw + x) * 4, j = ((Math.floor(y / S)) * CW + Math.floor(x / S)) * 4, a = out[j + 3]; pb[i] = a ? out[j] : 225; pb[i + 1] = a ? out[j + 1] : 225; pb[i + 2] = a ? out[j + 2] : 228; pb[i + 3] = 255; }
  fs.writeFileSync(pv, encode(pw, CH * S, pb));
}
console.log('wrote', OUT, CW + 'x' + CH);
