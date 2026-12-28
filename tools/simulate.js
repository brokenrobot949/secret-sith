#!/usr/bin/env node
/*
 * Plays bot-only games and prints who wins and how.
 *   node tools/simulate.js [games per table size]
 *   node tools/simulate.js [games per table size] rooms     what each room power does to the odds
 *   node tools/simulate.js [games per table size] both      what changes when the Jedi must convict both Sith
 *   node tools/simulate.js [games per table size] duels     what changes when one duel is allowed before each vote
 *   node tools/simulate.js [games per table size] cast      how each character does on either side
 */
'use strict';
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');
const cast = require('../js/cast.js');

// `habits` can override how Jedi or Sith bots pick cards, to test one-note strategies.
function playGame(n, seed, config, habits) {
  const rng = engine.makeRng(seed);
  const s = engine.createGame({ names: Array.from({ length: n }, (_, i) => 'P' + i), rng, config });
  s.people = cast.draw(n, rng);
  const minds = s.people.map((p) => bots.createMind(n, rng, p));
  const h = habits || {};
  s.choices = []; // how many different cards each player could have played, vigil by vigil
  while (s.phase !== 'over') {
    const view = (i) => engine.viewFor(s, i);
    if (s.phase === 'assign') {
      engine.assign(s, bots.chooseGroups(view(s.warden), minds[s.warden], rng, (g) => !engine.assignmentProblem(s, g)));
    } else if (s.phase === 'act') {
      s.choices.push(s.players.map((_, i) => engine.playable(s, i).length));
      engine.everyone(s).forEach((i) => {
        const habit = s.players[i].isSith ? h.sith : h.jedi;
        engine.act(s, i, (habit && habit(view(i), rng, minds[i])) || bots.chooseCard(view(i), minds[i], rng));
      });
    } else if (s.phase === 'search') {
      engine.pendingSearchers(s).forEach((i) => {
        engine.search(s, i, bots.chooseTarget(view(i), minds[i], rng));
        engine.report(s, i, bots.chooseReport(view(i), minds[i], rng));
      });
    } else if (s.phase === 'reveal') engine.proceed(s);
    else {
      engine.everyone(s).forEach((i) => { const said = bots.speak(view(i), minds[i], rng); if (said.target !== null) engine.accuse(s, i, said.target); });
      if (engine.canDuel(s)) {
        let on = null;
        const by = engine.challengers(s).find((i) => { on = bots.chooseChallenge(view(i), minds[i], rng); return on !== null; });
        if (by !== undefined) {
          engine.challenge(s, by, on);
          while (s.phase === 'duel') [by, on].forEach((i) => engine.stance(s, i, bots.chooseMoves(rng)));
          continue; // the table talks again, unless that settled it
        }
      }
      const votes = {};
      engine.jury(s).forEach((i) => { votes[i] = bots.chooseVote(view(i), minds[i], rng); });
      engine.vote(s, votes);
    }
  }
  return s;
}

function batch(n, games, config, habits, from) {
  const out = { jedi: 0, vigils: 0, convicted: 0, light: 0, wrongConviction: 0, shadow: 0, duel: 0, duels: 0, turns: { jedi: 0, sith: 0 }, plays: { jedi: {}, sith: {} }, stuck: 0, first: 0, tribunals: 0, silent: 0, rooms: {}, cast: {} };
  for (let g = from || 0; g < (from || 0) + games; g++) {
    const s = playGame(n, 1000003 * n + g, config, habits);
    if (s.winner === 'jedi') out.jedi++;
    out[s.reason]++;
    out.vigils += s.vigil;
    if (s.vigil === 1) out.first++;
    out.duels += s.history.filter((v) => v.duel).length;
    const held = s.history.filter((v) => v.vote).length;
    out.tribunals += held;
    if (!held) out.silent++; // over before anybody could vote
    s.people.forEach(({ id }, i) => {
      const c = (out.cast[id] = out.cast[id] || { jedi: 0, jediWon: 0, framed: 0, sith: 0, sithWon: 0 });
      const side = s.players[i].isSith ? 'sith' : 'jedi';
      c[side]++;
      if (s.winner === side) c[`${side}Won`]++;
      if (s.reason === 'wrongConviction' && s.history[s.history.length - 1].vote.convicted === i) c.framed++;
    });
    s.rooms.forEach(({ id }) => {
      const r = (out.rooms[id] = out.rooms[id] || { games: 0, won: 0, jedi: {}, sith: {} });
      r.games++;
      if (s.winner === 'jedi') r.won++;
    });
    s.history.forEach((v, k) => v.chambers.forEach((c) => c.members.forEach((m) => {
      const side = s.players[m].isSith ? 'sith' : 'jedi';
      const card = s.secrets[k][m];
      out.turns[side]++;
      out.plays[side][card] = (out.plays[side][card] || 0) + 1;
      const here = out.rooms[c.room][side];
      here[card] = (here[card] || 0) + 1;
      if (side === 'jedi' && s.choices[k][m] < 2) out.stuck++; // nothing to play but Light
    })));
  }
  return out;
}

