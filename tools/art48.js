// Redraws the user's two reference pictures (a sitting grey cat, a classical bank with a shekel sign) as 48x48 pixel-art icons.
// Everything is built from shapes with a palette of named roles, so the same drawing can later be recoloured (golden statue cat, bank upgrades).
// usage: node tools/art48.js cat|bank <out.png> [preview.png]   (the preview is a 10x enlargement on grey, only for checking the drawing)
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const which = process.argv[2], OUT = process.argv[3], PREVIEW = process.argv[4], VARIANT = process.argv[5] || 'base';
const N = 48;

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function encode(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// canvas of palette-role letters (null = transparent)
const px = []; for (let y = 0; y < N; y++) px.push(new Array(N).fill(null));
const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const set = (x, y, k) => { if (inb(x, y)) px[y][x] = k; };
const get = (x, y) => inb(x, y) ? px[y][x] : null;
function maskOf(test) { const m = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (test(x + .5, y + .5)) m.push([x, y]); return m; }
function paint(mask, color) { mask.forEach(function (p) { set(p[0], p[1], typeof color === 'function' ? color(p[0], p[1]) : color); }); }
// outline ring (4-neighbourhood) around a mask, drawn before the fill so the fill stays inside
function ring(mask, color) {
  const on = new Set(mask.map(p => p[0] + ',' + p[1]));
  mask.forEach(function (p) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { const x = p[0] + d[0], y = p[1] + d[1]; if (!on.has(x + ',' + y)) set(x, y, color); }); });
}
function part(test, color, outline) { const m = maskOf(test); ring(m, outline || 'K'); paint(m, color); return m; }
const ell = (cx, cy, rx, ry, a) => (x, y) => { const c = Math.cos((a || 0) * Math.PI / 180), s = Math.sin((a || 0) * Math.PI / 180), dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = -dx * s + dy * c; return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1; };
function tri(a, b, c) { return (x, y) => { const d1 = (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]), d2 = (x - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (y - c[1]), d3 = (x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1]); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); }; }
const any = (...fs) => (x, y) => fs.some(f => f(x, y));
function stroke(pts, r) { return (x, y) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)), px_ = a[0] + t * dx, py = a[1] + t * dy; if ((x - px_) * (x - px_) + (y - py) * (y - py) <= r * r) return true; } return false; }; }
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

// ---------------------------------------------------------------- palettes (role -> rgb)
const PAL = {
  base: { K: [20, 20, 24], G: [181, 184, 183], D: [112, 114, 114], W: [250, 250, 250], P: [233, 137, 165], Q: [199, 118, 140], L: [44, 181, 206], M: [21, 111, 131], H: [255, 255, 255], Y: [255, 232, 120] },
};
const BANK = { K: [2, 2, 2], A: [149, 176, 187], C: [135, 125, 134], D: [253, 253, 255], E: [36, 32, 57], S: [150, 190, 205] };

