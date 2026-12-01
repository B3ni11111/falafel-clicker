// Pulls the weapon sprites, pickups, decorations and sound effects out of a Doom-compatible WAD (we use Freedoom 0.13.0, BSD-licensed free assets,
// https://github.com/freedoom/freedoom) and writes them as PNG and WAV files the browser can load. Reads only, executes nothing.
// usage: node tools/wad-extract.js <freedoom2.wad> <out dir (assets/doom)>
// Output: weapons/*.png, things/*.png, sfx/*.wav, and sprites.json (width, height and the Doom offsets of every sprite, which place weapons on the screen exactly like Doom).
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const WAD = process.argv[2], OUT = process.argv[3];
if (!WAD || !OUT) { console.error('usage: node tools/wad-extract.js <wad> <out dir>'); process.exit(1); }

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rgba.length ? raw : raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const wad = fs.readFileSync(WAD);
if (wad.toString('ascii', 0, 4) !== 'IWAD' && wad.toString('ascii', 0, 4) !== 'PWAD') throw new Error('not a WAD file');
const n = wad.readInt32LE(4), dir = wad.readInt32LE(8), lumps = {};
for (let i = 0; i < n; i++) { const o = dir + i * 16, name = wad.toString('ascii', o + 8, o + 16).replace(/\0.*$/, ''); lumps[name] = { pos: wad.readInt32LE(o), size: wad.readInt32LE(o + 4) }; }
const lump = name => { const l = lumps[name]; return l ? wad.subarray(l.pos, l.pos + l.size) : null; };
const pal = lump('PLAYPAL');                                                                                  // 14 palettes of 256 colours; the first is the normal one

function decodePicture(b) {                                                                                  // Doom picture format: columns of posts
  const w = b.readUInt16LE(0), h = b.readUInt16LE(2), left = b.readInt16LE(4), top = b.readInt16LE(6), out = Buffer.alloc(w * h * 4);
  for (let x = 0; x < w; x++) {
    let p = b.readUInt32LE(8 + x * 4);
    while (b[p] !== 255) {
      const td = b[p], len = b[p + 1]; p += 3;
      for (let i = 0; i < len; i++) { const y = td + i, ci = b[p + i]; if (y < h) { const o = (y * w + x) * 4; out[o] = pal[ci * 3]; out[o + 1] = pal[ci * 3 + 1]; out[o + 2] = pal[ci * 3 + 2]; out[o + 3] = 255; } }
      p += len + 1;
    }
  }
  return { w: w, h: h, left: left, top: top, rgba: out };
}
function saveSprites(names, sub, manifest) {
  fs.mkdirSync(path.join(OUT, sub), { recursive: true });
  names.forEach(function (nm) {
    const b = lump(nm); if (!b) { console.log('missing sprite', nm); return; }
    const p = decodePicture(b); fs.writeFileSync(path.join(OUT, sub, nm + '.png'), png(p.w, p.h, p.rgba));
    manifest[nm] = { w: p.w, h: p.h, left: p.left, top: p.top, dir: sub };
  });
}
function dmxToWav(b) {                                                                                       // DMX sound: 8-bit unsigned samples
  const rate = b.readUInt16LE(2), count = b.readUInt32LE(4), data = b.subarray(24, 8 + count - 16), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

const manifest = {};
const W = ['PISGA0', 'PISGB0', 'PISGC0', 'PISGD0', 'PISGE0', 'PISFA0', 'SHTGA0', 'SHTGB0', 'SHTGC0', 'SHTGD0', 'SHTFA0', 'SHTFB0', 'CHGGA0', 'CHGGB0', 'CHGFA0', 'CHGFB0',
  'SHT2A0', 'SHT2B0', 'SHT2C0', 'SHT2D0', 'SHT2E0', 'SHT2F0', 'SHT2G0', 'SHT2H0', 'SHT2I0', 'SHT2J0'];
const T = ['CLIPA0', 'AMMOA0', 'SHELA0', 'SBOXA0', 'MEDIA0', 'STIMA0', 'ARM1A0', 'ARM2A0', 'SHOTA0', 'MGUNA0', 'SGN2A0', 'PISTA0', 'TRE1A0', 'COLUA0', 'BAR1A0', 'TLMPA0', 'TLMPB0', 'TLMPC0', 'TLMPD0', 'TLP2A0', 'CBRAA0', 'POL3A0', 'ELECA0', 'BEXPA0', 'BEXPB0', 'BEXPC0', 'BEXPD0', 'BEXPE0'];
saveSprites(W, 'weapons', manifest); saveSprites(T, 'things', manifest);
fs.writeFileSync(path.join(OUT, 'sprites.json'), JSON.stringify(manifest));
const SND = { shot: 'DSPISTOL', shotgun: 'DSSHOTGN', ssg: 'DSDSHTGN', ssg_open: 'DSDBOPN', ssg_load: 'DSDBLOAD', ssg_close: 'DSDBCLS', cock: 'DSSGCOCK', hurt: 'DSPLPAIN', death: 'DSPLDETH', pick: 'DSITEMUP', weapon: 'DSWPNUP', zpain: 'DSPOPAIN', sight1: 'DSPOSIT1', sight2: 'DSPOSIT2', sight3: 'DSPOSIT3', groan: 'DSPOSACT', kill: 'DSPODTH1', kill2: 'DSPODTH2', kill3: 'DSPODTH3', wave: 'DSTELEPT', noway: 'DSNOWAY', claw: 'DSCLAW', door: 'DSDOROPN', explode: 'DSBAREXP' };
fs.mkdirSync(path.join(OUT, 'sfx'), { recursive: true });
Object.keys(SND).forEach(function (k) { const b = lump(SND[k]); if (!b) { console.log('missing sound', SND[k]); return; } fs.writeFileSync(path.join(OUT, 'sfx', k + '.wav'), dmxToWav(b)); });
console.log('lumps', n, '| sprites', Object.keys(manifest).length, '| sounds', Object.keys(SND).length);
