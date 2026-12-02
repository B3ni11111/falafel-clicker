#!/usr/bin/env node
/* בודק את קבצי הטקסט (js/content) אחרי עריכה ביד:  node tools/check-content.js
   שורות שבורות, מזהים כפולים, דגלים לא מוכרים, מקבצים שהקוד מבקש ולא קיימים, וכמה שורות עוד ריקות. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'js', 'content');
global.window = global;
require(path.join(ROOT, 'js', 'systems', 'content.js'));
const C = global.CONTENT, bad = [], names = [];

['clicker', 'doom'].forEach(function (game) {
  fs.readdirSync(path.join(DIR, game)).filter(function (f) { return f.endsWith('.js'); }).forEach(function (f) {
    const name = game + '/' + f.slice(0, -3);
    names.push(name);
    try { require(path.join(DIR, game, f)); } catch (e) { bad.push('js/content/' + name + '.js לא נטען בכלל (' + e.message + '). בדרך כלל: גרש הפוך או ${ בתוך טקסט'); }
    const page = fs.readFileSync(path.join(ROOT, game === 'doom' ? 'doom.html' : 'index.html'), 'utf8');
    if (page.indexOf("'content/" + name + "'") < 0) bad.push('js/content/' + name + '.js לא מופיע ברשימת הקבצים של ' + (game === 'doom' ? 'doom.html' : 'index.html'));
  });
});
bad.push.apply(bad, C.problems);

const FLAGS = ['if', 'once', 'cd', 'audio'], IFS = /^(noclicks|(own|bought|cps|total|types):.+)$/;
C.all().forEach(function (e) {
  Object.keys(e.flags).forEach(function (k) { if (FLAGS.indexOf(k) < 0) bad.push(e.id + ': דגל לא מוכר {' + k + '}'); });
  if (e.flags.if && !IFS.test(e.flags.if)) bad.push(e.id + ': תנאי לא מוכר {if=' + e.flags.if + '}');
  if (e.flags.audio && !fs.existsSync(path.join(ROOT, e.flags.audio))) console.log('שים לב: ' + e.id + ' מצביע על קובץ קול שלא קיים (המשחק יציג רק טקסט)');
});

// מקבצים שהקוד חייב: בלי שורה אחת לפחות המקום הזה נשאר ריק
const NEED = ['news.normal', 'news.golden', 'news.inspection', 'news.tax', 'news.story.1', 'news.story.2', 'news.story.3', 'news.story.4', 'news.story.5', 'news.event.1', 'news.event.2', 'news.event.3',
  'benny.click', 'benny.buy', 'benny.sell.any', 'benny.golden.good', 'benny.golden.bad', 'benny.inspection.start', 'benny.inspection.win', 'benny.inspection.lose', 'benny.inspection.skip', 'benny.tax', 'benny.doc',
  'benny.event.1', 'benny.event.2', 'benny.event.3', 'inspector.enter', 'inspector.win', 'inspector.lose', 'inspector.skip', 'taxman.popup', 'golden.message', 'tipjar.note',
  'story.maor.title', 'story.maor', 'story.notice.doc', 'story.notice.backlog', 'ending.title', 'ending.sub', 'ending.hint', 'ending.thanks', 'ending.credits',
  'event.ev_1', 'event.ev_2', 'event.ev_3', 'doom.billboard'];
const doomSrc = fs.readFileSync(path.join(ROOT, 'js', 'doom.js'), 'utf8');
(doomSrc.match(/\bsay\([^;]*;/g) || []).forEach(function (call) {
  (call.match(/'[A-Za-z0-9]+'(?=\s*[,):?])/g) || []).forEach(function (q) { const k = q.slice(1, -1); if (k !== 'shaw' && k !== 'fry') NEED.push('doom.say.' + k); });
});
Array.from(new Set(NEED)).forEach(function (n) { if (!C.pool(n).length) bad.push('חסר מקבץ או שהוא ריק: == ' + n); });

const all = C.all(), empty = all.filter(function (e) { return e.temp; });
console.log(names.length + ' קבצים, ' + all.length + ' שורות, ' + empty.length + ' עוד ריקות (מוצגות כסוגריים).');
if (process.argv.indexOf('--empty') >= 0) empty.forEach(function (e) { console.log('  ' + e.id + '  ' + e.desc); });
if (bad.length) { console.log('\nבעיות:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('הכול תקין.');
