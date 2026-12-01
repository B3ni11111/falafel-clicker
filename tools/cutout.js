// Cuts one item out of a picture sheet (the AI-made sheets with a baked-in checkerboard "transparent" background):
// crops a region, removes the light neutral background that touches the region's border, trims the light fringe, and writes a PNG.
// No dependencies (8-bit PNG only). Scaling is an area average, so shapes stay smooth; --nearest keeps hard pixel edges.
//
// usage: node tools/cutout.js <sheet.png> <out.png> --region x0,y0,x1,y1 [--size 48] [--nearest] [--min 190] [--fringe 2]
//   --region   the item's rectangle in the sheet (x1,y1 exclusive)
//   --height n scale so the item is n pixels tall, no square canvas (middle-column row sprites)
//   --size n   fit inside an n x n transparent canvas, centred (store icons are 48). Without it the item keeps its size (middle column rows)
//   --min n    smallest brightness (0-255) counted as background (default 190)
//   --fringe n how many pixels of light, neutral edge to trim after the cut (default 2)
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1]; };
const IN = args[0], OUT = args[1];
const R = (opt('region') || '').split(',').map(Number), SIZE = +(opt('size') || 0), HEIGHT = +(opt('height') || 0), MIN = +(opt('min') || 190), FRINGE = +(opt('fringe') || 2), NEAREST = args.includes('--nearest');
if (!IN || !OUT || R.length !== 4 || R.some(isNaN)) { console.error('usage: node tools/cutout.js <sheet.png> <out.png> --region x0,y0,x1,y1 [--size 48] [--nearest]'); process.exit(1); }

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
  if (ihdr.interlace || ihdr.depth !== 8) throw new Error('only 8-bit non-interlaced PNG is supported (convert the sheet to PNG first)');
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

const img = decode(IN), W = R[2] - R[0], H = R[3] - R[1];
const px = (x, y) => { const i = ((R[1] + y) * img.w + R[0] + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2], img.rgba[i + 3]]; };
// background = light, neutral (checkerboard squares are white and light grey) or already transparent
const isBgLike = c => c[3] < 16 || (Math.min(c[0], c[1], c[2]) >= MIN && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= 16);
const bg = new Uint8Array(W * H), stack = [];
for (let x = 0; x < W; x++) { stack.push([x, 0], [x, H - 1]); }
for (let y = 0; y < H; y++) { stack.push([0, y], [W - 1, y]); }
while (stack.length) {
  const p = stack.pop(), x = p[0], y = p[1];
  if (x < 0 || y < 0 || x >= W || y >= H || bg[y * W + x] || !isBgLike(px(x, y))) continue;
  bg[y * W + x] = 1; stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}
// --all: also clear background-looking pixels that are enclosed (the gap between the legs of a stand, the inside of a handle). Only for items with no light neutral areas of their own
if (args.includes('--all')) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isBgLike(px(x, y))) bg[y * W + x] = 1;
// trim the light neutral fringe left by anti-aliasing against the checkerboard
for (let k = 0; k < FRINGE; k++) {
  const kill = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (bg[y * W + x]) continue;
    const c = px(x, y), light = Math.min(c[0], c[1], c[2]) >= MIN - 50 && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) <= 22;
    if (light && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => { const X = x + d[0], Y = y + d[1]; return X < 0 || Y < 0 || X >= W || Y >= H || bg[Y * W + X]; })) kill.push(y * W + x);
  }
  kill.forEach(i => bg[i] = 1);
}
let x0 = W, y0 = H, x1 = -1, y1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!bg[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
if (x1 < 0) { console.error('nothing left after removing the background: check --region and --min'); process.exit(1); }
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
let ow = cw, oh = ch, scale = 1;
if (SIZE) { scale = Math.min(SIZE / cw, SIZE / ch, 1); ow = Math.max(1, Math.round(cw * scale)); oh = Math.max(1, Math.round(ch * scale)); }
else if (HEIGHT) { scale = Math.min(HEIGHT / ch, 1); ow = Math.max(1, Math.round(cw * scale)); oh = Math.max(1, Math.round(ch * scale)); }
const CW = SIZE || ow, CH = SIZE || oh, offX = Math.floor((CW - ow) / 2), offY = SIZE ? CH - oh - Math.floor((CH - oh) / 4) : 0;       // sits low in the square, like the other icons
const out = Buffer.alloc(CW * CH * 4);
for (let oy = 0; oy < oh; oy++) for (let ox = 0; ox < ow; ox++) {
  let r = 0, g = 0, b = 0, a = 0, n = 0;
  const sx0 = x0 + ox / scale, sx1 = x0 + (ox + 1) / scale, sy0 = y0 + oy / scale, sy1 = y0 + (oy + 1) / scale;
  const xs = NEAREST ? [Math.floor((sx0 + sx1) / 2)] : null, ys = NEAREST ? [Math.floor((sy0 + sy1) / 2)] : null;
  for (let y = NEAREST ? ys[0] : Math.floor(sy0); y < (NEAREST ? ys[0] + 1 : Math.ceil(sy1)); y++) for (let x = NEAREST ? xs[0] : Math.floor(sx0); x < (NEAREST ? xs[0] + 1 : Math.ceil(sx1)); x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    n++; if (bg[y * W + x]) continue;
    const c = px(x, y); r += c[0]; g += c[1]; b += c[2]; a++;
  }
  if (!n || a / n < 0.5) continue;                                   // mostly background: transparent
  const o = ((oy + offY) * CW + ox + offX) * 4; out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); out[o + 3] = 255;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, encode(CW, CH, out));
console.log('item', cw + 'x' + ch, '->', ow + 'x' + oh, 'in', CW + 'x' + CH, '| wrote', OUT);
