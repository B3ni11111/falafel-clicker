#!/usr/bin/env node
/* Pace simulator for the falafel clicker (headless, no browser).

   What it does: plays the game as a simple bot for a few "player profiles" and prints WHEN the player reaches each milestone
   (first copy of each building, total baked, achievements). Use it to see whether the game lasts weeks or months without playing for months.

   Usage:   node tools/sim.js [profile|all] [days]        e.g.  node tools/sim.js relaxed 120
   Profiles: active (4h/day open, often clicking), casual (2h/day), relaxed (8h/day open, rarely looks at it)

   Honest limits: this is a model, not the real game. It copies the production formula of game.js recalc() and the golden falafel
   odds, but ignores the market, the spell book, the shop items, the inspection mini-game and the protection event. Use it to compare
   one economy design against another (before/after), not to predict exact hours. If recalc() in game.js changes (new multipliers),
   update calcIncome() here too.

   The game currently has NO offline production: the clock only runs while the tab is open. Closed hours count as wall-clock time but add nothing. */
'use strict';
const path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'js', 'data.js'));
const G = window.GAME;
const BY_ID = {}; G.BUILDINGS.forEach(function (b) { BY_ID[b.id] = b; });
// experiments without touching data.js:  COST_POW=2 node tools/sim.js casual 90

if (process.env.COST_POW) G.GOLD_LEVEL_COST = function (lv) { return Math.ceil(Math.pow(lv + 1, +process.env.COST_POW)); };

const PROFILES = {
  active:  { name: 'active',  openHours: 4, activeFrac: 0.35, clicksPerSec: 5, catchP: 0.85, checkEveryMin: 5 },
  casual:  { name: 'casual',  openHours: 2, activeFrac: 0.15, clicksPerSec: 3, catchP: 0.35, checkEveryMin: 20 },
  relaxed: { name: 'relaxed', openHours: 8, activeFrac: 0.05, clicksPerSec: 3, catchP: 0.20, checkEveryMin: 30 },
};

