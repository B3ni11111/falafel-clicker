// Cuts the costume sheets of Maor (assets/reference/maor-skins) into row sprites for the middle column of the clicker.
// Every figure is brought to the size of the original (assets/buildings/kid_row_1.png, 64 px from cap to shoes): hats and wings come on top of that.
// Each output pixel is one real pixel of the sheet (the most typical one in its cell); nothing is redrawn.
// usage: node tools/make-maor-skins.js        (writes assets/buildings/kid_skins/<name>.png)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const P = (function () {
  const src = fs.readFileSync(path.join(__dirname, 'pix2sprite.js'), 'utf8'), a = src.indexOf('function crc32');
  let depth = 0, i = src.indexOf('{', src.indexOf('function decode'));
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') { depth--; if (!depth) break; } }
  return new Function('fs', 'zlib', src.slice(a, i + 1) + '; return { encode, decode };')(fs, zlib);
})();
process.chdir(path.join(__dirname, '..'));
const S1 = P.decode('assets/reference/maor-skins/sheet-1.png'), S2 = P.decode('assets/reference/maor-skins/sheet-2.png');
// sheet, row band, [name, x0, x1]
const ROWS = [
  [S1, 108, 392, [['original',20,145],['fat',150,285],['democrat',300,432],['goth',440,585],['football',595,740],['exam',745,885],['arak',890,1025],['gasstation',1042,1172],['graduate',1182,1330],['soldier',1350,1485]]],
  [S1, 428, 700, [['beach',15,163],['snow',168,290],['wizard',298,425],['alien',615,715],['wheelchair',730,885],['builder',895,1005],['indian',1030,1145],['mexican',1176,1350],['mutation',1362,1488]]],
  [S1, 750, 1022, [['toothpaste',55,160],['farmer',212,362],['astronaut',405,590],['gold',590,705],['judo',750,865],['pharaoh',925,1048],['greek',1112,1240],['purim',1300,1465]]],
  [S2, 90, 485, [['cowboy',38,205],['cheer',212,398],['tefillin',425,578],['clown',598,762],['police',800,940],['firefighter',975,1130],['zeus',1152,1330],['chef',1368,1505]]],
  [S2, 560, 952, [['dragon',28,265],['knight',265,445],['half',470,628],['elf',690,835],['acid',878,1065],['falafel',1085,1310],['superman',1352,1535]]],
];
const isBg = (r, g, b) => Math.abs(r - 30) <= 6 && Math.abs(g - 30) <= 6 && Math.abs(b - 30) <= 6;
function extract(im, y0, y1, x0, x1) {
  const w = x1 - x0, h = y1 - y0, fg = new Uint8Array(w * h).fill(1), stack = [];
  const at = (x, y) => ((y + y0) * im.w + x + x0) * 4;
  const push = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h || !fg[y * w + x]) return; const k = at(x, y); if (!isBg(im.rgba[k], im.rgba[k + 1], im.rgba[k + 2])) return; fg[y * w + x] = 0; stack.push(x, y); };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) { const y = stack.pop(), x = stack.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  // closed background pockets (between arm and body) of a real size
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !fg[s]) continue; const k = at(s % w, (s / w) | 0); if (!isBg(im.rgba[k], im.rgba[k + 1], im.rgba[k + 2])) continue;
    const list = [s]; seen[s] = 1; let exact = 0;
    for (let i = 0; i < list.length; i++) { const p = list[i], x = p % w, y = (p / w) | 0; const q = at(x, y); if (Math.abs(im.rgba[q] - 30) <= 4 && Math.abs(im.rgba[q + 2] - 30) <= 4) exact++; for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (seen[n] || !fg[n]) continue; const m = at(nx, ny); if (isBg(im.rgba[m], im.rgba[m + 1], im.rgba[m + 2])) { seen[n] = 1; list.push(n); } } }
    if (list.length > 24 && exact > list.length * 0.8) list.forEach(p => fg[p] = 0);
  }
  // drop specks and anything cut from a neighbour: small blobs touching the left or right edge
  const lab = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (lab[s] || !fg[s]) continue; const list = [s]; lab[s] = 1; let edge = false;
    for (let i = 0; i < list.length; i++) { const p = list[i], x = p % w, y = (p / w) | 0; if (x === 0 || x === w - 1 || y === 0) edge = true; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const nx = x + ox, ny = y + oy, n = ny * w + nx; if (nx >= 0 && ny >= 0 && nx < w && ny < h && !lab[n] && fg[n]) { lab[n] = 1; list.push(n); } } }
    if (list.length < 12 || (edge && list.length < 600)) list.forEach(p => fg[p] = 0);
  }
  let bx0 = w, by0 = h, bx1 = -1, by1 = -1, edgeHits = 0; const sides = {};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fg[y * w + x]) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); const sd = (x === 0 ? 'L' : '') + (x === w - 1 ? 'R' : '') + (y === 0 ? 'T' : '') + (y === h - 1 ? 'B' : ''); if (sd) { edgeHits++; sides[sd] = 1; } }
  return { w, h, fg, at, bx0, by0, bx1, by1, edgeHits, sides: Object.keys(sides).join("") };
}
const REF = [255, 244, 246, 344, 362], TALL = 64, OUT = 'assets/buildings/kid_skins';
fs.mkdirSync(OUT, { recursive: true });
const made = [];
ROWS.forEach(([im, y0, y1, list], r) => list.forEach(([name, x0, x1]) => {
  const e = extract(im, y0, y1, x0, x1), s = REF[r] / TALL, bw = e.bx1 - e.bx0 + 1, bh = e.by1 - e.by0 + 1;
  const W = Math.round(bw / s), H = Math.round(bh / s), out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ax = e.bx0 + x * bw / W, bx = e.bx0 + (x + 1) * bw / W, ay = e.by0 + y * bh / H, by = e.by0 + (y + 1) * bh / H;
    const pix = []; let all = 0;
    for (let yy = Math.floor(ay); yy < Math.ceil(by); yy++) for (let xx = Math.floor(ax); xx < Math.ceil(bx); xx++) { all++; if (xx < e.w && yy < e.h && e.fg[yy * e.w + xx]) { const k = e.at(xx, yy); pix.push([im.rgba[k], im.rgba[k + 1], im.rgba[k + 2], Math.hypot(xx + 0.5 - (ax + bx) / 2, yy + 0.5 - (ay + by) / 2)]); } }
    if (pix.length < all * 0.46) continue;
    const med = [0, 1, 2].map(c => pix.map(p => p[c]).sort((a, b) => a - b)[pix.length >> 1]);
    let best = null, bd = 1e9; for (const p of pix) { const d = Math.abs(p[0] - med[0]) + Math.abs(p[1] - med[1]) + Math.abs(p[2] - med[2]) + p[3] * 6; if (d < bd) { bd = d; best = p; } }
    const o = (y * W + x) * 4; out[o] = best[0]; out[o + 1] = best[1]; out[o + 2] = best[2]; out[o + 3] = 255;
  }
  // speckle halo: dark pixels hanging on by a corner, and tiny dark islands
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && out[(y * W + x) * 4 + 3] > 0, dark = (x, y) => { const o = (y * W + x) * 4; return Math.max(out[o], out[o + 1], out[o + 2]) < 48; };
  for (let pass = 0; pass < 3; pass++) { const kill = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!on(x, y) || !dark(x, y)) continue; const side = [[1,0],[-1,0],[0,1],[0,-1]].filter(d => on(x + d[0], y + d[1])).length; if (side <= 1) kill.push((y * W + x) * 4 + 3); } kill.forEach(k => out[k] = 0); }
  const seen = new Set(); for (let s = 0; s < W * H; s++) { if (seen.has(s) || !out[s * 4 + 3]) continue; const list = [s]; seen.add(s); let d = 0; for (let i = 0; i < list.length; i++) { const x = list[i] % W, y = (list[i] / W) | 0; if (dark(x, y)) d++; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const n = (y + oy) * W + x + ox; if (on(x + ox, y + oy) && !seen.has(n)) { seen.add(n); list.push(n); } } } if (list.length <= 6 && d >= list.length * 0.5) list.forEach(i => out[i * 4 + 3] = 0); }
  made.push({ name, W, H, out });
}));
made.forEach(m => { if (m.name !== 'original') fs.writeFileSync(path.join(OUT, m.name + '.png'), P.encode(m.W, m.H, m.out)); });
console.log(made.length - 1 + ' costumes written to ' + OUT);
