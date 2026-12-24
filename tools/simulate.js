#!/usr/bin/env node
/*
 * Plays bot-only games and prints who wins and how.
 *   node tools/simulate.js [games per table size]
 */
'use strict';
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');

// `habits` can override how Jedi or Sith bots pick cards, to test one-note strategies.
function playGame(n, seed, config, habits) {
  const rng = engine.makeRng(seed);
  const s = engine.createGame({ names: Array.from({ length: n }, (_, i) => 'P' + i), rng, config });
  const minds = s.players.map(() => bots.createMind(n, rng));
  const h = habits || {};
  while (s.phase !== 'over') {
    const view = (i) => engine.viewFor(s, i);
    if (s.phase === 'assign') {
      engine.assign(s, bots.chooseGroups(view(s.warden), minds[s.warden], rng, (g) => !engine.assignmentProblem(s, g)));
    } else if (s.phase === 'act') {
      engine.everyone(s).forEach((i) => {
        const habit = s.players[i].isSith ? h.sith : h.jedi;
        engine.act(s, i, (habit && habit(view(i), rng)) || bots.chooseCard(view(i), minds[i], rng));
      });
    } else if (s.phase === 'search') {
      engine.pendingSearchers(s).forEach((i) => {
        engine.search(s, i, bots.chooseTarget(view(i), minds[i], rng));
        engine.report(s, i, bots.chooseReport(view(i), minds[i], rng));
      });
    } else if (s.phase === 'reveal') engine.proceed(s);
    else {
      engine.everyone(s).forEach((i) => { const said = bots.speak(view(i), minds[i], rng); if (said.target !== null) engine.accuse(s, i, said.target); });
      const votes = {};
      engine.everyone(s).forEach((i) => { votes[i] = bots.chooseVote(view(i), minds[i], rng); });
      engine.vote(s, votes);
    }
  }
  return s;
}

function batch(n, games, config, habits) {
  const out = { jedi: 0, vigils: 0, convicted: 0, light: 0, wrongConviction: 0, shadow: 0 };
  for (let g = 0; g < games; g++) {
    const s = playGame(n, 1000003 * n + g, config, habits);
    if (s.winner === 'jedi') out.jedi++;
    out[s.reason]++;
    out.vigils += s.vigil;
  }
  return out;
}

const pct = (x, t) => ((100 * x) / t).toFixed(1).padStart(5) + '%';
function row(label, r, games) {
  return `${label.padEnd(26)} ${pct(r.jedi, games)}  ${(r.vigils / games).toFixed(1).padStart(5)}  ${pct(r.convicted, games)}  ${pct(r.light, games)}  |  ${pct(r.wrongConviction, games)}  ${pct(r.shadow, games)}`;
}
const HEAD = `${''.padEnd(26)}  Jedi  vigils  caught   light  |   framed  shadow`;

// One-note strategies, to check that no single habit beats thinking.
const HABITS = {
  'Sith always sabotage': { sith: () => 'dark' },
  'Sith never sabotage': { sith: () => 'light' },
  'Jedi never search': { jedi: () => 'light' },
  'Jedi search on sight': { jedi: (v) => (v.players[v.me].hasSearch ? 'search' : 'light') },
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

if (!isMainThread && workerData === 'simulate') {
  parentPort.on('message', ([i, j]) => {
    if (j.patience) Object.assign(bots.PATIENCE, j.patience);
    parentPort.postMessage([i, batch(j.n, j.games, j.config, HABITS[j.habit])]);
  });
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
  });
}
module.exports = { playGame, batch, row, runJobs, HEAD };
