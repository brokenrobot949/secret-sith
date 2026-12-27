'use strict';
// The optional duel before each vote.
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');
const profile = require('../js/profile.js');
const { playGame } = require('../tools/simulate.js');

const names = (n) => Array.from({ length: n }, (_, i) => 'P' + i);
const GROUPS = {
  5: [[[0, 1, 2], [3, 4]], [[0, 1, 3], [2, 4]], [[0, 1, 2], [3, 4]]],
  8: [[[0, 1, 2, 3], [4, 5, 6, 7]], [[0, 1, 2, 4], [3, 5, 6, 7]]],
};
const quiet = (s, groups) => {
  engine.assign(s, groups);
  engine.everyone(s).forEach((i) => engine.act(s, i, 'light'));
  engine.proceed(s);
};
// P0 is a Sith, and with 8 players so is P1. Plays quiet vigils up to the first tribunal.
function toTribunal(n, config) {
  const s = engine.createGame({ names: names(n), seed: 1, sith: n > 6 ? [0, 1] : [0], config: Object.assign({ duels: true, lightGoal: 99, omens: { light: 12, dark: 0 } }, config) });
  s.warden = n - 1;
  GROUPS[n].slice(0, 2).forEach((g) => quiet(s, g));
  assert.equal(s.phase, 'tribunal');
  return s;
}
const [S, G, P] = ['strike', 'guard', 'push'];
// `by` challenges `on`, and `loser` loses.
function fight(s, by, on, loser) {
  engine.challenge(s, by, on);
  engine.stance(s, by, loser === by ? [P, P, P] : [S, S, S]);
  engine.stance(s, on, loser === by ? [S, S, S] : [P, P, P]);
  return s.history[s.history.length - 1].duel;
}

test('every move beats one other and loses to one other', () => {
  engine.MOVES.forEach((m) => {
    assert.equal(engine.clash(m, m), 0);
    assert.deepEqual(engine.MOVES.map((x) => engine.clash(m, x)).sort(), [-1, 0, 1]);
    engine.MOVES.forEach((x) => assert.equal(engine.clash(m, x) + engine.clash(x, m), 0));
  });
  assert.deepEqual([engine.clash(S, P), engine.clash(P, G), engine.clash(G, S)], [1, 1, 1]);
});

test('duels are off unless asked for', () => {
  const s = toTribunal(5, { duels: false });
  assert.equal(engine.canDuel(s), false);
  assert.throws(() => engine.challenge(s, 1, 0), /no duel/);
  assert.equal(engine.createGame({ names: names(5), seed: 1 }).config.duels, false);
});

test('beating the only Sith wins the game', () => {
  const s = toTribunal(5);
  const d = fight(s, 1, 0, 0);
  assert.deepEqual([s.phase, s.winner, s.reason], ['over', 'jedi', 'duel']);
  assert.deepEqual([d.by, d.on, d.loser, d.wasSith, d.steps], [1, 0, 0, true, undefined]);
});

test('beating either of two Sith wins too, as a conviction would', () => {
  const s = toTribunal(8);
  fight(s, 0, 4, 0);
  assert.deepEqual([s.phase, s.winner, s.reason, s.out], ['over', 'jedi', 'duel', []]);
});

test('a Jedi who loses costs 2 steps as the challenger and 1 as the challenged', () => {
  let s = toTribunal(5);
  assert.equal(fight(s, 1, 2, 1).steps, 2);
  assert.deepEqual([s.shadow, s.phase, s.unmasked], [2, 'tribunal', [1]]);
  s = toTribunal(5);
  assert.equal(fight(s, 1, 2, 2).steps, 1);
  assert.deepEqual([s.shadow, s.phase, s.unmasked], [1, 'tribunal', [2]]);
});

test('a lost duel can fill the Shadow', () => {
  const s = toTribunal(5);
  s.shadow = 4;
  fight(s, 0, 2, 2);
  assert.deepEqual([s.phase, s.winner, s.reason, s.shadow], ['over', 'sith', 'shadow', 5]);
});

