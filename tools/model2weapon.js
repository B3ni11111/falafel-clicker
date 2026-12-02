// Turns a render of a 3D weapon model (flat light background, seen from behind like Doom's own weapons) into a pixel weapon sprite in Doom's look:
// removes the background (flood fill from the edges), shrinks it with an area filter, cools and softens the colours, adds edge shadow and a light dither.
// No dependencies. usage: node tools/model2weapon.js <in.png> <out.png> [--height 140] [--crop-bottom 500] [--tol 16] [--sat 0.55] [--cover 0.5] [--contrast 1.3] [--preview out-x4.png]
//   --crop-bottom n   keep only the first n rows (to cut a caption strip or the floor)
//   --tol n           how far a pixel may be from the background colour and still count as background
const fs = require('fs'), zlib = require('zlib');
const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--') && !/^[\d.]+$/.test(a));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : (isNaN(+args[i + 1]) ? args[i + 1] : +args[i + 1]); };
const IN = pos[0], OUT = pos[1];
if (!IN || !OUT) { console.error('usage: node tools/model2weapon.js <in.png> <out.png> [--height 140] [--crop-bottom 500] [--tol 16] [--sat 0.55] [--preview file]'); process.exit(1); }
const HEIGHT = opt('height', 140), TOL = opt('tol', 16), SAT = opt('sat', 0.55), COVER = opt('cover', 0.5), CONTRAST = opt('contrast', 1.3);

function decodePng(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8); if (type === 'IHDR') { w = buf.readUInt32BE(p + 8); h = buf.readUInt32BE(p + 12); ct = buf[p + 17]; if (buf[p + 16] !== 8) throw new Error('only 8-bit PNG'); } else if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len)); p += 12 + len; }
  const ch = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!ch) throw new Error('colour type ' + ct + ' not supported');
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, out = Buffer.alloc(w * h * 4); let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) { const a = i >= ch ? line[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0; let v = line[i]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += (pa <= pb && pa <= pc) ? a : pb <= pc ? b : c; } line[i] = v & 255; }
    for (let x = 0; x < w; x++) { out[(y * w + x) * 4] = line[x * ch]; out[(y * w + x) * 4 + 1] = line[x * ch + 1]; out[(y * w + x) * 4 + 2] = line[x * ch + 2]; out[(y * w + x) * 4 + 3] = ch === 4 ? line[x * ch + 3] : 255; }
    prev = line;
  }
  return { w, h, rgba: out };
}
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const src = decodePng(fs.readFileSync(IN)), CH = opt('crop-bottom', src.h), W0 = src.w, H0 = Math.min(CH, src.h);
const at = (x, y) => (y * W0 + x) * 4;
// 1) background colour = average of the top corners; flood fill from every border pixel
const bg = [0, 1, 2].map(k => Math.round((src.rgba[at(2, 2) + k] + src.rgba[at(W0 - 3, 2) + k]) / 2));
const near = (x, y) => { const i = at(x, y), dr = src.rgba[i] - bg[0], dg = src.rgba[i + 1] - bg[1], db = src.rgba[i + 2] - bg[2]; return Math.sqrt(dr * dr + dg * dg + db * db) <= TOL; };
const isBg = new Uint8Array(W0 * H0), stack = [];
const push = (x, y) => { if (x < 0 || y < 0 || x >= W0 || y >= H0 || isBg[y * W0 + x] || !near(x, y)) return; isBg[y * W0 + x] = 1; stack.push(x, y); };
for (let x = 0; x < W0; x++) { push(x, 0); push(x, H0 - 1); } for (let y = 0; y < H0; y++) { push(0, y); push(W0 - 1, y); }
while (stack.length) { const y = stack.pop(), x = stack.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
// 2) bounding box of what is left
let x0 = W0, x1 = -1, y0 = H0, y1 = -1; for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) if (!isBg[y * W0 + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sc = HEIGHT / bh, TW = Math.max(1, Math.round(bw * sc)), TH = HEIGHT;
console.log('background', bg.join(','), '| kept box', bw + 'x' + bh, '| sprite', TW + 'x' + TH);
// 3) area-filter downscale, weighted by coverage so no light halo is left at the edges
const px = new Float32Array(TW * TH * 4);
for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
  const sx0 = x0 + tx / sc, sx1 = x0 + (tx + 1) / sc, sy0 = y0 + ty / sc, sy1 = y0 + (ty + 1) / sc; let r = 0, g = 0, b = 0, n = 0, c = 0;
  for (let y = Math.floor(sy0); y < Math.ceil(sy1) && y < H0; y++) for (let x = Math.floor(sx0); x < Math.ceil(sx1) && x < W0; x++) { n++; if (isBg[y * W0 + x]) continue; const i = at(x, y); r += src.rgba[i]; g += src.rgba[i + 1]; b += src.rgba[i + 2]; c++; }
  const o = (ty * TW + tx) * 4; if (c && c / n >= COVER) { px[o] = r / c; px[o + 1] = g / c; px[o + 2] = b / c; px[o + 3] = 1; }
}
// 4) distance from the edge (for the edge shadow)
const dist = new Int16Array(TW * TH).fill(99), q = [];
for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { if (!px[(y * TW + x) * 4 + 3]) { dist[y * TW + x] = 0; q.push(x, y); } }
for (let i = 0; i < q.length; i += 2) { const x = q[i], y = q[i + 1], d = dist[y * TW + x]; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(dd => { const nx = x + dd[0], ny = y + dd[1]; if (nx < 0 || ny < 0 || nx >= TW || ny >= TH) return; if (dist[ny * TW + nx] > d + 1) { dist[ny * TW + nx] = d + 1; q.push(nx, ny); } }); }
// 5) Doom look: cooler and calmer colours, stronger contrast, shadow at the edges, light ordered dither, 6-bit-ish steps
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], out = Buffer.alloc(TW * TH * 4);
for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
  const o = (y * TW + x) * 4; if (!px[o + 3]) continue;
  let r = px[o], g = px[o + 1], b = px[o + 2]; const l = r * 0.3 + g * 0.59 + b * 0.11;
  r = l + (r - l) * SAT; g = l + (g - l) * SAT; b = l + (b - l) * SAT;
  r *= 0.93; g *= 1.0; b *= 1.1;
  const d = dist[y * TW + x], edge = d <= 3 ? 0.55 + 0.15 * (d - 1) : 1, floor = 1 - 0.18 * (y / TH);
  const dith = (BAYER[((y & 3) << 2) + (x & 3)] / 16 - 0.5) * 9;
  const f = c => Math.max(0, Math.min(255, Math.round(((((c - 112) * CONTRAST + 112) * edge * floor + dith) / 8)) * 8));
  out[o] = f(r); out[o + 1] = f(g); out[o + 2] = f(b); out[o + 3] = 255;
}
fs.writeFileSync(OUT, encodePng(TW, TH, out));
const pv = opt('preview', null);
if (pv) { const S = 4, big = Buffer.alloc(TW * S * TH * S * 4); for (let y = 0; y < TH * S; y++) for (let x = 0; x < TW * S; x++) { const i = (((y / S) | 0) * TW + ((x / S) | 0)) * 4, o = (y * TW * S + x) * 4; const a = out[i + 3]; big[o] = a ? out[i] : 74; big[o + 1] = a ? out[i + 1] : 86; big[o + 2] = a ? out[i + 2] : 98; big[o + 3] = 255; } fs.writeFileSync(pv, encodePng(TW * S, TH * S, big)); }
console.log('wrote', OUT);