function rngFor(seed) {                       // mulberry32: same seed, same run, so before/after comparisons are fair
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function newState() {
  const S = { falafel: 0, total: 0, clicks: 0, golden: 0, goldSpent: 0, owned: {}, bought: {}, gl: {}, bMult: {}, gMult: 1, click: 1, pct: 0, fing: 0, cats: [], made: {}, clickMade: 0, goldClicks: 0,
              buffs: { frenzy: 0, click: 0, half: 0, power: 0, oil: 0, price: 0 }, playSec: 0, ach: {}, firstOwned: {}, achCount: 0 };
  G.BUILDINGS.forEach(function (b) { S.bMult[b.id] = 1; S.owned[b.id] = 0; S.gl[b.id] = 0; });
  return S;
}
function totalOwned(S) { let t = 0; G.BUILDINGS.forEach(function (b) { t += S.owned[b.id]; }); return t; }
function unitBase(S, b) { return b.id === 'scoop' ? b.cps + S.fing * (totalOwned(S) - S.owned.scoop) : b.cps; }      // the scoop "fingers line" (game.js unitBase)
function clickBase(S) { return (1 + S.fing * (totalOwned(S) - S.owned.scoop)) * S.click; }
function bldCps(S, b) { return S.owned[b.id] * unitBase(S, b) * S.bMult[b.id] * (1 + 0.1 * S.gl[b.id]); }
function catMult(S) { let m = 1; const milk = S.achCount * G.MILK_PER_ACH; S.cats.forEach(function (f) { m *= 1 + f * milk; }); return m; }      // tahini and street cats (game.js recalc)
function rawCps(S) { let c = 0; G.BUILDINGS.forEach(function (b) { c += bldCps(S, b); }); return c * S.gMult * catMult(S); }
function applyEffect(S, u) {                 // same rules as game.js recalc()
  if (u.cat) S.cats.push(u.cat);
  else if (u.fingers) S.fing = S.fing ? S.fing * u.fingers : 0.1;
  else if (u.building) { S.bMult[u.building] *= 2; if (BY_ID[u.building].clickToo) S.click *= 2; }
  else if (u.click) S.click *= u.click;
  else if (u.clickPct) S.pct += u.clickPct;
  else if (u.global) S.gMult *= u.global;
}
function applyUpgrade(S, u) { S.bought[u.id] = true; applyEffect(S, u); }
function buildingCost(S, b) { return Math.ceil(b.base * Math.pow(G.GROWTH, S.owned[b.id])) * (S.buffs.price > 0 ? 1.5 : 1); }

// "income" = what the bot tries to grow: production plus the click income an average player gets per second
function income(S, prof) { const c = rawCps(S); return c + prof.clicksPerSec * prof.activeFrac * (clickBase(S) + S.pct * c); }

function tryDelta(S, prof, apply, revert) { const before = income(S, prof); apply(); const after = income(S, prof); revert(); return after - before; }
function candidates(S, prof, pending) {
  const inc = income(S, prof), out = [];
  G.BUILDINGS.forEach(function (b) {
    const d = tryDelta(S, prof, function () { S.owned[b.id]++; }, function () { S.owned[b.id]--; });
    out.push({ kind: 'b', b: b, cost: buildingCost(S, b), delta: d });
  });
  pending.forEach(function (u) {
    if (S.bought[u.id] || !u.unlocked(S)) return;
    const saved = { fing: S.fing, gMult: S.gMult, click: S.click, pct: S.pct, catsLen: S.cats.length, bm: u.building ? S.bMult[u.building] : 0 };
    const d = tryDelta(S, prof, function () { applyEffect(S, u); }, function () { S.fing = saved.fing; S.gMult = saved.gMult; S.click = saved.click; S.pct = saved.pct; S.cats.length = saved.catsLen; if (u.building) S.bMult[u.building] = saved.bm; });
    if (d > 0) out.push({ kind: 'u', u: u, cost: u.cost, delta: d });
  });
  out.forEach(function (c) { c.pp = Math.max(c.cost - S.falafel, 0) / Math.max(inc, 1e-9) + c.cost / c.delta; });   // wait time + payback time
  return out;
}

function simulate(prof, days, seed) {
  const R = rngFor(seed), S = newState(), pending = G.UPGRADES.slice();
  const H = [], stamps = {};
  const marks = [1, 6, 24, 72, 168, 336, 720, 1440, 2160, 4320].map(function (h) { return h * 60; });   // minutes since start: 1h, 6h, 1d, 3d, 1w, 2w, 1mo, 2mo, 3mo, 6mo
  let activeUntil = -1, mi = 0;
  const totalMin = days * 1440;
  for (let m = 0; m < totalMin; m++) {
    const inDay = m % 1440;
    if (inDay < prof.openHours * 60) {
      let active = m < activeUntil;
      if (!active && R() < prof.activeFrac / 10) { activeUntil = m + 10; active = true; }
      if (S.playSec < 900) active = true;                      // a new player is engaged in the first fifteen minutes, whatever the profile
      const checkIn = active || (m % prof.checkEveryMin === 0);
      const cps = rawCps(S);
      // 6 slices of 10 seconds with the buffs
      let made = 0, clickMade = 0;
      for (let k = 0; k < 6; k++) {
        const B = S.buffs, mult = (B.frenzy > 0 ? 7 : 1) * (B.half > 0 ? 0.5 : 1) * (B.power > 0 ? 0 : 1);
        made += cps * mult * 10;
        if (cps > 0) G.BUILDINGS.forEach(function (b) { S.made[b.id] = (S.made[b.id] || 0) + bldCps(S, b) * S.gMult * catMult(S) * mult * 10; });
        if (active) clickMade += prof.clicksPerSec * 10 * (clickBase(S) + S.pct * cps * mult) * (B.click > 0 ? 777 : 1) * (B.oil > 0 ? 0.1 : 1) * (B.power > 0 ? 1 : 1);
        Object.keys(B).forEach(function (n) { if (B[n] > 0) B[n] = Math.max(0, B[n] - 10); });
      }
      S.falafel += made + clickMade; S.total += made + clickMade; S.clickMade += clickMade; S.playSec += 60;
      if (active) S.clicks += prof.clicksPerSec * 60;
      // golden falafel: one every ~178 seconds on average while the tab is open
      if (R() < 60 / 178) {
        const caught = R() < (active ? Math.max(prof.catchP, 0.9) : prof.catchP);
        if (caught) {

          S.goldClicks++;
          const bad = S.playSec >= 300 && R() < 0.3, eCps = cps * (S.buffs.frenzy > 0 ? 7 : 1);
          if (!bad) S.golden++;                                  // a coin only for a good result
          if (!bad) {
            const r = R() * 100;
            if (r < 45) S.buffs.frenzy = 30;
            else if (r < 90) { const g = Math.min(S.falafel * 0.15, eCps * 900) + 13; S.falafel += g; S.total += g; }
            else S.buffs.click = 13;
          } else {
            const r = R() * 140;                               // weights of the curses that matter for pacing (inspection and protection are ignored)
            if (r < 30) S.buffs.half = 60;
            else if (r < 55) S.falafel -= S.falafel * (0.1 + R() * 0.15);
            else if (r < 70) S.buffs.oil = 20;
            else if (r < 85) S.buffs.power = 15;
            else if (r < 100) S.buffs.price = 45;
            else if (r < 130) { /* health inspection: ignored */ }
            else S.falafel -= S.falafel * (0.1 + R() * 0.4);   // income tax
          }
        }
      }
      if (checkIn) {
        for (let guard = 0; guard < 400; guard++) {            // buy until the best next item is not affordable
          const list = candidates(S, prof, pending);
          if (!list.length) break;
          let best = list[0];
          list.forEach(function (c) { if (c.pp < best.pp) best = c; });
          if (S.falafel < best.cost) break;
          S.falafel -= best.cost;
          if (best.kind === 'b') { S.owned[best.b.id]++; if (S.firstOwned[best.b.id] === undefined) S.firstOwned[best.b.id] = m; }
          else applyUpgrade(S, best.u);
        }
        // golden coins: buy the building level with the best gain per coin
        while (S.golden - S.goldSpent >= 1) {
          let bb = null, bg = 0;
          G.BUILDINGS.forEach(function (b) {
            const lv = S.gl[b.id], cost = G.GOLD_LEVEL_COST(lv), share = S.owned[b.id] * unitBase(S, b) * S.bMult[b.id], g = share * 0.1 / cost;
            if (S.golden - S.goldSpent >= cost && g > bg) { bg = g; bb = b; }
          });
          if (!bb) break;
          S.goldSpent += G.GOLD_LEVEL_COST(S.gl[bb.id]); S.gl[bb.id]++;
        }
      }
      if (TRACE && m <= 90 && m % 5 === 0) console.log('t=' + m + 'min  baked ' + big(S.total) + '  cps ' + big(rawCps(S)) + '  clickValue ' + big(S.click) + '  pct ' + S.pct.toFixed(2) + '  gMult ' + S.gMult.toFixed(2) + '  owned ' + G.BUILDINGS.map(function (b) { return S.owned[b.id]; }).join(',') + '  upgrades ' + Object.keys(S.bought).length + '  coins ' + S.golden + '/' + S.goldSpent + '  levels ' + G.BUILDINGS.map(function (b) { return S.gl[b.id]; }).join(','));
      // achievements: same function as the game (data.js achMet)
      if (m % 15 === 0) {
        const st = { owned: S.owned, total: S.total, cps: rawCps(S), made: S.made, bought: S.bought, goldClicks: S.goldClicks, clickMade: S.clickMade };
        G.ACHIEVEMENTS.forEach(function (a) {
          if (S.ach[a.id] || a.kind === 'secret') return;
          if (G.achMet(a, st)) { S.ach[a.id] = m; S.achCount++; }
        });
      }
    }
    while (mi < marks.length && m >= marks[mi]) { H.push({ min: marks[mi], total: S.total, cps: rawCps(S), ach: S.achCount, bought: Object.keys(S.bought).length, owned: totalOwned(S), golden: S.golden, coinsLeft: S.golden - S.goldSpent, avgLevel: G.BUILDINGS.reduce(function (a, b) { return a + S.gl[b.id]; }, 0) / G.BUILDINGS.length }); mi++; }
  }
  return { S: S, history: H, days: days };
}
function dur(min) {
  if (min === undefined) return '-';
  if (min < 90) return min + ' min';
  if (min < 2880) return (min / 60).toFixed(1) + ' h';
  return (min / 1440).toFixed(1) + ' days';
}
function big(n) { if (!isFinite(n)) return 'inf'; if (n < 1000) return n.toFixed(0); const e = Math.floor(Math.log10(n)); return (n / Math.pow(10, e)).toFixed(1) + 'e' + e; }

// WALL=1 node tools/sim.js relaxed 150: after the run, list what the bot would buy next and how many days of production each costs
function wall(prof, res) {
  const S = res.S, pending = G.UPGRADES.filter(function (u) { return !S.bought[u.id]; }), inc = income(S, prof);
  const list = candidates(S, prof, pending).sort(function (a, b) { return a.pp - b.pp; }).slice(0, 12);
  console.log('what the bot waits for next, best first (income ' + big(inc) + ' per second of open time):');
  list.forEach(function (c) { console.log('  ' + (c.kind === 'b' ? 'building ' + c.b.id + ' #' + (S.owned[c.b.id] + 1) : 'upgrade ' + c.u.id).padEnd(30) + ' cost ' + big(c.cost).padEnd(8) + ' = ' + (c.cost / inc / 3600).toFixed(1) + ' open hours of production, +' + (c.delta / inc * 100).toFixed(1) + '% income'); });
}
function report(prof, res) {
  const S = res.S, nAch = G.ACHIEVEMENTS.filter(function (a) { return a.kind !== 'secret'; }).length;
  console.log('\n===== profile: ' + prof.name + ' (' + prof.openHours + 'h/day open, ' + Math.round(prof.activeFrac * 100) + '% of that actively playing) over ' + res.days + ' days =====');
  console.log('first copy of each building (wall-clock time since start):');
  console.log('  ' + G.BUILDINGS.map(function (b) { return b.id + ': ' + dur(S.firstOwned[b.id]); }).join('\n  '));
  console.log('snapshots:');
  let prev = 0;
  res.history.forEach(function (h) {
    const gr = prev > 0 ? ' (x' + (h.cps / prev).toFixed(1) + ')' : '';
    prev = h.cps;
    console.log('  after ' + dur(h.min).padEnd(9) + ' baked ' + big(h.total).padEnd(8) + ' cps ' + (big(h.cps) + gr).padEnd(14) + ' buildings ' + String(h.owned).padEnd(5) + ' upgrades ' + String(h.bought).padEnd(4) + ' achievements ' + h.ach + '/' + nAch + '  coins ' + h.golden + ' avg building level ' + h.avgLevel.toFixed(1));
  });
  const lastKey = G.BUILDINGS[G.BUILDINGS.length - 1].id;
  console.log('end: ' + totalOwned(S) + ' buildings, last building owned: ' + S.owned[lastKey] + ', upgrades ' + Object.keys(S.bought).length + '/' + G.UPGRADES.length + ', achievements ' + S.achCount + '/' + nAch);
}

const TRACE = process.argv[4] === 'trace';              // prints the first 90 minutes every 5 minutes (for debugging the model)
const which = process.argv[2] || 'all', days = +process.argv[3] || 120;
(which === 'all' ? Object.keys(PROFILES) : [which]).forEach(function (k) {
  const prof = PROFILES[k]; if (!prof) { console.log('unknown profile ' + k); return; }
  const res = simulate(prof, days, 12345); report(prof, res); if (process.env.WALL) wall(prof, res);
});
