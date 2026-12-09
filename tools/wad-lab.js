// Pulls the lab level's wall textures, floor/ceiling flats and sprites out of Freedoom (BSD-licensed free assets, https://github.com/freedoom/freedoom)
// and writes them as PNG files plus lab.json. Reads only, executes nothing.
// usage: node tools/wad-lab.js <freedoom2.wad> <out dir (assets/doom/lab)>
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const WAD = process.argv[2], OUT = process.argv[3];
if (!WAD || !OUT) { console.error('usage: node tools/wad-lab.js <wad> <out dir>'); process.exit(1); }

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(p) {
  const raw = Buffer.alloc((p.w * 4 + 1) * p.h);
  for (let y = 0; y < p.h; y++) p.rgba.copy(raw, y * (p.w * 4 + 1) + 1, y * p.w * 4, (y + 1) * p.w * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(p.w, 0); ihdr.writeUInt32BE(p.h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const wad = fs.readFileSync(WAD);
const n = wad.readInt32LE(4), dir = wad.readInt32LE(8), L = [], by = {};
for (let i = 0; i < n; i++) { const o = dir + i * 16, name = wad.toString('ascii', o + 8, o + 16).replace(/\0.*$/, '').toUpperCase(); const e = { name: name, pos: wad.readInt32LE(o), size: wad.readInt32LE(o + 4) }; L.push(e); by[name] = e; }
const get = function (nm) { const e = by[nm.toUpperCase()]; return e && wad.subarray(e.pos, e.pos + e.size); };
const pal = get('PLAYPAL');
const image = function (w, h) { return { w: w, h: h, rgba: Buffer.alloc(w * h * 4) }; };
function put(t, x, y, ci) { const o = (y * t.w + x) * 4; t.rgba[o] = pal[ci * 3]; t.rgba[o + 1] = pal[ci * 3 + 1]; t.rgba[o + 2] = pal[ci * 3 + 2]; t.rgba[o + 3] = 255; }
function picture(b, into, ox, oy) {                                   // Doom picture format: columns of posts
  const w = b.readUInt16LE(0), h = b.readUInt16LE(2), t = into || image(w, h); ox = ox || 0; oy = oy || 0;
  for (let x = 0; x < w; x++) {
    const dx = x + ox; if (dx < 0 || dx >= t.w) continue;
    let p = b.readUInt32LE(8 + x * 4);
    while (b[p] !== 255) { const td = b[p], len = b[p + 1]; p += 3; for (let i = 0; i < len; i++) { const dy = td + i + oy; if (dy >= 0 && dy < t.h) put(t, dx, dy, b[p + i]); } p += len + 1; }
  }
  if (!into) { t.left = b.readInt16LE(4); t.top = b.readInt16LE(6); }
  return t;
}
const pn = get('PNAMES'), pnames = [];
for (let i = 0; i < pn.readInt32LE(0); i++) pnames.push(pn.toString('ascii', 4 + i * 8, 12 + i * 8).replace(/\0.*$/, ''));
const defs = {};
['TEXTURE1', 'TEXTURE2'].forEach(function (tn) {
  const b = get(tn); if (!b) return;
  for (let i = 0; i < b.readInt32LE(0); i++) {
    const o = b.readInt32LE(4 + i * 4), name = b.toString('ascii', o, o + 8).replace(/\0.*$/, ''), d = { w: b.readUInt16LE(o + 12), h: b.readUInt16LE(o + 14), p: [] };
    for (let k = 0; k < b.readUInt16LE(o + 20); k++) { const q = o + 22 + k * 10; d.p.push([b.readInt16LE(q), b.readInt16LE(q + 2), pnames[b.readUInt16LE(q + 4)]]); }
    defs[name] = d;
  }
});
function texture(name) { const d = defs[name]; if (!d) return null; const t = image(d.w, d.h); d.p.forEach(function (p) { const b = get(p[2]); if (b) picture(b, t, p[0], p[1]); }); return t; }
function flat(name) { const b = get(name); if (!b || b.length !== 4096) return null; const t = image(64, 64); for (let i = 0; i < 4096; i++) put(t, i % 64, (i / 64) | 0, b[i]); return t; }

const WALLS = ['STARGR1', 'STARGR2', 'SHAWN2', 'SILVER1', 'SILVER2', 'SILVER3', 'COMPUTE1', 'COMPSTA1', 'COMPSTA2', 'COMPUTE4', 'PLANET1', 'COMPTALL', 'TEKGREN1', 'TEKGREN3', 'TEKGREN4', 'TEKGREN5', 'TEKWALL1', 'TEKWALL4', 'TEKWALL5', 'MODWALL3', 'MODWALL4', 'AQPANL05', 'AQPANL06', 'AQCONC08', 'AQLITE04', 'AQCOMP01', 'COMPBLUE', 'COMPWERC', 'SPCDOOR3', 'SPCDOOR1', 'BIGDOOR2', 'DOORRED2', 'DOORBLU2', 'EXITDOOR', 'EXITSIGN', 'METAL2', 'LITE5', 'AQMETL13', 'GRAY7',
  'SFALL1', 'SFALL2', 'SFALL3', 'SFALL4', 'BFALL1', 'BFALL2', 'BFALL3', 'BFALL4', 'SKINFACE', 'SKIN2', 'SKINCUT', 'SKINMET1', 'SKINMET2', 'SKINSCAB', 'SK_LEFT', 'SK_RIGHT', 'SP_FACE1', 'SP_FACE2', 'SP_DUDE5', 'SP_DUDE7', 'SP_DUDE8', 'PIPE2', 'PIPE4', 'PIPES', 'PIPEWAL1', 'NUKEPOIS', 'BRNPOIS', 'COMPTILE', 'FIREBLU1', 'FIREBLU2', 'SUPPORT2', 'BROWN1', 'BIGDOOR5', 'BIGDOOR6', 'WOODVERT', 'ROCKRED1', 'FIRELAVA', 'BRICK1', 'BRICK5', 'BRICK7', 'BRICKLIT', 'BRWINDOW', 'STUCCO', 'STUCCO2', 'CEMENT1', 'CEMENT7', 'A-DBRI1', 'A-BRICK1', 'STONE2', 'GRAYBIG', 'GRAY1', 'MARBGRAY', 'DOOR1', 'DOOR3', 'BIGDOOR4', 'STEPTOP', 'SKY2', 'SW1COMP', 'SW2COMP'];
const FLATS = ['FLAT19', 'FLAT20', 'FLOOR0_3', 'FLAT23', 'FLOOR4_8', 'FCGRATE2', 'CEIL5_1', 'CEIL3_5', 'TLITE6_5', 'AQF063', 'AQF014', 'AQF053', 'AQF075', 'AQF051', 'CONS1_1', 'CONS1_5', 'CONS1_7', 'COMP01', 'NUKAGE1', 'NUKAGE2', 'NUKAGE3', 'FLAT14', 'GATE1', 'GATE2', 'GATE3', 'GATE4', 'LAVA1', 'LAVA2', 'LAVA3', 'LAVA4', 'FLAT1', 'FLAT5_4', 'GRASS1', 'GRASS2', 'MFLR8_3', 'RROCK09', 'FLOOR7_2', 'FLAT3', 'FLOOR0_1', 'SLIME16'];
const THINGS = ['KEENA0', 'KEEND0', 'COL5A0', 'COL5B0', 'COL1A0', 'COL2A0', 'ELECA0', 'TLMPA0', 'TLMPB0', 'TLMPC0', 'TLMPD0', 'TLP2A0', 'COLUA0', 'BAR1A0', 'BAR1B0', 'SUITA0', 'MEDIA0', 'STIMA0', 'CLIPA0', 'AMMOA0', 'SHELA0', 'SBOXA0', 'ARM1A0', 'SHOTA0', 'RKEYA0', 'RKEYB0', 'BKEYA0', 'BKEYB0', 'POL5A0', 'POB1A0', 'GOR2A0', 'GOR4A0', 'HDB1A0', 'BEXPA0', 'BEXPB0', 'BEXPC0', 'BEXPD0', 'BEXPE0',
  'BBRNA0', 'BBRNB0', 'HDB2A0', 'HDB3A0', 'HDB4A0', 'HDB5A0', 'HDB6A0', 'GOR1A0', 'GOR3A0', 'GOR5A0', 'COL3A0', 'COL4A0', 'COL6A0', 'CEYEA0', 'CEYEB0', 'CEYEC0', 'FSKUA0', 'FSKUB0', 'FSKUC0', 'POL1A0', 'POL2A0', 'POL3A0', 'POL3B0', 'POL4A0', 'POL6A0', 'POL6B0', 'POB2A0',
  'BLUDA0', 'BLUDB0', 'BLUDC0', 'PUFFA0', 'PUFFB0', 'PUFFC0', 'PUFFD0', 'PLSEA0', 'PLSEB0', 'PLSEC0', 'PLSED0', 'PLSEE0', 'PLAYN0', 'PLAYW0', 'POSSL0', 'POSSU0', 'SARGN0', 'PLASA0', 'CELLA0', 'CELPA0', 'BPAKA0', 'SOULA0', 'SOULB0', 'SOULC0', 'SOULD0', 'BON1A0', 'BON2A0', 'ARM2A0', 'MGUNA0', 'FCANA0', 'FCANB0', 'FCANC0', 'CBRAA0', 'SMITA0', 'LAUNA0', 'BFUGA0', 'SGN2A0', 'ROCKA0', 'BROKA0',
  'BAL1A0', 'BAL1B0', 'BAL1C0', 'BAL1D0', 'BAL1E0', 'BAL2A0', 'BAL2B0', 'BAL2C0', 'BAL2D0', 'BAL2E0', 'BAL7A1A5', 'BAL7B1B5', 'BAL7C0', 'BAL7D0', 'BAL7E0', 'MANFA5', 'MANFB5', 'FATBA5', 'FATBB5', 'APLSA0', 'APLSB0', 'APBXA0', 'APBXB0', 'APBXC0', 'APBXD0', 'APBXE0',
  'FIREA0', 'FIREB0', 'FIREC0', 'FIRED0', 'FIREE0', 'FIREF0', 'FIREG0', 'FIREH0', 'MISLA5', 'MISLB0', 'MISLC0', 'MISLD0', 'BFS1A0', 'BFS1B0', 'BFE1A0', 'BFE1B0', 'BFE1C0', 'BFE1D0', 'BFE1E0', 'BFE1F0', 'TFOGA0', 'TFOGB0', 'TFOGC0', 'TFOGD0', 'TFOGE0', 'TFOGF0', 'TFOGG0', 'TFOGH0', 'TFOGI0', 'TFOGJ0', 'TRE1A0', 'TRE2A0'];
const MONSTERS = ['POSS', 'SPOS', 'SARG', 'TROO', 'SKUL', 'HEAD', 'BOS2', 'BOSS', 'FATT', 'SKEL', 'BSPI', 'VILE', 'PLAY', 'SSWV'];
const WEAPONS = ['PLSGA0', 'PLSGB0', 'PLSFA0', 'PLSFB0', 'MISGA0', 'MISGB0', 'MISFA0', 'MISFB0', 'MISFC0', 'MISFD0', 'BFGGA0', 'BFGGB0', 'BFGGC0', 'BFGFA0', 'BFGFB0', 'PUNGA0', 'PUNGB0', 'PUNGC0', 'PUNGD0'];
const SOUNDS = { plasma: 'DSPLASMA', plasmahit: 'DSFIRXPL', slop: 'DSSLOP', impsit: 'DSBGSIT1', impdie: 'DSBGDTH1', octosit: 'DSSKESIT', octodie: 'DSSKEDTH', slugsit: 'DSMANSIT', slugdie: 'DSMANDTH', knightsit: 'DSBRSSIT', knightdie: 'DSBRSDTH', golemsit: 'DSVILSIT', golemdie: 'DSVILDTH', eyesit: 'DSCACSIT', eyedie: 'DSCACDTH', spidersit: 'DSBSPSIT', spiderdie: 'DSBSPDTH', skullatk: 'DSSKLATK', bosssit: 'DSKNTSIT', bossdie: 'DSKNTDTH', fireshot: 'DSFIRSHT', teleport: 'DSTELEPT', rlaunch: 'DSRLAUNC', bfg: 'DSBFG', rexplode: 'DSRXPLOD', octoatk: 'DSSKEATK', slugatk: 'DSMANATK', barrel: 'DSBAREXP', flame: 'DSFLAME', golematk: 'DSVILATK', pistol: 'DSPISTOL', oof: 'DSOOF', strain: 'DSPLPAIN', grunt: 'DSNOWAY', creak: 'DSSTNMOV', reveal: 'DSGETPOW', itemback: 'DSITMBK', slam: 'DSBDCLS', roar: 'DSCYBSIT', roardie: 'DSCYBDTH', monpain: 'DSDMPAIN', squeal: 'DSPEPAIN', spit: 'DSBOSPIT', tink: 'DSTINK', metal: 'DSMETAL', stomp: 'DSHOOF', punch: 'DSPUNCH', liftstart: 'DSPSTART', liftstop: 'DSPSTOP', stab: 'DSSAWHIT', bossgone: 'DSBOSDTH', keenpain: 'DSKEENPN' };

const manifest = { walls: {}, flats: {}, things: {}, monsters: {}, weapons: {}, sounds: [] };
['walls', 'flats', 'things', 'monsters', 'weapons', 'sfx'].forEach(function (s) { fs.mkdirSync(path.join(OUT, s), { recursive: true }); });
const save = function (sub, name, p) { fs.writeFileSync(path.join(OUT, sub, name + '.png'), png(p)); };
WALLS.forEach(function (nm) { const t = texture(nm); if (!t) return console.log('missing texture', nm); save('walls', nm, t); manifest.walls[nm] = { w: t.w, h: t.h }; });
FLATS.forEach(function (nm) { const t = flat(nm); if (!t) return console.log('missing flat', nm); save('flats', nm, t); manifest.flats[nm] = 1; });
THINGS.forEach(function (nm) { const b = get(nm); if (!b) return console.log('missing sprite', nm); const p = picture(b); save('things', nm, p); manifest.things[nm] = { w: p.w, h: p.h, left: p.left, top: p.top }; });
// monsters: lump NAMEfr or NAMEfrfr (the second pair is the mirrored rotation). frames[letter][rotation] = [file, mirrored]
let inS = false;
L.forEach(function (e) {
  if (e.name === 'S_START' || e.name === 'SS_START') { inS = true; return; }
  if (e.name === 'S_END' || e.name === 'SS_END') { inS = false; return; }
  const mon = e.name.slice(0, 4);
  if (!inS || MONSTERS.indexOf(mon) < 0 || !e.size) return;
  const file = e.name.replace(/[^A-Z0-9]/g, '_'), p = picture(wad.subarray(e.pos, e.pos + e.size));
  save('monsters', file, p);
  const m = manifest.monsters[mon] || (manifest.monsters[mon] = { frames: {}, files: {} });
  m.files[file] = { w: p.w, h: p.h, left: p.left, top: p.top };
  const add = function (fr, rot, mirrored) { (m.frames[fr] || (m.frames[fr] = {}))[rot] = [file, mirrored]; };
  add(e.name[4], e.name[5], false);
  if (e.name.length >= 8) add(e.name[6], e.name[7], true);
});
WEAPONS.forEach(function (nm) { const b = get(nm); if (!b) return console.log('missing weapon', nm); const p = picture(b); save('weapons', nm, p); manifest.weapons[nm] = { w: p.w, h: p.h, left: p.left, top: p.top, dir: 'lab/weapons' }; });
// Doom sound lump: format(2), rate(2), count(4), then 8-bit unsigned mono with 16 padding bytes on each side
Object.keys(SOUNDS).forEach(function (k) {
  const b = get(SOUNDS[k]); if (!b || b.readUInt16LE(0) !== 3) return console.log('missing sound', SOUNDS[k]);
  const rate = b.readUInt16LE(2), data = b.subarray(24, 8 + b.readUInt32LE(4) - 16), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path.join(OUT, 'sfx', k + '.wav'), Buffer.concat([h, data])); manifest.sounds.push(k);
});
fs.writeFileSync(path.join(OUT, 'lab.json'), JSON.stringify(manifest));
console.log('walls', Object.keys(manifest.walls).length, 'flats', Object.keys(manifest.flats).length, 'things', Object.keys(manifest.things).length, 'monsters', Object.keys(manifest.monsters).map(function (k) { return k + ':' + Object.keys(manifest.monsters[k].frames).join(''); }).join(' '));
