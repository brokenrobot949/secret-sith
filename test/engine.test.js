'use strict';
// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');
const { playGame } = require('../tools/simulate.js');

const names = (n) => Array.from({ length: n }, (_, i) => 'P' + i);
// A five-player game where P0 is the Sith and P1 is the first Warden.
function game(config) {
  const s = engine.createGame({ names: names(5), seed: 1, sith: [0], config });
  s.warden = 1;
  return s;
}
const ALL_LIGHT = { omens: { light: 12, dark: 0, perChamber: 1 } };
const ALL_DARK = { omens: { light: 0, dark: 12, perChamber: 1 } };
const watch = (s, groups, cards) => {
  engine.assign(s, groups);
  engine.everyone(s).forEach((i) => engine.act(s, i, cards[i] || 'light'));
};

test('deals the right number of Sith at every table size', () => {
  [5, 6, 7, 8].forEach((n) => {
    const s = engine.createGame({ names: names(n), seed: n });
    assert.equal(s.players.filter((p) => p.isSith).length, engine.SETUPS[n].sith);
    assert.equal(engine.SETUPS[n].sizes.reduce((a, b) => a + b), n);
  });
  assert.throws(() => engine.createGame({ names: names(4) }));
  assert.throws(() => engine.createGame({ names: names(9) }));
});

test('an all-Light chamber kindles; a Search stops it', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 3: 'search' });
  engine.search(s, 3, 4);
  engine.report(s, 3, 'light');
  assert.equal(s.phase, 'reveal');
  assert.equal(s.light, 1);
  assert.equal(s.shadow, 0);
});

test('every Dark card, played or dealt as an omen, moves the Shadow one step', () => {
  const s = game(ALL_DARK);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'dark' });
  assert.equal(s.shadow, 3);
  assert.equal(s.light, 0);
});

test('Jedi may not play Dark or misreport a search; the Sith may lie', () => {
  const s = game(ALL_LIGHT);
  engine.assign(s, [[0, 1, 2], [3, 4]]);
  assert.throws(() => engine.act(s, 1, 'dark'), /may not play Dark/);
  [['light', 2], ['light', 3], ['light', 4], ['search', 0], ['search', 1]].forEach(([c, i]) => engine.act(s, i, c));
  assert.equal(engine.search(s, 1, 2), 'light');
  assert.throws(() => engine.report(s, 1, 'dark'), /truth/);
  engine.report(s, 1, 'light');
  engine.search(s, 0, 2);
  engine.report(s, 0, 'dark');
  assert.equal(s.phase, 'reveal');
});

test('Search cards are spent, and come back when you are Warden', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 2: 'search', 3: 'search' });
  engine.search(s, 2, 0); engine.report(s, 2, 'light');
  engine.search(s, 3, 4); engine.report(s, 3, 'light');
  engine.proceed(s);
  assert.equal(s.warden, 2);
  engine.assign(s, [[2, 3, 4], [0, 1]]);
  assert.equal(s.players[2].hasSearch, true);
  assert.throws(() => engine.act(s, 3, 'search'), /spent/);
});

test('two people who search each other learn nothing and the vigil carries on', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 3: 'search', 4: 'search' });
  assert.equal(s.phase, 'reveal');
});

test('no group may keep watch together two vigils running', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], {});
  engine.proceed(s);
  assert.match(engine.assignmentProblem(s, [[2, 1, 0], [4, 3]]), /two vigils running/);
  assert.equal(engine.assignmentProblem(s, [[0, 1, 3], [2, 4]]), null);
  assert.match(engine.assignmentProblem(s, [[0, 1], [2, 3]]), /Fill every seat/);
});

// Plays to the first tribunal, which is held on vigil 2.
function toTribunal(config) {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }, config));
  watch(s, [[0, 1, 2], [3, 4]], {});
  engine.proceed(s);
  assert.equal(s.phase, 'assign', 'the first vigil has no tribunal');
  watch(s, [[0, 1, 3], [2, 4]], {});
  engine.proceed(s);
  assert.equal(s.phase, 'tribunal');
  return s;
}

test('a conviction needs more than half the table and ends the game', () => {
  let s = toTribunal();
  engine.vote(s, { 1: 0, 2: 0 });
  assert.equal(s.phase, 'assign');
  assert.equal(s.vigil, 3);
  s = toTribunal();
  engine.vote(s, { 1: 0, 2: 0, 3: 0 });
  assert.deepEqual([s.winner, s.reason], ['jedi', 'convicted']);
  s = toTribunal();
  engine.vote(s, { 0: 1, 2: 1, 3: 1 });
  assert.deepEqual([s.winner, s.reason], ['sith', 'wrongConviction']);
  assert.throws(() => engine.vote(toTribunal(), { 1: 1 }), /somebody else/);
});

test('a full Shadow beats a full Light on the same vigil', () => {
  const s = game({ lightGoal: 0, shadowGoal: 2, omens: ALL_DARK.omens });
  watch(s, [[0, 1, 2], [3, 4]], {});
  engine.proceed(s);
  assert.equal(s.winner, 'sith');
});

test('a view never gives away hidden roles or cards', () => {
  const s = engine.createGame({ names: names(6), seed: 3, sith: [0] });
  engine.assign(s, [[0, 1], [2, 3], [4, 5]]);
  engine.act(s, 0, 'dark');
  const view = engine.viewFor(s, 1);
  assert.equal(view.sith, null);
  assert.equal(view.isSith, false);
  assert.doesNotMatch(JSON.stringify(view), /"isSith":true|"plays"|"cards"/);
});

test('a public record is weighed the same whoever is secretly the Sith', () => {
  const s = playGame(6, 42);
  const read = () => bots.suspicion(engine.viewFor(s, 0), null, true);
  const before = read();
  s.players.forEach((p) => { p.isSith = !p.isSith; });
  assert.deepEqual(read(), before);
  assert.ok(Math.abs(before.reduce((a, b) => a + b) - 1) < 1e-9);
});

test('bots catch a report that the cards on the table disprove', () => {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }));
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'search' });
  engine.search(s, 0, 1);
  engine.report(s, 0, 'dark'); // no Dark card was in that chamber
  const read = bots.suspicion(engine.viewFor(s, 3), null);
  assert.ok(read[0] > 0.99, `suspicion of the liar was ${read[0]}`);
});