// ---------------------------------------------------------------- the cat
function drawCat() {
  // tail: behind everything, curling up on the left; dark bands by distance along the tail, pale tip
  const tailPts = [[16, 40], [9, 39], [5, 34], [4, 27]];
  const cum = [0]; for (let i = 1; i < tailPts.length; i++) cum.push(cum[i - 1] + Math.hypot(tailPts[i][0] - tailPts[i - 1][0], tailPts[i][1] - tailPts[i - 1][1]));
  const arcOf = (x, y) => { let best = 1e9, arc = 0; for (let i = 0; i < tailPts.length - 1; i++) { const a = tailPts[i], b = tailPts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)), d = Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy)); if (d < best) { best = d; arc = cum[i] + t * Math.sqrt(l2); } } return arc; };
  part(stroke(tailPts, 2.6), (x, y) => { const a = arcOf(x + .5, y + .5); return a > 18.4 ? 'W' : ((a > 5 && a < 7.6) || (a > 10.4 && a < 13) || (a > 15.4 && a < 17.6)) ? 'D' : 'G'; });
  // body (sits), chest and front legs in white
  part(ell(25, 36, 11.5, 10), 'G');
  paint(maskOf(ell(24, 38, 6.6, 8.6)), 'W');
  paint(maskOf(function (x, y) { return y < 32 && x > 31 && ell(25, 36, 11.5, 10)(x, y); }), 'D');                          // darker patch on the back
  part(any(rect(18, 37, 23.9, 44.5), rect(17, 43.2, 23.9, 45.9)), 'W'); part(any(rect(24.1, 37, 30, 44.5), rect(24.1, 43.2, 31, 45.9)), 'W');   // two front legs with paws
  // collar around the neck
  part(function (x, y) { return y >= 27 && y <= 32 && ell(25, 28.6, 10.8, 4.6)(x, y); }, 'L');
  paint(maskOf(function (x, y) { return y >= 31 && y <= 32 && ell(25, 28.6, 10.8, 4.6)(x, y); }), 'M');
  // head: slightly tilted, ears first so the head outline sits on top of them
  const earR = [[35.5, 0.8], [25.5, 10], [40.5, 14]], earL = [[3.2, 10.5], [12, 6], [15.5, 20]];
  const shrink = (t, k, lift) => { const c = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; return t.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k + lift]); };
  part(tri(earR[0], earR[1], earR[2]), 'G'); part(tri(earL[0], earL[1], earL[2]), 'G');
  const inR = shrink(earR, .62, 1.6), inL = shrink(earL, .62, 0);
  paint(maskOf(tri(inR[0], inR[1], inR[2])), 'P'); paint(maskOf(tri(inL[0], inL[1], inL[2])), 'P');
  const head = part(ell(24.5, 18, 14, 10.8, -6), 'G');
  const inHead = new Set(head.map(p => p[0] + ',' + p[1]));
  // white lower face and cheeks
  paint(maskOf(function (x, y) { return inHead.has(Math.floor(x) + ',' + Math.floor(y)) && ell(24, 24, 11.5, 6.4, -6)(x, y) && y > 19.5; }), 'W');
  // forehead stripes and a dark patch on the head's left
  [[27, 7], [30, 6.4], [33.4, 7.2]].forEach(function (s) { for (let k = 0; k < 4; k++) { const x = Math.floor(s[0] + k * .15), y = Math.floor(s[1] + k); if (get(x, y) === 'G') set(x, y, 'D'); } });
  paint(maskOf(function (x, y) { return ell(14.5, 16, 3.2, 3, 0)(x, y) && get(Math.floor(x), Math.floor(y)) === 'G'; }), 'D');
  // eyes: big black ovals with a white spark; the head leans, so the left eye sits lower
  [[17.5, 19.5], [30, 17]].forEach(function (c) {
    paint(maskOf(ell(c[0], c[1], 2.7, 3.5, -6)), 'K');
    set(Math.floor(c[0] - 1.2), Math.floor(c[1] - 1.6), 'H'); set(Math.floor(c[0] - 0.2), Math.floor(c[1] - 1.6), 'H'); set(Math.floor(c[0] - 1.2), Math.floor(c[1] - 0.6), 'H');
  });
  // nose and a tiny mouth
  set(23, 23, 'Q'); set(24, 23, 'Q'); set(25, 23, 'Q'); set(24, 24, 'P');
  set(22, 25, 'K'); set(23, 26, 'K'); set(24, 26, 'K'); set(25, 25, 'K'); set(26, 26, 'K'); set(27, 25, 'K');
}

