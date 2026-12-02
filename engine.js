/* Rebuilders: Port Aster - scenario 1 rules engine (RULES-v0.2).
 *
 * Pure rules, no DOM. Works in the browser (window.RebuildersEngine) and in Node (module.exports).
 * State is a plain JSON-serialisable object, mutated in place by the API functions.
 * Every number that is balance-related is read from the cards data (cards.json -> cards.js);
 * the few rule constants that the data does not contain (resource caps, Rally cost, ...) live in
 * RULE_DEFAULTS below and mirror sim/rebuilders_sim.py exactly.
 *
 * Phases:  dilemma -> crises -> actions -> night -> (next week) ... -> over
 *   resolveDilemma(state, 'A'|'B', choices)
 *   revealCrisis(state) / resolveCrisis(state, choices) / stepCrisis / drawCrises
 *   listLegalActions(state), applyAction(state, action), endHeroTurn(state)
 *   night(state, choices)
 * Team decisions the rules leave open are passed in `choices` objects; when missing, a sensible default is used.
 * Inspect the options with: dilemmaChoiceSpec, crisisChoiceSpec, actionSpec, nightChoiceSpec.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  else { root.RebuildersEngine = api; }
})(typeof window !== 'undefined' ? window : this, function () {
'use strict';

var VERSION = 1;
var SYS = ['ENE', 'HEA', 'HOU', 'EDU', 'LOG'];
var RES = ['M', 'L', 'F'];
var SI = { ENE: 0, HEA: 1, HOU: 2, EDU: 3, LOG: 4 };
var RI = { M: 0, L: 1, F: 2 };
var ENEI = 0, HEAI = 1, HOUI = 2, EDUI = 3, LOGI = 4;

// Rule constants that cards.json does not carry. Same values and meaning as _default_params() in rebuilders_sim.py.
var RULE_DEFAULTS = {
  max_resolve: 5, cap_max: 5,
  qf_cost: 1, qf_no_echo_hope_loss: 1,
  rally_cost: 2, rally_gain: 1,
  burnout_actions_lost: 2, burnout_resolve: 2,
  burden_need: 5, burden_hope: 3,
  echo_per_system: 3, projects_open: 4, stars_systems: 4,
  remote_invest_log: 2, thr_bonus_cap3: 3, bcast_cost: 1,
  rad_cancel: true, eng_uses_per_week: 1,
  pri_volunteers_weekly: false, arc_m_double: 'housing',
  // overridden by scenario_1.rules in cards.json (v0.2); these defaults are the v0.1 behaviour, as in the simulator
  weariness_need: 0, project_hope: 1, resolve_district_need: 0, rad_cancel_night_only: false
};

function GameOver(cause) { this.cause = cause; this.message = 'game over: ' + cause; }
GameOver.prototype = Object.create(Error.prototype);
function Illegal(msg) { var e = new Error('illegal: ' + msg); e.illegal = true; return e; }

// ---------------------------------------------------------------- RNG (mulberry32, seeded from any string)
function hashSeed(str) {
  str = String(str);
  var h = 1779033703 ^ str.length;
  for (var i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
function rnd(state) {
  state.rng = (state.rng + 0x6D2B79F5) >>> 0;
  var t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rndInt(state, n) { return Math.floor(rnd(state) * n); }
function shuffle(state, arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = rndInt(state, i + 1);
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function djb2(str) {
  var h = 5381;
  for (var i = 0; i < str.length; i++) { h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0; }
  return h;
}

// ---------------------------------------------------------------- world (static data derived from cards)
var WORLDS = {};
function useCards(cards) {
  var key = cards.version;
  if (!WORLDS[key] || WORLDS[key].cards !== cards) { WORLDS[key] = buildWorld(cards); }
  return WORLDS[key];
}
function worldOf(state) {
  var w = WORLDS[state.cardsKey];
  if (!w && typeof window !== 'undefined' && window.REBUILDERS_CARDS) { w = useCards(window.REBUILDERS_CARDS); }
  if (!w) { throw new Error('cards not loaded for version ' + state.cardsKey + ' - call useCards(cards)'); }
  return w;
}
function byId(list) { var m = {}; list.forEach(function (x) { m[x.id] = x; }); return m; }

function buildWorld(cards) {
  var sc = cards.scenario_1, W = { cards: cards };
  W.ids = [];
  sc.layout.forEach(function (row) { row.forEach(function (x) { W.ids.push(x); }); });
  W.idx = {};
  W.ids.forEach(function (x, i) { W.idx[x] = i; });
  W.dmeta = byId(cards.districts);
  W.pop0 = W.ids.map(function (x) { return W.dmeta[x].pop; });
  W.gather = W.ids.map(function (x) { return W.dmeta[x].gather.slice(); });
  W.pos = W.ids.map(function (x, i) { return [Math.floor(i / 3), i % 3]; });
  W.dd = W.pos.map(function (a) { return W.pos.map(function (b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); }); });
  W.adj = W.ids.map(function (x, i) {
    var out = [];
    for (var j = 0; j < W.ids.length; j++) { if (W.dd[i][j] === 1) { out.push(j); } }
    return out;
  });
  W.role = byId(cards.roles);
  W.crisis = byId(cards.crises);
  W.echo = byId(cards.echoes);
  W.project = byId(cards.projects);
  W.dilemma = byId(cards.dilemmas);
  W.echoBySys = {};
  SYS.forEach(function (s) { W.echoBySys[s] = []; });
  cards.echoes.forEach(function (e) { W.echoBySys[e.system].push(e.id); });
  return W;
}

function buildParams(cards, over) {
  var sc = cards.scenario_1, P = {}, k;
  for (k in RULE_DEFAULTS) { P[k] = RULE_DEFAULTS[k]; }
  P.weeks = sc.weeks;
  P.crises_per_week = sc.crises_per_week.slice();
  P.actions_per_hero = {};
  for (k in sc.actions_per_hero) { P.actions_per_hero[parseInt(k, 10)] = sc.actions_per_hero[k]; }
  P.extra_crisis_weeks = (sc.five_hero_extra_crisis_weeks || []).slice();
  P.extra_crisis_n = sc.five_hero_extra_crisis_n || 1;
  P.extra_crisis_heroes = 5;
  P.start_hope = sc.start_hope;
  P.max_hope = sc.max_hope;
  P.start_resolve = sc.start_resolve;
  P.district_need_cap = sc.district_need_cap;
  P.exodus_limit = sc.exodus_limit;
  P.night_hope_loss_at_need = sc.night_hope_loss_at_need;
  P.win_min_hope = sc.win.min_hope;
  P.win_systems_at_3 = sc.win.systems_at_3;
  P.start_capacity = JSON.parse(JSON.stringify(sc.start_capacity));
  P.start_resources = JSON.parse(JSON.stringify(sc.start_resources_per_hero));
  var rules = sc.rules || {};
  for (k in rules) {
    if (!(k in RULE_DEFAULTS)) { throw new Error('unknown rule parameter in cards.json: ' + k); }
    P[k] = rules[k];
  }
  if (over) { for (k in over) { P[k] = over[k]; } }
  return P;
}

// ---------------------------------------------------------------- small helpers
function ev(state, k, data) {
  var e = data || {};
  e.k = k; e.w = state.week; e.ph = state.phase;
  state.log.push(e);
  return e;
}
function tot(state, d) { var n = 0, a = state.d[d].need; for (var i = 0; i < 5; i++) { n += a[i]; } return n; }
function boardTotal(state) { var n = 0; for (var d = 0; d < 9; d++) { n += tot(state, d); } return n; }
function colorTotals(state) {
  var c = [0, 0, 0, 0, 0];
  for (var d = 0; d < 9; d++) { for (var s = 0; s < 5; s++) { c[s] += state.d[d].need[s]; } }
  return c;
}
function hasRole(state, id) { return state.heroIds.indexOf(id) >= 0; }
function heroIdx(state, id) { return state.heroIds.indexOf(id); }
function isImmune(state, d, s) {
  var a = state.fx.immune;
  for (var i = 0; i < a.length; i++) { if (a[i][0] === d && a[i][1] === s) { return true; } }
  return false;
}
function nAt3(state) {
  var n = 0, t = state.P.thr_bonus_cap3;
  for (var i = 0; i < 5; i++) { if (state.cap[i] >= t) { n++; } }
  return n;
}
function nightThreshold(state) {
  var n = state.P.night_hope_loss_at_need;
  if (state.cap[HOUI] >= state.P.thr_bonus_cap3 && n < state.P.district_need_cap) { n += 1; }
  return n;
}
function crisesInWeek(state, w) {
  var P = state.P, n = P.crises_per_week[w - 1];
  if (state.nh === P.extra_crisis_heroes && P.extra_crisis_weeks.indexOf(w) >= 0) { n += P.extra_crisis_n; }
  return n;
}
function baseActions(state) {
  var a = state.P.actions_per_hero;
  if (a[state.nh] !== undefined) { return a[state.nh]; }
  var m = 0; for (var k in a) { m = Math.max(m, parseInt(k, 10)); }
  return a[m];
}
function cardKind(id) { return id.charAt(0) === 'X' ? 'echo' : 'crisis'; }
function scriptNext(state, key) {
  var sc = state.script;
  if (!sc || !sc[key]) { return null; }
  var i = sc._i[key] || 0;
  if (i >= sc[key].length) { return null; }
  sc._i[key] = i + 1;
  return sc[key][i];
}
function out(state, n0, extra) {
  var r = { ok: true, over: state.phase === 'over', phase: state.phase, events: state.log.slice(n0) };
  if (extra) { for (var k in extra) { r[k] = extra[k]; } }
  return r;
}
function guard(state, fn) {
  if (state.phase === 'over') { throw Illegal('game is over'); }
  var n0 = state.log.length;
  try { return fn(n0); }
  catch (e) {
    if (e instanceof GameOver) { finishGame(state, false, e.cause); return out(state, n0); }
    throw e;
  }
}

// ---------------------------------------------------------------- core mutations (mirror the simulator)
function addHope(state, n, src) {
  var P = state.P, canceled = false;
  if (n < 0 && hasRole(state, 'RAD') && P.rad_cancel && !state.flags.radUsed &&
      (state.inNight || !P.rad_cancel_night_only) && state.radCancel !== false) {
    state.flags.radUsed = true; n += 1; canceled = true;
    ev(state, 'rad_cancel', { src: src || null });
  }
  var from = state.hope;
  state.hope = Math.min(P.max_hope, state.hope + n);
  if (n !== 0 || canceled) { ev(state, 'hope', { n: n, from: from, to: state.hope, src: src || null }); }
  if (state.hope <= 0) { state.hope = 0; throw new GameOver('hope'); }
}
function capChange(state, s, n, src) {
  var from = state.cap[s];
  state.cap[s] = Math.max(0, Math.min(state.P.cap_max, from + n));
  ev(state, 'cap', { s: SYS[s], n: n, from: from, to: state.cap[s], src: src || null });
}
function changeResolve(state, hi, n, src) {
  var h = state.heroes[hi], old = h.resolve;
  h.resolve = Math.max(0, Math.min(state.P.max_resolve, old + n));
  ev(state, 'resolve', { hero: hi, n: n, from: old, to: h.resolve, src: src || null });
  if (h.resolve === 0 && h.burnWeek === null) {
    h.burnWeek = state.week + 1;
    ev(state, 'burnout', { hero: hi, week: h.burnWeek });
  }
}
function loseDistrict(state, d) {
  var x = state.d[d];
  x.lost = true; x.need = [0, 0, 0, 0, 0];
  ev(state, 'lost', { d: d });
}
function breakingPoint(state, d, src) {
  var skipToken = false, skipPop = false, shield = null;
  if (state.fx.fh >= 0 && d === state.fx.fh && !state.flags.fhUsed) {
    state.flags.fhUsed = true; skipToken = true; skipPop = true; shield = 'fh';
  } else if (state.cap[HEAI] >= state.P.thr_bonus_cap3 && !state.flags.hea3Used) {
    state.flags.hea3Used = true; skipPop = true; shield = 'hea3';
  }
  ev(state, 'break', { d: d, token: !skipToken, pop: !skipPop, shield: shield, src: src || null });
  if (!skipToken) {
    state.exodus += 1;
    state.d[d].exo += 1;
    if (state.exodus >= state.P.exodus_limit) { throw new GameOver('exodus'); }
  }
  if (!skipPop) {
    state.d[d].pop -= 1;
    if (state.d[d].pop <= 0) { loseDistrict(state, d); }
  }
  addHope(state, -1, 'break');
}
function placeNeed(state, s, d, broken, src) {
  var x = state.d[d];
  if (x.lost || isImmune(state, d, s)) { return; }
  if (tot(state, d) >= x.dcap) {
    if (broken[d]) { return; }
    broken[d] = true;
    breakingPoint(state, d, src);
  } else {
    x.need[s] += 1;
    ev(state, 'need_add', { s: SYS[s], d: d });
  }
}
function removeTokens(state, d, s, n) {
  var k = Math.min(n, state.d[d].need[s]);
  state.d[d].need[s] -= k;
  return k;
}
function loseExodusEffect(state, d) {   // dilemma 'exodus' (no shields apply)
  var x = state.d[d];
  if (x.lost) { return; }
  state.exodus += 1;
  x.exo += 1;
  ev(state, 'exodus', { d: d });
  if (state.exodus >= state.P.exodus_limit) { throw new GameOver('exodus'); }
  x.pop -= 1;
  if (x.pop <= 0) { loseDistrict(state, d); }
  addHope(state, -1, 'dilemma');
}

// echo insertion into the crisis deck (draw order: index 0 is drawn next)
function insertEcho(state, sys) {
  var sup = state.echoSupply[sys];
  if (!sup || !sup.length) { ev(state, 'echo_insert', { s: sys, ok: false, rnd: true }); return false; }
  var pick, after;
  if (state.script && state.script.echoInserts) {   // injected outcomes (tests): strict, never falls back to the RNG
    var rec = scriptNext(state, 'echoInserts');
    if (!rec) { throw new Error('script exhausted: no more echo inserts'); }
    if (rec.system !== sys) { throw new Error('script mismatch: echo insert for ' + rec.system + ', engine wants ' + sys); }
    pick = sup.indexOf(rec.echo);
    if (pick < 0) { throw new Error('script mismatch: echo ' + rec.echo + ' not in supply of ' + sys); }
    after = rec.after;
  } else {
    pick = rndInt(state, sup.length);
    after = rndInt(state, state.deck.length + 1);
  }
  var id = sup.splice(pick, 1)[0];
  state.deck.splice(after, 0, id);
  ev(state, 'echo_insert', { s: sys, echo: id, after: after, ok: true, rnd: true });
  return true;
}

// ---------------------------------------------------------------- projects
function projectCost(state, pid) {
  var c = worldOf(state).project[pid].cost;
  return [c.M || 0, c.L || 0, c.F || 0];
}
function projectProg(state, pid) { return state.prog[pid] ? state.prog[pid].slice() : [0, 0, 0]; }
function prereqList(state, pid) {
  var p = worldOf(state).project[pid], out2 = [];
  var pre = p.prereq || {};
  for (var k in pre) { out2.push({ s: k, min: pre[k], ok: state.cap[SI[k]] >= pre[k] }); }
  return out2;
}
function prereqOk(state, pid) {
  var l = prereqList(state, pid);
  for (var i = 0; i < l.length; i++) { if (!l[i].ok) { return false; } }
  return true;
}
function projectRemaining(state, pid) {
  var c = projectCost(state, pid), p = projectProg(state, pid);
  return [Math.max(0, c[0] - p[0]), Math.max(0, c[1] - p[1]), Math.max(0, c[2] - p[2])];
}
function completeProject(state, pid) {
  var W = worldOf(state), p = W.project[pid], P = state.P, fx = state.fx;
  var i = state.row.indexOf(pid);
  if (i >= 0) { state.row.splice(i, 1); }
  state.done.push(pid);
  var s = SI[p.system];
  ev(state, 'project_done', { id: pid, d: W.idx[p.district] });
  capChange(state, s, 1, 'project');
  var e = p.effect, t = e.type;
  var d = e.district ? W.idx[e.district] : -1;
  if (t === 'immune') { fx.immune.push([d, SI[e.system]]); }
  else if (t === 'gather_bonus') { fx.gbonus.push([d, RI[e.res], e.n]); }
  else if (t === 'night_remove') { fx.nightRem.push([d, SI[e.system], e.n]); }
  else if (t === 'threshold_bonus') { fx.thr[SI[e.system]] += e.n; }
  else if (t === 'breaking_shield') { fx.fh = d; }
  else if (t === 'relieve_bonus') { fx.rbonus[d] += e.n; }
  else if (t === 'cap_bonus') { state.d[d].dcap += e.n; }
  else if (t === 'hope_on_complete') { addHope(state, e.n, 'project:' + pid); }
  else if (t === 'team_income') { fx.income.push([e.res, e.n]); }
  else if (t === 'night_hope_if_calm') { fx.calm.push([e.max_need, e.n]); }
  else if (t === 'move_range') { fx.moveRange = Math.max(fx.moveRange, e.n); }
  else if (t === 'free_share') { fx.freeShare = true; }
  if (P.project_hope > 0) { addHope(state, P.project_hope, 'project:' + pid); }
  for (var hi = 0; hi < state.nh; hi++) {
    if (state.heroes[hi].sys === s) { changeResolve(state, hi, 1, 'project'); }
  }
  if (state.projectDeck.length) {
    var np = state.projectDeck.shift();
    state.row.push(np);
    ev(state, 'project_open', { id: np });
  }
  delete state.prog[pid];
}

// ---------------------------------------------------------------- default decisions
function resNeedRank(state) {   // resources ordered by how much the open projects still need beyond what the team holds
  var need = [0, 0, 0], hold = [0, 0, 0], i, r;
  state.row.forEach(function (pid) {
    if (!prereqOk(state, pid)) { return; }
    var rem = projectRemaining(state, pid);
    for (r = 0; r < 3; r++) { need[r] += rem[r]; }
  });
  state.heroes.forEach(function (h) { for (r = 0; r < 3; r++) { hold[r] += h.res[r]; } });
  var def = [0, 1, 2].map(function (r) { return Math.max(0, need[r] - hold[r]); });
  return [0, 1, 2].sort(function (a, b) { return (def[b] - def[a]) || (a - b); });
}
function bestOf(state, options) {   // among resource indices, the one the team needs most (ties: M, L, F order)
  var rank = resNeedRank(state), best = options[0], bi = 99;
  options.forEach(function (r) { var k = rank.indexOf(r); if (k < bi) { bi = k; best = r; } });
  return best;
}
function fewestHero(state) {
  var best = 0, bv = 1e9;
  state.heroes.forEach(function (h, i) {
    var s = h.res[0] + h.res[1] + h.res[2];
    if (s < bv) { bv = s; best = i; }
  });
  return best;
}

// ---------------------------------------------------------------- dilemma
function dilemmaEffects(state, dilemmaId, opt) {
  return worldOf(state).dilemma[dilemmaId][opt].effects;
}
function dilemmaChoiceSpec(state, opt) {
  var W = worldOf(state), id = state.dilemma, specs = [];
  if (!id) { return specs; }
  dilemmaEffects(state, id, opt).forEach(function (e, idx) {
    if (e.type === 'gain') { specs.push({ idx: idx, type: 'gain', total: JSON.parse(JSON.stringify(e.res)), defaultTo: defaultGain(state, e.res) }); }
    else if (e.type === 'pay') {
      var can = canPay(state, e.res);
      specs.push({ idx: idx, type: 'pay', cost: JSON.parse(JSON.stringify(e.res)), canPay: can, defaultPayers: can ? defaultPay(state, e.res) : null });
    }
    else if (e.type === 'remove_need') {
      var opts = [], s = SI[e.system];
      for (var d = 0; d < 9; d++) { if (state.d[d].need[s] > 0) { opts.push({ d: d, count: state.d[d].need[s] }); } }
      specs.push({ idx: idx, type: 'remove_need', system: e.system, n: e.n, options: opts, defaultDistricts: defaultRemoveNeed(state, s, e.n) });
    }
  });
  return specs;
}
function defaultGain(state, res) {   // list of hero indices, one per unit in order M..., L..., F...
  var tmp = state.heroes.map(function (h) { return h.res[0] + h.res[1] + h.res[2]; });
  var plan = [];
  RES.forEach(function (r) {
    for (var i = 0; i < (res[r] || 0); i++) {
      var best = 0, bv = 1e9;
      for (var hi = 0; hi < tmp.length; hi++) { if (tmp[hi] < bv) { bv = tmp[hi]; best = hi; } }
      tmp[best] += 1;
      plan.push({ r: r, hero: best });
    }
  });
  return plan;
}
function canPay(state, cost) {
  for (var r = 0; r < 3; r++) {
    var have = 0; state.heroes.forEach(function (h) { have += h.res[r]; });
    if (have < (cost[RES[r]] || 0)) { return false; }
  }
  return true;
}
function defaultPay(state, cost) {   // each unit paid by the hero holding most of that resource (first on ties) - as the simulator
  var tmp = state.heroes.map(function (h) { return h.res.slice(); });
  var plan = [];
  for (var r = 0; r < 3; r++) {
    for (var i = 0; i < (cost[RES[r]] || 0); i++) {
      var best = 0, bv = -1;
      for (var hi = 0; hi < tmp.length; hi++) { if (tmp[hi][r] > bv) { bv = tmp[hi][r]; best = hi; } }
      tmp[best][r] -= 1;
      plan.push({ r: RES[r], hero: best });
    }
  }
  return plan;
}
function defaultRemoveNeed(state, s, n) {
  var left = state.d.map(function (x) { return x.need[s]; });
  var totals = state.d.map(function (x, d) { return tot(state, d); });
  var out2 = [];
  for (var k = 0; k < n; k++) {
    var bd = -1, bv = -1;
    for (var d = 0; d < 9; d++) { if (left[d] > 0 && totals[d] > bv) { bv = totals[d]; bd = d; } }
    if (bd < 0) { break; }
    left[bd] -= 1; totals[bd] -= 1; out2.push(bd);
  }
  return out2;
}
function idsToIdx(state, list) {
  var W = worldOf(state);
  return list.map(function (x) { return typeof x === 'number' ? x : W.idx[x]; });
}
function applyDilemmaEffects(state, effects, choices) {
  var W = worldOf(state), fxc = (choices && choices.fx) || {};
  effects.forEach(function (e, idx) {
    var t = e.type, c = fxc[idx];
    if (t === 'hope') { addHope(state, e.n, 'dilemma'); }
    else if (t === 'capacity') { capChange(state, SI[e.system], e.n, 'dilemma'); }
    else if (t === 'gain') {
      var plan;
      if (c && c.units) {                       // explicit: [{r:'M',hero:0}, ...]
        plan = c.units;
        var cnt = { M: 0, L: 0, F: 0 };
        plan.forEach(function (u) { cnt[u.r] += 1; });
        RES.forEach(function (r) { if (cnt[r] !== (e.res[r] || 0)) { throw Illegal('gain split must add up to ' + JSON.stringify(e.res)); } });
      } else { plan = defaultGain(state, e.res); }
      var got = state.heroes.map(function () { return [0, 0, 0]; });
      plan.forEach(function (u) { state.heroes[u.hero].res[RI[u.r]] += 1; got[u.hero][RI[u.r]] += 1; });
      got.forEach(function (g, hi) { if (g[0] + g[1] + g[2]) { ev(state, 'res', { hero: hi, d: g, src: 'dilemma' }); } });
    }
    else if (t === 'pay') {
      if (canPay(state, e.res)) {
        var pp;
        if (c && c.units) {
          pp = c.units;
          var cn = { M: 0, L: 0, F: 0 };
          pp.forEach(function (u) { cn[u.r] += 1; });
          RES.forEach(function (r) { if (cn[r] !== (e.res[r] || 0)) { throw Illegal('payment must add up to ' + JSON.stringify(e.res)); } });
          var tmp = state.heroes.map(function (h) { return h.res.slice(); });
          pp.forEach(function (u) { tmp[u.hero][RI[u.r]] -= 1; if (tmp[u.hero][RI[u.r]] < 0) { throw Illegal('hero cannot pay that'); } });
        } else { pp = defaultPay(state, e.res); }
        var paid = state.heroes.map(function () { return [0, 0, 0]; });
        pp.forEach(function (u) { state.heroes[u.hero].res[RI[u.r]] -= 1; paid[u.hero][RI[u.r]] -= 1; });
        paid.forEach(function (g, hi) { if (g[0] + g[1] + g[2]) { ev(state, 'res', { hero: hi, d: g, src: 'dilemma' }); } });
      } else {
        ev(state, 'cannot_pay', { cost: e.res });
        addHope(state, -1, 'dilemma');
      }
    }
    else if (t === 'need') {
      var broken = {}, d = W.idx[e.district];
      for (var i = 0; i < e.n; i++) { placeNeed(state, SI[e.system], d, broken, 'dilemma'); }
    }
    else if (t === 'remove_need') {
      var s = SI[e.system], list;
      if (c && c.districts) {
        list = idsToIdx(state, c.districts);
        var want = Math.min(e.n, state.d.reduce(function (a, x) { return a + x.need[s]; }, 0));
        if (list.length !== want) { throw Illegal('remove_need: choose exactly ' + want + ' tokens'); }
        var chk = {};
        list.forEach(function (dd) { chk[dd] = (chk[dd] || 0) + 1; if (chk[dd] > state.d[dd].need[s]) { throw Illegal('not enough ' + e.system + ' Need in that district'); } });
      } else { list = defaultRemoveNeed(state, s, e.n); }
      list.forEach(function (dd) { state.d[dd].need[s] -= 1; ev(state, 'need_rm', { s: e.system, d: dd, n: 1, src: 'dilemma' }); });
    }
    else if (t === 'remove_all_need') {
      var dd2 = W.idx[e.district];
      var had = tot(state, dd2);
      state.d[dd2].need = [0, 0, 0, 0, 0];
      ev(state, 'need_clear', { d: dd2, n: had });
    }
    else if (t === 'exodus') { loseExodusEffect(state, W.idx[e.district]); }
    else if (t === 'add_echo') { insertEcho(state, e.system); }
    else if (t === 'resolve') {
      state.heroes.forEach(function (h, hi) { if (e.role === 'all' || h.id === e.role) { changeResolve(state, hi, e.n, 'dilemma'); } });
    }
    else { throw new Error('unknown dilemma effect ' + t); }
  });
}
function dryRun(state, fn) {   // validate explicit choices on a copy, so a bad choice never leaves the real state half-changed
  var copy = JSON.parse(JSON.stringify(state));
  try { fn(copy); }
  catch (e) { if (!(e instanceof GameOver)) { throw e; } }
}
function resolveDilemma(state, opt, choices) {
  if (state.phase !== 'dilemma') { throw Illegal('not the dilemma phase'); }
  if (opt !== 'A' && opt !== 'B') { throw Illegal('choose A or B'); }
  return guard(state, function (n0) {
    var id = state.dilemma;
    if (choices && choices.fx) { dryRun(state, function (c) { applyDilemmaEffects(c, dilemmaEffects(c, id, opt), choices); }); }
    ev(state, 'dilemma_choice', { id: id, opt: opt, dec: true, choices: (choices && choices.fx) ? choices.fx : null });
    state.dilemmaChoices.push([id, opt]);
    state.dilemma = null;
    state.crisis = { left: crisesInWeek(state, state.week), current: null };
    try { applyDilemmaEffects(state, dilemmaEffects(state, id, opt), choices); }
    finally { if (state.phase === 'dilemma') { state.phase = 'crises'; } }
    return out(state, n0);
  });
}

// ---------------------------------------------------------------- crises
function crisisChoiceSpec(state) {
  var cur = state.crisis && state.crisis.current;
  if (!cur) { return null; }
  if (cur.kind === 'crisis') { return { kind: 'crisis', ilsePossible: cur.ilsePossible }; }
  var W = worldOf(state), s = SI[W.echo[cur.id].system];
  var plan = echoCandidates(state, s);
  return { kind: 'echo', districts: plan.districts, neighbors: plan.neighbors };
}
function echoCandidates(state, s) {
  var W = worldOf(state), elig = [], d;
  for (d = 0; d < 9; d++) { if (!state.d[d].lost && !isImmune(state, d, s)) { elig.push(d); } }
  var res = { districts: [], neighbors: {} };
  if (!elig.length) { return res; }
  var bk = null;
  elig.forEach(function (x) {
    var k = [state.d[x].need[s], state.d[x].pop];
    if (bk === null || k[0] > bk[0] || (k[0] === bk[0] && k[1] > bk[1])) { bk = k; res.districts = [x]; }
    else if (k[0] === bk[0] && k[1] === bk[1]) { res.districts.push(x); }
  });
  res.districts.forEach(function (b) {
    var adj = W.adj[b].filter(function (j) { return !state.d[j].lost && !isImmune(state, j, s); });
    var best = [], bp = -1;
    adj.forEach(function (j) {
      if (state.d[j].pop > bp) { bp = state.d[j].pop; best = [j]; }
      else if (state.d[j].pop === bp) { best.push(j); }
    });
    res.neighbors[b] = best;
  });
  return res;
}
function revealCrisis(state) {
  if (state.phase !== 'crises') { throw Illegal('not the crisis phase'); }
  return guard(state, function (n0) {
    var cr = state.crisis;
    if (cr.current) { return out(state, n0, { card: cr.current }); }
    if (cr.left <= 0) { throw Illegal('no crises left this week'); }
    if (!state.deck.length && state.discard.length) {
      var order = scriptNext(state, 'reshuffles');
      if (!order && state.script && state.script.reshuffles) { throw new Error('script exhausted: no more reshuffles'); }
      state.deck = order ? order.slice() : shuffle(state, state.discard.slice());
      state.discard = [];
      ev(state, 'reshuffle', { rnd: true, order: state.deck.slice() });
    }
    if (!state.deck.length) { cr.left = 0; afterCrises(state); return out(state, n0, { card: null }); }
    var id = state.deck.shift();
    var W = worldOf(state), kind = cardKind(id);
    var cur = { id: id, kind: kind };
    if (kind === 'crisis') {
      var c = W.crisis[id], s = SI[c.system];
      var ecap = state.cap[s] + state.fx.thr[s];
      cur.system = c.system; cur.thr = c.threshold; cur.baseCap = ecap;
      cur.ilsePossible = (ecap < c.threshold && s === ENEI && hasRole(state, 'ENG') &&
                          state.flags.engUses < state.P.eng_uses_per_week && ecap + 1 >= c.threshold);
    } else {
      cur.system = W.echo[id].system;
    }
    cr.current = cur;
    ev(state, 'crisis_reveal', { id: id, kind: kind, rnd: true });
    return out(state, n0, { card: cur });
  });
}
function resolveCrisis(state, choices) {
  if (state.phase !== 'crises' || !state.crisis.current) { throw Illegal('no revealed crisis'); }
  choices = choices || {};
  return guard(state, function (n0) {
    var W = worldOf(state), cr = state.crisis, cur = cr.current;
    if (Object.keys(choices).length) { ev(state, 'choices', { dec: true, card: cur.id, choices: JSON.parse(JSON.stringify(choices)) }); }
    if (cur.kind === 'crisis') { doCrisis(state, cur, choices); } else { doEcho(state, cur, choices); }
    cr.current = null;
    state.discard.push(cur.id);
    cr.left -= 1;
    if (cr.left <= 0) { afterCrises(state); }
    return out(state, n0);
  });
}
function afterCrises(state) {
  state.phase = 'actions';
  startTurn(state, 0);
}
function stepCrisis(state, choices) {
  if (!state.crisis.current) { return revealCrisis(state); }
  return resolveCrisis(state, choices);
}
function drawCrises(state, choicesFn) {
  var n0 = state.log.length;
  while (state.phase === 'crises') {
    revealCrisis(state);
    if (state.phase !== 'crises') { break; }
    resolveCrisis(state, choicesFn ? choicesFn(state) : null);
  }
  return out(state, n0);
}
function doCrisis(state, cur, choices) {
  var W = worldOf(state), c = W.crisis[cur.id], s = SI[c.system], thr = c.threshold;
  var ecap = state.cap[s] + state.fx.thr[s], ilse = false;
  if (cur.ilsePossible && choices.useIlse !== false) { ecap += 1; state.flags.engUses += 1; ilse = true; }
  var mitigated = ecap >= thr;
  ev(state, 'crisis', { id: cur.id, thr: thr, cap: ecap, mitigated: mitigated, ilse: ilse });
  var targets = mitigated ? c.targets.slice(0, 1) : c.targets;
  var broken = {};
  targets.forEach(function (t) {
    for (var i = 0; i < t.n; i++) { placeNeed(state, s, W.idx[t.d], broken, 'crisis'); }
  });
  if (!mitigated) {
    c.below.forEach(function (b) {
      if (b.type === 'hope') { addHope(state, b.n, 'crisis'); }
      else if (b.type === 'capacity') { capChange(state, SI[b.system], b.n, 'crisis'); }
      else if (b.type === 'resolve') {
        state.heroes.forEach(function (h, hi) { if (b.role === 'all' || h.id === b.role) { changeResolve(state, hi, b.n, 'crisis'); } });
      }
      else if (b.type === 'discard_each') { discardEach(state, b.n, choices.discard); }
      else { throw new Error('unknown below effect ' + b.type); }
    });
  }
}
function discardEach(state, n, chosen) {
  state.heroes.forEach(function (h, hi) {
    var lost = [0, 0, 0];
    for (var k = 0; k < n; k++) {
      var r = -1;
      if (chosen && chosen[hi] && chosen[hi][k] !== undefined && h.res[RI[chosen[hi][k]]] > 0) { r = RI[chosen[hi][k]]; }
      if (r < 0) { var bv = 0; for (var i = 0; i < 3; i++) { if (h.res[i] > bv) { bv = h.res[i]; r = i; } } }
      if (r >= 0) { h.res[r] -= 1; lost[r] -= 1; }
    }
    if (lost[0] || lost[1] || lost[2]) { ev(state, 'res', { hero: hi, d: lost, src: 'crisis' }); }
  });
}
function doEcho(state, cur, choices) {
  var W = worldOf(state), x = W.echo[cur.id], s = SI[x.system];
  var plan = echoCandidates(state, s), broken = {}, best = null, nb = null;
  if (plan.districts.length) {
    if (choices.echoDistrict !== undefined && choices.echoDistrict !== null) {
      best = typeof choices.echoDistrict === 'number' ? choices.echoDistrict : W.idx[choices.echoDistrict];
      if (plan.districts.indexOf(best) < 0) { throw Illegal('echo district ' + choices.echoDistrict + ' is not among the tied candidates'); }
    } else { best = plan.districts[0]; }
    var nbs = plan.neighbors[best];
    if (nbs.length) {
      if (choices.echoNeighbor !== undefined && choices.echoNeighbor !== null) {
        nb = typeof choices.echoNeighbor === 'number' ? choices.echoNeighbor : W.idx[choices.echoNeighbor];
        if (nbs.indexOf(nb) < 0) { throw Illegal('echo neighbour ' + choices.echoNeighbor + ' is not among the tied candidates'); }
      } else { nb = nbs[0]; }
    }
  }
  ev(state, 'echo', { id: cur.id, s: x.system, d: best, d2: nb });
  if (best !== null) {
    placeNeed(state, s, best, broken, 'echo');
    placeNeed(state, s, best, broken, 'echo');
    if (nb !== null) { placeNeed(state, s, nb, broken, 'echo'); }
  }
  x.extra.forEach(function (e) {
    if (e.type === 'hope') { addHope(state, e.n, 'echo'); }
    else if (e.type === 'capacity_if_below') {
      if (state.cap[SI[e.system]] < e.below) { capChange(state, SI[e.system], e.n, 'echo'); }
    } else { throw new Error('unknown echo extra ' + e.type); }
  });
}

// ---------------------------------------------------------------- hero turns and actions
function startTurn(state, pos) {
  var hi = state.order[pos], h = state.heroes[hi], n = baseActions(state);
  if (h.burnWeek === state.week) { n = Math.max(0, n - state.P.burnout_actions_lost); }
  state.turn = { pos: pos, hero: hi, actionsLeft: n, base: n };
  ev(state, 'turn_start', { hero: hi, actions: n });
}
function endHeroTurn(state) {
  if (state.phase !== 'actions') { throw Illegal('not the action phase'); }
  return guard(state, function (n0) {
    var t = state.turn;
    ev(state, 'turn_end', { hero: t.hero, left: t.actionsLeft, dec: true });
    if (t.pos + 1 >= state.order.length) { state.phase = 'night'; state.turn = null; }
    else { startTurn(state, t.pos + 1); }
    return out(state, n0);
  });
}
function curHero(state) { return state.turn ? state.heroes[state.turn.hero] : null; }

function moveTargets(state, hi) {
  var W = worldOf(state), h = state.heroes[hi], res = [];
  var any = state.cap[LOGI] >= state.P.thr_bonus_cap3;
  for (var d = 0; d < 9; d++) {
    if (d === h.loc) { continue; }
    if (any || W.dd[h.loc][d] <= state.fx.moveRange) { res.push(d); }
  }
  return res;
}
function gatherPlan(state, hi, choices) {   // returns {got:[res idx], first:bool, pick:?, extra:?, options:{...}}
  var W = worldOf(state), P = state.P, h = state.heroes[hi], d = h.loc, x = state.d[d];
  var got = [], first = !x.gathered, pick = null, extra = null, opts = { pick: null, extra: null };
  if (first) {
    var base = W.gather[d].map(function (r) { return RI[r]; });
    if (tot(state, d) >= 3) {
      var uniq = base.filter(function (r, i) { return base.indexOf(r) === i; });
      opts.pick = uniq;
      pick = (choices && choices.pick) ? RI[choices.pick] : bestOf(state, uniq);
      if (uniq.indexOf(pick) < 0) { throw Illegal('gather pick must be one of the tile resources'); }
      base = [pick];
    }
    got = got.concat(base);
    state.fx.gbonus.forEach(function (g) { if (g[0] === d) { for (var i = 0; i < g[2]; i++) { got.push(g[1]); } } });
    if (state.cap[ENEI] >= P.thr_bonus_cap3) {
      opts.extra = [0, 1, 2];
      extra = (choices && choices.extra) ? RI[choices.extra] : bestOf(state, [0, 1, 2]);
      got.push(extra);
    }
  }
  var pri = priBonusActive(state, hi);
  if (pri) { got.push(RI.L); }
  return { got: got, first: first, pri: pri, pick: pick, extra: extra, options: opts };
}
function priBonusActive(state, hi) {
  if (state.heroes[hi].id !== 'PRI') { return false; }
  var m = state.P.pri_volunteers_weekly;
  if (m === 'off') { return false; }
  return !(m && state.flags.priUsed);
}
function canGather(state, hi) {
  var h = state.heroes[hi], x = state.d[h.loc];
  if (x.lost) { return false; }
  if (x.gathered && !priBonusActive(state, hi)) { return false; }
  return gatherPlan(state, hi).got.length > 0;
}
function relieveModes(state, hi) {
  var h = state.heroes[hi], d = state.d[h.loc], rb = state.fx.rbonus[h.loc], modes = [], i, base = [];
  if (h.id === 'SUR') { base = [[HEAI, HEAI, '!' + HEAI]]; }
  else if (h.sys >= 0 && d.need[h.sys] >= 1) { base = [[h.sys, h.sys], ['*']]; }
  else { base = [['*']]; }
  base.forEach(function (m) {
    var slots = m.slice();
    for (i = 0; i < rb; i++) { slots.push('*'); }
    modes.push(slots);
  });
  return modes;
}
function slotFits(slot, c) {
  if (slot === '*') { return true; }
  if (typeof slot === 'string' && slot.charAt(0) === '!') { return c !== parseInt(slot.slice(1), 10); }
  return slot === c;
}
function assignable(slots, colors) {
  function rec(i, used) {
    if (i >= colors.length) { return true; }
    for (var s = 0; s < slots.length; s++) {
      if (used[s] || !slotFits(slots[s], colors[i])) { continue; }
      used[s] = true;
      if (rec(i + 1, used)) { used[s] = false; return true; }
      used[s] = false;
    }
    return false;
  }
  return rec(0, []);
}
function defaultRelieve(state, hi) {
  var h = state.heroes[hi], x = state.d[h.loc], left = x.need.slice(), mode = relieveModes(state, hi)[0];
  var ct = colorTotals(state), seq = [];
  mode.forEach(function (slot) {
    var c = -1, bv = -1;
    for (var s = 0; s < 5; s++) {
      if (left[s] > 0 && slotFits(slot, s)) {
        var key = (typeof slot === 'number') ? 1000 : ct[s];
        if (key > bv) { bv = key; c = s; }
      }
    }
    if (c >= 0) { left[c] -= 1; seq.push(c); }
  });
  return seq;
}
function normRelieveColors(state, hi, colors) {
  var h = state.heroes[hi], x = state.d[h.loc];
  var list = colors ? colors.map(function (c) { return typeof c === 'number' ? c : SI[c]; }) : defaultRelieve(state, hi);
  if (!list.length) { throw Illegal('relieve: nothing to remove'); }
  var cnt = [0, 0, 0, 0, 0];
  list.forEach(function (c) { cnt[c] += 1; });
  for (var s = 0; s < 5; s++) { if (cnt[s] > x.need[s]) { throw Illegal('relieve: not enough ' + SYS[s] + ' Need here'); } }
  var ok = relieveModes(state, hi).some(function (slots) { return assignable(slots, list); });
  if (!ok) { throw Illegal('relieve: that selection is more than this hero may remove'); }
  return list;
}
function investAmounts(state, hi, pid, wanted) {   // returns {amt:[m,l,f], cnt:[m,l,f]}
  var h = state.heroes[hi], W = worldOf(state), rem = projectRemaining(state, pid);
  var amt = [0, 0, 0], cnt = [0, 0, 0], r;
  var dbl = h.id === 'ARC' && (W.project[pid].system === 'HOU' || state.P.arc_m_double === 'all');
  for (r = 0; r < 3; r++) {
    var have = h.res[r];
    var x;
    if (wanted) { x = wanted[RES[r]] || 0; }
    else { x = (r === 0 && dbl) ? Math.min(have, Math.ceil(rem[0] / 2)) : Math.min(have, rem[r]); }
    if (x < 0 || x > have) { throw Illegal('invest: hero does not hold that many ' + RES[r]); }
    if (r === 0 && dbl) {
      if (x > Math.ceil(rem[0] / 2)) { throw Illegal('invest: more Materials than the project can use'); }
      amt[r] = x; cnt[r] = Math.min(rem[0], 2 * x);
    } else {
      if (x > rem[r]) { throw Illegal('invest: more ' + RES[r] + ' than the project needs'); }
      amt[r] = x; cnt[r] = x;
    }
  }
  return { amt: amt, cnt: cnt };
}
function canInvest(state, hi, pid) {
  var h = state.heroes[hi], W = worldOf(state);
  if (state.row.indexOf(pid) < 0) { return 'project not open'; }
  if (!prereqOk(state, pid)) { return 'prerequisite not met'; }
  var remote = state.cap[LOGI] >= state.P.remote_invest_log || h.id === 'ARC';
  if (!remote && h.loc !== W.idx[W.project[pid].district]) { return 'not in the project district'; }
  var rem = projectRemaining(state, pid);
  if (rem[0] + rem[1] + rem[2] <= 0) { return 'nothing left to pay'; }
  var can = investAmounts(state, hi, pid, null);
  if (can.cnt[0] + can.cnt[1] + can.cnt[2] <= 0) { return 'hero holds nothing useful'; }
  return null;
}
function canShareTo(state, hi, to) {
  if (to === hi || to < 0 || to >= state.nh) { return false; }
  var h = state.heroes[hi], g = state.heroes[to];
  return g.loc === h.loc || h.id === 'DIS' || g.id === 'DIS';
}
function actionCost(state, hi, a) {
  var h = state.heroes[hi];
  if (a.type === 'move') { return h.freeMove ? 0 : 1; }
  if (a.type === 'share') { return state.fx.freeShare ? 0 : 1; }
  if (a.type === 'broadcast') { return state.P.bcast_cost; }
  return 1;
}
function listLegalActions(state) {
  if (state.phase !== 'actions') { return []; }
  var hi = state.turn.hero, h = state.heroes[hi], left = state.turn.actionsLeft, acts = [], P = state.P;
  if (left >= 1) {
    var W = worldOf(state);
    moveTargets(state, hi).forEach(function (d) { acts.push({ type: 'move', to: W.ids[d] }); });
    if (canGather(state, hi)) { acts.push({ type: 'gather' }); }
    if (tot(state, h.loc) > 0 && !state.d[h.loc].lost) { acts.push({ type: 'relieve' }); }
    if (h.res[0] + h.res[1] + h.res[2] >= P.qf_cost) {
      for (var s = 0; s < 5; s++) { if (state.d[h.loc].need[s] > 0) { acts.push({ type: 'quickFix', color: SYS[s] }); } }
    }
    state.row.forEach(function (pid) { if (!canInvest(state, hi, pid)) { acts.push({ type: 'invest', project: pid }); } });
    if (h.res[0] + h.res[1] + h.res[2] > 0) {
      for (var g = 0; g < state.nh; g++) {
        if (canShareTo(state, hi, g)) {
          var r = 0; for (var q = 1; q < 3; q++) { if (h.res[q] > h.res[r]) { r = q; } }
          var am = { M: 0, L: 0, F: 0 }; am[RES[r]] = 1;
          acts.push({ type: 'share', to: g, amounts: am });
        }
      }
    }
    if (!state.flags.rallied && h.res[2] >= P.rally_cost && state.hope < P.max_hope) { acts.push({ type: 'rally' }); }
    if (h.id === 'RAD' && !h.bcastUsed && state.hope < P.max_hope && left >= P.bcast_cost) { acts.push({ type: 'broadcast' }); }
  }
  acts.push({ type: 'endTurn' });
  return acts;
}
// what the player may still choose for an action (UI and random tests)
function actionSpec(state, action) {
  var hi = state.turn.hero, h = state.heroes[hi], t = action.type, W = worldOf(state);
  if (t === 'gather') {
    var gp = gatherPlan(state, hi, null);
    return { pick: gp.options.pick ? gp.options.pick.map(function (r) { return RES[r]; }) : null,
             extra: gp.options.extra ? RES.slice() : null, defaults: { pick: gp.pick === null ? null : RES[gp.pick], extra: gp.extra === null ? null : RES[gp.extra] },
             gain: gp.got.map(function (r) { return RES[r]; }) };
  }
  if (t === 'relieve') {
    return { modes: relieveModes(state, hi).map(function (m) { return m.map(function (s) { return typeof s === 'number' ? SYS[s] : s.charAt(0) === '!' ? '!' + SYS[parseInt(s.slice(1), 10)] : s; }); }),
             defaults: defaultRelieve(state, hi).map(function (c) { return SYS[c]; }) };
  }
  if (t === 'quickFix') {
    var rank = resNeedRank(state);
    var pay = null;
    for (var i = rank.length - 1; i >= 0; i--) { if (h.res[rank[i]] > 0) { pay = RES[rank[i]]; break; } }
    return { pay: RES.filter(function (r) { return h.res[RI[r]] > 0; }), defaults: { pay: pay } };
  }
  if (t === 'invest') {
    var inv = investAmounts(state, hi, action.project, null);
    return { max: { M: inv.amt[0], L: inv.amt[1], F: inv.amt[2] }, defaults: { M: inv.amt[0], L: inv.amt[1], F: inv.amt[2] },
             counts: inv.cnt, rem: projectRemaining(state, action.project) };
  }
  return {};
}
function applyAction(state, action) {
  if (state.phase !== 'actions') { throw Illegal('not the action phase'); }
  if (action.type === 'endTurn') { return endHeroTurn(state); }
  return guard(state, function (n0) {
    var hi = state.turn.hero, h = state.heroes[hi], W = worldOf(state), P = state.P, t = action.type;
    var cost = actionCost(state, hi, action);
    if (state.turn.actionsLeft < Math.max(1, cost)) { throw Illegal('no actions left'); }
    var info = { hero: hi, type: t, dec: true };
    if (t === 'move') {
      var to = typeof action.to === 'number' ? action.to : W.idx[action.to];
      if (moveTargets(state, hi).indexOf(to) < 0) { throw Illegal('cannot move there'); }
      info.from = h.loc; info.to = to; info.free = cost === 0;
      h.loc = to;
      if (h.freeMove) { h.freeMove = false; }
      ev(state, 'act', info);
    }
    else if (t === 'gather') {
      if (!canGather(state, hi)) { throw Illegal('cannot gather here'); }
      var gp = gatherPlan(state, hi, action);
      info.d = h.loc; info.got = gp.got.map(function (r) { return RES[r]; }); info.pick = gp.pick === null ? null : RES[gp.pick]; info.extra = gp.extra === null ? null : RES[gp.extra];
      if (gp.pri) {
        state.flags.priUsed = true;
        info.priOnly = !gp.first;
      }
      if (gp.first) { state.d[h.loc].gathered = true; }
      gp.got.forEach(function (r) { h.res[r] += 1; });
      ev(state, 'act', info);
    }
    else if (t === 'relieve') {
      if (tot(state, h.loc) <= 0 || state.d[h.loc].lost) { throw Illegal('nothing to relieve here'); }
      var list = normRelieveColors(state, hi, action.colors);
      list.forEach(function (c) { state.d[h.loc].need[c] -= 1; });
      info.d = h.loc; info.colors = list.map(function (c) { return SYS[c]; });
      ev(state, 'act', info);
    }
    else if (t === 'quickFix') {
      var c = typeof action.color === 'number' ? action.color : SI[action.color];
      if (!(state.d[h.loc].need[c] > 0)) { throw Illegal('no Need of that colour here'); }
      var have = h.res[0] + h.res[1] + h.res[2];
      if (have < P.qf_cost) { throw Illegal('quick fix needs a resource'); }
      var payR = action.pay ? RI[action.pay] : RI[actionSpec(state, action).defaults.pay];
      if (!(h.res[payR] > 0)) { throw Illegal('hero does not hold that resource'); }
      var paid = [0, 0, 0];
      for (var k = 0; k < P.qf_cost; k++) {
        var order = [payR].concat([0, 1, 2].filter(function (x) { return x !== payR; }));
        for (var oi = 0; oi < order.length; oi++) { if (h.res[order[oi]] > 0) { h.res[order[oi]] -= 1; paid[order[oi]] += 1; break; } }
      }
      var n = state.d[h.loc].need[c];
      state.d[h.loc].need[c] = 0;
      info.d = h.loc; info.color = SYS[c]; info.n = n; info.paid = paid; info.pay = RES[payR];
      ev(state, 'act', info);
      var okE = insertEcho(state, SYS[c]);
      if (!okE) { addHope(state, -P.qf_no_echo_hope_loss, 'quickfix'); }
    }
    else if (t === 'invest') {
      var pid = action.project, err = canInvest(state, hi, pid);
      if (err) { throw Illegal('invest: ' + err); }
      var inv = investAmounts(state, hi, pid, action.amounts || null);
      if (inv.cnt[0] + inv.cnt[1] + inv.cnt[2] <= 0) { throw Illegal('invest: nothing invested'); }
      var prog = state.prog[pid] || (state.prog[pid] = [0, 0, 0]);
      for (var r = 0; r < 3; r++) { h.res[r] -= inv.amt[r]; prog[r] += inv.cnt[r]; }
      info.project = pid; info.amt = inv.amt; info.cnt = inv.cnt;
      info.prog = prog.slice();
      ev(state, 'act', info);
      var cst = projectCost(state, pid);
      if (prog[0] >= cst[0] && prog[1] >= cst[1] && prog[2] >= cst[2]) { completeProject(state, pid); }
    }
    else if (t === 'share') {
      var g = action.to;
      if (!canShareTo(state, hi, g)) { throw Illegal('cannot share with that hero'); }
      var am = action.amounts || {}, sum = 0;
      for (var q = 0; q < 3; q++) {
        var x = am[RES[q]] || 0;
        if (x < 0 || x > h.res[q]) { throw Illegal('share: hero does not hold that much'); }
        sum += x;
      }
      if (sum <= 0) { throw Illegal('share: nothing to give'); }
      for (q = 0; q < 3; q++) { var y = am[RES[q]] || 0; h.res[q] -= y; state.heroes[g].res[q] += y; }
      info.to = g; info.amounts = { M: am.M || 0, L: am.L || 0, F: am.F || 0 };
      ev(state, 'act', info);
    }
    else if (t === 'rally') {
      if (state.flags.rallied) { throw Illegal('already rallied this week'); }
      if (h.res[2] < P.rally_cost) { throw Illegal('rally costs ' + P.rally_cost + ' Funds'); }
      if (state.hope >= P.max_hope) { throw Illegal('Hope is already at maximum'); }
      h.res[2] -= P.rally_cost; state.flags.rallied = true;
      ev(state, 'act', info);
      addHope(state, P.rally_gain, 'rally');
    }
    else if (t === 'broadcast') {
      if (h.id !== 'RAD') { throw Illegal('only Sol can broadcast'); }
      if (h.bcastUsed) { throw Illegal('already on air this week'); }
      if (state.hope >= P.max_hope) { throw Illegal('Hope is already at maximum'); }
      h.bcastUsed = true;
      ev(state, 'act', info);
      addHope(state, 1, 'broadcast');
    }
    else { throw Illegal('unknown action ' + t); }
    state.turn.actionsLeft -= cost;
    return out(state, n0);
  });
}

// ---------------------------------------------------------------- night
function nightChoiceSpec(state) {
  var incomes = state.fx.income.map(function (inc, i) {
    return { idx: i, res: inc[0], n: inc[1], defaultHero: fewestHero(state), defaultRes: inc[0] === 'any' ? RES[bestOf(state, [0, 1, 2])] : inc[0] };
  });
  return { radCancel: hasRole(state, 'RAD'), income: incomes };
}
function night(state, choices) {
  if (state.phase !== 'night') { throw Illegal('not the night phase'); }
  choices = choices || {};
  return guard(state, function (n0) {
    var P = state.P, W = worldOf(state), d, hi;
    state.inNight = true;
    state.radCancel = choices.radCancel !== false;
    ev(state, 'night_start', { week: state.week, dec: true, choices: JSON.parse(JSON.stringify(choices)) });
    try {
      // 1. overcrowded districts
      var nt = nightThreshold(state);
      for (d = 0; d < 9; d++) {
        if (!state.d[d].lost && tot(state, d) >= nt) {
          ev(state, 'night_crowded', { d: d, n: tot(state, d) });
          addHope(state, -1, 'night_crowded');
        }
      }
      // 2. weariness
      if (P.weariness_need > 0) {
        var tn = boardTotal(state);
        if (tn >= P.weariness_need) {
          ev(state, 'night_weary', { total: tn });
          addHope(state, -1, 'night_weary');
        }
      }
      // 3. building effects
      state.fx.nightRem.forEach(function (r) {
        if (!state.d[r[0]].lost) {
          var k = removeTokens(state, r[0], r[1], r[2]);
          ev(state, 'night_remove', { d: r[0], s: SYS[r[1]], n: k });
        }
      });
      state.fx.income.forEach(function (inc, i) {
        var ch = (choices.income && choices.income[i]) || {};
        var who = ch.hero !== undefined ? ch.hero : fewestHero(state);
        if (who < 0 || who >= state.nh) { throw Illegal('income: unknown hero'); }
        var r = inc[0] === 'any' ? (ch.res ? RI[ch.res] : bestOf(state, [0, 1, 2])) : RI[inc[0]];
        state.heroes[who].res[r] += inc[1];
        var dd = [0, 0, 0]; dd[r] = inc[1];
        ev(state, 'night_income', { hero: who, d: dd });
      });
      state.fx.calm.forEach(function (c) {
        var calm = true;
        for (d = 0; d < 9; d++) { if (!state.d[d].lost && tot(state, d) > c[0]) { calm = false; } }
        if (calm) { ev(state, 'night_calm', { n: c[1] }); addHope(state, c[1], 'night_calm'); }
      });
      // 4. Resolve
      var ct = colorTotals(state), rdn = P.resolve_district_need;
      state.heroes.forEach(function (h, i) {
        var lose = 0, why = [];
        if (h.sys >= 0) { if (ct[h.sys] >= P.burden_need) { lose += 1; why.push('burden'); } }
        else if (state.hope <= P.burden_hope) { lose += 1; why.push('burden'); }
        if (rdn > 0 && tot(state, h.loc) >= rdn) { lose += 1; why.push('district'); }
        if (lose) { ev(state, 'night_resolve', { hero: i, lose: lose, why: why }); changeResolve(state, i, -lose, 'night'); }
      });
      // 5. capacity-3 bonus: Education
      if (state.cap[EDUI] >= P.thr_bonus_cap3) {
        state.heroes.forEach(function (h, i) { h.res[1] += 1; ev(state, 'night_edu', { hero: i }); });
      }
      // 6. burnout recovery and the chair
      state.heroes.forEach(function (h, i) {
        if (h.burnWeek === state.week) { h.resolve = P.burnout_resolve; h.burnWeek = null; ev(state, 'burnout_end', { hero: i, resolve: h.resolve }); }
      });
      state.order.push(state.order.shift());
      ev(state, 'chair', { hero: state.order[0] });
    } finally {
      state.inNight = false;
    }
    state.weekly.push(weekRecord(state));
    if (state.week >= P.weeks) {
      var n3 = nAt3(state);
      var win = state.hope >= P.win_min_hope && state.exodus < P.exodus_limit && n3 >= P.win_systems_at_3;
      finishGame(state, win, win ? null : 'systems');
    } else {
      state.week += 1;
      beginWeek(state);
    }
    return out(state, n0);
  });
}
function weekRecord(state) {
  var need = boardTotal(state);
  return { week: state.week, hope: state.hope, exodus: state.exodus, cap: state.cap.slice(), need: need,
           done: state.done.length, lost: state.d.filter(function (x) { return x.lost; }).length,
           resolve: state.heroes.map(function (h) { return h.resolve; }), snapshot: snapshot(state, false) };
}
function beginWeek(state) {
  state.flags = { radUsed: false, engUses: 0, hea3Used: false, fhUsed: false, rallied: false, priUsed: false };
  state.d.forEach(function (x) { x.gathered = false; });
  state.heroes.forEach(function (h) { h.freeMove = (h.id === 'DIS'); h.bcastUsed = false; });
  state.phase = 'dilemma';
  ev(state, 'week_start', { week: state.week });
  if (state.dilemmaDeck.length) {
    state.dilemma = state.dilemmaDeck.shift();
    ev(state, 'dilemma_draw', { id: state.dilemma, rnd: true });
  } else {
    state.dilemma = null;
    state.phase = 'crises';
    state.crisis = { left: crisesInWeek(state, state.week), current: null };
  }
}
function finishGame(state, win, cause) {
  var P = state.P, n3 = nAt3(state);
  var echoLeft = state.deck.filter(function (c) { return cardKind(c) === 'echo'; }).length;
  var stars = 0;
  if (win) { stars = 1 + (n3 >= P.stars_systems ? 1 : 0) + (echoLeft === 0 ? 1 : 0); }
  state.phase = 'over';
  state.turn = null;
  state.crisis = null;
  state.result = {
    win: win ? 1 : 0, cause: cause, week: state.week, hope: state.hope, exodus: state.exodus,
    proj: state.done.length, echoLeft: echoLeft, stars: stars, n3: n3, cap: state.cap.slice(),
    lostDistricts: state.d.filter(function (x) { return x.lost; }).length,
    reasons: win ? [] : [state.hope < P.win_min_hope ? 'hope' : null, n3 < P.win_systems_at_3 ? 'systems' : null].filter(Boolean)
  };
  ev(state, 'end', { win: win ? 1 : 0, cause: cause, stars: stars });
}

// ---------------------------------------------------------------- new game
function newGame(opts) {
  var cards = opts.cards || (typeof window !== 'undefined' ? window.REBUILDERS_CARDS : null);
  if (!cards) { throw new Error('newGame: no cards'); }
  var W = useCards(cards), sc = cards.scenario_1;
  var heroIds = opts.heroes.slice(), nh = heroIds.length;
  if (nh < 2 || nh > 5) { throw new Error('newGame: 2-5 heroes'); }
  var seen = {};
  heroIds.forEach(function (id) { if (!W.role[id]) { throw new Error('unknown hero ' + id); } if (seen[id]) { throw new Error('duplicate hero ' + id); } seen[id] = 1; });
  var P = buildParams(cards, opts.rules);
  var seed = (opts.seed === undefined || opts.seed === null || opts.seed === '') ? String(Math.floor(Math.random() * 1e9)) : String(opts.seed);
  var state = {
    v: VERSION, cardsKey: cards.version, cardsVersion: cards.version, seed: seed, rng: hashSeed(seed), P: P,
    heroIds: heroIds, nh: nh, week: 1, phase: 'dilemma', hope: P.start_hope, exodus: 0,
    cap: SYS.map(function (s) { return P.start_capacity[s]; }),
    d: W.ids.map(function (id, i) { return { need: [0, 0, 0, 0, 0], pop: W.pop0[i], lost: false, dcap: P.district_need_cap, gathered: false, exo: 0 }; }),
    heroes: heroIds.map(function (id) {
      var r = W.role[id];
      return { id: id, sys: r.system ? SI[r.system] : -1, loc: W.idx.MKT,
               res: [P.start_resources.M || 0, P.start_resources.L || 0, P.start_resources.F || 0],
               resolve: P.start_resolve, burnWeek: null, freeMove: false, bcastUsed: false };
    }),
    order: [], turn: null, deck: [], discard: [], dilemmaDeck: [], dilemma: null, dilemmaChoices: [],
    projectDeck: [], row: [], prog: {}, done: [], echoSupply: {},
    fx: { immune: [], gbonus: [], nightRem: [], thr: [0, 0, 0, 0, 0], fh: -1, rbonus: [0, 0, 0, 0, 0, 0, 0, 0, 0], income: [], calm: [], moveRange: 1, freeShare: false },
    flags: { radUsed: false, engUses: 0, hea3Used: false, fhUsed: false, rallied: false, priUsed: false },
    inNight: false, radCancel: true, crisis: null, weekly: [], log: [], result: null,
    script: null, createdAt: Date.now()
  };
  if (opts.script) {
    state.script = JSON.parse(JSON.stringify(opts.script));
    state.script._i = {};
  }
  sc.start_need.forEach(function (n) { state.d[W.idx[n.d]].need[SI[n.system]] += n.n; });
  var dk = opts.decks || {};
  state.deck = dk.crisis ? dk.crisis.slice() : shuffle(state, cards.crises.map(function (c) { return c.id; }));
  state.dilemmaDeck = dk.dilemma ? dk.dilemma.slice() : shuffle(state, cards.dilemmas.map(function (c) { return c.id; }));
  var pd = dk.project ? dk.project.slice() : shuffle(state, cards.projects.map(function (c) { return c.id; }));
  state.row = pd.slice(0, P.projects_open);
  state.projectDeck = pd.slice(P.projects_open);
  var chair = (dk.chair !== undefined && dk.chair !== null) ? dk.chair : rndInt(state, nh);
  state.order = [];
  for (var i = 0; i < nh; i++) { state.order.push((chair + i) % nh); }
  SYS.forEach(function (s) { state.echoSupply[s] = W.echoBySys[s].slice(0, P.echo_per_system); });
  ev(state, 'setup', { rnd: true, seed: seed, heroes: heroIds.slice(), chair: chair, crisis: state.deck.slice(), dilemma: state.dilemmaDeck.slice(), project: pd.slice() });
  beginWeek(state);
  return state;
}

// ---------------------------------------------------------------- snapshot (for replay comparison)
function snapshot(state, withFlags) {
  var s = {
    hope: state.hope, ex: state.exodus, cap: state.cap.slice(),
    need: state.d.map(function (x) { return x.need.slice(); }),
    pop: state.d.map(function (x) { return x.pop; }),
    lost: state.d.map(function (x) { return x.lost ? 1 : 0; }),
    h: state.heroes.map(function (h) { return [h.loc, h.res[0], h.res[1], h.res[2], h.resolve, h.burnWeek || 0]; }),
    done: state.done.slice(),
    prog: Object.keys(state.prog).sort().map(function (k) { return [k, state.prog[k].slice()]; }),
    row: state.row.slice(),
    dk: [state.deck.length, state.discard.length, state.dilemmaDeck.length + (state.phase === 'dilemma' && state.dilemma ? 1 : 0), state.projectDeck.length],
    dh: djb2(state.deck.join(',')),
    es: SYS.map(function (x) { return state.echoSupply[x].length; }),
    ord: state.order.slice()
  };
  if (withFlags) {
    var f = state.flags;
    s.fl = [f.radUsed ? 1 : 0, f.engUses, f.hea3Used ? 1 : 0, f.fhUsed ? 1 : 0, f.rallied ? 1 : 0, f.priUsed ? 1 : 0];
  }
  return s;
}

function qhash(s) {   // short integer hash of a snapshot; same formula as sim/export_traces.py
  var flat = [s.hope, s.ex].concat(s.cap), i;
  s.need.forEach(function (r) { flat = flat.concat(r); });
  flat = flat.concat(s.pop, s.lost);
  s.h.forEach(function (h) { flat = flat.concat(h); });
  var pr = 0; s.prog.forEach(function (p) { pr += p[1][0] + p[1][1] + p[1][2]; });
  flat.push(s.done.length, pr, s.dk[0], s.dk[1], s.dh);
  var h = 17;
  for (i = 0; i < flat.length; i++) { h = (Math.imul(h, 31) + flat[i]) >>> 0; }
  return h;
}
function dilemmaPreview(state) {   // the current dilemma and both options (raw card data)
  return state.dilemma ? worldOf(state).dilemma[state.dilemma] : null;
}
function check(state) {   // invariants, returns a list of problems (empty = fine)
  var bad = [], P = state.P;
  state.d.forEach(function (x, d) {
    if (tot(state, d) > x.dcap) { bad.push('district ' + d + ' has ' + tot(state, d) + ' Need > cap ' + x.dcap); }
    x.need.forEach(function (n) { if (n < 0) { bad.push('negative need in ' + d); } });
    if (x.lost && tot(state, d) !== 0) { bad.push('ruin ' + d + ' holds Need'); }
    if (x.pop < 0) { bad.push('negative pop ' + d); }
  });
  if (state.hope < 0 || state.hope > P.max_hope) { bad.push('hope out of range ' + state.hope); }
  if (state.exodus < 0 || state.exodus > P.exodus_limit) { bad.push('exodus out of range ' + state.exodus); }
  state.cap.forEach(function (c, i) { if (c < 0 || c > P.cap_max) { bad.push('cap out of range ' + SYS[i]); } });
  state.heroes.forEach(function (h, i) {
    h.res.forEach(function (r) { if (r < 0) { bad.push('hero ' + i + ' negative resources'); } });
    if (h.resolve < 0 || h.resolve > P.max_resolve) { bad.push('hero ' + i + ' resolve out of range'); }
  });
  return bad;
}

return {
  version: VERSION, SYS: SYS, RES: RES, SI: SI, RI: RI, RULE_DEFAULTS: RULE_DEFAULTS,
  useCards: useCards, worldOf: worldOf, newGame: newGame, hashSeed: hashSeed, djb2: djb2,
  resolveDilemma: resolveDilemma, dilemmaChoiceSpec: dilemmaChoiceSpec, dilemmaPreview: dilemmaPreview,
  revealCrisis: revealCrisis, resolveCrisis: resolveCrisis, stepCrisis: stepCrisis, drawCrises: drawCrises, crisisChoiceSpec: crisisChoiceSpec,
  listLegalActions: listLegalActions, applyAction: applyAction, actionSpec: actionSpec, endHeroTurn: endHeroTurn,
  night: night, nightChoiceSpec: nightChoiceSpec,
  snapshot: snapshot, qhash: qhash, check: check,
  // read-only helpers for the UI
  tot: tot, boardTotal: boardTotal, colorTotals: colorTotals, nightThreshold: nightThreshold, nAt3: nAt3,
  crisesInWeek: crisesInWeek, projectCost: projectCost, projectProg: projectProg, projectRemaining: projectRemaining,
  prereqList: prereqList, prereqOk: prereqOk, canInvest: canInvest, moveTargets: moveTargets, canGather: canGather,
  gatherPlan: gatherPlan, relieveModes: relieveModes, investAmounts: investAmounts, baseActions: baseActions,
  echoCandidates: echoCandidates, isImmune: isImmune, rnd: rnd, rndInt: rndInt
};
});