test('a Jedi who lost stays on watch, but cannot vote, be voted for or duel again', () => {
  const s = toTribunal(5);
  fight(s, 1, 2, 1);
  assert.deepEqual(engine.everyone(s), [0, 1, 2, 3, 4]);
  assert.deepEqual(engine.jury(s), [0, 2, 3, 4]);
  assert.throws(() => engine.vote(s, { 2: 1 }), /is a Jedi/);
  engine.vote(s, { 1: 0, 2: 0, 3: 0 }); // P1 does not count, and two of four is not a majority
  assert.deepEqual([s.phase, s.vigil], ['assign', 3]);
  assert.deepEqual(s.history[1].vote.voters, [0, 2, 3, 4]);
  assert.deepEqual(s.history[1].vote.tally, { 0: 2 });
  quiet(s, GROUPS[5][2]);
  assert.equal(s.secrets[2][1], 'light', 'still plays a card');
  assert.throws(() => engine.challenge(s, 1, 0), /two people/);
  assert.throws(() => engine.challenge(s, 0, 1), /two people/);
  engine.vote(s, { 2: 0, 3: 0, 4: 0 });
  assert.deepEqual([s.winner, s.reason], ['jedi', 'convicted'], 'three of four is');
});

test('one duel a night, and a new one the next', () => {
  const s = toTribunal(5);
  fight(s, 1, 2, 1);
  assert.equal(engine.canDuel(s), false);
  assert.throws(() => engine.challenge(s, 3, 4), /no duel/);
  engine.vote(s, {});
  quiet(s, GROUPS[5][2]);
  assert.equal(engine.canDuel(s), true);
});

test('when it is level both choose again, and a point apart is enough', () => {
  const s = toTribunal(5);
  engine.challenge(s, 1, 2);
  engine.stance(s, 2, [S, G, P]);
  assert.throws(() => engine.stance(s, 2, [S, S, S]), /already chosen/);
  engine.stance(s, 1, [P, G, P]); // one lost, and two level
  assert.deepEqual([s.phase, s.unmasked], ['tribunal', [1]]);
  const t = toTribunal(5);
  engine.challenge(t, 1, 2);
  engine.stance(t, 1, [S, S, S]);
  engine.stance(t, 2, [P, G, S]); // one each, and one level
  assert.deepEqual([t.phase, t.duel.sets.length, t.duel.picks], ['duel', 1, {}]);
  engine.stance(t, 1, [S, S, S]);
  engine.stance(t, 2, [S, S, P]);
  assert.deepEqual([t.phase, t.unmasked, t.history[1].duel.sets.length], ['tribunal', [2], 2]);
});

test('only the two duelists choose, and only real moves, three of them', () => {
  const s = toTribunal(5);
  assert.throws(() => engine.challenge(s, 1, 1), /two people/);
  engine.challenge(s, 1, 2);
  assert.throws(() => engine.stance(s, 3, [S, S, S]), /not in this duel/);
  assert.throws(() => engine.stance(s, 1, [S, S]), /Choose 3/);
  assert.throws(() => engine.stance(s, 1, [S, S, 'kick']), /Choose 3/);
  assert.throws(() => engine.vote(s, {}), /Expected phase/);
});

test('the Warden may ask first, then everyone in turn', () => {
  const s = toTribunal(5);
  s.warden = 3;
  assert.deepEqual(engine.challengers(s), [3, 4, 0, 1, 2]);
  s.unmasked.push(4);
  assert.deepEqual(engine.challengers(s), [3, 0, 1, 2]);
});

test('when hunting both, the first Sith beaten leaves and the Shadow falls back, like a conviction', () => {
  const s = toTribunal(8, { both: true });
  s.shadow = 4;
  const d = fight(s, 4, 0, 0);
  assert.deepEqual([s.phase, s.vigil, s.out, d.eased, s.shadow, s.winner], ['assign', 3, [0], 3, 1, null]);
  quiet(s, [[1, 3, 5, 7], [2, 4, 6]]);
  fight(s, 1, 5, 1);
  assert.deepEqual([s.winner, s.reason], ['jedi', 'duel']);
});