// ---------------------------------------------------------------- the bank
// 44 wide x 42 tall, centred in the 48x48 square. Rows follow the structure of the reference: pediment with a medallion, eave, three columns, three steps.
function drawBank() {
  const ox = 2, oy = 3;
  const P = (x, y, k) => set(ox + x, oy + y, k);
  const line = (y, x0, x1, k) => { for (let x = x0; x <= x1; x++) P(x, y, k); };
  // one row of a block: K ends, C shade of the given widths inside the ends, A (or D for the highlight band) in between
  function blk(y, x0, x1, lc, rc, mid) {
    for (let x = x0; x <= x1; x++) {
      let k = 'A';
      if (x === x0 || x === x1) k = 'K';
      else if (x - x0 <= lc) k = 'C';
      else if (x1 - x <= rc) k = 'C';
      else if (mid && x >= mid[0] && x <= mid[1]) k = 'D';
      P(x, y, k);
    }
  }
  // pediment: two columns wider per row on each side until it reaches the full width, then straight down
  for (let r = 0; r <= 13; r++) {
    const l = Math.max(1, 21 - 2 * r), rr = Math.min(42, 22 + 2 * r), thick = r >= 11 ? 1 : 2;
    for (let x = l; x <= rr; x++) {
      let k = 'A';
      if (x - l < thick || rr - x < thick) k = 'K';
      else if (x - l === thick || rr - x === thick) k = 'C';
      P(x, r, k);
    }
  }
  // medallion: navy disc, dark rim, pale crescent low on the left, and the shekel sign in white
  for (let y = 2; y <= 14; y++) for (let x = 15; x <= 28; x++) {
    const d = Math.hypot(x + .5 - 22, y + .5 - 8.5);
    if (d <= 4.6) P(x, y, 'E'); else if (d <= 5.7) P(x, y, 'K');
  }
  [[17, 10], [17, 11], [18, 11], [18, 12]].forEach(function (p) { P(p[0], p[1], 'S'); });
  const SHEKEL = ['###.#.#', '#.#.#.#', '#.#.#.#', '#.#.#.#', '..#.#.#', '..#.###'];
  SHEKEL.forEach(function (row, j) { row.split('').forEach(function (ch, i) { if (ch === '#') P(19 + i, 5 + j, 'D'); }); });
  // base line of the pediment, then the eave
  line(14, 1, 42, 'K');
  blk(15, 3, 40, 40, 40); blk(16, 3, 40, 2, 2); line(17, 3, 40, 'K');
  // capitals, shafts and bases of the three columns
  [[5, 12], [17, 26], [31, 38]].forEach(function (c) { blk(18, c[0], c[1], 2, 2); });
  [[6, 11], [18, 25], [32, 37]].forEach(function (c) { line(19, c[0], c[1], 'K'); });
  [9, 22, 35].forEach(function (cx) {
    const x0 = cx - 3, x1 = cx + 2;
    for (let y = 20; y <= 30; y++) { P(x0, y, 'K'); P(x0 + 1, y, 'C'); P(x0 + 2, y, 'A'); P(x0 + 3, y, 'A'); P(x0 + 4, y, 'C'); P(x1, y, 'K'); }
    line(31, x0 - 1, x1 + 1, 'K'); blk(32, x0 - 2, x1 + 2, 2, 2);
  });
  // adjust the middle column (it sits at 19..24)
  line(33, 4, 39, 'K');
  // three steps, each a little wider; the highlight band runs along the middle
  blk(34, 4, 39, 4, 4);
  blk(35, 3, 40, 3, 3, [10, 33]);
  for (let x = 3; x <= 40; x++) P(x, 36, x <= 7 || x >= 36 ? 'K' : (x <= 11 || x >= 34 ? 'C' : 'A'));
  blk(37, 2, 41, 2, 2, [9, 34]);
  for (let x = 1; x <= 42; x++) P(x, 38, x <= 6 || x >= 37 ? 'K' : (x <= 14 || x >= 26 ? 'C' : 'A'));
  blk(39, 0, 43, 1, 1, [8, 35]);
  for (let x = 0; x <= 43; x++) P(x, 40, x === 0 || x === 43 ? 'K' : (x >= 17 && x <= 24 ? 'A' : 'C'));
  line(41, 0, 43, 'K');
}

if (which === 'cat') drawCat(); else drawBank();

function render(scale, bg, pal) {
  const w = N * scale, buf = Buffer.alloc(w * w * 4);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const k = px[Math.floor(y / scale)][Math.floor(x / scale)], i = (y * w + x) * 4, col = k ? pal[k] : bg;
    buf[i] = col ? col[0] : 0; buf[i + 1] = col ? col[1] : 0; buf[i + 2] = col ? col[2] : 0; buf[i + 3] = (k || bg) ? 255 : 0;
  }
  return encode(w, w, buf);
}
const pal = which === 'cat' ? PAL[VARIANT] || PAL.base : BANK;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, render(1, null, pal));
if (PREVIEW) fs.writeFileSync(PREVIEW, render(10, [225, 225, 228], pal));
console.log('wrote', OUT);