const pct = (x, t) => ((100 * x) / t).toFixed(1).padStart(5) + '%';
function row(label, r, games) {
  return `${label.padEnd(26)} ${pct(r.jedi, games)}  ${(r.vigils / games).toFixed(1).padStart(5)}  ${pct(r.convicted, games)}  ${pct(r.light, games)}  |  ${pct(r.wrongConviction, games)}  ${pct(r.shadow, games)}  |  ${(r.tribunals / games).toFixed(1).padStart(9)}  ${pct(r.silent, games)}`;
}
const CARDS = ['light', 'search', 'ward', 'beacon', 'dark', 'veil', 'eclipse'];
// How often each card is played, and how often a Jedi has nothing but Light in hand.
function plays(label, r) {
  const share = (side) => CARDS.filter((k) => r.plays[side][k])
    .map((k) => `${k} ${pct(r.plays[side][k], r.turns[side]).trim()}`).join(', ');
  return `${label}: no choice ${pct(r.stuck, r.turns.jedi).trim()}\n  Jedi: ${share('jedi')}\n  Sith: ${share('sith')}`;
}
const HEAD = `${''.padEnd(26)}  Jedi  vigils  caught   light  |   framed  shadow  |  tribunals  no vote`;

// One-note strategies, to check that no single habit beats thinking, and that every card earns its place.
const eager = (card, otherwise) => (v) => (v.hand.includes(card) ? card : otherwise);
const without = (card) => (v, rng, mind) => bots.chooseCard(Object.assign({}, v, { hand: v.hand.filter((k) => k !== card) }), mind, rng);
const HABITS = {
  'Sith always sabotage': { sith: () => 'dark' },
  'Sith never sabotage': { sith: () => 'light' },
  'Sith never Veil': { sith: without('veil') },
  'Sith never Eclipse': { sith: without('eclipse') },
  'Sith Eclipse at once': { sith: eager('eclipse') },
  'Jedi only play Light': { jedi: () => 'light' },
  'Jedi never Search': { jedi: without('search') },
  'Jedi never Ward': { jedi: without('ward') },
  'Jedi never Beacon': { jedi: without('beacon') },
  'Jedi Search on sight': { jedi: eager('search') },
  'Jedi Ward on sight': { jedi: eager('ward') },
  'Jedi Beacon on sight': { jedi: eager('beacon') },
};

// jobs: [{ label, n, games, config, habit }]. Runs them across CPU cores, in order of the list.
function runJobs(jobs) {
  const width = Math.min(jobs.length, Math.max(1, Math.floor(os.cpus().length / 2)));
  const results = [];
  let next = 0;
  return new Promise((resolve, reject) => {
    for (let k = 0; k < width; k++) {
      const w = new Worker(__filename, { workerData: 'simulate' });
      const feed = () => { if (next < jobs.length) w.postMessage([next, jobs[next++]]); else w.terminate(); };
      w.on('message', ([i, r]) => { results[i] = r; feed(); if (results.filter(Boolean).length === jobs.length) resolve(results); });
      w.on('error', reject);
      feed();
    }
  });
}

// Adds together batches that were split up to share the work.
function merge(parts) {
  const add = (a, b) => Object.keys(b).forEach((k) => {
    if (typeof b[k] === 'object') add((a[k] = a[k] || {}), b[k]);
    else a[k] = (a[k] || 0) + b[k];
  });
  return parts.reduce((t, p) => { add(t, p); return t; }, {});
}

// Jedi win rate with powers off, with powers on, and in the games that drew each room.
async function roomReport(games) {
  const sizes = [5, 6, 7, 8];
  const PARTS = 4;
  const jobs = [false, true].flatMap((powers) => sizes.flatMap((n) => Array.from({ length: PARTS }, (_, p) => (
    { n, games: Math.ceil(games / PARTS), from: p * Math.ceil(games / PARTS), config: { powers } }))));
  const rs = await runJobs(jobs);
  const [off, on] = [0, 1].map((k) => sizes.map((_, x) => merge(rs.slice((k * sizes.length + x) * PARTS, (k * sizes.length + x + 1) * PARTS))));
  const total = Math.ceil(games / PARTS) * PARTS;
  const line = (label, cells) => console.log(label.padEnd(18) + cells.join('  '));
  console.log(`Jedi win rate, ${total} bot-only games per table size\n`);
  line('', sizes.map((n) => `${n}p`.padStart(6)));
  line('Powers off', off.map((r) => pct(r.jedi, total)));
  line('Powers on', on.map((r) => pct(r.jedi, total)));
  console.log('\nWith powers on, the games that drew');
  engine.ROOMS.forEach(({ id, name }) => line(name, on.map((r) => pct(r.rooms[id].won, r.rooms[id].games))));
  console.log('\nHow people play in each room, all table sizes together');
  const all = merge(on);
  engine.ROOMS.forEach(({ id, name }) => console.log(['jedi', 'sith'].map((side) => {
    const here = all.rooms[id][side];
    const turns = Object.values(here).reduce((a, b) => a + b, 0);
    return `${(side === 'jedi' ? name : '').padEnd(15)} ${side}  ${CARDS.filter((k) => here[k]).map((k) => `${k} ${pct(here[k], turns).trim()}`).join(', ')}`;
  }).join('\n')));
}

