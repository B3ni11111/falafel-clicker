#!/usr/bin/env node
/* בודק את קבצי הטקסט (js/content) אחרי עריכה ביד:  node tools/check-content.js
   שורות שבורות, מזהים כפולים, דגלים לא מוכרים, מקבצים שהקוד מבקש ולא קיימים, מסמכי מפתח, וכמה שורות עוד ריקות או זמניות.
   node tools/check-content.js --list  מציג את השורות האלה */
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

const FLAGS = ['if', 'once', 'cd', 'audio', 'dept', 'meta', 'to', 'sign', 'subject', 'mark'], IFS = /^(noclicks|(own|bought|cps|total|types):.+)$/;
C.all().forEach(function (e) {
  Object.keys(e.flags).forEach(function (k) { if (FLAGS.indexOf(k) < 0) bad.push(e.id + ': דגל לא מוכר {' + k + '}'); });
  if (e.flags.if && !IFS.test(e.flags.if)) bad.push(e.id + ': תנאי לא מוכר {if=' + e.flags.if + '}');
  if (e.flags.audio && !fs.existsSync(path.join(ROOT, e.flags.audio))) console.log('שים לב: ' + e.id + ' מצביע על קובץ קול שלא קיים (המשחק יציג רק טקסט)');
});

// מקבצים שהקוד חייב: בלי שורה אחת לפחות המקום הזה נשאר ריק
const NEED = ['news.normal', 'news.golden', 'news.inspection', 'news.tax', 'news.story.1', 'news.story.2', 'news.story.3', 'news.story.4', 'news.event.1', 'news.event.2', 'news.event.3',
  'benny.click', 'benny.buy', 'benny.sell.any', 'benny.golden.good', 'benny.golden.bad', 'benny.inspection.start', 'benny.inspection.win', 'benny.inspection.lose', 'benny.inspection.skip', 'benny.tax', 'benny.doc',
  'benny.event.1', 'benny.event.2', 'benny.event.3', 'inspector.enter', 'inspector.win', 'inspector.lose', 'inspector.skip', 'taxman.popup', 'golden.message', 'tipjar.note',
  'benny.stage.1', 'benny.stage.2', 'benny.stage.3', 'benny.stage.4',
  'story.trigger.button', 'story.trigger.title', 'story.trigger.text', 'story.trigger.yes', 'story.trigger.no', 'story.notice.avail', 'story.doom.button',
  'paper', 'story.maor.title', 'story.maor', 'story.maor.tile', 'story.maor.level', 'story.notice.maor', 'story.notice.doc', 'story.notice.backlog', 'story.apoc.tag', 'ending.title', 'ending.sub', 'ending.hint', 'ending.thanks', 'ending.credits',
  'radio.title', 'radio.emergency.0', 'radio.emergency.1', 'radio.emergency.2', 'radio.emergency.3', 'benny.urgent.0', 'benny.urgent.1', 'benny.urgent.2', 'benny.urgent.3',
  'event.ev_1', 'event.ev_2', 'event.ev_3', 'doom.billboard'];
const doomSrc = fs.readFileSync(path.join(ROOT, 'js', 'doom.js'), 'utf8');
(doomSrc.match(/\bsay\([^;]*;/g) || []).forEach(function (call) {
  (call.match(/'[A-Za-z0-9]+'(?=\s*[,):?])/g) || []).forEach(function (q) { const k = q.slice(1, -1); if (k !== 'shaw' && k !== 'fry') NEED.push('doom.say.' + k); });
});
Array.from(new Set(NEED)).forEach(function (n) { if (!C.pool(n).length) bad.push('חסר מקבץ או שהוא ריק: == ' + n); });

// מסמכים: דגלים מוכרים, ולכל שלב 2 עד 4 בדיוק מסמך מפתח אחד (בלעדיו העלילה נתקעת)
const keys = {};
C.sections('doc.').forEach(function (s) {
  Object.keys(s.flags).forEach(function (k) { if (['stage', 'key', 'after', 'icon', 'nohead'].indexOf(k) < 0) bad.push('== ' + s.name + ': דגל לא מוכר {' + k + '}'); });
  if (s.flags.icon && ['letter', 'form', 'gov', 'blood'].indexOf(s.flags.icon) < 0) bad.push('== ' + s.name + ': ציור לא מוכר {icon=' + s.flags.icon + '}. אפשר: letter, form, gov, blood');
  const st = +s.flags.stage;
  if (!(st >= 2 && st <= 4)) bad.push('== ' + s.name + ': חסר {stage=} בין 2 ל-4');
  if (s.flags.key) keys[st] = (keys[st] || 0) + 1;
});
[2, 3, 4].forEach(function (st) { if (keys[st] !== 1) bad.push('לשלב ' + st + ' צריך בדיוק מסמך אחד עם {key}, ויש ' + (keys[st] || 0)); });

const all = C.all(), empty = all.filter(function (e) { return e.temp; }), tmp = all.filter(function (e) { return e.text.indexOf('(זמני)') === 0; });
console.log(names.length + ' קבצים, ' + all.length + ' שורות. מחכות לטקסט שלך: ' + tmp.length + ' זמניות ו-' + empty.length + ' ריקות.');
if (process.argv.indexOf('--list') >= 0) empty.concat(tmp).forEach(function (e) { console.log('  ' + e.id + '  ' + e.desc + (e.text ? '  = ' + e.text : '')); });
if (bad.length) { console.log('\nבעיות:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('הכול תקין.');