test('nobody can see the moves a rival has locked in', () => {
  const s = toTribunal(5);
  engine.challenge(s, 1, 0);
  engine.stance(s, 0, [G, G, G]);
  assert.doesNotMatch(JSON.stringify(engine.viewFor(s, 1)), /guard|picks|"isSith":true/);
});

test('bots clear a Jedi who lost, and never vote for, accuse or challenge them', () => {
  const s = toTribunal(5);
  fight(s, 1, 2, 2);
  const rng = engine.makeRng(4);
  engine.everyone(s).forEach((i) => {
    const mind = bots.createMind(5, rng);
    const view = engine.viewFor(s, i);
    assert.deepEqual(view.unmasked, [2]);
    assert.equal(bots.suspicion(view, mind)[2], 0);
    for (let k = 0; k < 40; k++) {
      assert.notEqual(bots.chooseVote(view, mind, rng), 2);
      assert.notEqual(bots.speak(view, mind, rng).target, 2);
      assert.notEqual(bots.chooseChallenge(view, mind, rng), 2);
    }
  });
});

test('a Sith copes when every Jedi has been cleared', () => {
  const s = toTribunal(5);
  s.unmasked = [1, 2, 3, 4];
  s.shadow = 4;
  const rng = engine.makeRng(4);
  const view = engine.viewFor(s, 0);
  const mind = bots.createMind(5, rng);
  assert.equal(engine.canDuel(s), false);
  assert.deepEqual([bots.chooseVote(view, mind, rng), bots.chooseChallenge(view, mind, rng), bots.speak(view, mind, rng).target], [null, null, null]);
  engine.vote(s, {});
  assert.equal(s.phase, 'assign');
});

test('a Sith bot only asks when winning would fill the Shadow, and loyal bots wait until it is late', () => {
  const s = toTribunal(5);
  const rng = engine.makeRng(4);
  const asks = (i, shadow) => { s.shadow = shadow; return bots.chooseChallenge(engine.viewFor(s, i), { hunch: [9, 1, 1, 1, 1], trust: 0.7, nerve: 0 }, rng); };
  assert.deepEqual([0, 1, 2, 3].map((x) => asks(0, x)), [null, null, null, null]);
  assert.ok([1, 2, 3, 4].includes(asks(0, 4)));
  assert.deepEqual([asks(2, 0), asks(2, 1)], [null, null]);
});

test('900 bot games with duels all end properly, and every seat can be recorded', () => {
  const seen = { duel: 0, level: 0, sealed: 0 };
  for (let g = 0; g < 900; g++) {
    const s = playGame(5 + (g % 4), g, { duels: true, powers: g % 8 > 3, both: g % 16 > 7 });
    assert.ok(['light', 'convicted', 'shadow', 'wrongConviction', 'duel'].includes(s.reason));
    assert.ok(s.vigil <= 30, `game ${g} ran ${s.vigil} vigils`);
    s.unmasked.forEach((i) => assert.equal(s.players[i].isSith, false));
    const fought = s.history.filter((v) => v.duel);
    fought.forEach((v) => { seen.duel += 1; seen.level += Number(v.duel.sets.length > 1); });
    const last = s.history[s.history.length - 1];
    const sealed = s.reason === 'shadow' && !!last.duel;
    seen.sealed += Number(sealed);
    const rs = s.players.map((_, i) => profile.summarise(s, i, g));
    assert.equal(rs.reduce((t, r) => t + r.duels, 0), 2 * fought.length);
    assert.equal(rs.reduce((t, r) => t + r.bested, 0), fought.length);
    if (sealed) rs.forEach((r) => assert.equal(r.last, null, 'no card filled the Shadow, so none gets the credit'));
  }
  Object.entries(seen).forEach(([k, n]) => assert.ok(n > 20, `${k} came up only ${n} times`));
});