// The usual game beside the longer hunt, which needs two Sith.
async function bothReport(games) {
  const PARTS = 2;
  const kinds = [7, 8].flatMap((n) => [false, true].flatMap((powers) => [false, true].map((both) => ({ n, config: { powers, both } }))));
  const each = Math.ceil(games / PARTS);
  const rs = await runJobs(kinds.flatMap((k) => Array.from({ length: PARTS }, (_, p) => Object.assign({ games: each, from: p * each }, k))));
  console.log(`${each * PARTS} bot-only games per row\n\n${HEAD}`);
  kinds.forEach(({ n, config }, i) => console.log(row(`${n}p${config.powers ? ' powers' : ''}${config.both ? ', find both' : ''}`, merge(rs.slice(i * PARTS, (i + 1) * PARTS)), each * PARTS)));
}

// The usual game and the longer hunt, with and without a duel before each vote.
async function duelReport(games) {
  const PARTS = 2;
  const tables = [[5], [6], [7], [8], [7, true], [8, true]];
  const kinds = tables.flatMap(([n, both]) => [false, true].map((duels) => ({ n, config: { powers: true, both: !!both, duels } })));
  const each = Math.ceil(games / PARTS);
  const rs = await runJobs(kinds.flatMap((k) => Array.from({ length: PARTS }, (_, p) => Object.assign({ games: each, from: p * each }, k))));
  const total = each * PARTS;
  console.log(`${total} bot-only games per row, room powers on\n\n${HEAD}  |  Sith beaten in a duel, duels a game`);
  kinds.forEach(({ n, config }, i) => {
    const r = merge(rs.slice(i * PARTS, (i + 1) * PARTS));
    console.log(`${row(`${n}p${config.both ? ', find both' : ''}${config.duels ? ', duels' : ''}`, r, total)}  |  ${pct(r.duel, total)}  ${(r.duels / total).toFixed(2)}`);
  });
}

// How often each character wins on either side, and how often the Council convicts them by mistake.
async function castReport(games) {
  const PARTS = 2;
  const each = Math.ceil(games / PARTS);
  const jobs = [5, 6, 7, 8].flatMap((n) => Array.from({ length: PARTS }, (_, p) => ({ n, games: each, from: p * each, config: { powers: true } })));
  const all = merge(await runJobs(jobs));
  console.log(`${each * PARTS} bot-only games per table size, room powers on, all sizes together\n`);
  console.log(`${''.padEnd(18)}Won as a Jedi  Won as a Sith  Framed as a Jedi`);
  cast.PEOPLE.forEach(({ id, name }) => {
    const c = all.cast[id];
    console.log(`${name.padEnd(18)}${pct(c.jediWon, c.jedi).padStart(13)}  ${pct(c.sithWon, c.sith).padStart(13)}  ${pct(c.framed, c.jedi).padStart(16)}`);
  });
}

if (!isMainThread && workerData === 'simulate') {
  parentPort.on('message', ([i, j]) => {
    if (j.patience) Object.assign(bots.PATIENCE, j.patience);
    if (j.worth) Object.assign(bots.WORTH, j.worth);
    if (j.model) Object.assign(bots.MODEL, j.model);
    if (j.powers) engine.ROOMS.forEach((r) => { if (j.powers[r.id]) r.power = j.powers[r.id]; });
    if (j.dare) Object.assign(bots.DARE, j.dare);
    if (j.sithHabits) Object.assign(bots.HABITS, j.sithHabits);
    parentPort.postMessage([i, batch(j.n, j.games, j.config, HABITS[j.habit], j.from)]);
  });
} else if (require.main === module && process.argv[3] === 'rooms') {
  roomReport(Number(process.argv[2]) || 8000);
} else if (require.main === module && process.argv[3] === 'both') {
  bothReport(Number(process.argv[2]) || 3000);
} else if (require.main === module && process.argv[3] === 'duels') {
  duelReport(Number(process.argv[2]) || 3000);
} else if (require.main === module && process.argv[3] === 'cast') {
  castReport(Number(process.argv[2]) || 3000);
} else if (require.main === module) {
  const games = Number(process.argv[2]) || 2000;
  const jobs = [5, 6, 7, 8].map((n) => ({ label: `${n} players`, n, games }));
  Object.keys(HABITS).forEach((habit) => [6, 8].forEach((n) => jobs.push({ label: `${habit}, ${n}p`, n, games, habit })));
  runJobs(jobs).then((rs) => {
    console.log(`${games} bot-only games per row\n\n${HEAD}`);
    rs.forEach((r, i) => {
      if (i === 4) console.log('\nOne-note strategies');
      console.log(row(jobs[i].label, r, games));
    });
    console.log('\nWhat people play');
    rs.slice(0, 4).forEach((r, i) => console.log(plays(jobs[i].label, r)));
  });
}
module.exports = { playGame, batch, merge, row, runJobs, HEAD, HABITS };
