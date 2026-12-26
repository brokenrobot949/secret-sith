'use strict';
// The longer hunt, where the Jedi must convict both Sith.
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');
const profile = require('../js/profile.js');
const { playGame } = require('../tools/simulate.js');

const names = (n) => Array.from({ length: n }, (_, i) => 'P' + i);
const GROUPS = { 8: [[[0, 1, 2, 3], [4, 5, 6, 7]], [[0, 1, 2, 4], [3, 5, 6, 7]]], 7: [[[0, 1, 2, 3], [4, 5, 6]], [[0, 1, 2, 4], [3, 5, 6]]] };
// P0 and P1 are the Sith. Plays quiet vigils up to the first tribunal.
function toTribunal(n, config) {
  const s = engine.createGame({ names: names(n), seed: 1, sith: [0, 1], config: Object.assign({ both: true, lightGoal: 99, omens: { light: 12, dark: 0 } }, config) });
  s.warden = n - 1;
  GROUPS[n].forEach((groups) => {
    engine.assign(s, groups);
    engine.everyone(s).forEach((i) => engine.act(s, i, 'light'));
    engine.proceed(s);
  });
  assert.equal(s.phase, 'tribunal');
  return s;
}
const convict = (s, target) => engine.vote(s, Object.fromEntries(engine.everyone(s).filter((i) => i !== target).map((i) => [i, target])));

test('catching the first Sith sends them away and the game goes on', () => {
  [7, 8].forEach((n) => {
    const s = toTribunal(n);
    s.shadow = 4;
    const result = convict(s, 0);
    assert.deepEqual([s.phase, s.vigil, s.winner, s.out], ['assign', 3, null, [0]]);
    assert.deepEqual([result.eased, s.shadow], [3, 1]);
    assert.equal(engine.everyone(s).length, n - 1);
    assert.equal(s.config.sizes.reduce((a, b) => a + b), n - 1, 'a seat for everyone who is left');
    assert.equal(s.config.sizes.length, s.rooms.length);
  });
});

test('the Shadow never falls back past nothing', () => {
  const s = toTribunal(8);
  s.shadow = 1;
  assert.equal(convict(s, 0).eased, 1);
  assert.equal(s.shadow, 0);
});

test('catching the second Sith wins, and convicting a Jedi loses before or after', () => {
  const next = (s) => {
    const [a, b, c, d, e, f, g] = engine.everyone(s);
    engine.assign(s, [[a, c, e, g], [b, d, f]]);
    engine.everyone(s).forEach((i) => engine.act(s, i, 'light'));
    engine.proceed(s);
  };
  let s = toTribunal(8);
  convict(s, 0);
  next(s);
  assert.throws(() => engine.vote(s, { 3: 0 }), /somebody else at the table/, 'nobody can vote for someone who has left');
  engine.vote(s, { 2: 1, 3: 1, 4: 1 });
  assert.equal(s.phase, 'assign', 'three of seven is not a majority');
  s = toTribunal(8);
  convict(s, 1);
  next(s);
  engine.vote(s, { 2: 0, 3: 0, 4: 0, 5: 0 });
  assert.deepEqual([s.winner, s.reason], ['jedi', 'convicted'], 'four of seven is');
  s = toTribunal(8);
  convict(s, 0);
  next(s);
  convict(s, 5);
  assert.deepEqual([s.winner, s.reason], ['sith', 'wrongConviction']);
  s = toTribunal(8);
  convict(s, 5);
  assert.deepEqual([s.winner, s.reason], ['sith', 'wrongConviction']);
});

test('a Sith who has left is never Warden, and holds no seat or card', () => {
  const s = toTribunal(7);
  s.warden = 6; // P0 would be next
  convict(s, 0);
  assert.equal(s.warden, 1);
  assert.match(engine.assignmentProblem(s, [[0, 2, 3], [4, 5, 6]]), /exactly one seat/);
  engine.assign(s, [[1, 2, 3], [4, 5, 6]]);
  assert.throws(() => engine.act(s, 0, 'dark'), /not on watch/);
});

test('it only applies where there are two Sith, and is off unless asked for', () => {
  const make = (n, config) => engine.createGame({ names: names(n), seed: 2, config }).config;
  [5, 6].forEach((n) => assert.deepEqual([make(n, { both: true }).both, make(n, { both: true }).shadowGoal], [false, engine.SETUPS[n].shadowGoal]));
  [7, 8].forEach((n) => {
    assert.deepEqual([make(n).both, make(n).shadowGoal], [false, engine.SETUPS[n].shadowGoal]);
    assert.deepEqual([make(n, { both: true }).both, make(n, { both: true }).shadowGoal], [true, engine.SETUPS[n].shadowGoal + 1]);
  });
  const s = toTribunal(8, { both: false });
  convict(s, 0);
  assert.deepEqual([s.winner, s.reason, s.out], ['jedi', 'convicted', []]);
});

test('bots count the one who was caught, look for one more, and leave the caught one alone', () => {
  const s = toTribunal(8);
  convict(s, 0);
  const view = engine.viewFor(s, 4);
  assert.deepEqual([view.out, view.sith], [[0], null]);
  const sus = bots.suspicion(view, null);
  assert.ok(Math.abs(sus[0] - 1) < 1e-9);
  assert.ok(Math.abs(sus.reduce((a, b) => a + b) - 2) < 1e-9);
  const rng = engine.makeRng(1);
  const mind = bots.createMind(8, rng);
  for (let k = 0; k < 50; k++) assert.ok(!bots.chooseGroups(view, mind, rng, (g) => !engine.assignmentProblem(s, g)).flat().includes(0));
});

test('600 bot games all end properly, and every seat can be recorded', () => {
  let twice = 0;
  for (let g = 0; g < 600; g++) {
    const s = playGame(7 + (g % 2), g, { both: true, powers: g % 4 > 1 });
    assert.ok(['light', 'convicted', 'shadow', 'wrongConviction'].includes(s.reason));
    assert.ok(s.vigil <= 30, `game ${g} ran ${s.vigil} vigils`);
    if (s.reason === 'convicted') { assert.equal(s.out.length, 1); twice += 1; }
    s.players.forEach((p, i) => {
      const r = profile.summarise(s, i, g);
      const kept = s.history.filter((v) => v.chambers.some((c) => c.members.includes(i))).length;
      assert.equal(profile.CARDS.reduce((t, c) => t + r.cards[c], 0), kept);
      assert.deepEqual(Object.keys(r.cards), profile.CARDS);
      assert.equal(r.won, r.side === s.winner);
      assert.ok(Number.isFinite(r.xp));
      if (s.out.includes(i)) assert.ok(kept < s.history.length && r.last === null);
    });
  }
  assert.ok(twice > 60, `both were caught in only ${twice} games`);
});

test('helping to catch a Sith at the first tribunal counts, even if the game goes on', () => {
  const swift = profile.MEDALS.find((m) => m.id === 'swift-justice');
  const s = toTribunal(8);
  convict(s, 0);
  engine.assign(s, [[1, 2, 3, 4], [5, 6, 7]]);
  s.shadow = 99;
  engine.everyone(s).forEach((i) => engine.act(s, i, 'light'));
  engine.proceed(s);
  assert.equal(s.winner, 'sith');
  assert.equal(swift.value([profile.summarise(s, 5, 1)]), 1);
  assert.equal(swift.value([profile.summarise(s, 1, 1)]), 0, 'not for a Sith who voted along');
});
