'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const { tell } = require('../js/recap.js');
const { playGame } = require('../tools/simulate.js');

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

// Six players, with a Sith in seat 1. `plays` is a card for each seat.
function vigil(s, groups, plays, searches) {
  engine.assign(s, groups);
  plays.forEach((card, i) => engine.act(s, i, card));
  Object.entries(searches || {}).forEach(([by, [on, says]]) => {
    engine.search(s, Number(by), on);
    engine.report(s, Number(by), says);
  });
  engine.proceed(s);
}

test('a scripted game is told as it really happened', () => {
  const s = engine.createGame({ names: ['A', 'B', 'C', 'D', 'E', 'F'], seed: 2, sith: [1], config: { omens: { light: 12, dark: 0 } } });
  vigil(s, [[0, 1], [2, 3], [4, 5]], ['search', 'veil', 'light', 'light', 'light', 'ward'], { 0: [1, 'clean'] });
  vigil(s, [[1, 2], [0, 3], [4, 5]].map((g, k) => (k === 2 ? [4, 0] : k === 1 ? [5, 3] : g)), ['light', 'search', 'ward', 'light', 'light', 'light'], { 1: [2, 'sabotage'] });
  engine.vote(s, { 0: 2, 1: 2, 2: 1, 3: null, 4: null, 5: null });
  vigil(s, [[1, 3], [2, 4], [0, 5]], ['light', 'dark', 'light', 'search', 'light', 'light'], { 3: [1, 'sabotage'] });
  engine.vote(s, { 0: 1, 1: 2, 2: 1, 3: 1, 4: 1, 5: null });

  const { nights, pointed } = tell(s);
  assert.deepEqual(nights.map((v) => v.vigil), [1, 2, 3]);
  assert.deepEqual(nights[0].truths, [
    { kind: 'sabotage', by: 1, card: 'veil', room: s.rooms[0].name },
    { kind: 'fooled', by: 0, on: 1, card: 'veil' },
  ]);
  assert.deepEqual(nights[1].truths, [
    { kind: 'hid', by: 1, card: 'search', room: s.rooms[0].name },
    { kind: 'lied', by: 1, on: 2, says: 'sabotage', card: 'ward' },
  ]);
  assert.deepEqual(nights[2].truths, [
    { kind: 'sabotage', by: 1, card: 'dark', room: s.rooms[0].name },
    { kind: 'found', by: 3, on: 1, card: 'dark' },
  ]);
  assert.deepEqual(nights.map((v) => v.shadow), [1, 0, 1]);
  assert.deepEqual([nights[0].vote, nights[1].vote.convicted, nights[2].vote.convicted], [null, null, 1]);
  // With no Dark among the omens, the very first one had to be theirs.
  assert.deepEqual(pointed, { who: [1], right: 1, since: 1 });
});

test('the odds always add up to the number of Sith still at the table', () => {
  [5, 6, 7, 8].forEach((n) => {
    for (let g = 0; g < 40; g++) {
      const s = playGame(n, g, { powers: g % 2 === 0, both: g % 3 === 0, duels: g % 5 < 2 });
      const { nights, pointed } = tell(s);
      assert.equal(nights.length, s.history.length);
      nights.forEach(({ suspicion }) => {
        const gone = suspicion.filter((x) => x === null).length;
        near(suspicion.reduce((t, x) => t + (x || 0), 0), s.config.sith - gone);
        suspicion.forEach((x, i) => { if (x === null) assert.ok(s.players[i].isSith && s.out.includes(i)); });
      });
      if (!pointed) return;
      const last = nights[nights.length - 1].suspicion;
      assert.ok(pointed.who.length <= s.config.sith);
      assert.ok(last.every((x, i) => x === null || pointed.who.includes(i) || x < last[pointed.who[0]]));
      assert.equal(pointed.right, pointed.who.filter((i) => s.players[i].isSith).length);
    }
  });
});

test('how guilty people looked owes nothing to what was secret', () => {
  const s = playGame(7, 11);
  const before = tell(s).nights.map((v) => v.suspicion);
  s.players.forEach((p) => { p.isSith = !p.isSith; });
  assert.deepEqual(tell(s).nights.map((v) => v.suspicion), before);
});

test('two people proved guilty together are both named', () => {
  const s = engine.createGame({ names: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], seed: 2, sith: [0, 4], config: { omens: { light: 12, dark: 0 }, sizes: [4, 3] } });
  // Each search clears a neighbor, until only the two of them can have played the Dark.
  const plays = { 0: 'dark', 1: 'search', 2: 'search', 3: 'search', 4: 'dark', 5: 'search', 6: 'search' };
  engine.assign(s, [[0, 1, 2, 3], [4, 5, 6]]);
  Object.keys(plays).forEach((i) => engine.act(s, Number(i), plays[i]));
  engine.pendingSearchers(s).forEach((i) => { engine.search(s, i, i < 4 ? 0 : 4); engine.report(s, i, 'sabotage'); });
  s.shadow = s.config.shadowGoal;
  engine.proceed(s);
  assert.deepEqual(tell(s).pointed, { who: [0, 4], right: 2, since: 1 });
});

test('an unfinished game cannot be looked back on', () => {
  assert.throws(() => tell(engine.createGame({ names: ['A', 'B', 'C', 'D', 'E'], seed: 1 })), /finished/);
});
